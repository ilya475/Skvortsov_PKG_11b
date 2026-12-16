// All coordinates belong to one indexed mesh. No geometry library is used.
const Geometry3D = (() => {
    const TAU = 2 * Math.PI;
    const cross2 = (a,b) => a[0]*b[1] - a[1]*b[0];
    const sub2 = (a,b) => [a[0]-b[0], a[1]-b[1]];
    // Mulberry32: integer seed, repeatable unsigned 32-bit state.
    function random(seed) {
        let s = seed >>> 0;
        return () => {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = Math.imul(s ^ (s >>> 15), s | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function parameters(seed) {
        const rng = random(seed), range = (a,b) => a+(b-a)*rng();
        const N = Math.floor(range(5,9)), M = Math.floor(range(3,7));
        const Rout = 100, Rin = range(55,75), rhole = Rin*range(.27,.40);
        const offset = range(6,12), azimuth = range(0,TAU);
        return {seed, N, M, Rout, Rin, rhole, dx:offset*Math.cos(azimuth), dy:offset*Math.sin(azimuth),
            H:range(40,80), twist:range(15,45), taper:range(.75,.95), phase:range(0,TAU)};
    }
    function polar(r,a,c=[0,0]) { return [c[0]+r*Math.cos(a),c[1]+r*Math.sin(a)]; }
    // The hole center lies inside the kernel of the star: each ray intersects
    // each contour once. Collect the angular events of BOTH boundaries.
    function hit(poly,c,a) {
        const d = [Math.cos(a),Math.sin(a)];
        let best = Infinity;
        for(let i=0;i<poly.length;i++) {
            const q = sub2(poly[i],c), e = sub2(poly[(i+1)%poly.length],poly[i]);
            const den = cross2(d,e);
            if(Math.abs(den)<1e-12) continue;
            const t = cross2(q,e)/den, u = cross2(q,d)/den;
            if(t>0 && u>=-1e-9 && u<=1+1e-9) best=Math.min(best,t);
        }
        if(!Number.isFinite(best)) throw Error('Ray misses contour');
        return polar(best,a,c);
    }
    function create(seed=2616,layers=4) {
        if(!Number.isInteger(seed) || !Number.isInteger(layers) || layers<1 || layers>64) throw Error('Invalid mesh parameters');
        const p = parameters(seed), center=[p.dx,p.dy];
        const outer=Array.from({length:2*p.N},(_,i)=>polar(i%2?p.Rin:p.Rout,i*Math.PI/p.N));
        const hole=Array.from({length:p.M},(_,i)=>polar(p.rhole,p.phase+i*TAU/p.M,center));
        const sorted=[...outer,...hole].map(v=>(Math.atan2(v[1]-center[1],v[0]-center[0])+TAU)%TAU).sort((a,b)=>a-b);
        const angles=sorted.filter((a,i)=>!i || a-sorted[i-1]>1e-9);
        if(angles.length>1 && angles[0]+TAU-angles.at(-1)<1e-9) angles.pop();
        const outerRing=angles.map(a=>hit(outer,center,a)), innerRing=angles.map(a=>hit(hole,center,a));
        const K=angles.length, vertices=[], triangles=[], kinds=[];
        const index=(j,inner,i)=>j*2*K+(inner?K:0)+(i%K);
        const add=(a,b,c,kind)=>{triangles.push([a,b,c]);kinds.push(kind);};
        // Each axial section uses the same angular partition. Both caps and walls
        // reference exactly the same indices. Additional layers refine the twist.
        for(let j=0;j<=layers;j++) {
            const t=j/layers, k=1+(p.taper-1)*t, a=p.twist*Math.PI/180*t, co=Math.cos(a), si=Math.sin(a);
            for(const [x,y] of [...outerRing,...innerRing]) vertices.push([k*(x*co-y*si),k*(x*si+y*co),p.H*t,1]);
        }
        for(let i=0;i<K;i++) {
            const n=(i+1)%K;
            for(let j=0;j<layers;j++) {
                const a=index(j,false,i), b=index(j,false,n), c=index(j+1,false,n), d=index(j+1,false,i);
                add(a,b,c,'outer');add(a,c,d,'outer');
                const e=index(j,true,i), f=index(j,true,n), g=index(j+1,true,n), h=index(j+1,true,i);
                add(e,g,f,'hole');add(e,h,g,'hole');
            }
            for(const j of [0,layers]) {
                const a=index(j,false,i), b=index(j,false,n), c=index(j,true,n), d=index(j,true,i);
                if(j===0){add(a,c,b,'cap');add(a,d,c,'cap');}
                else {add(a,b,c,'cap');add(a,c,d,'cap');}
            }
        }
        const edgeMap=new Map();
        for(const [a,b,c] of triangles) for(const [u,v] of [[a,b],[b,c],[c,a]]) {
            const key=u<v?`${u},${v}`:`${v},${u}`;
            if(!edgeMap.has(key)) edgeMap.set(key,{edge:[Math.min(u,v),Math.max(u,v)],count:0,balance:0});
            const e=edgeMap.get(key); e.count++; e.balance+=u<v?1:-1;
        }
        const edges=[...edgeMap.values()].map(e=>e.edge);
        const badEdges=[...edgeMap.values()].filter(e=>e.count!==2 || e.balance!==0).length;
        return {p, layers, K, vertices, triangles, kinds, edges, badEdges};
    }
    function diagnostics(mesh,vertices) {
        const V=vertices.length,E=mesh.edges.length,F=mesh.triangles.length;
        const center=[0,0,0]; let area=0, volume6=0, degenerate=0;
        for(const v of vertices) for(let i=0;i<3;i++) center[i]+=v[i]/V;
        for(const [i,j,k] of mesh.triangles) {
            const a=vertices[i], b=vertices[j], c=vertices[k];
            const n=Math3D.crossVec3(Math3D.subVec3(b,a),Math3D.subVec3(c,a));
            const len=Math3D.lengthVec3(n); area+=len/2;
            if(len<1e-8) degenerate++;
            volume6+=Math3D.dotVec3(a,Math3D.crossVec3(b,c));
        }
        return {V,E,F,euler:V-E+F,center,area,volume:Math.abs(volume6)/6, signedVolume:volume6/6,degenerate,badEdges:mesh.badEdges};
    }
    return {create,parameters,diagnostics};
})();
