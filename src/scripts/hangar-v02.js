import {ROOT,selected,unlocked,setSelected,paintFor,setPaint,read,write,text,pressed,makeImages,sprite,stats,reduced,selectedKey,paintKey,clamp,missionKey,missionRecords,trainingModes} from './fleet-runtime.js';
import { recordUpgrade } from './living-state.js';

export function initHangar(root,api){if(!root||root.dataset.ready)return;root.dataset.ready='1';const fleet=JSON.parse(root.dataset.fleet),get=makeImages();let p=api.loadProgress(),ship=selected(fleet,p,api),scene='industrial',anim='dock',motion=!reduced(),startTime=performance.now(),launching=false,raf=0;
 const lightKey='pu.noir.hangar.light.v095a';
 let light=read(lightKey,'night')==='work'?'work':'night';
 const q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],canvas=q('.hv-stage canvas'),dialog=q('dialog'),other=dialog.querySelector('canvas');
 const labels={dock:'停泊待机',scan:'设备检查',start:'引擎点火',lift:'悬浮升空',cruise:'正常巡航',boost:'高速冲刺',shield:'护盾测试',damage:'受损模拟',return:'返航停泊'};
 const desc={shield:'护盾阵列：每一级增加一格护盾，抵御航行碰撞。',pulse:'脉冲核心：每级缩短 0.25 秒充能时间。',drive:'推进引擎：每级增加基础速度的 7%。'};
 function chooseAnim(a){anim=a;startTime=performance.now();pressed(root,'anim',a);text(root,'stage-status',labels[a]);}
 function render(){const st=stats(p,ship);text(root,'name',ship.name);text(root,'en',ship.en);text(root,'description',ship.description);text(root,'source',ship.source);text(root,'speed',`${st.speed} px/s`);text(root,'shield',`${st.shield} 格`);text(root,'pulse',`${st.pulse.toFixed(2)} s`);text(root,'credits',p.credits);text(root,'level',api.levelOf(p));text(root,'record',`累计经验 ${p.xp} · 航行 ${p.runs} 次 · 胜场 ${p.wins} · 最高分 ${p.best}`);text(root,'achievements',api.achievements(p).map(a=>(a.earned?'✓ ':'◇ ')+a.name).join(' · '));text(root,'unlocked',`${fleet.filter(s=>unlocked(s,p,api)).length} / ${fleet.length} 艘可用`);const ok=unlocked(ship,p,api);text(root,'available',ok?'可启航':'尚未解锁');q('[data-launch]').disabled=!ok||launching;pressed(root,'ship',ship.id);pressed(root,'paint',paintFor(ship.id));for(const s of fleet){const b=q(`[data-lock="${s.id}"]`);b.textContent=unlocked(s,p,api)?'已解锁':`LV ${s.level} · 胜场 ${s.wins}`;}for(const b of all('[data-upgrade]')){let id=b.dataset.upgrade,l=p.upgrades[id],cost=api.upgradeCost(l);q(`[data-upgrade-level="${id}"]`).textContent=`LV ${l}/3`;b.textContent=l>=3?'已满级':`${cost} 星尘`;b.disabled=l>=3||p.credits<cost;}compare();}
 function compare(){const target=fleet.find(s=>s.id===q('[data-compare]').value);if(!target){text(root,'comparison','');return}const a=stats(p,ship),b=stats(p,target);text(root,'comparison',`${target.name}：速度 ${b.speed} px/s（${b.speed-a.speed>=0?'+':''}${b.speed-a.speed}），护盾 ${b.shield} 格，脉冲 ${b.pulse.toFixed(2)} s`)}
 function image(c,name,x,y,w,h){const im=get(ROOT+'env/'+name);if(im)c.drawImage(im,x,y,w,h)}
 function tile(c,name,x,y,w,h,tw,th){const im=get(ROOT+'env/'+name);if(!im)return;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();for(let a=x;a<x+w;a+=tw)for(let b=y;b<y+h;b+=th)c.drawImage(im,a,b,tw,th);c.restore()}
 function draw(cv,t){const c=cv.getContext('2d'),W=cv.width,H=cv.height;if(!c)return;c.imageSmoothingEnabled=false;c.fillStyle='#0a1421';c.fillRect(0,0,W,H);const elapsed=motion?(t-startTime)/1000:0,phase=elapsed%3.2;
 const layer=(name)=>{
    if(scene==='night'&&name==='mid')return;
    const art={rear:'dock-scene',front:'dock-foreground'};
    const src=scene==='night'?'/media/noir-v095a/art/'+art[name]+'.png':'/media/hangar-v021/'+scene+'-'+name+'.png';
    const im=get(src);if(im)c.drawImage(im,0,0,W,H);
    if(scene==='night'&&name==='rear'){
       c.fillStyle=light==='work'?'#ffd49a26':'#321a6538';c.fillRect(0,0,W,H);
       const equipment=[
          ['factory-arm',85,178,102,158],['factory-bench',16,302,86,83],
          ['factory-press',690,188,73,161],['factory-console',619,220,78,74],
          ['factory-cart',596,299,128,91]
       ];
       for(const [sprite,x,y,w,h] of equipment){
          const prop=get('/media/noir-v095a/art/'+sprite+'.png');
          if(prop)c.drawImage(prop,x,y,w,h);
       }
       const flare=get('/media/night-shift/fx/flare_01.png');if(flare){c.globalAlpha=light==='work'?.86:.38;c.drawImage(flare,191,126,138,97);c.globalAlpha=1;}
    }
 };
 layer('rear');layer('mid');
 // Layered orthographic dock: original industrial modules, rear window and foreground rails.
 c.font='11px monospace';c.fillStyle='#aec7d0';c.fillText(scene==='lab'?'ENGINEERING / GRID':'H-01 / LANDING DECK',225,205);
 if(scene==='lab'){c.save();c.strokeStyle='#6db9c137';for(let i=225;i<590;i+=24){c.beginPath();c.moveTo(i,208);c.lineTo(i,435);c.stroke()}for(let i=208;i<435;i+=24){c.beginPath();c.moveTo(225,i);c.lineTo(590,i);c.stroke()}c.restore()}
 // Moving navigation lights and a distant maintenance shuttle, behind the ship.
 if(scene==='orbital'){const im=get('/media/hangar-v021/satellite.png');if(im){let a=motion?elapsed*.18:0;c.globalAlpha=.72;c.drawImage(im,220+Math.sin(a)*38,70+Math.cos(a)*7,44,44);c.globalAlpha=1}}
 for(let i=0;i<9;i++){c.fillStyle=scene==='lab'?'#8de5dc':(!motion||Math.floor(elapsed*3+i)%5!==0?'#d7b16a':'#537b84');c.fillRect(205+i*43,179,13,3);c.fillRect(205+i*43,449,13,3)}
 let engine=['start','lift','cruise','boost','return'].includes(anim),y=302,sz=ship.frame===128?220:140,x=400;if(anim==='lift')y-=motion?Math.min(44,phase*20):28;if(anim==='return')y-=motion?Math.max(0,45-phase*22):0;if(anim==='boost')y-=motion?Math.sin(phase)*12+10:10;if(launching){y-=Math.max(0,elapsed-.65)*225;engine=true;const door=Math.max(0,1-Math.min(1,elapsed/.8));c.fillStyle='#283d4a';c.fillRect(155,0,245*door,89);c.fillRect(645-245*door,0,245*door,89);c.strokeStyle='#bca36b';c.strokeRect(155,0,245*door,89);c.strokeRect(645-245*door,0,245*door,89)}if(anim==='cruise'&&motion)y+=Math.sin(elapsed*1.4)*3;
 c.save();c.globalAlpha=.45;c.fillStyle='#07111d';c.beginPath();c.ellipse(400,318,sz*.43,sz*.48,0,0,Math.PI*2);c.fill();c.restore();sprite(c,get,ship,x,y,sz,elapsed,{engine,shield:anim==='shield',pulse:anim==='scan'&&scene==='lab',damage:anim==='damage',paint:paintFor(ship.id),boost:anim==='boost',fx:motion});
 if(anim==='scan'||scene==='lab'){c.strokeStyle='#88dfea';c.lineWidth=1;const sy=175+(motion?(elapsed*58)%190:90);c.beginPath();c.moveTo(255,sy);c.lineTo(545,sy);c.stroke();c.fillStyle='#90d9e6';c.fillText('SCAN / SYSTEMS',465,172)}
 for(let i=0;i<8;i++){c.fillStyle=(!motion||Math.floor(elapsed*2+i)%3)?'#5ea2a2':'#e7ad63';c.fillRect(150,158+i*31,5,9);c.fillRect(645,158+i*31,5,9)}
 layer('front');c.fillStyle='#a6bdcc';c.font='11px monospace';c.fillText(labels[anim]??'',18,H-14);}
 let lastPaint=0;
 function loop(t){
    raf=0;
    if(document.hidden)return;
    if(motion||t-lastPaint>110){draw(canvas,t);if(dialog.open)draw(other,t);lastPaint=t;}
    raf=requestAnimationFrame(loop);
 }
 function stopRendering(){if(raf)cancelAnimationFrame(raf);raf=0;}
 function resumeRendering(){if(!raf&&!document.hidden)raf=requestAnimationFrame(loop);}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRendering();else resumeRendering();});
 const syncLights=()=>{q('[data-night-lights]').hidden=scene!=='night';pressed(root,'night-light',light);};
 all('[data-night-light]').forEach(b=>b.onclick=()=>{
    light=b.dataset.nightLight;
    try{localStorage.setItem(lightKey,light);}catch{}
    syncLights();
 });
 try{light=localStorage.getItem(lightKey)==='work'?'work':'night';}catch{}
 syncLights();
 all('[data-scene]').forEach(b=>b.onclick=()=>{scene=b.dataset.scene;pressed(root,'scene',scene);syncLights();q('.hv-hotspots').hidden=scene!=='lab';chooseAnim(scene==='lab'?'scan':'dock')});all('[data-anim]').forEach(b=>b.onclick=()=>{if(!launching)chooseAnim(b.dataset.anim)});all('[data-ship]').forEach(b=>b.onclick=()=>{if(launching)return;ship=fleet.find(s=>s.id===b.dataset.ship);if(unlocked(ship,p,api)){setSelected(ship.id);text(root,'message',`已选择 ${ship.name}`)}else{text(root,'message',`预览锁定舰船：达到 LV ${ship.level} 且胜场 ${ship.wins} 后解锁`)}chooseAnim('dock');render()});all('[data-upgrade]').forEach(b=>b.onclick=()=>{let current=api.loadProgress();if(api.purchase(current,b.dataset.upgrade)&&api.saveProgress(current)){p=current;void recordUpgrade().catch(()=>{});chooseAnim('scan');text(root,'message','强化完成，已同步航行训练。')}else{text(root,'message','星尘不足、已满级或存档不可写。')}render()});all('[data-part]').forEach(b=>b.onclick=()=>{text(root,'part-info',desc[b.dataset.part]);chooseAnim(b.dataset.part==='shield'?'shield':b.dataset.part==='drive'?'start':'scan');q(`[data-upgrade="${b.dataset.part}"]`).focus()});all('[data-paint]').forEach(b=>b.onclick=()=>{setPaint(ship.id,Number(b.dataset.paint));render()});q('[data-compare]').onchange=compare;q('[data-motion]').onclick=()=>{motion=!motion;q('[data-motion]').setAttribute('aria-pressed',String(motion));text(root,'motion',`动效：${motion?'开':'关'}`)};q('[data-motion]').setAttribute('aria-pressed',String(motion));text(root,'motion',`动效：${motion?'开':'关'}`);q('[data-display]').onclick=()=>dialog.showModal();q('[data-close-display]').onclick=()=>dialog.close();q('[data-launch]').onclick=()=>{if(launching||!unlocked(ship,p,api))return;setSelected(ship.id);if(!motion){location.href='/hangar/voyage/';return}launching=true;chooseAnim('lift');render();text(root,'message','离港程序启动 · 可通过快速进入训练跳过');setTimeout(()=>location.href='/hangar/voyage/',2200)};
 q('[data-export]').onclick=()=>{const data={format:'mpc-fleet-backup-v1',progress:api.loadProgress(),ship:selected(fleet,api.loadProgress(),api).id,paints:read(paintKey,{}),missions:missionRecords()};const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='pixel-universe-fleet-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};/* File import closed. */
 window.addEventListener('pagehide',stopRendering);window.addEventListener('pageshow',e=>{if(e.persisted){p=api.loadProgress();ship=selected(fleet,p,api);render();resumeRendering()}});let returned=false;try{returned=sessionStorage.getItem('pu.voyage.return.v1')==='1';sessionStorage.removeItem('pu.voyage.return.v1')}catch{}chooseAnim(returned?'return':'dock');render();resumeRendering()
}
