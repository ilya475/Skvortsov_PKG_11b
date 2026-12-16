'use strict';
const assert=require('node:assert/strict'),A=require('./src/advanced'),G=require('./src/algorithms');
const E=A.EPS,r=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]],out=new Float64Array(4);let groups=0;function test(name,f){f();groups++;console.log('OK '+groups+'. '+name);}
function equal(a,b){assert.equal(a.length,b.length);a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<=E*4,`${x} != ${b[i]}`));}
const win=[-4,-3,4,3];function lineTest(s,want){for(const fn of [A.liang,A.cohen]){const yes=fn(...s,win,out);assert.equal(yes,want!==null);if(yes)equal(Array.from(out),want);}}
test('Отрезок на границе окна',()=>lineTest([-6,3,6,3],[-4,3,4,3]));
test('Нулевая длина в вершине окна',()=>lineTest([4,-3,4,-3],[4,-3,4,-3]));
test('Отрезок касается вершины',()=>lineTest([-6,1,-2,5],[-4,3,-4,3]));
test('Параллельный отрезок снаружи',()=>lineTest([-7,4,7,4],null));
test('Точка снаружи',()=>lineTest([5,5,5,5],null));
test('Допуск epsilon около границы',()=>lineTest([-3,3+E*.5,3,3+E*.5],[-3,3,3,3]));
test('Горизонталь и вертикаль',()=>{lineTest([-6,0,6,0],[-4,0,4,0]);lineTest([0,-6,0,6],[0,-3,0,3]);});
test('AABB битовые маски',()=>{assert.equal(A.boxMask(-9,-1,-8,1,win),1);assert.equal(A.boxMask(5,4,7,8,win),10);assert.equal(A.boxMask(-8,3,8,4,win),0);});
const sample=[[-7,-1,7,2],[-2,-1,2,1],[-7,4,6,4],[-6,3,6,3],[0,-6,0,6],[-6,1,-4,3],[4,-3,4,-3],[6,-2,6,-2],[5,-5,-5,5],[-6,1,-2,5],[4,3,7,6]];let operations={};
test('Счётчики умножений/делений',()=>{for(const name of ['liang','cohen']){const stat=A.counters();for(const s of sample)A[name](...s,win,out,stat);assert.ok(stat.mul>0&&stat.div>0);operations[name]=stat;}console.log('Операции на 11 отрезках:',JSON.stringify(operations));});
test('100000 случайных отрезков: согласие двух методов и исходной реализации',()=>{const data=A.generate(100000,15,112),v=new Float64Array(4);for(let k=0;k<data.length;k+=4){const s=Array.from(data.slice(k,k+4)),l=A.liang(...s,win,out),c=A.cohen(...s,win,v),old=G.liangBarsky(s.slice(0,2),s.slice(2),win);assert.equal(l,c);assert.equal(l,old.visible);if(l){equal(out,v);equal(out,[...old.a,...old.b]);}}});
function polygonTest(a,b,area,components,holes,contacts=0,points=0){const p=A.weilerAtherton(a,b);assert.ok(Math.abs(p.area-area)<E*10,`area ${p.area} wanted ${area}`);assert.equal(p.components,components);assert.equal(p.holes,holes);assert.equal(p.contacts.length,contacts);assert.equal(p.points.length,points);assert.equal(p.chains.length,0);return p;}
test('Вогнутый контур распадается на две части',()=>polygonTest([[[-5,-4],[5,-4],[5,4],[2,4],[2,-1],[-2,-1],[-2,4],[-5,4]]],[r(-6,0,6,3)],18,2,0));
test('Внутренняя дыра сохраняется',()=>polygonTest([r(-5,-5,5,5),r(-2,-2,2,2)],[r(-4,-4,4,4)],48,1,1));
test('Самопересечение: две доли по правилу even–odd',()=>polygonTest([[[-4,-3],[4,3],[-4,3],[4,-3]]],[r(-5,-5,5,5)],24,2,0));
test('Рёбра многоугольника проходят через вершины отсекателя',()=>polygonTest([[[-8,0],[0,-6],[8,0],[0,6]]],[r(-4,-3,4,3)],48,1,0));
test('Дыра отсекателя',()=>polygonTest([r(-6,-5,6,5)],[r(-4,-4,4,4),r(-2,-2,2,2)],48,1,1));
test('Касание по ребру',()=>polygonTest([r(0,0,3,3)],[r(3,0,6,3)],0,0,0,1));
test('Касание по вершине',()=>polygonTest([r(0,0,3,3)],[r(3,3,6,6)],0,0,0,0,1));
test('Совпадающие контуры',()=>polygonTest([r(0,0,3,3)],[r(0,0,3,3).reverse()],9,1,0));
test('Пустое пересечение',()=>polygonTest([r(0,0,3,3)],[r(4,4,7,7)],0,0,0));
test('Вложенная область',()=>polygonTest([r(-5,-5,5,5)],[r(-2,-2,2,2)],16,1,0));
test('Две дыры и обратное направление обхода',()=>polygonTest([r(-5,-5,5,5).reverse(),r(-4,-2,-1,2),r(1,-2,4,2)],[r(-5,-5,5,5)],76,1,2));
test('Quadtree: все 500000 отрезков, запросы равны линейному перебору',()=>{const data=A.generate(500000,2000),tr=new A.Quadtree(data,2000,8);for(let i=0;i<16;i++){const x=1500*Math.cos(i),y=1500*Math.sin(i),rect=[x-50,y-40,x+50,y+40];const result=A.queryClip(tr,rect);assert.equal(result.visible,A.scan(data,rect));assert.ok(result.candidates<=result.tested&&result.tested<=tr.count);}});
test('Динамический поток: 4096 замен без потерь и дублирования',()=>{const data=A.generate(500000,2000),tr=new A.Quadtree(data,2000,8),next=A.generate(4096,2000,97);for(let i=0;i<4096;i++)assert.ok(tr.replace((i*1217)%500000,...next.slice(i*4,i*4+4)));const ids=new Set();tr.query([-2100,-2100,2100,2100],i=>{assert.ok(!ids.has(i));ids.add(i);});assert.equal(ids.size,500000);for(let i=0;i<12;i++){const x=1500*Math.cos(i),y=1500*Math.sin(i),rect=[x-50,y-40,x+50,y+40];assert.equal(A.queryClip(tr,rect).visible,A.scan(data,rect));}});
console.log('Пройдено '+groups+'/'+groups+' групп расширенных тестов.');
