/* Геометрические алгоритмы. Все координаты — в декартовой системе. */
'use strict';
const Geometry = (() => {
  const EPS = 1e-7;
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
  const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
  const same = (a,b) => Math.hypot(...sub(a,b)) <= EPS;
  const pointAt = (a,b,t) => [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  const area2 = p => p.reduce((s,a,i)=>s+cross(a,p[(i+1)%p.length]),0);
  const area = p => Math.abs(area2(p))/2;
  const clean = p => { const q=[]; for(const v of p) if(!q.length||!same(v,q[q.length-1])) q.push(v.slice()); if(q.length>1&&same(q[0],q[q.length-1])) q.pop(); return q; };
  function convex(p) {
    if(p.length<3 || area(p)<=EPS || clean(p).length!==p.length) return false;
    // Все вершины должны находиться по одну сторону каждого ребра.
    const sign=Math.sign(area2(p));
    return p.every((a,i)=>{const e=sub(p[(i+1)%p.length],a), l=Math.hypot(...e); return l>EPS && p.every(v=>sign*cross(e,sub(v,a))/l>=-EPS);});
  }
  const rectPoly = r => [[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]];
  const insideRect = (p,r) => p[0]>=r[0]-EPS&&p[0]<=r[2]+EPS&&p[1]>=r[1]-EPS&&p[1]<=r[3]+EPS;
  /** Лианг–Барски: четыре линейных неравенства p*t <= q. */
  function liangBarsky(a,b,r) {
    const dx=b[0]-a[0], dy=b[1]-a[1];
    const p=[-dx,dx,-dy,dy], q=[a[0]-r[0],r[2]-a[0],a[1]-r[1],r[3]-a[1]];
    let enter=0,leave=1; const steps=[]; const names=['Левая','Правая','Нижняя','Верхняя'];
    for(let i=0;i<4;i++) {
      let t=null, action='';
      if(Math.abs(p[i])<=EPS) {
        if(q[i]<-EPS) {steps.push({name:names[i],p:p[i],q:q[i],t,enter,leave,action:'Параллельно, снаружи'});return {visible:false,steps,reason:'Параллельно границе вне окна'};}
        action='Параллельно, ограничений нет';
      } else {
        t=q[i]/p[i];
        if(p[i]<0){enter=Math.max(enter,t);action='Уточнение входа';}
        else {leave=Math.min(leave,t);action='Уточнение выхода';}
      }
      steps.push({name:names[i],p:p[i],q:q[i],t,enter,leave,action});
      // Погрешность интервала переводим в координатные единицы.
      if(enter-leave>EPS/Math.max(1,Math.abs(dx),Math.abs(dy))) return {visible:false,steps,reason:'Пустой интервал параметра'};
    }
    if(enter>leave) enter=leave=Math.max(0,Math.min(1,(enter+leave)/2));
    const snap = v => [Math.max(r[0],Math.min(r[2],v[0])),Math.max(r[1],Math.min(r[3],v[1]))];
    const start=snap(pointAt(a,b,enter)),end=snap(pointAt(a,b,leave));
    return {visible:true,a:start,b:end,enter,leave,steps,kind:same(start,end)?'Точка':Math.abs(enter)<=EPS&&Math.abs(1-leave)<=EPS?'Целиком':'Часть'};
  }
  /** Сазерленд–Ходжман: последовательное отсечение выпуклым окном. */
  function sutherlandHodgman(subject,clipper) {
    if(!convex(clipper)) throw Error('Отсекатель должен быть выпуклым, с ненулевой площадью.');
    const clip=area2(clipper)>0?clipper.slice():clipper.slice().reverse();
    let out=clean(subject),steps=[{edge:null,vertices:out,cases:[],name:'Исходный контур'}];
    for(let i=0;i<clip.length;i++) {
      const a=clip[i],b=clip[(i+1)%clip.length],e=sub(b,a),length=Math.hypot(...e);
      // Нормированное ориентированное расстояние до прямой ребра.
      const dist=v=>{const d=cross(e,sub(v,a))/length;return Math.abs(d)<=EPS?0:d;};
      const input=out;out=[];const cases=[];
      for(let j=0;j<input.length;j++) {
        const s=input[(j+input.length-1)%input.length],p=input[j],ds=dist(s),dp=dist(p),sin=ds>=0,pin=dp>=0;
        const type=(sin?'В':'С')+'→'+(pin?'В':'С');
        if(sin!==pin) {const t=ds/(ds-dp);out.push(pointAt(s,p,t));}
        if(pin) out.push(p.slice());
        cases.push(type);
      }
      out=clean(out);steps.push({edge:[a,b],vertices:out,cases,name:`Ребро ${i+1}`});
    }
    return {vertices:out,steps,area:area(out)};
  }
  function parseInput(text) {
    const tokens=text.replace(/#.*$/gm,'').trim().split(/\s+/);let k=0;
    const num=()=>{const s=tokens[k++];if(s===undefined||s===''||!Number.isFinite(Number(s))||Math.abs(Number(s))>1e7)throw Error('Ожидалось конечное число с модулем до 10⁷.');return Number(s);};
    const count=(min,max)=>{let n=num();if(!Number.isInteger(n)||n<min||n>max)throw Error(`Число элементов должно быть целым от ${min} до ${max}.`);return n;};
    const n=count(0,10000), segments=Array.from({length:n},()=>[[num(),num()],[num(),num()]]),rect=[num(),num(),num(),num()];
    if(rect[2]-rect[0]<=EPS||rect[3]-rect[1]<=EPS)throw Error('Требуется xmin < xmax и ymin < ymax.');
    let polygon=null,clipper=null;
    if(k<tokens.length){const m=count(3,100);polygon=Array.from({length:m},()=>[num(),num()]);if(!convex(polygon))throw Error('Исходный многоугольник должен быть выпуклым.');}
    if(k<tokens.length){const m=count(3,100);clipper=Array.from({length:m},()=>[num(),num()]);if(!convex(clipper))throw Error('Отсекатель должен быть выпуклым.');}
    if(k!==tokens.length)throw Error('Лишние значения во входном файле.');
    return {segments,rect,polygon,clipper};
  }
  return {EPS,pointAt,area,area2,convex,rectPoly,insideRect,liangBarsky,sutherlandHodgman,parseInput};
})();
if(typeof module!=='undefined')module.exports=Geometry;
