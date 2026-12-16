// CPU triangle rasterizer: clip-space clipping, perspective divide and depth test.
const Renderer3D = (() => {
    const C={bg:'#101a1c',grid:'#263638',x:'#e58b78',y:'#75ce9b',z:'#85baf0',axis:'#efc477',text:'#a1b4b3',wire:'#c1d9d1'};
    const colors={outer:[78,173,155],cap:[114,197,178],hole:[206,159,94]};
    const planes=[v=>v[3]+v[0],v=>v[3]-v[0],v=>v[3]+v[1],v=>v[3]-v[1],v=>v[3]+v[2],v=>v[3]-v[2]];
    const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    function clipPolygon(poly) {
        for(const f of planes) {
            if(!poly.length) break;
            const result=[]; let a=poly.at(-1), da=f(a);
            for(const b of poly) {
                const db=f(b);
                if((da>=0)!==(db>=0)) result.push(lerp(a,b,da/(da-db)));
                if(db>=0) result.push(b);
                a=b; da=db;
            }
            poly=result;
        }
        return poly;
    }
    function clipLine(a,b) {
        for(const f of planes) {
            const da=f(a),db=f(b);
            if(da<0&&db<0)return null;
            if(da<0)a=lerp(a,b,da/(da-db));
            else if(db<0)b=lerp(a,b,da/(da-db));
        }
        return [a,b];
    }
    function bounds(vertices) {
        const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
        for(const v of vertices)for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i]);}
        const center=min.map((v,i)=>(v+max[i])/2);
        return {min,max,center,radius:Math.max(1,Math.hypot(...max.map((v,i)=>(v-min[i])/2)))};
    }
    function setup(canvas) {
        // One buffer sample per CSS pixel; the CPU workload stays predictable on HiDPI.
        const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.fillStyle=C.bg;ctx.fillRect(0,0,w,h);
        ctx.font='11px system-ui';ctx.lineWidth=1;return {ctx,w,h};
    }
    const toClip=(vp,p)=>Math3D.transformHomogeneous(vp,p);
    const screen=(p,w,h)=>Math3D.projectClipToScreen(p,w,h);
    function line(ctx,w,h,vp,a,b,color,width=1,dash=false) {
        const clip=clipLine(toClip(vp,a),toClip(vp,b));if(!clip)return;
        const p=screen(clip[0],w,h),q=screen(clip[1],w,h);if(!p||!q)return;
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash?[7,5]:[]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([]);
    }
    function label(ctx,w,h,vp,p,text,color) {
        const clip=toClip(vp,p);if(planes.some(f=>f(clip)<0))return;
        const q=screen(clip,w,h);if(!q)return;
        ctx.fillStyle=color;ctx.fillText(text,Math.min(w-22,q.x+5),Math.max(12,Math.min(h-5,q.y-5)));
    }
    function point(ctx,w,h,vp,p,color,r=2) {
        const clip=toClip(vp,p);if(planes.some(f=>f(clip)<0))return;
        const q=screen(clip,w,h);if(!q)return;ctx.fillStyle=color;ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.fill();
    }
    function raster(data,depth,w,h,a,b,c,rgb) {
        if(!a||!b||!c)return 0;
        const minX=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),maxX=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
        const minY=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),maxY=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
        const denom=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
        if(Math.abs(denom)<1e-10)return 0;
        const dx0=(b.y-c.y)/denom,dx1=(c.y-a.y)/denom;
        let writes=0;
        for(let y=minY;y<=maxY;y++){
            let u=((b.y-c.y)*(minX+.5-c.x)+(c.x-b.x)*(y+.5-c.y))/denom;
            let v=((c.y-a.y)*(minX+.5-c.x)+(a.x-c.x)*(y+.5-c.y))/denom;
            for(let x=minX;x<=maxX;x++,u+=dx0,v+=dx1){
                const t=1-u-v;if(u< -1e-8||v< -1e-8||t< -1e-8)continue;
                const z=u*a.z+v*b.z+t*c.z, i=y*w+x;
                if(z<0||z>1||z>=depth[i])continue;
                depth[i]=z;const p=i*4;data[p]=rgb[0];data[p+1]=rgb[1];data[p+2]=rgb[2];data[p+3]=255;writes++;
            }
        }
        return writes;
    }
    function solid(ctx,w,h,vp,vertices,mesh,M,viewDirection,light,opts) {
        const image=ctx.getImageData(0,0,w,h),depth=new Float32Array(w*h);depth.fill(Infinity);
        const projected=vertices.map(v=>toClip(vp,v));
        const mirrored=Math3D.linearDet3x3(M)<0;
        let visible=0,writes=0;
        for(let i=0;i<mesh.triangles.length;i++){
            const [a,b,c]=mesh.triangles[i],p=vertices[a],q=vertices[b],r=vertices[c];
            let n=Math3D.crossVec3(Math3D.subVec3(q,p),Math3D.subVec3(r,p));
            const len=Math3D.lengthVec3(n);if(len<1e-9)continue;
            n=n.map(x=>x/len*(mirrored?-1:1));
            const center=p.slice(0,3).map((x,k)=>(x+q[k]+r[k])/3);
            if(opts.culling&&Math3D.dotVec3(n,viewDirection(center))<=0)continue;
            const poly=clipPolygon([projected[a],projected[b],projected[c]]);if(poly.length<3)continue;
            const L=Math3D.normalizeVec3(Math3D.subVec3(light,center));
            const intensity=.32+.68*Math.max(0,Math3D.dotVec3(n,L));
            const rgb=colors[mesh.kinds[i]].map(x=>Math.round(x*intensity));
            const sp=poly.map(v=>screen(v,w,h));visible++;
            for(let j=1;j<sp.length-1;j++)writes+=raster(image.data,depth,w,h,sp[0],sp[j],sp[j+1],rgb);
        }
        ctx.putImageData(image,0,0);return {visible,writes};
    }
    function meshView(ctx,w,h,vp,vertices,mesh,M,viewDirection,light,opts) {
        let stats={visible:0,writes:0};
        if(opts.solid)stats=solid(ctx,w,h,vp,vertices,mesh,M,viewDirection,light,opts);
        else for(const [a,b] of mesh.edges)line(ctx,w,h,vp,vertices[a],vertices[b],C.wire,.7);
        if(opts.points)for(const v of vertices)point(ctx,w,h,vp,v,'#e4b577',1.6);
        return stats;
    }
    function dashedAxis(ctx,w,h,vp,state,extent) {
        if(!state.options.axis)return;
        const {p1,p2,translate}=state.transform;
        const u=Math3D.normalizeVec3(Math3D.subVec3(p2,p1));if(Math3D.lengthVec3(u)<1e-9)return;
        // The final translation also moves the geometric axis used by R_a.
        const a=p1.map((x,i)=>x+translate[i]),b=p2.map((x,i)=>x+translate[i]);
        const middle=a.map((x,i)=>(x+b[i])/2),len=Math.max(extent,Math3D.lengthVec3(Math3D.subVec3(b,a))/2);
        line(ctx,w,h,vp,middle.map((x,i)=>x-u[i]*len),middle.map((x,i)=>x+u[i]*len),C.axis,1.6,true);
        for(const [p,name] of [[a,'P₁'],[b,'P₂']]){point(ctx,w,h,vp,p,C.axis,3);label(ctx,w,h,vp,p,name,C.axis);}
    }
    function niceStep(x){const p=10**Math.floor(Math.log10(Math.max(x,1e-8))),n=x/p;return (n<=1?1:n<=2?2:n<=5?5:10)*p;}
    function perspective(canvas,vertices,mesh,M,state) {
        const {ctx,w,h}=setup(canvas),b=bounds(vertices),{yaw,pitch,zoom}=state.camera;
        const fov=45,aspect=w/h,rad=fov*Math.PI/360;
        const distance=Math.max(1,b.radius/Math.sin(Math.atan(Math.tan(rad)*Math.min(1,aspect))))*zoom;
        const eye=b.center.map((x,i)=>x+distance*[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)][i]);
        const near=Math.max(.05,b.radius*.003),far=distance+b.radius*12+1000;
        const vp=Math3D.multiply(Math3D.perspective(fov,aspect,near,far),Math3D.lookAt(eye,b.center,[0,1,0]));
        const step=niceStep(b.radius/4),extent=step*8;
        if(state.options.grid){
            const gx=Math.round(b.center[0]/step)*step,gz=Math.round(b.center[2]/step)*step;
            for(let i=-8;i<=8;i++){line(ctx,w,h,vp,[gx+i*step,0,gz-extent],[gx+i*step,0,gz+extent],C.grid);line(ctx,w,h,vp,[gx-extent,0,gz+i*step],[gx+extent,0,gz+i*step],C.grid);}
        }
        if(state.options.axes)for(let i=0;i<3;i++){
            const a=[0,0,0],z=[0,0,0];a[i]=-extent;z[i]=extent;const k=['x','y','z'][i];
            line(ctx,w,h,vp,a,z,C[k],1.2);label(ctx,w,h,vp,z,k.toUpperCase(),C[k]);
        }
        const stats=meshView(ctx,w,h,vp,vertices,mesh,M,center=>Math3D.subVec3(eye,center),state.light,state.options);
        dashedAxis(ctx,w,h,vp,state,b.radius*1.6);
        ctx.fillStyle=C.text;ctx.fillText(`FOV 45°  ·  шаг сетки ${step}`,12,17);
        return stats;
    }
    function orthographic(canvas,vertices,mesh,M,state,name) {
        const {ctx,w,h}=setup(canvas),b=bounds(vertices);
        const axes={oxy:[0,1,2],oxz:[0,2,1],oyz:[1,2,0]}[name], [i,j,k]=axes;
        // The horizontal and vertical basis match the two named coordinate axes.
        // A right-handed camera looks from their cross product (sign on k).
        const sign=name==='oxz'?-1:1,center=[...b.center];
        const umin=Math.min(0,b.min[i]),umax=Math.max(0,b.max[i]),vmin=Math.min(0,b.min[j]),vmax=Math.max(0,b.max[j]);
        center[i]=(umin+umax)/2;center[j]=(vmin+vmax)/2;
        const ppu=Math.min((w-34)/Math.max(10,umax-umin),(h-34)/Math.max(10,vmax-vmin));
        const scale=Math.max(.001,ppu),halfW=w/(2*scale),halfH=h/(2*scale);
        const d=Math.max(10,b.radius*2), vp=Array.from({length:4},()=>[0,0,0,0]);
        vp[0][i]=1/halfW;vp[0][3]=-center[i]/halfW;
        vp[1][j]=1/halfH;vp[1][3]=-center[j]/halfH;
        vp[2][k]=-sign/d;vp[2][3]=sign*center[k]/d;vp[3][3]=1;
        const make=(u,v)=>{const p=[...center];p[i]=u;p[j]=v;return p;};
        const step=niceStep(Math.max(halfW,halfH)/4),loU=center[i]-halfW,hiU=center[i]+halfW,loV=center[j]-halfH,hiV=center[j]+halfH;
        if(state.options.grid){
            for(let u=Math.ceil(loU/step)*step;u<=hiU;u+=step)line(ctx,w,h,vp,make(u,loV),make(u,hiV),C.grid);
            for(let v=Math.ceil(loV/step)*step;v<=hiV;v+=step)line(ctx,w,h,vp,make(loU,v),make(hiU,v),C.grid);
        }
        const ni=['x','y','z'][i],nj=['x','y','z'][j];
        if(state.options.axes){line(ctx,w,h,vp,make(loU,0),make(hiU,0),C[ni],1.2);line(ctx,w,h,vp,make(0,loV),make(0,hiV),C[nj],1.2);}
        const dir=[0,0,0];dir[k]=sign;
        meshView(ctx,w,h,vp,vertices,mesh,M,()=>dir,state.light,state.options);
        dashedAxis(ctx,w,h,vp,state,b.radius*1.6);
        if(state.options.axes){label(ctx,w,h,vp,make(hiU-12/scale,0),ni.toUpperCase(),C[ni]);label(ctx,w,h,vp,make(0,hiV-14/scale),nj.toUpperCase(),C[nj]);}
        ctx.fillStyle=C.text;ctx.fillText(`Сетка: ${step} ед.`,8,h-8);
        // Actual ruler for the grid step, independent of the grid toggle.
        const ruler=Math.min(w-18,step*scale);ctx.strokeStyle=C.text;ctx.beginPath();ctx.moveTo(w-9-ruler,h-12);ctx.lineTo(w-9,h-12);ctx.moveTo(w-9-ruler,h-15);ctx.lineTo(w-9-ruler,h-9);ctx.moveTo(w-9,h-15);ctx.lineTo(w-9,h-9);ctx.stroke();
    }
    return {perspective,orthographic,raster,clipPolygon,clipLine};
})();
