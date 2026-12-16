(() => {
    const $=id=>document.getElementById(id),fmt=(n,d=2)=>(Math.abs(n)<.5*10**-d?0:n).toFixed(d);
    const defaultTransform=()=>({scale:[1,1,1],translate:[0,0,0],euler:[0,0,0],p1:[25,-15,0],p2:[25,-15,100],angle:0});
    const defaultCamera=()=>({yaw:.56,pitch:-.43,zoom:1.03});
    const state={transform:defaultTransform(),camera:defaultCamera(),light:[180,-240,300],options:{solid:true,culling:true,axes:true,grid:true,axis:true,points:false}};
    let mesh=Geometry3D.create(2616,4),pending=false;
    const bindings=[];
    function slider(parent,id,label,min,max,step,initial,write){
        const row=document.createElement('div');row.className='slider-row';
        row.innerHTML=`<label for="${id}">${label}</label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${initial}"><input id="${id}-num" aria-label="${label}" type="number" min="${min}" max="${max}" step="${step}" value="${initial}">`;
        parent.append(row);const r=$(id),n=$(id+'-num');
        function sync(v){if(!Number.isFinite(v))return;v=Math.max(min,Math.min(max,v));r.value=v;n.value=v;write(v);schedule();}
        r.addEventListener('input',()=>sync(r.valueAsNumber));n.addEventListener('change',()=>sync(n.valueAsNumber));n.addEventListener('input',()=>{const v=n.valueAsNumber;if(Number.isFinite(v)&&v>=min&&v<=max){r.value=v;write(v);schedule();}});
        bindings.push(()=>{r.value=initial;n.value=initial;});
    }
    const fields=$('transform-fields');
    for(const [key,title,prefix,limits,initial] of [['scale','Масштабирование','S',[-2.5,2.5,.05],1],['translate','Перенос','T',[-200,200,1],0],['euler','Повороты вокруг Ox, Oy, Oz','R',[-180,180,1],0]]){
        const h=document.createElement('h3');h.textContent=title;fields.append(h);
        ['x','y','z'].forEach((axis,i)=>slider(fields,`${key}-${axis}`,prefix+axis,...limits,initial,v=>state.transform[key][i]=v));
    }
    slider($('axis-angle'),'angle','θ°',-180,180,1,0,v=>state.transform.angle=v);
    for(const [key,ids] of [['p1',['p1x','p1y','p1z']],['p2',['p2x','p2y','p2z']]])ids.forEach((id,i)=>$(id).addEventListener('input',()=>{const v=$(id).valueAsNumber;if(Number.isFinite(v)){state.transform[key][i]=v;schedule();}}));
    ['lx','ly','lz'].forEach((id,i)=>$(id).addEventListener('input',()=>{const v=$(id).valueAsNumber;if(Number.isFinite(v)){state.light[i]=v;schedule();}}));
    document.querySelectorAll('[data-axis]').forEach(btn=>btn.addEventListener('click',()=>{
        const dir=btn.dataset.axis.split(',').map(Number);state.transform.p2=state.transform.p1.map((v,i)=>v+dir[i]*100);
        ['p2x','p2y','p2z'].forEach((id,i)=>$(id).value=state.transform.p2[i]);schedule();
    }));
    for(const [id,key] of [['solid','solid'],['culling','culling'],['axes','axes'],['grid','grid'],['rotation-axis','axis'],['points','points']])$(id).addEventListener('change',()=>{state.options[key]=$(id).checked;schedule();});
    function generate(){
        let seed=$('seed').valueAsNumber;if(!Number.isSafeInteger(seed)){alert('Введите целое число Seed в безопасном диапазоне JavaScript.');return;}
        mesh=Geometry3D.create(seed,Number($('layers').value));schedule();
    }
    $('generate').addEventListener('click',generate);$('seed').addEventListener('keydown',e=>{if(e.key==='Enter')generate();});$('layers').addEventListener('change',generate);
    $('reset').addEventListener('click',()=>{state.transform=defaultTransform();bindings.forEach(f=>f());for(const key of ['p1','p2'])['x','y','z'].forEach((axis,i)=>$(key+axis).value=state.transform[key][i]);schedule();});
    $('camera-reset').addEventListener('click',()=>{state.camera=defaultCamera();schedule();});
    const canvas=$('view3d');let drag=null;
    canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{if(!drag)return;state.camera.yaw-=(e.clientX-drag[0])*.008;state.camera.pitch=Math.max(-1.53,Math.min(1.53,state.camera.pitch+(e.clientY-drag[1])*.008));drag=[e.clientX,e.clientY];schedule();});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
    canvas.addEventListener('wheel',e=>{e.preventDefault();state.camera.zoom=Math.max(.30,Math.min(4,state.camera.zoom*Math.exp(e.deltaY*.0015)));schedule();},{passive:false});
    function orderExample(){
        const v=[10,0,0,1],S=Math3D.scaling(2,1,1),T=Math3D.translation(30,0,0);
        const a=Math3D.transformPoint(Math3D.multiply(T,S),v),b=Math3D.transformPoint(Math3D.multiply(S,T),v);
        $('order-check').innerHTML=`Проверка порядка: v = (10, 0, 0)<br>TSv = (${a.slice(0,3).join(', ')}), STv = (${b.slice(0,3).join(', ')})<br>TS ≠ ST`;
    }
    orderExample();
    function render(){
        const start=performance.now(),M=Math3D.composeTransform(state.transform),vertices=Math3D.transformVertices(M,mesh.vertices),diag=Geometry3D.diagnostics(mesh,vertices),p=mesh.p;
        $('parameters').innerHTML=[['N',p.N],['M',p.M],['Rout',p.Rout],['Rin',fmt(p.Rin)],['rhole',fmt(p.rhole)],['H',fmt(p.H)],['Δx',fmt(p.dx)],['Δy',fmt(p.dy)],['α',fmt(p.twist,1)+'°'],['k',fmt(p.taper,3)]].map(([k,v])=>`<div class="metric"><span>${k}</span><b>${v}</b></div>`).join('');
        const ok=diag.euler===0&&diag.badEdges===0;
        $('diagnostics').innerHTML=`<div class="counts">${['V','E','F'].map(k=>`<div><span>${k}</span><strong>${diag[k]}</strong></div>`).join('')}</div><div class="status ${ok?'':'fail'}"><span>V − E + F = ${diag.euler}</span><strong>${ok?'Замкнута ✓':'Ошибка'}</strong></div><div class="diag-line"><span>Рёбра с нарушением</span><b>${diag.badEdges}</b></div><div class="diag-line"><span>Центр вершин</span><b>(${diag.center.map(v=>fmt(v)).join('; ')})</b></div><div class="diag-line"><span>Площадь</span><b>${fmt(diag.area)} ед.²</b></div><div class="diag-line"><span>Объём</span><b>${fmt(diag.volume)} ед.³</b></div><div class="diag-line"><span>Вырожденные грани</span><b>${diag.degenerate}</b></div>`;
        $('matrix').innerHTML=M.map(row=>`<tr>${row.map(v=>`<td>${fmt(v,3)}</td>`).join('')}</tr>`).join('');
        const det=Math3D.linearDet3x3(M);$('det').textContent=`det M₃×₃ = ${fmt(det,3)} · ${det<0?'зеркальное отражение':Math.abs(det)<1e-9?'вырожденное преобразование':'обычная ориентация'}`;
        $('axis-warning').hidden=Math3D.lengthVec3(Math3D.subVec3(state.transform.p2,state.transform.p1))>=1e-9;
        const stats=Renderer3D.perspective(canvas,vertices,mesh,M,state);
        for(const name of ['oxy','oxz','oyz'])Renderer3D.orthographic($(name),vertices,mesh,M,state,name);
        $('render-info').textContent=state.options.solid?`Z-буфер · ${stats.visible} видимых треугольников`:'Каркасный режим';
        $('frame-time').textContent=`${fmt(performance.now()-start,1)} мс / кадр`;
    }
    function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render();});}
    window.addEventListener('resize',schedule);new ResizeObserver(schedule).observe(canvas);schedule();
})();
