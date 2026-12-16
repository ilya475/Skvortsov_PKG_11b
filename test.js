'use strict';
const G=require('./src/algorithms.js'), assert=require('node:assert/strict'), fs=require('node:fs');
const r=[-4,-3,4,3], near=(a,b,e=1e-6)=>Math.abs(a-b)<=e, eqPoint=(a,b)=>a.every((x,i)=>near(x,b[i]));let count=0;const log=[];
function test(name,fn){fn();count++;log.push(`OK ${name}`);}
function seg(name,a,b,expected){test(name,()=>{const q=G.liangBarsky(a,b,r);assert.equal(q.visible,expected!==null);if(expected){assert(eqPoint(q.a,expected[0]));assert(eqPoint(q.b,expected[1]));}});}
seg('1. Пересечение двух границ',[-7,-1],[7,2],[[-4,-5/14],[4,19/14]]);
seg('2. Полностью внутри',[-2,-1],[2,1],[[-2,-1],[2,1]]);
seg('3. Параллельный снаружи',[-7,4],[6,4],null);
seg('4. На верхней границе',[-6,3],[6,3],[[-4,3],[4,3]]);
seg('5. Вертикальный', [0,-6],[0,6],[[0,-3],[0,3]]);
seg('6. Касание вершины',[-6,1],[-4,3],[[-4,3],[-4,3]]);
seg('7. Точка в вершине',[4,-3],[4,-3],[[4,-3],[4,-3]]);
seg('8. Точка снаружи',[6,-2],[6,-2],null);
seg('9. Обратное направление',[5,-5],[-5,5],[[3,-3],[-3,3]]);
seg('10. Точка внутри',[0,0],[0,0],[[0,0],[0,0]]);
seg('11. Вне слева',[-9,0],[-5,2],null);
seg('12. Диагональ через две вершины',[-8,-6],[8,6],[[-4,-3],[4,3]]);
seg('13. Почти параллельный снаружи',[-6,3.00001],[6,3.000010001],null);
seg('14. Почти на границе',[-6,3+1e-8],[6,3+1e-8],[[-4,3],[4,3]]);
const clip=G.rectPoly(r),diamond=[[-6,0],[0,-5],[6,0],[0,5]];
function poly(name,p,c,n,a){test(name,()=>{const res=G.sutherlandHodgman(p,c);assert.equal(res.vertices.length,n);assert(near(res.area,a));});}
poly('15. Ромб / прямоугольник',diamond,clip,8,656/15);
poly('16. Внутренний прямоугольник',[[-2,-1],[2,-1],[2,1],[-2,1]],clip,4,8);
poly('17. Внешний треугольник',[[5,-2],[8,-2],[7,2]],clip,0,0);
poly('18. Касание ребром',[[4,-2],[7,-2],[7,2],[4,2]],clip,2,0);
poly('19. Касание вершиной',[[4,3],[6,3],[4,5]],clip,1,0);
poly('20. Окно целиком внутри',[[ -8,-6],[8,-6],[8,6],[-8,6]],clip,4,48);
poly('21. Обратный обход',diamond.slice().reverse(),clip.slice().reverse(),8,656/15);
poly('22. Совпадающие контуры',clip,clip,4,48);
poly('23. Выпуклое непрямоугольное окно',[[ -8,-6],[8,-6],[8,6],[-8,6]],[[0,-3],[4,0],[0,3],[-4,0]],4,24);
test('24. Некорректные данные',()=>{assert.throws(()=>G.parseInput('1 0 0 1 1 4 0 -4 1'));assert.throws(()=>G.parseInput('1 0 0 NaN 1 -4 -3 4 3'));assert(!G.convex([[0,0],[3,0],[1,1],[3,3],[0,3]]));});
test('25. Чтение файла',()=>{const p=G.parseInput(fs.readFileSync(__dirname+'/example.txt','utf8'));assert.equal(p.segments.length,9);assert.equal(p.polygon.length,4);});
// Независимая проверка: пересечения отрезка со всеми сторонами + концы внутри.
function reference(a,b){const pts=[];if(G.insideRect(a,r))pts.push(0);if(G.insideRect(b,r))pts.push(1);for(let axis=0;axis<2;axis++){const d=b[axis]-a[axis];if(d===0)continue;for(const x of [r[axis],r[axis+2]]){const t=(x-a[axis])/d;if(t>=0&&t<=1&&G.insideRect(G.pointAt(a,b,t),r))pts.push(t);}}return pts.length?[Math.min(...pts),Math.max(...pts)]:null;}
let seed=2026;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;}
test('26. 10000 псевдослучайных отрезков: независимая проверка',()=>{for(let i=0;i<10000;i++){const a=[20*rnd()-10,20*rnd()-10],b=[20*rnd()-10,20*rnd()-10],ref=reference(a,b),q=G.liangBarsky(a,b,r);assert.equal(q.visible,ref!==null);if(ref){assert(near(q.enter,ref[0]));assert(near(q.leave,ref[1]));}}});
console.log(log.join('\n'));console.log(`Пройдено ${count}/${count} групп тестов.`);
