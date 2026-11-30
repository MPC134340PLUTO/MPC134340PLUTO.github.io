'use strict';
(() => {
 const {$,el,link,button,pressed,sound,modal,image,reduce,data,save,camera}=PU;
 const fleet=Data.fleet, ship=id=>fleet.find(s=>s.id===id)||fleet[0];
 const canvas=$('hangar-map'), ctx=canvas.getContext('2d'), stage=$('hangar-stage');
 const xy=(u,v,z=0)=>[(u-v)*36,(u+v)*18-z];
 const iso=id=>'assets/iso/'+id+'.png', ui=id=>'assets/ui/'+id+'.png';
 const units=[
  {id:'berth-01',asset:'atlas',u:3.6,v:3.3,z:0,anchor:.5,footprint:[3.6,3.6],hit:[166,111],w:209,type:'bay',label:'01 · 重型舰位',animation:'beacon'},
  {id:'berth-02',asset:'aurora',u:9.3,v:2.8,z:0,anchor:.55,footprint:[3.4,3.2],hit:[154,115],w:177,type:'bay',label:'02 · 巡航舰位',animation:'beacon'},
  {id:'berth-03',asset:'scout',u:8.4,v:7.4,z:0,anchor:.57,footprint:[3.2,3.0],hit:[153,97],w:151,type:'bay',label:'03 · 侦察舰位',animation:'beacon'},
  {id:'repair',asset:'workshop',u:2.6,v:8.5,z:0,anchor:.72,footprint:[3,2.4],hit:[125,86],w:170,type:'repair',label:'维修终端',animation:'arm'},
  {id:'command',asset:'comms',u:11.2,v:1.05,z:40,anchor:.76,footprint:[1.7,1.45],hit:[100,89],w:100,type:'go',label:'舰队指挥席',animation:'signal'},
  {id:'simulator',asset:'console',u:12.4,v:4.7,z:32,anchor:.74,footprint:[1.1,1.1],hit:[74,72],w:68,type:'train',label:'航行训练入口',animation:'indicator'},
  {id:'cargo',asset:'cargo2',u:10.3,v:9.25,z:0,anchor:.83,footprint:[1.8,1.8],hit:[92,68],w:83,type:'cargo',label:'装备货柜',animation:'idle'},
  {id:'airlock',asset:'gate',u:6.6,v:11.4,z:0,anchor:.86,footprint:[1.2,1.3],hit:[90,115],w:109,type:'door',label:'货运气闸',animation:'door'},
  {id:'map',asset:'console',u:3.3,v:10.6,z:0,anchor:.76,footprint:[1,1],hit:[81,64],w:64,type:'help',label:'甲板地图',animation:'indicator'},
  {id:'power',asset:'power',u:2.1,v:5.95,z:0,anchor:.73,footprint:[2,1.35],hit:[95,60],w:116,type:'power',label:'能源设施',animation:'pulse'},
  {id:'lift',asset:'lift',u:12,v:8,z:20,anchor:.82,footprint:[1.6,1.6],hit:[90,108],w:112,type:'lift',label:'升降平台',animation:'lift'}
 ];
 const extras=[
  {asset:'cargo1',u:11.6,v:9.1,w:69},{asset:'cargo3',u:11.3,v:10.2,w:78},
  {asset:'stairs',u:11.15,v:5.9,z:0,w:105},{asset:'cables',u:4.05,v:8.55,w:108},
  {asset:'rail',u:12.8,v:7.15,z:35,w:79},{asset:'rail',u:12.5,v:3.4,z:36,w:81},
  {asset:'labprop',u:1.3,v:8.0,w:46},{asset:'droid',u:4.2,v:9.45,w:45}
 ].map((v,i)=>({id:'decoration-'+i,z:0,anchor:.8,footprint:[1,1],animation:'idle',...v}));
 const test= data.voyage;
 let view='deck', layout='b', focused='berth-03', chosen=ship(data.selected).id, opened=false, active=false, raf=0, last=0, now=0, hit=[], metrics={};
 let backdrop=null, dirty=true;
 const fullscreen=()=>document.fullscreenElement===stage||stage.classList.contains('full-fallback');
 const arrangements={
    a:{
       'berth-01':[4.25,3.0,0],'berth-02':[9.0,3.0,0],'berth-03':[10.8,7.25,0],
       repair:[2.1,7.55,0],command:[12.0,1.28,8],simulator:[12.9,9.95,0],
       cargo:[5.1,9.45,0],airlock:[7.0,11.2,0],map:[3.2,10.55,0],power:[2.0,5.1,0],lift:[9.2,9.3,3]
    },
    b:{
       'berth-01':[3.55,3.7,0],'berth-02':[9.5,3.8,0],'berth-03':[7.5,8.05,0],
       repair:[2.45,8.5,0],command:[9.9,1.05,54],simulator:[12.6,4.1,42],
       cargo:[11.1,9.55,0],airlock:[6.6,11.4,0],map:[3.3,10.6,0],power:[2.1,5.95,0],lift:[12.05,8.1,26]
    }
 };
 function placed(o){
    const point=arrangements[layout][o.id];
    return point?{...o,u:point[0],v:point[1],z:point[2]}:o;
 }
 const label={'shield':'护盾','pulse':'脉冲','drive':'推进'};
 const cost=level=>30+level*25;
 const level=()=>1+Math.floor(test.xp/150);
 const unlocked=s=>level()>=s.level&&test.wins>=s.wins;
 const stats=s=>[Math.round(s.speed*(1+test.upgrades.drive*.07)),3+test.upgrades.shield,Math.max(.1,2.2-test.upgrades.pulse*.25)];
 const cp=camera(canvas,{redraw:()=>draw(),point:p=>pick(p),enter:()=>setFocus(focused),changed:s=>$('zoom-label').textContent=Math.round(s.z*100)+'%'});
 function polygon(c,pts,fill,stroke,width=1){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
 }
 function line(c,pts,color,width=1){
    c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();
 }
 function floor(c,u,v,w,d,z,fill,edge){
    polygon(c,[xy(u,v,z),xy(u+w,v,z),xy(u+w,v+d,z),xy(u,v+d,z)],fill,edge);
 }
 function block(c,u,v,w,d,top,h,base){
    const a=xy(u,v,top),b=xy(u+w,v,top),k=xy(u+w,v+d,top),j=xy(u,v+d,top);
    polygon(c,[b,k,[k[0],k[1]+h],[b[0],b[1]+h]],base[1],'#13202a');
    polygon(c,[j,k,[k[0],k[1]+h],[j[0],j[1]+h]],base[2],'#13202a');
    polygon(c,[a,b,k,j],base[0],'#5d7780');
 }
 function tex(c,src,x,y,w,h){
    const im=image(src);if(im)c.drawImage(im,x,y,w,h);
 }
 function wall(c,side,i,height,style){
    const f=(dx,z)=>side===0?xy(i+dx,0,z):xy(0,i+dx,z);
    const a=f(0,height),b=f(1,height),k=f(1,0),d=f(0,0);
    if(style==='window'){
        polygon(c,[a,b,k,d],'#16374a50','#456573',3);
        polygon(c,[f(.13,height-17),f(.87,height-17),f(.87,49),f(.13,49)],'#6bc9df1a','#456b76');
        line(c,[f(.04,49),f(.96,49),f(.96,17),f(.04,17)],'#46646f',4);
        line(c,[f(.08,56),f(.92,56)],'#7cb9bf',2);
    }else{
        polygon(c,[a,b,k,d],side===0?'#253a43':'#1a303d','#51626b');
        c.save();
        const sx=b[0]-a[0],sy=b[1]-a[1];
        c.transform(sx,sy,0,height,a[0],a[1]);
        if(style==='door')tex(c,ui('door'),.08,.16,.84,.84);
        else if(style==='service')tex(c,ui('wall-tech'),.08,.13,.84,.76);
        else{
            c.globalAlpha=.6;tex(c,ui('wall'),.06,.15,.88,.66);
        }
        c.restore();
        line(c,[f(.12,height-12),f(.86,height-12)],'#65818a',1);
        line(c,[f(.1,34),f(.89,34)],'#081722',4);
        line(c,[f(.1,31),f(.89,31)],'#775a35',2);
    }
    line(c,[a,d],side===0?'#405b67':'#36535f',6);
    line(c,[a,b],side===0?'#698287':'#52747d',4);
    line(c,[f(.16,height-9),f(.42,height-9)],style==='window'?'#7ed1d3':'#dcb074',2);
 }
 function paintStructure(){
    const buf=document.createElement('canvas');
    buf.width=1090;buf.height=713;
    const c=buf.getContext('2d');c.imageSmoothingEnabled=false;c.translate(512,190);
    const n=layout==='b'?14:15,m=12;
    for(let u=0;u<n;u++){
        const v=0;
        block(c,u,v,1,m,0,37,['#273742','#172835','#10232d']);
    }
    for(let i=0;i<m;i++)wall(c,1,i,141,i===7?'door':i%4===3?'service':i>1&&i<5?'window':'solid');
    for(let i=0;i<n;i++){
       const type=(layout==='a'?[3,4,8,9]:[4,5]).includes(i)?'door':i>7&&i<12?'window':i%3===1?'service':'solid';
       wall(c,0,i,150,type);
    }
    // Structural ribs and trunk cable runs upstage.
    for(const [side,N] of [[0,n],[1,m]]){
       for(let i=0;i<=N;i+=2){
          const u=side===0?i:0,v=side===0?0:i,upper=side===0?154:144;
          line(c,[xy(u,v,0),xy(u,v,upper-18),xy(u-.31,v-.1,upper)],'#121e28',10);
          line(c,[xy(u,v,3),xy(u,v,upper-20),xy(u-.31,v-.1,upper)],'#46616c',4);
       }
       const P=(distance,z)=>side===0?xy(distance,0,z):xy(0,distance,z);
       for(const j of [0,6,13])line(c,[P(.14,112+j),P(N-.06,112+j)],j===6?'#7e7858':'#182932',j===6?3:5);
    }
    for(let u=0;u<n;u++)for(let v=0;v<m;v++){
       const tone=['#293943','#2d414a','#314751','#253943'][(u*7+v*11)%4];
       const path=(layout==='a'?(v===6||v===9||u===6):(v===5||v===6||u===6))&&u>0&&v>0;
       floor(c,u,v,1,1,0,path?'#3b4c4e':tone,'#192833');
       floor(c,u+.045,v+.05,.91,.9,0,null,'#4b626962');
       for(let j=0;j<3;j++)floor(c,u+.10+j*.24,v+.09,.10,.035,1,'#526973');
       if(path&&u>1)line(c,[xy(u+.09,v+.16,1),xy(u+.79,v+.16,1)],'#b99a5b',1.4);
       if((u+v)%3!==1){
          for(const [a,b] of [[.14,.20],[.83,.18],[.81,.80],[.17,.81]])floor(c,u+a,v+b,.045,.04,1,'#8a9c9d');
       }
       if((u+2*v)%5===1){
          floor(c,u+.33,v+.30,.42,.45,0,'#223541','#576c72');
          for(let j=0;j<4;j++)floor(c,u+.36,v+.33+j*.10,.34,.028,1,'#6f868b');
       }
       if((u*3+v*7)%12===2){
           for(let j=0;j<5;j++)line(c,[xy(u+.23+j*.10,v+.24,1),xy(u+.23+j*.10,v+.77,1)],'#102530',2);
       }
    }
    for(const o of units.filter(o=>o.type==='bay').map(placed)){
        const [u,v]=[o.u-1.8,o.v-1.47];
        floor(c,u,v,3.6,3,0,'#223a47','#aa946a');
        floor(c,u+.22,v+.22,3.16,2.56,1,'#2a4652','#6b858b');
        for(let i=0;i<16;i++){
           if(i%2===0){floor(c,u+i*.225,v,.22,.10,2,'#d3a171');floor(c,u+i*.225,v+2.9,.22,.10,2,'#d3a171');}
           line(c,[xy(u+i*.22,v+.42,1),xy(u+i*.22,v+2.63,1)],'#48646f70');
        }
        line(c,[xy(u+.18,v+1.49,1),xy(u+3.4,v+1.49,1)],'#8d9fa5',1);
    }
    for(const [u,v,x] of [[0,5.8,6],[4,10,3],[9,6.2,5]]) {
        line(c,[xy(u,v,1),xy(u+x,v,1)],'#102c40',7);
        line(c,[xy(u,v,1),xy(u+x,v,1)],'#548895',2);
    }
    if(layout==='b'){
        block(c,7.25,.05,6.46,2.12,54,45,['#4b656e','#1c3841','#263b47']);
        block(c,12.05,2.11,1.53,4.13,42,36,['#456471','#172f3a','#253b48']);
        for(let u=7.3;u<13.5;u+=.54){
           floor(c,u,.27,.21,1.8,55,'#65818944','#1e3743');
           line(c,[xy(u,2.17,51),xy(u+.45,2.17,15)],'#658193',2);
           line(c,[xy(u,2.16,54),xy(u,2.16,76)],'#86a4ab',2);
           if(u%1.1<.55)floor(c,u,2.01,.19,.1,55,'#ac9162');
        }
        for(const v of [2.35,3.18,4.01,4.84,5.67])line(c,[xy(12.16,v,43),xy(12.16,v,65)],'#7497a0',2);
        line(c,[xy(7.3,2.16,76),xy(13.65,2.16,76)],'#97b1b5',3);
        line(c,[xy(12.16,2.12,65),xy(12.16,6.1,65)],'#8caab1',2);
        for(const u of [7.75,10.8,12.45]){
           line(c,[xy(u,2.16,7),xy(u,2.16,49)],'#193340',11);
           line(c,[xy(u,2.16,6),xy(u,2.16,48)],'#64898b',3);
        }
    }
    if(layout==='a'){
        block(c,10.85,.35,2.9,1.8,8,10,['#445758','#132633','#2f4651']);
        for(let i=0;i<8;i++)floor(c,10.8+i*.34,2.18,.15,.09,1,'#b38b55');
        floor(c,6.15,9.55,2.02,2.31,0,'#253e4a','#769b9b');
        for(let i=0;i<8;i++)line(c,[xy(6.35+i*.23,9.75,1),xy(6.35+i*.23,11.65,1)],'#547178');
    }
    // Visible outer hull lips show the thickness of the occupied cutaway.
    for(let u=0;u<n;u++){
        line(c,[xy(u,m,-8),xy(u+1,m,-8)],'#53616a',4);
        if(u%2===0)line(c,[xy(u+.16,m,-23),xy(u+.59,m,-23)],'#709fa5',2);
        if(u<4||u>8)block(c,u,m-.16,.98,.22,12,16,['#537079','#173441','#324e56']);
    }
    for(let v=0;v<m;v++){
        line(c,[xy(n,v,-10),xy(n,v+1,-10)],'#4c6970',3);
        if(v%2===0)line(c,[xy(n,v+.1,-26),xy(n,v+.66,-26)],'#b48351',2);
        if(v<4||v>7)block(c,n-.1,v,.17,.97,11,22,['#48656f','#172a39','#263e48']);
    }
    return buf;
 }
 function sceneObjects(t){
    const moving=reduce()?0:t;
    const route=[[5.4,7.0],[7.2,7.0],[7.2,9.5],[8.8,9.5],[8.8,7.0],[5.4,7.0]];
    const phase=moving*.42%5,at=Math.floor(phase),f=phase-at;
    const [u,v]=route[at].map((n,i)=>n+(route[at+1][i]-n)*f);
    const crew={id:'patrol',asset:'astronaut',u:u-.32,v:v+.5,z:0,w:32,animation:'patrol',anchor:.94,footprint:[.6,.6]};
    const robot={id:'service-droid',asset:'drone',u,v,z:0,w:34,animation:'patrol',anchor:.92,footprint:[.6,.6]};
    const furniture=layout==='a'?extras.filter(o=>!['stairs','rail','cargo3'].includes(o.asset)):extras;
    return [...units,...furniture,robot,crew].map(placed).sort((a,b)=>a.u+a.v-b.u-b.v);
 }
 function tag(c,x,y,title,hot,dx=0){
    c.font='12px system-ui';const width=c.measureText(title).width+16,x0=x+dx-width/2;
    c.fillStyle=hot?'#20484e':'#111f2bed';c.fillRect(x0,y,width,21);
    c.strokeStyle=hot?'#90e2db':'#547078';c.strokeRect(x0+.5,y+.5,width-1,20);
    c.textAlign='center';c.fillStyle=hot?'#c2fcf0':'#d0e7e7';c.fillText(title,x+dx,y+14);c.textAlign='left';
 }
 function machine(c,o,x,y,t){
    const phase=reduce()?0:t;
    if(o.animation==='pulse'){
       const glow=c.createRadialGradient(x,y-19,1,x,y-19,40);
       glow.addColorStop(0,'rgba(106,219,212,'+(reduce()?.26:(.31+.15*Math.sin(t*2)))+')');
       glow.addColorStop(1,'#6cdbda00');c.fillStyle=glow;c.fillRect(x-40,y-59,80,80);
    }
    if(o.animation==='arm'){
       tex(c,ui('hoist-v43'),x-69,y-128,83,63);
       const ax=x-49,ay=y+6,ex=ax+23+6*Math.sin(phase*1.4),ey=ay-62,tx=ex+26+6*Math.sin(phase*1.4),ty=ey-14+7*Math.sin(phase*3);
       line(c,[[ax,ay],[ax+2,ay-37],[ex,ey],[tx,ty]],'#0c161d',16);
       line(c,[[ax,ay],[ax+2,ay-37],[ex,ey],[tx,ty]],'#cd9463',10);
       line(c,[[ax-2,ay],[ax,ay-38],[ex-1,ey-3],[tx,ty-3]],'#ffe0a3',2);
       tex(c,iso('gear'),ex-14,ey-14,28,28);
       if(!reduce()&&Math.sin(phase*4)>.72)for(let j=0;j<6;j++){
          const d=(j*13+Math.floor(phase*22))%18;
          c.fillStyle=j%2?'#ffd592':'#bc7f56';c.fillRect(tx+d,ty+d*.54,2,2);
       }
    }
 }
 function draw(){
    if(!active||view!=='deck')return;
    const s=cp.surface();if(!s)return;
    const {w,h}=s;
    const sky=image('assets/sky/nebula-blue.webp');
    ctx.fillStyle='#0a1520';ctx.fillRect(0,0,w,h);
    if(sky){ctx.globalAlpha=.71;ctx.drawImage(sky,0,0,w,h);ctx.globalAlpha=1;}
    const scale=Math.min(w/1000,h/676)*cp.state.z;
    const baseX=w*.475+cp.state.x,baseY=h*.278+cp.state.y;
    metrics={scale,baseX,baseY};
    ctx.save();ctx.translate(baseX,baseY);ctx.scale(scale,scale);
    if(dirty||!backdrop){backdrop=paintStructure();dirty=false;}
    ctx.drawImage(backdrop,-512,-190);
    if(!reduce()){
       const transit=(now*.08)%1;
       if(transit<.24){
          const px=470-transit*750,py=-128+transit*90;
          const im=image(iso('comet'));if(im){ctx.globalAlpha=.5;ctx.drawImage(im,px,py,59,37);ctx.globalAlpha=1;}
       }
    }
    hit=[];
    const markers=[];
    for(const o of sceneObjects(now)){
       const focus=focused===o.id;
       const shipId=o.id==='berth-03'?(focused==='berth-03'?chosen:data.selected):o.asset;
       const dz=o.animation==='lift'&&!reduce()?Math.round(Math.sin(now*1.2)*10):0;
       const [x,y]=xy(o.u,o.v,o.z+dz);
       const im=image(iso(shipId));
       const dh=im?Math.round(o.w*im.height/im.width):o.w*.68,top=Math.round(y-dh*o.anchor);
       if(o.type==='bay'||o.animation==='patrol'){
           ctx.fillStyle='#0a141e98';ctx.beginPath();ctx.ellipse(x,y+9,o.w*.38,o.w*.12,0,0,Math.PI*2);ctx.fill();
       }
       if(focus){
          const [fw,fh]=o.footprint;
          floor(ctx,o.u-fw/2,o.v-fh/2,fw,fh,o.z+2,'#66d7d528','#b2f1e9');
       }
       if(im)ctx.drawImage(im,Math.round(x-o.w/2),top,o.w,dh);
       if(o.type==='bay')for(let j=0;j<3;j++){
         if(reduce()||Math.sin(now*3+j*.7+o.u)>.1){
           ctx.fillStyle=j===0?'#b9fff0':'#63d2db';ctx.fillRect(x+o.w*.23+j*4,y-10+j*2,2,2);
         }
       }
       machine(ctx,o,x,y,now);
       if(o.type==='door'&&opened){
           polygon(ctx,[[x-24,y+6],[x-20,y-46],[x+18,y-26],[x+20,y+26]],'#093244da','#8fe2dc');
       }
       if(o.type){
           const [hw,hh]=o.hit;
           hit.push({id:o.id,x:x-hw/2,y:y-hh*.72,w:hw,h:hh});
           markers.push([x,y+15,o.label,focus,o.id==='berth-01'?-17:o.id==='berth-02'?25:o.id==='map'?-35:0]);
           const lit=reduce()||Math.sin(now*2+o.u)>-.12;
           ctx.fillStyle=lit?(focus?'#94f8ee':'#f6bd83'):'#755a48';ctx.fillRect(x-4,y-2,7,3);
       }
    }
    // Low cutaway support remains in front while the playable floor stays legible.
    for(const [u,v] of [[.6,11.8],[10.8,11.85],[13.92,8.8]]){
       const [x,y]=xy(u,v);
       tex(ctx,ui('truss-v43'),x-10,y-62,14,65);
       line(ctx,[[x,y+6],[x,y-65],[x+17,y-82]],'#233742',12);
       line(ctx,[[x+4,y+6],[x+4,y-65],[x+20,y-79]],'#77919a',3);
       ctx.fillStyle='#dda566';ctx.fillRect(x-5,y-44,5,7);
    }
    for(const [x,y,title,on,dx] of markers)tag(ctx,x,y,title,on,dx);
    ctx.restore();
 }
 function pick(p){
    const {scale,baseX,baseY}=metrics;if(!scale)return;
    const x=(p.x-baseX)/scale,y=(p.y-baseY)/scale;
    const found=[...hit].reverse().find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h+25);
    if(found)setFocus(found.id);
 }
 function choose(id){
    chosen=ship(id).id;$('fleet-picker').value=chosen;
    detail();draw();
 }
 function setFocus(id){
    focused=id;
    const item=units.find(o=>o.id===id);if(!item)return;
    if(item.type==='bay')choose(id==='berth-03'?chosen:item.asset);
    if(item.type==='door'){opened=!opened;sound('mechanical');}
    $('deck-status').textContent=item.label+' · 已选择设施';detail();draw();
 }
 function detail(){
    const o=units.find(a=>a.id===focused)||units[2];
    const s=ship(chosen),selected=ship(data.selected);
    $('ship-num').textContent=selected.id.toUpperCase();
    $('display-name').textContent=s.name;$('display-en').textContent=s.en;
    $('display-desc').textContent=s.description+' · '+s.speed+' 基础航速';
    $('display-image').src=s.display;
    const box=$('deck-detail');box.replaceChildren(el('p',o.label,'detail-meta'));
    if(o.type==='bay'){
       box.append(el('h2',s.name),el('p',s.description),el('p','基础航速 '+s.speed+' · 解锁需等级 '+s.level+' / 胜场 '+s.wins));
       const b=button(data.selected===s.id?'已选舰船':unlocked(s)?'选择这艘舰船':'尚未解锁',()=>{
          if(SiteBridge.select(data,s.id)){save();sound('confirmed');}else $('deck-status').textContent='选船失败：未解锁或存储不可用。';detail();
       });
       b.disabled=data.selected===s.id||!unlocked(s);box.append(b);
    }else if(o.type==='repair'){
       const [speed,hull,pulse]=stats(selected);
       box.append(el('h3',selected.name+' · 强化'),el('p','星尘 '+test.credits+' · 航速 '+speed+' · 护盾 '+hull+' · 脉冲 '+pulse.toFixed(2)+' s'));
       for(const [id,name] of Object.entries(label))box.append(el('p',name+' '+test.upgrades[id]+'/3 · 下级费用 '+(test.upgrades[id]>=3?'已满':cost(test.upgrades[id]))));
       box.append(SiteBridge.link('前往经典机库执行强化','hangar/#upgrade'),el('small','沿用原机库强化逻辑；甲板显示正式余额与等级。'));
    }else if(o.type==='go'){
       box.append(el('p','调度当前舰船 '+selected.name+'，前往模拟深空扇区。'),SiteBridge.link('进入深空探索','observatory/explore/'));
    }else if(o.type==='train'){
       box.append(el('p','使用正式航行训练，返回后可查看最新结算。'),SiteBridge.link('进入本地航行训练','hangar/voyage/'));
    }else if(o.type==='cargo'){
       box.append(el('h3',selected.name),el('p','已装配 · 护盾 '+test.upgrades.shield+'/3、脉冲 '+test.upgrades.pulse+'/3、推进 '+test.upgrades.drive+'/3。强化由经典机库执行。'),button('前往维修终端',()=>setFocus('repair')));
    }else if(o.type==='door'){
       box.append(el('p',opened?'气闸已打开。可返回经典舰船展示。':'气闸已关闭。'),button(opened?'关闭气闸':'打开气闸',()=>setFocus('airlock')),button('返回舰船展示',()=>setView('ship')));
    }else if(o.type==='help'){
       box.append(el('p','拖动或用方向键移动，加减键缩放。下方可按设备名称定位。维修区在左侧，指挥区在后侧，货柜和气闸在近侧。'),button('复位视角',()=>cp.reset()));
    }else if(o.type==='lift'){
       box.append(el('p','设备状态 · 载货升降循环，限速运行。'));
    }else{
       box.append(el('p','环境设备 · 为模拟机库照明和维修工位供能。'));
    }
    for(const b of $('locations').children)pressed(b,b.dataset.location===focused);
 }
 function setView(next){
    view=next;
    $('showcase').hidden=view==='deck';
    canvas.style.visibility=view==='deck'?'visible':'hidden';
    for(const [id,comp] of [['view-deck','deck'],['view-ship','ship']])pressed($(id),next===comp);
    for(const id of ['cam-out','cam-in','cam-reset'])$(id).disabled=next!=='deck';
    detail();draw();animate();
 }
 function tick(t){
    raf=0;
    if(!active||document.hidden||reduce()||view!=='deck')return;
    if(t-last>=51){last=t;now=t/1000;draw();}
    animate();
 }
 function animate(){if(!raf&&active&&!document.hidden&&!reduce()&&view==='deck')raf=requestAnimationFrame(tick);}
 $('fleet-picker').append(...fleet.map(s=>{const e=el('option',s.name+' / '+s.en);e.value=s.id;return e;}));
 $('fleet-picker').onchange=()=>{focused='berth-03';choose($('fleet-picker').value);};
 for(const o of units){
    if(o.type==='bay'&&o.id!=='berth-03')continue;
    const b=button(o.type==='bay'?'舰船泊位':o.label,()=>{if(view!=='deck')setView('deck');setFocus(o.id);});
    b.dataset.location=o.id;$('locations').append(b);
 }
 $('view-deck').onclick=()=>setView('deck');$('view-ship').onclick=()=>setView('ship');
 $('layout').onchange=()=>{layout=$('layout').value;dirty=true;$('sector-tag').textContent=layout==='b'?'B · 多层维修与指挥':'A · 完整工业停泊机库';cp.reset();};
 $('cam-out').onclick=()=>cp.zoom(cp.state.z/1.25);$('cam-in').onclick=()=>cp.zoom(cp.state.z*1.25);$('cam-reset').onclick=()=>cp.reset();
 const setFull=()=>{$('full').textContent=fullscreen()?'退出全屏':'全屏';};
 $('full').onclick=async()=>{
    if(document.fullscreenElement===stage)await document.exitFullscreen();
    else if(stage.classList.contains('full-fallback'))stage.classList.remove('full-fallback');
    else{try{await stage.requestFullscreen();}catch{stage.classList.add('full-fallback');}}
    setFull();
 };
 document.addEventListener('fullscreenchange',setFull);
 addEventListener('keydown',event=>{if(event.key==='Escape'&&stage.classList.contains('full-fallback')){stage.classList.remove('full-fallback');setFull();}});
 addEventListener('asset-ready',()=>{dirty=true;if(active)draw();});
 addEventListener('workspace',e=>{active=e.detail==='hangar';if(active){cp.resize();draw();animate();}});
 addEventListener('motion-change',()=>{draw();animate();});
 document.addEventListener('visibilitychange',animate);
 addEventListener('site-progress',()=>{detail();draw();});
 choose(chosen);setView('deck');
})();
