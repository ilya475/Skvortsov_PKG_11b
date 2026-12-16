const fs = require('fs'), vm = require('vm'), assert = require('assert');
vm.runInThisContext(fs.readFileSync(require('path').join(__dirname, 'algorithms.js'),'utf8'));
const rgba = a => new Uint8ClampedArray(a.flatMap(v=>[v,v,v,255]));
const gray = a => Array.from(a).filter((_,i)=>i%4===0);
const defaults = {size:3, shape:'square', edge:'clamp', offset:30, gamma:0.6};
const run=(a,w,h,method,extra={})=>gray(processImage(rgba(a),w,h,{...defaults,method,...extra}));
assert.deepEqual(run([80,120,160],3,1,'contrast'),[0,128,255]);
assert.deepEqual(run([100,100],2,1,'contrast'),[100,100]);
assert.deepEqual(run([0,245],2,1,'brightness'),[30,255]);
assert.deepEqual(run([0,50,255],3,1,'invert'),[255,205,0]);
assert.deepEqual(run([0,64,255],3,1,'gamma',{gamma:2}),[0,16,255]);
const a=[0,0,0,0,255,0,0,0,0];
assert.deepEqual(run(a,3,3,'erode'),Array(9).fill(0));
assert.deepEqual(run(a,3,3,'dilate'),Array(9).fill(255));
assert.deepEqual(run(a,3,3,'open'),Array(9).fill(0));
assert.deepEqual(run(a,3,3,'close'),Array(9).fill(255));
assert.deepEqual(run(a,3,3,'tophat'),a);
assert.deepEqual(run(a,3,3,'gradient'),Array(9).fill(255));
const b=Array(49).fill(255);b[24]=0; const expected=Array(49).fill(0);expected[24]=255;assert.deepEqual(run(b,7,7,'blackhat'),expected);
assert.deepEqual(run(a,3,3,'dilate',{shape:'cross'}),[0,255,0,255,255,255,0,255,0]);
// Compare optimized square morphology to direct 2D reference, including borders and tiny images.
function ref(a,w,h,size,edge,shape,useMax) {
 const r=(size-1)/2, out=[];
 function c(v,L){if(L===1)return 0;if(edge==='clamp')return Math.max(0,Math.min(L-1,v));while(v<0||v>=L){if(v<0)v=-v;if(v>=L)v=2*L-2-v;}return v;}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let vals=[];for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(shape==='cross'&&dx&&dy)continue;if(shape==='disk'&&dx*dx+dy*dy>r*r)continue;vals.push(a[c(y+dy,h)*w+c(x+dx,w)]);}out.push(useMax?Math.max(...vals):Math.min(...vals));}return out;
}
for(const [w,h] of [[1,1],[2,3],[7,5]])for(const size of [3,5,11])for(const edge of ['clamp','reflect'])for(const shape of ['square','cross','disk'])for(const method of ['erode','dilate']){
 const a=Array.from({length:w*h},(_,i)=>(i*67+43)%256);
 assert.deepEqual(run(a,w,h,method,{size,edge,shape}),ref(a,w,h,size,edge,shape,method==='dilate'));
}
console.log('All point operations, morphological operations, and 108 border/shape reference comparisons passed.');
