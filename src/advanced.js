/* Расширенные алгоритмы ЛР 5. Геометрия в мировых координатах. */
'use strict';
const Advanced = (()=>{
 const EPS=1e-7, E=EPS, cross=(a,b)=>a[0]*b[1]-a[1]*b[0], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1], len=a=>Math.hypot(a[0],a[1]), near=(a,b)=>len(sub(a,b))<=E;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 function code(x,y,r){return (x<r[0]-E?1:0)|(x>r[2]+E?2:0)|(y<r[1]-E?4:0)|(y>r[3]+E?8:0);}
 function boxMask(x0,y0,x1,y1,r){return (x1<r[0]-E?1:0)|(x0>r[2]+E?2:0)|(y1<r[1]-E?4:0)|(y0>r[3]+E?8:0);}
 const counters=()=>({mul:0,div:0});
 // Оба алгоритма записывают координаты в out; счётчики учитывают только умножения/деления в ядре.
 function liang(x0,y0,x1,y1,r,out,s){const dx=x1-x0,dy=y1-y0;let lo=0,hi=1;
  for(let i=0;i<4;i++){let p,q;if(i===0){p=-dx;q=x0-r[0];}else if(i===1){p=dx;q=r[2]-x0;}else if(i===2){p=-dy;q=y0-r[1];}else{p=dy;q=r[3]-y0;}
   if(Math.abs(p)<=E){if(q< -E)return false;continue;}const t=q/p;if(s)s.div++;if(p< -E)lo=Math.max(lo,t);else hi=Math.min(hi,t);
   if(lo-hi>E/Math.max(1,Math.abs(dx),Math.abs(dy))){if(s)s.div++;return false;}if(s)s.div++;
  }
  if(lo>hi){lo=hi=clamp((lo+hi)*.5,0,1);if(s)s.mul++;}
  out[0]=clamp(x0+dx*lo,r[0],r[2]);out[1]=clamp(y0+dy*lo,r[1],r[3]);out[2]=clamp(x0+dx*hi,r[0],r[2]);out[3]=clamp(y0+dy*hi,r[1],r[3]);if(s)s.mul+=4;return true;
 }
 function cohen(x0,y0,x1,y1,r,out,s){let c0=code(x0,y0,r),c1=code(x1,y1,r);for(let i=0;i<12;i++){
  if(!(c0|c1)){out[0]=clamp(x0,r[0],r[2]);out[1]=clamp(y0,r[1],r[3]);out[2]=clamp(x1,r[0],r[2]);out[3]=clamp(y1,r[1],r[3]);return true;}if(c0&c1)return false;
  const c=c0||c1,dx=x1-x0,dy=y1-y0;let x,y;
  if(c&12){y=(c&8)?r[3]:r[1];if(Math.abs(dy)<=E)return false;x=x0+dx*((y-y0)/dy);}else{x=(c&2)?r[2]:r[0];if(Math.abs(dx)<=E)return false;y=y0+dy*((x-x0)/dx);}if(s){s.mul++;s.div++;}
  if(c0){x0=x;y0=y;c0=code(x,y,r);}else{x1=x;y1=y;c1=code(x,y,r);}
 }return false;}
 const signedArea=p=>p.reduce((s,a,i)=>s+cross(a,p[(i+1)%p.length]),0)/2;
 function pointSegmentDistance(p,a,b){const v=sub(b,a),l=len(v);if(l<=E)return len(sub(p,a));return len(sub(p,at(a,b,clamp(dot(sub(p,a),v)/(l*l),0,1))));}
 function inside(p,rings){let hit=false;for(const ring of rings)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length]; // Полуоткрытое правило луча; вызывается вне полосы epsilon.
  if((a[1]-p[1]>E)!==(b[1]-p[1]>E)){const x=a[0]+(b[0]-a[0])*(p[1]+E-a[1])/(b[1]-a[1]);if(x-p[0]>E)hit=!hit;}}
  return hit;
 }
 function cleanRing(r){const a=[];for(const p of r)if(!a.length||!near(p,a[a.length-1]))a.push(p.slice());if(a.length>1&&near(a[0],a[a.length-1]))a.pop();return a;}
 function edgeList(rings,owner){const edges=[];rings.forEach(r=>{const q=cleanRing(r);for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length],v=sub(b,a),l=len(v);if(l>E)edges.push({a,b,v,l,owner,t:[0,1]});}});return edges;}
 function addT(e,t){if(t>=-E/e.l&&t<=1+E/e.l)e.t.push(clamp(t,0,1));}
 function splitPair(e,f){const w=sub(f.a,e.a),d=cross(e.v,f.v);if(Math.abs(d)>E*Math.max(e.l,f.l)){
  const t=cross(w,f.v)/d,u=cross(w,e.v)/d;if(t>=-E/e.l&&t<=1+E/e.l&&u>=-E/f.l&&u<=1+E/f.l){addT(e,t);addT(f,u);return 1;}return 0;
  }if(Math.abs(cross(e.v,w))/e.l>E||Math.abs(cross(e.v,sub(f.b,e.a)))/e.l>E)return 0;
  const project=(a,b)=>dot(sub(b,a.a),a.v)/(a.l*a.l);const t0=project(e,f.a),t1=project(e,f.b);if(Math.max(t0,t1)<-E/e.l||Math.min(t0,t1)>1+E/e.l)return 0;addT(e,t0);addT(e,t1);addT(f,project(f,e.a));addT(f,project(f,e.b));return 1;
 }
 /** Обобщение обхода Уайлера–Атертона: разбить контуры на дуги, выбрать границу пересечения,
  * в узлах переключать контур согласно порядку полурёбер. Even–odd для самопересечений и дыр. */
 function weilerAtherton(subject,clip){const A=subject.map(cleanRing),B=clip.map(cleanRing),edges=[...edgeList(A,0),...edgeList(B,1)];let crossings=0;
  for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){const a=edges[i],b=edges[j];if(splitPair(a,b)&&a.owner!==b.owner)crossings++;}
  // Пространственный хеш с проверкой 9 соседних ячеек для слияния узлов в epsilon.
  const nodes=[],buckets=new Map(),arcs=new Map();
  function node(p){const x=Math.floor(p[0]/E),y=Math.floor(p[1]/E);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const q=buckets.get(`${x+i},${y+j}`)||[];for(const k of q)if(near(nodes[k],p))return k;}const k=nodes.length,key=`${x},${y}`;nodes.push(p);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(k);return k;}
  for(const e of edges){e.t.sort((a,b)=>a-b);let t=e.t[0];for(let i=1;i<e.t.length;i++){const u=e.t[i];if((u-t)*e.l<=E)continue;const p=at(e.a,e.b,t),q=at(e.a,e.b,u);t=u;const a=node(p),b=node(q);if(a===b)continue;const k=`${Math.min(a,b)},${Math.max(a,b)}`;if(!arcs.has(k))arcs.set(k,{a,b,owners:0});arcs.get(k).owners|=1<<e.owner;}}
  const boundary=[],contacts=[],outgoing=Array.from({length:nodes.length},()=>[]);const inBoth=p=>inside(p,A)&&inside(p,B);
  for(const arc of arcs.values()){const a=nodes[arc.a],b=nodes[arc.b],v=sub(b,a),l=len(v),m=at(a,b,.5),n=[-v[1]/l,v[0]/l];let delta=l*.125;
   // Шаг к соседним граням не пересекает другие атомарные дуги.
   for(const e of edges){const d=pointSegmentDistance(m,e.a,e.b);if(d>E)delta=Math.min(delta,d*.25);}
   delta=Math.max(2*E,delta);const left=inBoth([m[0]+n[0]*delta,m[1]+n[1]*delta]),right=inBoth([m[0]-n[0]*delta,m[1]-n[1]*delta]);
   if(left!==right){const start=left?arc.a:arc.b,end=left?arc.b:arc.a,id=boundary.length;boundary.push({start,end,owners:arc.owners,next:-1});outgoing[start].push(id);}else if(!left&&!right&&arc.owners===3)contacts.push([a,b]);
  }
  const TAU=2*Math.PI;for(const e of boundary){const p=nodes[e.end],back=Math.atan2(nodes[e.start][1]-p[1],nodes[e.start][0]-p[0]);let best=Infinity;for(const id of outgoing[e.end]){const q=nodes[boundary[id].end],angle=Math.atan2(q[1]-p[1],q[0]-p[0]);const turn=(back-angle+TAU)%TAU;if(turn<best){best=turn;e.next=id;}}}
  const used=new Set(),rings=[],chains=[];for(let i=0;i<boundary.length;i++){if(used.has(i))continue;let j=i,ids=[],local=new Set();while(j>=0&&!local.has(j)&&!used.has(j)){local.add(j);ids.push(j);j=boundary[j].next;}ids.forEach(k=>used.add(k));const p=ids.map(k=>nodes[boundary[k].start]);if(j===i&&p.length>=3&&Math.abs(signedArea(p))>E*E)rings.push(p);else if(ids.length){p.push(nodes[boundary[ids[ids.length-1]].end]);chains.push(p);}}
  // Изолированные касания: вершина на обоих контурах и не входит в результат площади/линии.
  const occupied=new Set(boundary.flatMap(e=>[e.start,e.end]));const points=nodes.filter((p,i)=>!occupied.has(i)&&!contacts.some(s=>pointSegmentDistance(p,...s)<=E)&&edges.some(e=>e.owner===0&&pointSegmentDistance(p,e.a,e.b)<=E)&&edges.some(e=>e.owner===1&&pointSegmentDistance(p,e.a,e.b)<=E));
  return {rings,contacts,points,chains,area:rings.reduce((s,r)=>s+signedArea(r),0),components:rings.filter(r=>signedArea(r)>E*E).length,holes:rings.filter(r=>signedArea(r)<-E*E).length,crossings,nodes:nodes.length,arcs:arcs.size,boundary:boundary.length};
 }
 // Детерминированный поток коротких отрезков; плотность N / (2R)^2.
 function generate(n=500000,R=2000,seed=2026){const data=new Float64Array(n*4);let x=seed>>>0;const rand=()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};for(let i=0;i<n;i++){const k=i*4,a=(rand()*2-1)*R,b=(rand()*2-1)*R,angle=rand()*Math.PI*2,L=8+rand()*20;data[k]=a;data[k+1]=b;data[k+2]=a+Math.cos(angle)*L;data[k+3]=b+Math.sin(angle)*L;}return data;}
 class Quadtree{
  constructor(data,R,maxDepth=8,capacity=48){this.data=data;this.maxDepth=maxDepth;this.capacity=capacity;this.count=data.length/4;this.bounds=new Float64Array(data.length);this.locations=new Array(this.count);this.slots=new Int32Array(this.count);this.nodes=0;this.depth=0;const ids=new Int32Array(this.count);for(let i=0;i<this.count;i++){const k=i*4;ids[i]=i;this.bounds[k]=Math.min(data[k],data[k+2]);this.bounds[k+1]=Math.min(data[k+1],data[k+3]);this.bounds[k+2]=Math.max(data[k],data[k+2]);this.bounds[k+3]=Math.max(data[k+1],data[k+3]);}let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let k=0;k<this.bounds.length;k+=4){x0=Math.min(x0,this.bounds[k]);y0=Math.min(y0,this.bounds[k+1]);x1=Math.max(x1,this.bounds[k+2]);y1=Math.max(y1,this.bounds[k+3]);}this.root=this.build(ids,[Math.min(-R-30,x0),Math.min(-R-30,y0),Math.max(R+30,x1),Math.max(R+30,y1)],0);this.register(this.root);}
  build(ids,b,d){this.nodes++;this.depth=Math.max(this.depth,d);if(d>=this.maxDepth||ids.length<=this.capacity)return {b,ids,children:[]};const mx=(b[0]+b[2])*.5,my=(b[1]+b[3])*.5,groups=[[],[],[],[]],own=[],bb=this.bounds;for(const i of ids){const k=i*4;const x=bb[k+2]<=mx?0:bb[k]>=mx?1:-1,y=bb[k+3]<=my?0:bb[k+1]>=my?1:-1;if(x<0||y<0)own.push(i);else groups[x+2*y].push(i);}const children=[];for(let j=0;j<4;j++)if(groups[j].length){const x=j%2,y=j>>1;children.push(this.build(Int32Array.from(groups[j]),[x?mx:b[0],y?my:b[1],x?b[2]:mx,y?b[3]:my],d+1));}return {b,ids:Int32Array.from(own),children};}
  register(n){n.ids=Array.from(n.ids);for(let j=0;j<n.ids.length;j++){this.locations[n.ids[j]]=n;this.slots[n.ids[j]]=j;}n.children.forEach(c=>this.register(c));}
  replace(i,x0,y0,x1,y1){const k=i*4,b=[Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)],root=this.root.b;if(b[0]<root[0]||b[1]<root[1]||b[2]>root[2]||b[3]>root[3])return false;const old=this.locations[i],slot=this.slots[i],last=old.ids.pop();if(slot<old.ids.length){old.ids[slot]=last;this.slots[last]=slot;}this.data.set([x0,y0,x1,y1],k);this.bounds.set(b,k);let n=this.root;while(n.children.length){const child=n.children.find(c=>b[0]>=c.b[0]&&b[1]>=c.b[1]&&b[2]<=c.b[2]&&b[3]<=c.b[3]);if(!child)break;n=child;}this.locations[i]=n;this.slots[i]=n.ids.length;n.ids.push(i);return true;}
  query(r,callback,stats={nodes:0,tested:0,candidates:0}){const bb=this.bounds;const visit=n=>{stats.nodes++;if(boxMask(...n.b,r))return;for(const i of n.ids){stats.tested++;const k=i*4;if(!boxMask(bb[k],bb[k+1],bb[k+2],bb[k+3],r)){stats.candidates++;callback(i,k);}}for(const ch of n.children)visit(ch);};visit(this.root);return stats;}
 }
 function scan(data,r,fn=liang){const out=new Float64Array(4);let visible=0;for(let k=0;k<data.length;k+=4)if(fn(data[k],data[k+1],data[k+2],data[k+3],r,out))visible++;return visible;}
 function queryClip(tree,r,fn=liang,emit=null){const data=tree.data,out=new Float64Array(4);let visible=0;const stats=tree.query(r,(i,k)=>{if(fn(data[k],data[k+1],data[k+2],data[k+3],r,out)){visible++;if(emit)emit(out,i);}});return {...stats,visible};}
 return {EPS,code,boxMask,counters,liang,cohen,inside,signedArea,weilerAtherton,generate,Quadtree,queryClip,scan};
})();
if(typeof module!=='undefined')module.exports=Advanced;
