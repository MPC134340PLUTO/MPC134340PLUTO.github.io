'use strict';
(() => {
 const {$,data,save,el,button,pressed,link,image,sound,reduce,modal,download,clamp,camera}=PU;
 const cv=$('sky-map'),spec=$('spectrum'),s=data.explore;
 const targets=Data.targets, by=id=>targets.find(t=>t.id===id);
 const levels=['未知','扫描发现','粗略定位','信号分析','精确锁定','识别完成','档案记录'];
 const ids=['az','range','band'];
 const pkeys=['az','r','band'];
 const topicNames={transit:'凌星法',spectrum:'恒星光谱',binary:'双星轨道',size:'天体尺度',lens:'引力透镜'};
 const sector=()=>targets.filter(t=>t.sec===s.sector);
 const selected=()=>by(s.selected);
 const known=id=>s.records.some(r=>r?.id===id);
 const entryFor=id=>s.echo[id]||(s.echo[id]={level:1,power:0});
 const drafts=new Map(),openNotes=new Set();
 let active=false,guide=-1,paused=false,entryShown=false,beamWide=s.mode!=='fine',notice='',scanFlash=0,raf=0,amp=0,points=[],metrics,compared=[],scienceId=s.records.find(r=>r?.id===s.selected)?.id||null;
 const model=(t,p,wide)=>{
     const az=((p.az-t.az+540)%360)-180;
     return Math.exp(-.5*((az/(wide?33:10))**2+((p.r-t.r)/(wide?29:10))**2+((p.band-t.band)/(wide?18:6))**2));
 };
 const polar=(az,r,scale=1)=>{
    const angle=(az-90)*Math.PI/180;
    return [Math.cos(angle)*r*scale,Math.sin(angle)*r*scale];
 };
 const cp=camera(cv,{point:p=>mapClick(p),redraw:()=>draw(),enter:()=>scan(),changed:v=>$('sky-scale').textContent=Math.round(v.z*100)+'%'});
 function label(t){
    if(known(t.id))return t.name;
    return '回波 '+(t.sec+1)+'-'+String(targets.indexOf(t)+1).padStart(2,'0');
 }
 function line(c,pts,color,width=1){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();
 }
 function circle(c,x,y,r,color,dash=[]){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.setLineDash(dash);c.stroke();c.setLineDash([]);
 }
 function spectrum(){
    const {width:w,height:h}=spec.getBoundingClientRect();if(!w||!h)return;
    const density=Math.min(devicePixelRatio||1,2);
    spec.width=Math.round(w*density);spec.height=Math.round(h*density);
    const f=spec.getContext('2d');f.setTransform(density,0,0,density,0,0);
    f.fillStyle='#08141c';f.fillRect(0,0,w,h);
    const theme=s.mode==='fine'?'#f1c280':'#8cebd9';
    for(let i=0;i<=10;i++){
       const x=9+i*(w-18)/10;line(f,[[x,5],[x,h-14]],'#2e4854');if(i%2===0){f.fillStyle='#8ea6ad';f.font='10px monospace';f.fillText(i*10,x-3,h-3);}
    }
    const wave=[];
    for(let x=0;x<Math.floor(w-18);x++){
       const band=x/(w-18)*100;
       const m=Math.max(0,...sector().map(t=>model(t,{...s.p,band},beamWide)));
       wave.push([x+9,h-18-m*(h-27)]);
    }
    line(f,wave,theme,2);
    const sx=9+(w-18)*s.p.band/100;
    line(f,[[sx,4],[sx,h-14]],'#fff9c0');
 }
 const stars=Array.from({length:127},(_,i)=>[(i*137%633)-320,(i*83%538)-269,(i*37%17)/17]);
 function draw(t=performance.now()){
    if(!active)return;
    const sf=cp.surface();if(!sf)return;
    const {ctx:c,w,h}=sf;
    const fine=s.mode==='fine';
    const base=s.sector===1?'nebula-purple':'nebula-blue';
    const im=image('assets/sky/'+base+'.webp');
    c.fillStyle='#091421';c.fillRect(0,0,w,h);
    if(im){
       const z=Math.min(1.53,1+Math.max(0,cp.state.z-1)*.16);
       c.globalAlpha=fine?.43:.94;
       c.imageSmoothingEnabled=true;
       c.drawImage(im,(w-w*z)/2+cp.state.x*.13,(h-h*z)/2+cp.state.y*.13,w*z,h*z);
       c.imageSmoothingEnabled=false;c.globalAlpha=1;
    }
    const ambient=c.createRadialGradient(w*.5,h*.47,30,w*.52,h*.54,Math.max(w,h)*.53);
    ambient.addColorStop(0,'#0b243523');ambient.addColorStop(1,'#030b18c2');c.fillStyle=ambient;c.fillRect(0,0,w,h);
    const telemetry=fine&&w>710;
    const rad=Math.min(w*(telemetry?.292:.415),h*.363),scale=rad/100*cp.state.z;
    const sx=w*(telemetry?.36:.5)+cp.state.x,sy=h*.51+cp.state.y;
    const accent=fine?'#eac088':'#89e9dc',grid=fine?'#767365ab':'#6596a577';
    metrics={sx,sy,scale};
    c.save();c.translate(sx,sy);
    for(const [x,y,b] of stars){
       const u=x*rad/235*cp.state.z,v=y*rad/245*cp.state.z;
       c.fillStyle=b>.90?'#c8f9fa':b>.7?'#87a9bf95':'#7892b056';
       c.fillRect(u,v,b>.9?2:1,b>.9?2:1);
    }
    for(const r of [25,50,75,100]){
       circle(c,0,0,r*scale,r===100?accent:grid,r===100?[]:[3,5]);
       if(r<100){c.fillStyle='#c3d5da';c.font='12px Terminal,monospace';c.fillText(String(r),7,-r*scale+12);}
    }
    if(!fine){
       const keys=[['A',35,77],['B',111,91],['C',198,83],['D',275,91]];
       for(const [name,d,r] of keys){
           const [x,y]=polar(d,r,scale);
           c.fillStyle='#a2ced4a0';c.font='12px Terminal,monospace';c.fillText('SECTOR '+name,x-22,y+32);
       }
    }else{
       const [gx,gy]=polar(s.p.az,s.p.r,scale);
       for(let k=-2;k<=2;k++){
          line(c,[[gx-44,gy+k*16],[gx+44,gy+k*16]],'#d8b37651');
          line(c,[[gx+k*16,gy-44],[gx+k*16,gy+44]],'#d8b37651');
       }
       line(c,[[gx-47,gy-47],[gx+47,gy-47],[gx+47,gy+47],[gx-47,gy+47],[gx-47,gy-47]],'#d8b37687');
    }
    for(let i=0;i<360;i+=15){
       const outer=polar(i,100,scale);
       if(i%45===0){
           line(c,[polar(i,8,scale),outer],grid);
           const [x,y]=polar(i,108,scale);
           c.fillStyle='#d8e2de';c.font='15px Terminal,monospace';c.textAlign='center';c.fillText(i+'°',x,y+4);
       }else line(c,[polar(i,96,scale),outer],grid);
    }
    c.textAlign='left';
    const angle=(s.p.az-90)*Math.PI/180,spread=(beamWide?33:10)*Math.PI/180,radius=s.p.r*scale;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,rad*cp.state.z,angle-spread,angle+spread);c.closePath();c.fillStyle=fine?'#dfab6021':'#6ff4e026';c.fill();
    c.strokeStyle=fine?'#deb97883':'#92efe481';c.stroke();
    const [px,py]=polar(s.p.az,s.p.r,scale);
    circle(c,px,py,beamWide?13:8,accent);
    const ret=image('assets/ui/blue-crosshair_color_d.png');if(ret)c.drawImage(ret,px-10,py-10,20,20);
    if(scanFlash>t&&!reduce()){
       c.beginPath();c.arc(0,0,Math.max(2,rad*(1-(scanFlash-t)/550))*cp.state.z,angle-spread,angle+spread);c.strokeStyle=accent;c.lineWidth=3;c.stroke();
    }
    points=[];
    for(const t of sector()){
        const val=s.echo[t.id];if(!val)continue;
        const coarse=val.level<3&&!known(t.id);
        const az=coarse?Math.round(t.az/15)*15:t.az, r=coarse?Math.round(t.r/10)*10:t.r;
        const [x,y]=polar(az,r,scale),hot=s.selected===t.id;
        if(hot||s.marks.includes(t.id)||known(t.id))line(c,[[0,0],[x,y]],hot?accent:grid,hot?2:1);
        circle(c,x,y,hot?21:13,hot?accent:'#a3cbcb',coarse?[3,3]:[]);
        c.fillStyle=hot?accent:'#91cbc9';c.fillRect(x-2,y-2,5,5);
        if(hot||known(t.id)){
            const l=label(t);c.font='13px system-ui';const tw=c.measureText(l).width;
            c.fillStyle='#081723dd';c.fillRect(x+12,y-23,tw+12,21);
            c.fillStyle='#deefed';c.fillText(l,x+18,y-9);
        }
        points.push({id:t.id,x:sx+x,y:sy+y});
    }
    c.restore();
    if(w>575){
        c.fillStyle=fine?'#deb783':'#84d9db';c.font='20px Terminal,monospace';
        c.fillText(fine?'INSTRUMENT / NARROW BAND':'SURVEY / WIDE FIELD',24,82);
        c.fillStyle='#9fbac8';c.font='12px system-ui';c.fillText('模拟扇区 · 坐标与强度仅用于训练',24,105);
    }
    if(telemetry){
       const w2=w*.259, px=w-w2-28,py=141, ph=Math.min(260,h-230),t=selected();
       c.fillStyle='#11232bdc';c.fillRect(px,py,w2,ph);
       c.strokeStyle='#8a8063';c.strokeRect(px+.5,py+.5,w2-1,ph-1);
       c.fillStyle='#2a3b47';c.fillRect(px+1,py+1,w2-2,29);
       c.font='17px Terminal,monospace';c.fillStyle='#f4c78d';c.fillText('LOCAL RETURN / 窄束采样',px+10,py+21);
       c.font='13px system-ui';c.fillStyle='#d7e7e6';c.fillText(t?label(t):'尚未选取回波',px+10,py+56);
       const start=px+14,right=px+w2-15,top=py+74,bottom=py+ph-32;
       for(let j=0;j<=4;j++){
          const x=start+(right-start)*j/4,y=top+(bottom-top)*j/4;
          line(c,[[x,top],[x,bottom]],'#46616a70');line(c,[[start,y],[right,y]],'#46616a70');
       }
       const fig=[];
       for(let i=0;i<=100;i++){
          const dist=i;
          const peak=t?model(t,{...s.p,r:dist},false):0;
          fig.push([start+(right-start)*i/100,bottom-peak*(bottom-top-7)]);
       }
       line(c,fig,'#f0c781',2);
       const track=start+(right-start)*s.p.r/100;
       line(c,[[track,top],[track,bottom]],'#80d9d7');
       c.font='12px system-ui';c.fillStyle='#afcfd3';c.fillText('距离响应 · 模拟',start,bottom+19);
    }
    if(fine){
       for(const [x,y,dx,dy] of [[18,64,1,1],[w-17,64,-1,1],[18,h-72,1,-1],[w-17,h-72,-1,-1]])line(c,[[x,y+dy*32],[x,y],[x+dx*34,y]],'#ac8d61',2);
    }
 }
 function tick(t){
    raf=0;if(!active||document.hidden||reduce())return;
    draw(t);if(t<scanFlash)raf=requestAnimationFrame(tick);
 }
 function mapClick(p){
    const found=points.find(q=>Math.hypot(p.x-q.x,p.y-q.y)<23);
    if(found){pick(found.id);return;}
    if(!metrics)return;
    const {sx,sy,scale}=metrics;
    const a=Math.atan2(p.y-sy,p.x-sx)*180/Math.PI+90;
    s.p.az=(Math.round(a)+360)%360;s.p.r=clamp(Math.round(Math.hypot(p.x-sx,p.y-sy)/scale),0,100);
    changed('已调整模拟指向和距离。');
 }
 function changed(text){
    notice=text;
    const t=selected();
    if(t&&s.echo[t.id]?.level===4)s.echo[t.id].level=3;
    save();render();
 }
 function event(text,id){
    s.log.unshift({at:new Date().toISOString(),text,id});
    s.log=s.log.slice(0,60);notice=text;
 }
 function scan(){
    const ranked=sector().map(t=>({t,power:model(t,s.p,beamWide)})).sort((a,b)=>b.power-a.power);
    amp=ranked[0]?.power||0;
    const detected=ranked.filter(q=>q.power>=.17).slice(0,4);
    if(!detected.length){event('未取得有效回波。试试广束或修改指向、频段。');}
    else{
       for(const {t,power} of detected){
         const e=entryFor(t.id);e.power=power;e.level=Math.max(e.level,1);
         e.firstAt??=new Date().toISOString();
       }
       if(!selected()||!detected.some(v=>v.t.id===s.selected))s.selected=detected[0].t.id;
       event('扫描发现 '+detected.length+' 组回波 · 峰值 '+Math.round(amp*100)+'%',s.selected);
       if(guide===0)guide=1;
    }
    sound('scan');scanFlash=performance.now()+550;
    if(!raf&&!reduce()&&!document.hidden)raf=requestAnimationFrame(tick);
    save();render();
 }
 function pick(id){
    const t=by(id);if(!t)return;
    if(t.sec!==s.sector){s.sector=t.sec;cp.reset();}
    s.selected=id;
    const e=entryFor(id);
    if(e.level===1)e.level=2;
    if(guide===1)guide=2;
    notice=label(t)+' · '+levels[e.level];
    if(e.level>=5)scienceId=t.id;
    save();render();
 }
 function analyze(){
    const t=selected();if(!t)return;
    const e=entryFor(t.id);
    if(e.level<2)return;
    e.level=Math.max(e.level,3);
    s.mode='fine';beamWide=false;
    event(label(t)+' 分析完成 · 使用频谱及下方估测进行窄束锁定。',t.id);
    if(guide===2)guide=3;
    save();render();
 }
 function lock(){
    const t=selected();if(!t||beamWide)return;
    const e=entryFor(t.id);if(e.level!==3||model(t,s.p,false)<.78)return;
    e.level=4;
    event('窄束已锁定 · '+Math.round(model(t,s.p,false)*100)+'%',t.id);
    if(guide===3)guide=4;
    sound('button-click');save();render();
 }
 function identify(){
    const t=selected();if(!t)return;
    const e=entryFor(t.id);
    if(e.level!==4||beamWide||model(t,s.p,false)<.78)return;
    e.level=5;scienceId=t.id;
    const date=new Date().toISOString();
    if(!known(t.id)){
       s.records.unshift({id:t.id,at:e.firstAt||date,identifiedAt:date,simulation:{sector:t.sec,az:t.az,r:t.r,band:t.band},scienceId:t.id,lab:t.lab,note:'',marked:s.marks.includes(t.id),archived:false});
    }
    event('已识别 '+t.name+' · 可打开真实观测或存入档案。',t.id);
    if(guide===4)guide=5;
    sound('confirmed');save('science:discovered',{id:t.id,at:date,sector:t.sec,training:true});render();
 }
 function mark(){
    const t=selected();if(!t)return;
    const id=t.id;
    s.marks=s.marks.includes(id)?s.marks.filter(k=>k!==id):[...s.marks,id];
    const r=s.records.find(r=>r?.id===id);if(r)r.marked=s.marks.includes(id);
    save();render();
 }
 function compare(id){
    compared=compared.includes(id)?compared.filter(x=>x!==id):[...compared.slice(-2),id];
    signals();
 }
 function signals(){
    const box=$('signal-list'),filter=$('signal-filter').value;
    box.replaceChildren();
    const visible=sector().filter(t=>s.echo[t.id]&&(filter==='all'||filter==='found'&&known(t.id)||filter==='marked'&&s.marks.includes(t.id)));
    if(!visible.length)box.append(el('p','当前筛选下没有回波。'));
    for(const t of visible){
       const row=el('div',undefined,'signal-row');
       const select=button(label(t)+' · '+levels[s.echo[t.id].level],()=>pick(t.id));pressed(select,s.selected===t.id);
       const c=button('比较',()=>compare(t.id));pressed(c,compared.includes(t.id));c.setAttribute('aria-label','比较 '+label(t));
       row.append(select,c);box.append(row);
    }
    $('comparisons').textContent=compared.length?compared.map(id=>{
       const t=by(id),e=s.echo[id];return label(t)+' · 峰值 '+Math.round((e?.power||0)*100)+'%'+(e?.level>=3?' · '+t.az+'° / '+t.r:'');
    }).join('  │  '):'可比较最多 3 组回波。';
 }
 function studyUi(panel,id){
    panel.replaceChildren();
    const topic=(Data.catalog||[]).find(t=>t.id===id),t=by(id),m=Data.media[id],options=Data.scienceGroups[id]||[];
    panel.append(el('h3',t?.name||topic?.name||m?.name||id),el('p',t?.desc||m?.desc||'保留 V0.8 科学目录标识。'));
    if(options.length){
        const choose=el('select');choose.setAttribute('aria-label','波段或仪器');
        for(const key of options){const sc=Data.science[key],op=el('option',sc.telescope+' · '+sc.instrument+' · '+sc.band);op.value=key;choose.append(op);}
        const info=el('div');panel.append(choose,info);
        function variant(){
            const sc=Data.science[choose.value],im=el('img',undefined,'science-img');
            im.alt=sc.target+' · 真实历史观测';im.src=sc.file;
            info.replaceChildren(im,el('small','真实历史观测 · '+sc.id+' · '+sc.band),el('small',sc.name),el('small',sc.credit),link('原始来源',sc.page,true),document.createTextNode(' · '),link('图像许可',sc.license_url,true));
        }
        choose.onchange=variant;variant();
    }else if(m){
        panel.append(el('small',m.kind+' · '+m.credit),link('发布方科学资料',m.source,true));
    }else{
        panel.append(el('small','离线包提供模拟训练或目录说明。'));
    }
    if(t?.links?.length){
       const related=t.links.map(by).filter(Boolean).filter(x=>x.id!==id);
       if(related.length){const strip=el('div',undefined,'related-object');for(const m of related)strip.append(button(m.name,()=>{scienceId=m.id;study();}));panel.append(strip);}
    }
    if(known(id)){
       const favorite=button(SiteBridge.isFavorite(id)?'已收藏到科研档案':'加入科研档案收藏',()=>{
          if(SiteBridge.toggleFavorite(id)){studyUi(panel,id);}
          else favorite.textContent='科研收藏未写入';
       });
       favorite.setAttribute('aria-pressed',String(SiteBridge.isFavorite(id)));
       const step=SiteBridge.link('查看科研档案','observatory/research/');
       const choices=el('div',undefined,'related-object');choices.append(favorite,step);panel.append(choices);
    }
    if(t?.lab){
       const lab=SiteBridge.link('关联实验 · '+topicNames[t.lab],'observatory/lab/?experiment='+encodeURIComponent(t.lab));
       panel.append(el('p'),lab,el('small','复用正式观测站实验室及原存档。'));
    }
 }
 function study(){
    const panel=$('science-view');
    if(!scienceId){panel.replaceChildren(el('p','识别后在此显示目标资料。可随时打开科学图鉴。'));return;}
    studyUi(panel,scienceId);
 }
 function archiveRecord(record,notes){
    drafts.delete(record.id);
    record.note=notes.trim().slice(0,900);
    record.archived=true;record.recordedAt=new Date().toISOString();entryFor(record.id).level=6;
    event('档案已记录 · '+(by(record.id)?.name||record.id),record.id);
    if(guide===5)guide=-1;
    save('explore:record-saved',{id:record.id,at:record.recordedAt});
    render();
 }
 function logs(){
    const box=$('log-view');box.replaceChildren();
    if(!s.records.length)box.append(el('p','尚无识别记录。'));
    for(const r of s.records){
       if(!r?.id)continue;
       const lab=by(r.id),d=el('details',undefined,'record');
       const notes=el('textarea');notes.maxLength=900;notes.placeholder='研究笔记';notes.setAttribute('aria-label','研究笔记');notes.value=drafts.get(r.id)??r.note??'';notes.oninput=()=>drafts.set(r.id,notes.value);
       d.append(el('summary',(lab?.name||r.id)+(r.archived?' · 已归档':' · 待归档')),el('small','首次发现 '+new Date(r.at).toLocaleString('zh-CN')),
           el('small','模拟位置 '+(r.simulation?.az??'—')+'° / '+(r.simulation?.r??'—')+'；标记 '+(r.marked?'有':'无')),
           notes,button('保存到探索档案',()=>{archiveRecord(r,notes.value);}),button('查阅资料',()=>{scienceId=r.id;study();}));
       d.open=openNotes.has(r.id)||guide===5&&r.id===s.selected;
       if(guide===5&&r.id===s.selected)d.classList.add('guided');
       d.ontoggle=()=>{if(d.open)openNotes.add(r.id);else openNotes.delete(r.id);};
       box.append(d);
    }
    const track=el('details',undefined,'record');
    track.append(el('summary','扫描事件 · '+s.log.length));
    for(const ev of s.log.slice(0,20))if(ev?.text)track.append(el('small',new Date(ev.at).toLocaleTimeString('zh-CN')+' '+ev.text));
    box.append(track);
 }
 function mode(value){
    s.mode=value;beamWide=value==='wide';changed(value==='wide'?'广域浏览 · 拖动或点击星区。':'精密模式 · 可在频谱上微调。');
 }
 function render(){
    if(!active)return;
    const t=selected(),e=t?s.echo[t.id]:null,fine=s.mode==='fine';
    $('explore-work').classList.toggle('precise',fine);
    for(const [id,v] of [['wide-mode',!fine],['fine-mode',fine],['beam',beamWide],['mark',!!t&&s.marks.includes(t.id)]])pressed($(id),v);
    $('beam').textContent=beamWide?'广束':'窄束';
    $('mark').disabled=!t; $('mark').textContent=t&&s.marks.includes(t.id)?'取消标记':'标记';
    $('analyze').disabled=!e||e.level!==2;
    $('lock').disabled=!e||e.level!==3||beamWide||model(t,s.p,false)<.78;
    $('identify').disabled=!e||e.level!==4||beamWide||model(t,s.p,false)<.78;
    $('receiver').textContent=e?levels[e.level]:'待命';
    const fleet=Data.fleet.find(v=>v.id===data.selected);
    $('map-tag').textContent=(s.sector===0?'近域':'外缘')+' · 模拟坐标'+(fleet?' · '+fleet.name:'');
    for(const b of document.querySelectorAll('[data-sector]'))pressed(b,Number(b.dataset.sector)===s.sector);
    ids.forEach((id,i)=>{
       const value=s.p[pkeys[i]],knob=knobFor.get(id);
       $(id).value=value;$(id+'-out').textContent=value+(id==='az'?'°':' / 100');
       knob.setAttribute('aria-valuenow',value);knob.style.setProperty('--angle',(-133+value/Number($(id).max)*266)+'deg');
    });
    const strength=Math.round((t?model(t,s.p,beamWide):amp)*100);
    $('strength').value=strength;$('power-out').textContent=strength+'%';
    const range=e&&e.level>=3&&e.level<=4?' 估测 '+t.az+'° / 距离 '+t.r+' / 频段 '+t.band+'。':e&&e.level===2?' 回波区间 '+(Math.floor(t.az/30)*30)+'–'+(Math.floor(t.az/30)*30+30)+'°。':'';
    $('scope-readout').textContent=(notice||(t?label(t)+' · '+levels[e?.level||0]:'点击星空选择指向，调整参数后扫描。'))+range;
    const rig=$('rig-status');
    rig.replaceChildren();
    for(const [code,status] of [['波束',beamWide?'宽域阵列':'精确阵列'],['跟踪',e&&e.level>=4?'稳定锁定':e?'回波活跃':'搜索窗口'],['扇区回波',String(sector().filter(o=>s.echo[o.id]).length)]]){
       const row=el('div');row.append(el('span',code),el('output',status));rig.append(row);
    }
    signals();study();logs();showGuide();spectrum();draw();
 }
 const guides=[
    ['scan','先环顾扇区，可点击星空调整指向。点击扫描，检查当前频段有无回波。'],
    ['signal-list','点击回波列表中的项目，确定粗略定位。'],
    ['analyze','分析选中的回波，切换窄束仪器。'],
    ['lock','读仪器估测值，调整指向、距离、频段，使响应超过 78%，然后锁定。'],
    ['identify','识别后查看真实观测或关联实验。'],
    ['log-view','打开探索日志，填写研究笔记并保存到档案。']
 ];
 function showGuide(){
    for(const [id] of guides)$(id).classList.remove('guided');
    $('guide').hidden=guide<0;
    if(guide<0)return;
    const [id,desc]=guides[guide];
    $('guide-copy').textContent=paused?'引导已暂停，当前可自由操作。':desc;
    $('pause-guide').textContent=paused?'继续引导':'暂停引导';
    if(!paused)$(id).classList.add('guided');
 }
 function entry(){
    const actions=el('div',undefined,'dialog-grid');
    actions.append(button('快速开始',()=>{
       guide=0;paused=false;s.sector=0;s.p={az:48,r:56,band:68};s.selected=null;s.mode='wide';beamWide=true;
       cp.reset();notice='训练模式 · 先调整广域扫描参数。';$('modal').close();save();render();$('scan').focus();
    }),button('自由探索',()=>{guide=-1;notice='自由探索 · 可在星区中手动定位。';$('modal').close();render();}),button('继续上次探索',()=>{guide=-1;notice='已恢复上次的扇区、仪器参数与记录。';$('modal').close();render();}));
    modal('选择探索入口',[el('p','星区是离线教学模拟。真实观测从科学图鉴和识别结果打开。'),actions,el('p','键盘可在星图内使用方向键、加减号和回车。触屏可拖动及双指缩放。','dialog-note')]);
 }
 function openCatalog(){
    const query=el('input');query.type='search';query.placeholder='天体名称或 ID';query.setAttribute('aria-label','科学图鉴搜索');
    const list=el('div',undefined,'catalog'),options=new Map();
    for(const t of [...(Data.catalog||[]),...targets])if(!options.has(t.id))options.set(t.id,t.name);
    for(const [id,v] of Object.entries(Data.media))if(!options.has(id))options.set(id,v.name);
    const fill=()=>{
        const search=query.value.trim().toLowerCase();
        list.replaceChildren();
        for(const [id,name] of options)if((name+' '+id).toLowerCase().includes(search)){
            const b=button(name+' · '+id,()=>{
               scienceId=id;$('modal').close();study();$('science-view').scrollIntoView({block:'nearest',behavior:'instant'});
            });list.append(b);
        }
        if(!list.children.length)list.append(el('p','未找到匹配对象。'));
    };
    query.oninput=fill;fill();modal('科学图鉴',[query,list]);
 }
 const knobFor=new Map();
 for(const [i,id] of ids.entries()){
    const range=$(id), knob=button(' ',()=>{});
    const title=['指向','距离','频段'][i];
    knob.className='dial-turn';knob.type='button';knob.setAttribute('role','slider');
    knob.setAttribute('aria-label',title+'旋钮');
    knob.setAttribute('aria-valuemin',range.min);knob.setAttribute('aria-valuemax',range.max);
    range.parentElement.insertBefore(knob,range);
    knobFor.set(id,knob);
    const change=value=>{
       s.p[pkeys[i]]=clamp(Math.round(value),Number(range.min),Number(range.max));changed(title+'已调整。');
    };
    range.oninput=()=>change(Number(range.value));
    let drag=null;
    knob.onpointerdown=e=>{e.preventDefault();knob.setPointerCapture(e.pointerId);drag={y:e.clientY,x:e.clientX,base:s.p[pkeys[i]]};};
    knob.onpointermove=e=>{if(drag)change(drag.base+(drag.y-e.clientY+e.clientX-drag.x)*(id==='az'?1.7:.7));};
    knob.onpointerup=knob.onpointercancel=()=>{drag=null;};
    knob.onkeydown=e=>{
       const delta={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[e.key];
       if(delta){e.preventDefault();change(s.p[pkeys[i]]+delta);}
       if(e.key==='Home'||e.key==='End'){e.preventDefault();change(e.key==='Home'?Number(range.min):Number(range.max));}
    };
 }
 spec.onclick=e=>{s.p.band=clamp(Math.round(100*(e.offsetX-9)/(spec.clientWidth-18)),0,100);changed('已选择频谱频段。');};
 $('wide-mode').onclick=()=>mode('wide');$('fine-mode').onclick=()=>mode('fine');
 $('beam').onclick=()=>{beamWide=!beamWide;changed('波束已调整。');};
 $('scan').onclick=scan;$('analyze').onclick=analyze;$('lock').onclick=lock;$('identify').onclick=identify;$('mark').onclick=mark;
 $('sky-out').onclick=()=>cp.zoom(cp.state.z/1.25);$('sky-in').onclick=()=>cp.zoom(cp.state.z*1.25);$('sky-reset').onclick=()=>cp.reset();
 $('sky-focus').onclick=()=>{
    const t=selected();if(!t||!metrics){cp.reset();return;}
    const data=entryFor(t.id),[x,y]=polar(data.level>=3?t.az:Math.round(t.az/15)*15,data.level>=3?t.r:Math.round(t.r/10)*10,metrics.scale);
    cp.set(-x,-y);
 };
 for(const b of document.querySelectorAll('[data-sector]'))b.onclick=()=>{
    s.sector=+b.dataset.sector;s.selected=null;cp.reset();save();notice='可扫描当前扇区。';render();
 };
 $('hint').onclick=()=>{
    if(!selected())notice='先用广束，试较大的方向变化，逐段观看频谱。';
    else if(entryFor(s.selected).level<3)notice='从回波列表选择目标，再点击分析。';
    else notice='缩小波束；参考下方估测值调整旋钮，力度达到 78% 即可锁定。';
    render();
 };
 $('guide-go').onclick=()=>{
    const id=guides[guide]?.[0];if(!id)return;
    const node=$(id),focus=node.matches('button')?node:node.querySelector('button,summary');
    node.scrollIntoView({block:'center',behavior:reduce()?'instant':'smooth'});focus?.focus({preventScroll:true});
 };
 $('pause-guide').onclick=()=>{paused=!paused;showGuide();};
 $('skip-guide').onclick=()=>{guide=-1;showGuide();};
 $('entry-again').onclick=entry;$('science-open').onclick=openCatalog;
 $('signal-filter').onchange=signals;
 $('export').onclick=()=>download('deep-space-v030-records.json',{schema:'pu-observatory-research-v030-site',exportedAt:new Date().toISOString(),records:{discovery:s.records},scanLog:s.log});
 new ResizeObserver(spectrum).observe(spec);
 addEventListener('asset-ready',()=>draw());
 addEventListener('motion-change',()=>draw());
 addEventListener('workspace',e=>{
    active=e.detail==='explore';if(!active)return;
    const q=new URLSearchParams(location.hash.split('?')[1]||'');
    if(q.get('mode')==='fine'){s.mode='fine';beamWide=false;}
    if(q.get('mode')==='wide'){s.mode='wide';beamWide=true;}
    cp.resize();render();
    if(!entryShown&&!s.records.length&&!Object.keys(s.echo).length&&!q.has('mode'))entry();
    entryShown=true;
 });
})();
