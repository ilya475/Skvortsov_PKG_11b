/* Run: node tests/check.js, from any working directory. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const context=vm.createContext({console});
for(const name of ['math3d','geometry','renderer'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8'),context);
vm.runInContext(`
const assert=(v,msg)=>{if(!v)throw Error(msg)};
const near=(a,b,tol=1e-8)=>Math.abs(a-b)<tol;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
let minV=Infinity,maxV=0,combinations=new Set();
for(let seed=-500;seed<500;seed++)for(const layers of [1,4,16]){
  const m=Geometry3D.create(seed,layers),d=Geometry3D.diagnostics(m,m.vertices),p=m.p;
  assert(p.N>=5&&p.N<=8&&p.M>=3&&p.M<=6,'seed range');
  assert(p.Rin>=55&&p.Rin<=75&&p.rhole<.6*p.Rin&&p.H>=40&&p.H<=80&&p.twist>=15&&p.twist<=45&&p.taper>=.75&&p.taper<=.95,'parameter range');
  assert(Math.hypot(p.dx,p.dy)+p.rhole<p.Rin*Math.cos(Math.PI/(2*p.N)),'hole inside');
  assert(d.euler===0&&d.badEdges===0&&d.degenerate===0&&d.signedVolume>0,'topology/CCW');
  assert(d.V===2*m.K*(layers+1)&&d.E===6*m.K*(layers+1)&&d.F===4*m.K*(layers+1),'counts');
  assert(new Set(m.vertices.map(v=>v.map(x=>x.toFixed(8)).join(','))).size===d.V,'unique vertices');
  const adj=Array.from({length:d.V},()=>[]);for(const [a,b] of m.edges){adj[a].push(b);adj[b].push(a);}
  const reached=new Set([0]),todo=[0];while(todo.length){for(const i of adj[todo.pop()])if(!reached.has(i)){reached.add(i);todo.push(i);}}
  assert(reached.size===d.V,'connected mesh');
  const capArea=m.triangles.reduce((s,[a,b,c],i)=>m.kinds[i]==='cap'&&m.vertices[a][2]===0?s+Math3D.lengthVec3(Math3D.crossVec3(Math3D.subVec3(m.vertices[b],m.vertices[a]),Math3D.subVec3(m.vertices[c],m.vertices[a])))/2:s,0);
  const expected=p.N*p.Rout*p.Rin*Math.sin(Math.PI/p.N)-p.M*p.rhole**2*Math.sin(2*Math.PI/p.M)/2;
  assert(near(capArea,expected,1e-5),'cap area');
  combinations.add(p.N+','+p.M);minV=Math.min(minV,d.V);maxV=Math.max(maxV,d.V);
}
const m=Geometry3D.create(2616,4),d=Geometry3D.diagnostics(m,m.vertices);
assert(JSON.stringify(m)===JSON.stringify(Geometry3D.create(2616,4)),'repeatability');
const P1=[25,-15,0],P2=[25,-15,100],R=Math3D.rotationAroundAxis(P1,Math3D.subVec3(P2,P1),90);
assert(distance(Math3D.transformPoint(R,[...P1,1]),[...P1,1])<1e-8,'P1 fixed');
assert(distance(Math3D.transformPoint(R,[...P2,1]),[...P2,1])<1e-8,'P2 fixed');
assert(distance(Math3D.transformPoint(R,[35,-15,0,1]),[25,-5,0,1])<1e-8,'90 deg axis rotation');
assert(JSON.stringify(Math3D.rotationAroundAxis(P1,[0,0,0],90))===JSON.stringify(Math3D.identity()),'degenerate axis');
const S=Math3D.scaling(-1,1,1),T=Math3D.translation(30,0,0),mirror=Geometry3D.diagnostics(m,Math3D.transformVertices(S,m.vertices));
assert(Math3D.linearDet3x3(S)===-1&&near(d.area,mirror.area,1e-6)&&near(d.volume,mirror.volume,1e-6)&&mirror.signedVolume<0,'reflection');
const trans=Geometry3D.diagnostics(m,Math3D.transformVertices(T,m.vertices));assert(near(trans.center[0],d.center[0]+30)&&near(trans.area,d.area,1e-6),'translation');
const v=[10,0,0,1],S2=Math3D.scaling(2,1,1);assert(Math3D.transformPoint(Math3D.multiply(T,S2),v)[0]===50&&Math3D.transformPoint(Math3D.multiply(S2,T),v)[0]===80,'noncommutativity');
const vp=Math3D.multiply(Math3D.perspective(45,1,1,100),Math3D.lookAt([0,0,10],[0,0,0],[0,1,0]));
const projected=Math3D.projectClipToScreen(Math3D.transformHomogeneous(vp,[0,0,0,1]),200,200);assert(near(projected.x,100)&&near(projected.y,100)&&projected.z>0&&projected.z<1,'perspective');
// Two overlapping triangles: the nearest color wins, independent of order.
function depthTest(reverse){const w=16,h=16,data=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h);depth.fill(Infinity);for(const z of reverse?[.2,.8]:[.8,.2])Renderer3D.raster(data,depth,w,h,{x:2,y:2,z},{x:13,y:2,z},{x:2,y:13,z},z===.2?[10,220,30]:[200,10,10]);return data[(4*w+4)*4+1];}
assert(depthTest(false)===220&&depthTest(true)===220,'Z-buffer');
assert(Renderer3D.clipPolygon([[-2,0,0,1],[0,-.5,0,1],[0,.5,0,1]]).length===4,'clip polygon');
console.log('PASS: 3000 meshes, '+combinations.size+' N/M combinations, V range '+minV+'..'+maxV+'; matrix, reflection, depth and clipping tests.');
for(const seed of [0,42,2616,-17,2026]){const m=Geometry3D.create(seed,4),d=Geometry3D.diagnostics(m,m.vertices);console.log(JSON.stringify({seed,p:m.p,K:m.K,V:d.V,E:d.E,F:d.F,euler:d.euler,area:d.area,center:d.center,volume:d.volume}));}
`,context);
