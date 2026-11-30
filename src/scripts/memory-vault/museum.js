import { exhibits, scenes, quest, startingOrder } from './catalog.js';
import { defaultSettings, loadState, saveState, localMotion } from './storage.js';
import { mountArchive } from './archive.js';
import { openArcade } from './arcade.js';
import { wings, displays, positionsByRoom, crystalColors, bottleColors, openRobot, openHook, openCulture, openGemGame, robotChassis } from './wings.js';
const cards = new Map(exhibits.map(e=>[e.id,e]));
const exhibitsOnStage = displays;
const areaNames={hall:'中央大厅',secret:'地下信号展馆',...Object.fromEntries(wings.map(w=>[w.id,w.name]))};
const positions=[[19,68],[80,68],[49,62],[34,77],[66,76],[11,90],[28,94],[48,92],[70,94],[89,90]];

const models=[['晨弧号','scout'],['框架号','atlas'],['镜迹号','shadow']];
const bladeColors=[['青蓝','#63ffdd'],['暖金','#ffbe6c'],['紫罗兰','#ed7dff'],['日焰','#ff6c88']];
const thresholds={arcade:12};
const el=(tag,text,className)=>{
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(className)node.className=className;
  return node;
};
const pressed=(node,value)=>node?.setAttribute('aria-pressed',String(value));
function readyImage(url) {
  const image=new Image();
  image.src=url;
  return image.decode();
}

export function mountMuseum(root) {
  const get=q=>root.querySelector(q);
  const all=q=>[...root.querySelectorAll(q)];
  const byAction=name=>get('[data-action="'+name+'"]');
  const assets=root.dataset.assets;
  const archiveOnly=root.hasAttribute('data-archive-only');
  const archiveViews=new Set(['archive','interests','curate']);
  const dialog=get('[data-dialog]');
  const panel=get('[data-layout]');
  const small=matchMedia('(max-width: 680px)');
  let state=loadState(), view=root.dataset.initial || 'hall', selected='SW04', folded=false, carouselPage=0, sceneToken=0, playingAudio, liveLayer=0, shownScene=0, scanTimer;
  let editing=false, undo=[], drag=null, decorRoom='';
  const stages=Object.fromEntries(wings.map(w=>[w.id,w]));
  const notify=message=>{get('[data-status]').textContent=message;};
  const item=id=>state.states[id] ||= {};
  const artPath=name=>assets+name+'.png';
  function sprites(id){
    const s=item(id), card=cards.get(id);
    if(id==='SW04')return models[s.model||0][1];
    if(id==='SW01'||id==='SA02')return (id==='SW01'?'blade-':'hook-')+(Math.round((s.angle||0)/45)%8);
    if(id==='RM04')return 'bottle-emblem-'+bottleColors[s.color||0][1];
    if(id==='GM01') return 'crystal-emblem-'+crystalColors[s.color||0][1];
    return card.sprite;
  }
  function roomItems(zone){
    const base=displays[zone]||[];
    const visible=[...base.filter(id=>!state.layout[id]||state.layout[id].zone===zone||quest.some(step=>step[0]===id)), ...Object.keys(state.layout).filter(id=>state.layout[id].zone===zone&&!base.includes(id))];
    const defaultOrder=state.order.length===startingOrder.length&&state.order.every((id,index)=>id===startingOrder[index]);
    return defaultOrder?visible:visible.sort((a,b)=>state.order.indexOf(a)-state.order.indexOf(b));
  }
  function coordinates(zone,id){
    const order=roomItems(zone);
    const original=(positionsByRoom[zone]||positions)[Math.max(0,order.indexOf(id))]||[52,85];
    const saved=state.layout[id]?.zone===zone ? state.layout[id] : null;
    return saved || {zone,x:original[0],y:original[1],scale:1,angle:0,layer:1,flip:false};
  }
  const bounded=(value,low,high)=>Math.round(Math.max(low,Math.min(value,high)));
  function changeLayout(id,next,{opens=false,check=false}={}){
    if(!wings.some(w=>w.id===next.zone)||!id)return;
    if(check && roomItems(next.zone).some(other=>{
      if(other===id)return false;
      const p=coordinates(next.zone,other);
      return Math.hypot(p.x-next.x,(p.y-next.y)*1.65)<9;
    })){notify('这个位置与另一件展品重叠。');drawPins();return;}
    undo.push({id,data:state.layout[id],view});if(undo.length>30)undo.shift();
    state.layout[id]=next;
    if(opens){view=next.zone;selected=id;}
    save();render();notify('已保存展位。');
  }
  const shiftLayout=(dx,dy)=>{
    const current=coordinates(view,selected);
    changeLayout(selected,{...current,x:bounded(current.x+dx,8,92),y:bounded(current.y+dy,32,97)},{check:true});
  };
  const save=()=>{try{saveState(state);}catch{notify('浏览器无法保存展馆设置。当前调整仅在本页有效。');}};
  function play(name='button-click') {
    if(!state.sound || document.hidden)return;
    let volume=0.42;
    try{
      const shared=JSON.parse(localStorage.getItem('pu.audio.nightShift.v1'));
      if(shared && Number.isFinite(shared.main) && Number.isFinite(shared.effects))volume=Math.max(0,Math.min(1,shared.main*shared.effects/10000));
    }catch{}
    if(!volume)return;
    if(playingAudio)playingAudio.pause();
    playingAudio=new Audio(assets+name+'.ogg');playingAudio.volume=volume;
    playingAudio.play().catch(()=>{});
  }
  function showDialog(title,content) {
    get('[data-dialog-title]').textContent=title;
    get('[data-dialog-body]').replaceChildren(content);
    if(!dialog.open)dialog.showModal();
    else get('[data-dialog] [data-action=close]').focus();
  }
  dialog.addEventListener('close',()=>playingAudio?.pause());
  const archive=mountArchive({root,showDialog,notify,openView,currentState:()=>state,restoreState:value=>{
    const sound=state.sound;state=value;state.sound=sound;save();render();
  }});
  function makeButton(label,action,options={}) {
    const node=el('button',label,options.primary?'mv2-primary':'');
    node.type='button';node.dataset.command=action;
    if(options.value!==undefined)node.dataset.value=options.value;
    if(options.disabled)node.disabled=true;
    if(options.pressed!==undefined)pressed(node,options.pressed);
    return node;
  }
  function showGuide(map=false) {
    const body=el('div');
    body.append(el('p',map?'从地图直接前往展区，也可从大厅点选展品。':'选一件展品开始检视。失落信号任务可随时开启，私人收藏与记忆始终可直接访问。'));
    const list=el('ol');
    const names={hall:'收藏大厅 · 窗景与展馆导览',galaxy:'古代星系 · 光刃、机器人、全息船坞',lab:'机械实验室 · 钩索、数据匣、作品感想',rift:'异次元展馆 · 探测器、折跃环、瓶中宇宙',archive:'私人记忆档案',interests:'兴趣收藏',curate:'私人策展'};
    for(const [area,label] of Object.entries(names)){
      const row=el('li');row.append(makeButton(label,'jump',{value:area}));list.append(row);
    }
    body.append(list);showDialog(map?'展馆地图':'展馆导览',body);
  }
  function journal() {
    const body=el('div');
    const seen=state.seen.length, best=state.best;
    body.append(el('p','已检视 '+seen+' / '+exhibits.length+' 件展品。'));
    body.append(el('p',state.quest===quest.length?'已登记隐藏展品 · 失落信号记录体':'隐藏展品待登记 · 失落信号记录体'));
    body.append(el('p','星尘打捞最高 '+best+' 枚碎片'+(best>=thresholds.arcade?' · 已获得远环徽章':' · 12 枚解锁远环徽章')));
    const list=el('ul');
    for(const id of state.seen)if(cards.has(id))list.append(el('li',cards.get(id).name));
    body.append(list,makeButton('重置失落信号','request-reset'));
    showDialog('探索图鉴',body);
  }
  async function scene() {
    if(archiveOnly)return;
    const index=state.scene;
    const [name,label,location]=scenes[index];
    const token=++sceneToken;
    if(shownScene!==index) {
      const layer=1-liveLayer, url=assets+'scene-'+name+'.webp';
      try {
        await readyImage(url);
        if(token!==sceneToken)return;
        const active=get('[data-layer="'+layer+'"]');
        active.src=url;
        active.dataset.live='true';
        get('[data-layer="'+liveLayer+'"]').dataset.live='false';
        liveLayer=layer;shownScene=index;
        get('[data-room]').dataset.sky=name;
        get('[data-scene-name]').textContent=label;
        get('[data-coordinates]').textContent=location;
        get('[data-scene-progress]').textContent=(index+1)+' / '+scenes.length;
      }catch{notify('窗景文件暂时不可用，已保留当前画面。');}
    }
    const reduced=state.motion==='low' || localMotion();
    get('[data-window-state]').textContent=state.locked?'当前窗景已锁定':!state.auto?'手动浏览':reduced?'自动轮换因减少动效已暂停':'20 秒轮换';
    byAction('auto').textContent=state.auto?'暂停':'自动';
    byAction('lock').textContent=state.locked?'解锁':'锁定';
    pressed(byAction('auto'),state.auto);pressed(byAction('lock'),state.locked);
    for(const action of ['prev-scene','next-scene','auto'])byAction(action).disabled=state.locked;
  }
  function cycle(direction) {
    if(state.locked)return;
    state.scene=(state.scene+direction+scenes.length)%scenes.length;save();scene();
    const control=get('[data-preference=scene]');if(control)control.value=String(state.scene);
  }
  let timer;
  function schedule() {
    clearInterval(timer);
    if(archiveOnly)return;
    timer=setInterval(()=>{
      if(!document.hidden && !panel.hidden && state.auto && !state.locked && state.motion!=='low' && !localMotion())cycle(1);
    },20000);
  }
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{applyLook();scene();});
  new MutationObserver(()=>{applyLook();scene();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion','data-reduce-motion']});
  function applyLook() {
    for(const key of ['light','case','decor'])root.dataset[key]=state[key];
    root.dataset.motion=state.motion==='low'||localMotion()?'low':'system';
  }
  function openView(target) {
    if(archiveOnly && !archiveViews.has(target))return;
    if (target === 'arcade') return;
    if(target==='secret' && state.quest<8){notify('需要通过折跃环进入隐藏展馆。');return;}
    view=target;carouselPage=0;
    editing=false;
    if(stages[target]&&!state.locked)state.scene=stages[target].sky;
    const list=exhibitsOnStage[view]?roomItems(view):null;
    if(list && !list.includes(selected))selected=list[0];
    if(view==='hall')selected=selected || 'SW04';
    render();
    if(!panel.hidden && !small.matches && Boolean(stages[target]))get('[data-room]').focus({preventScroll:true});
  }
  function inspect(id,focus=false) {
    if(archiveOnly)return;
    const card=cards.get(id);if(!card||card.zone==='arcade')return;
    if(!exhibitsOnStage[view] && view!=='hall')view=card.zone==='secret'&&state.quest<8?'hall':card.zone;
    if(exhibitsOnStage[view] && !roomItems(view).includes(id))view=card.zone==='secret'&&state.quest<8?'hall':card.zone;
    selected=id; folded=false;
    if(!state.seen.includes(id))state.seen.push(id);
    if(view==='hall')carouselPage=Math.max(0,Math.floor(state.order.filter(key=>key!=='EX03'||state.quest>=8).indexOf(id)/10));
    save();render();
    if(focus && !small.matches)get('[data-inspector] header button').focus({preventScroll:true});
    if(focus && small.matches)get('[data-inspector]').scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function questUI() {
    const q=state.quest;
    get('[data-quest]').textContent=q===quest.length?'任务完成 · 远环记录体已入藏。':(q+1)+' / '+quest.length+'　'+quest[q][1];
    const steps=get('[data-steps]');
    steps.setAttribute('aria-label','失落信号进度 '+q+' / '+quest.length);
    steps.replaceChildren(...quest.map((_,i)=>{const mark=el('i');mark.dataset.done=String(i<q);mark.setAttribute('aria-hidden','true');return mark;}));
    byAction('quest-next').disabled=q===quest.length;
    get('[data-secret-status]').textContent=q===quest.length?'隐藏记录体已登记。在探索图鉴中可以回看。':'已确认坐标 08–41。为这件藏品写入本地探索图鉴。';
    byAction('claim').disabled=q!==8;
  }
  function advance(from,message) {
    if(state.quest===from)state.quest++;
    if(message)notify(message);
  }
  function drawPins() {
    const area=exhibitsOnStage[view];
    const order=area ? roomItems(view) : [];
    const available=view==='hall' ? order.slice(carouselPage*10,(carouselPage+1)*10) : order;
    const target=get('[data-hotspots]');
    target.replaceChildren();
    available.forEach((id,index)=>{
      const card=cards.get(id);
      const placement=coordinates(view,id);let {x,y}=placement;
      if(id==='SW02' && item(id).shifted)x+=5;
      const button=makeButton('','inspect',{value:id,pressed:selected===id});
      button.className='mv2-pin';button.dataset.exhibitId=id;
      button.style.setProperty('--x',x+'%');button.style.setProperty('--y',y+'%');
      button.style.setProperty('--z',String(Math.round(y)+(placement.layer-1)*110+120));
      button.style.setProperty('--pin-angle',placement.angle+'deg');button.style.setProperty('--pin-scale',String([.72,1,1.22,1.48][placement.scale]));
      button.style.setProperty('--pin-flip',placement.flip?'-1':'1');
      if(editing)button.setAttribute('title','拖动布置，或选择后用方向按钮位置');
      if(id==='SW02'){
        button.dataset.awake=String(item(id).awake===true);
        button.dataset.moving=String(item(id).moving===true);
      }
      const pic=el('img');pic.src=artPath(sprites(id));pic.alt='';pic.draggable=false;
      if(id==='SW01' && item(id).on)pic.style.filter='drop-shadow(0 0 7px '+bladeColors[item(id).color||0][1]+')';
      button.append(pic,el('span',card.name));target.append(button);
    });
    if(view==='hall'&&order.length>10) {
      const button=makeButton(carouselPage?'第一页展品':'更多展品','more-pins');
      button.className='mv2-more-pins';target.append(button);
    }
  }
  function inspection() {
    const card=cards.get(selected);
    const s=item(selected);
    const shell=get('[data-inspection]');
    const preview=el('div',null,'mv2-art');
    const img=el('img');img.alt='';
    img.src=artPath(sprites(selected));
    const content=el('div');
    const header=el('p',card.id+' / '+(areaNames[card.zone]||'博物馆'),'mv2-caption');
    const name=selected==='SW04' ? card.name+' · '+models[s.model||0][0] : card.name;
    content.append(header,el('h2',name),el('p',card.description));
    const buttons=el('div',null,'mv2-actions');
    const add=(label,cmd,options)=>buttons.append(makeButton(label,cmd,options));
    preview.append(img);
    preview.style.setProperty('--angle',(['SW01','SA02'].includes(selected)?0:(s.angle||0))+'deg');
    if(selected==='SW01'){
      preview.dataset.blade=String(Boolean(s.on));
      preview.style.setProperty('--tone',bladeColors[s.color||0][1]);
      img.style.filter=s.on?'brightness(1.4) hue-rotate('+[0,220,85,150][s.color||0]+'deg) drop-shadow(0 0 12px '+bladeColors[s.color||0][1]+')':'';
      add(s.on?'关闭光刃':'启动光刃','toggle-blade',{primary:true,pressed:Boolean(s.on)});
      add('光谱 · '+bladeColors[s.color||0][0],'color');add('旋转','rotate');
    }
    if(selected==='SW02'){
      preview.dataset.orbit=String(Boolean(s.awake));
      preview.style.setProperty('--shift',s.shifted?'20px':'0px');
      add(s.awake?'休眠':'唤醒','robot',{primary:true,pressed:Boolean(s.awake)});
      add('巡视','move',{disabled:!s.awake});add('停靠维修台','dock',{disabled:!s.awake});
    }
    if(selected==='SW04'){
      preview.dataset.glow=String(s.projection!==false);
      add('切换舰船','model',{primary:true});add('旋转','rotate');add('全息投影','projection',{pressed:s.projection!==false});
    }
    if(selected==='RM01'){
      preview.dataset.portal=String(Boolean(s.open));
      if(s.open){
        const animated=el('span',null,'mv3-strip mv3-portal');animated.style.setProperty('--steps',24);preview.prepend(animated);
      }
      add(s.open?'关闭折跃环':'开启折跃环','gate',{primary:true,pressed:Boolean(s.open)});
      add('调谐窗景','next-scene',{disabled:!s.open||state.locked});add('穿过通道','enter',{disabled:!s.open});
    }
    if(selected==='RM03'){
      preview.dataset.scanning=String(Boolean(s.scanning));
      add('扫描波段','scan',{primary:true,disabled:Boolean(s.scanning)});
    }
    if(selected==='RM04'){
      preview.dataset.orbit=String(s.projection!==false);
      preview.dataset.bottle='true';
      preview.dataset.glow='true';preview.style.setProperty('--tone',bladeColors[s.color||0][1]);
      if(s.projection!==false){
        const [label,color]=bottleColors[s.color||0];const count={blue:8,green:7,gold:1,pink:1}[color];
        if(count>1){
          const strip=el('span',null,'mv3-strip mv3-bottle');strip.style.setProperty('--steps',count);
          strip.style.backgroundImage='url("'+artPath('bottle-'+color)+'")';img.hidden=true;preview.prepend(strip);
        }
      }
      content.append(el('small','样品光谱 '+bottleColors[s.color||0][0]));
      add('切换光谱','color',{primary:true});add('星体运动','projection',{pressed:s.projection!==false});
    }
    if(selected==='SA02'){
      preview.dataset.extended=String(Boolean(s.extended));
      add(s.extended?'回收钩索':'伸出钩索','hook',{primary:true,pressed:Boolean(s.extended)});add('旋转','rotate');add('命中测试','hook-test');
    }
    if(selected==='SA03'){
      preview.dataset.glow=String(Boolean(s.decoded));
      if(state.quest===3)add('确认数据匣','find-cube',{primary:true});
      add(s.inserted?'取出数据匣':'插入数据匣','insert',{primary:true,pressed:Boolean(s.inserted)});
      add('解码','decode',{disabled:!s.inserted});add('读取坐标','coordinates',{disabled:!s.decoded});
      add('关联记忆','link-memory',{disabled:!s.decoded});add('打开关联','open-linked',{disabled:!s.note});
    }
    if(selected==='SA04'){add('记录作品感想','reference',{primary:true});add('作品参考','jump',{value:'interests'});}
    if(selected==='RB01'){
      img.hidden=true;preview.prepend(robotChassis(assets,state.robot));
      add('组装机器人','assemble',{primary:true});
    }
    if(selected==='GM01'){
      const [label,color]=crystalColors[s.color||0];
      const strip=el('span',null,'mv3-strip mv3-crystal');
      const frames=color==='night'?24:11;
      strip.style.setProperty('--steps',frames);strip.style.backgroundImage='url("'+artPath(color==='night'?'crystal-night':'gem-'+color)+'")';
      img.hidden=true;preview.prepend(strip);add('下一晶体 · '+label,'color',{primary:true});
    }
    if(selected==='GM02'){add('开始晶体街机','gem-game',{primary:true});content.append(el('p','最好成绩 '+state.gemBest+' 轮'));}
    if(selected==='GR01'){add('打开照片墙','open-album',{primary:true});add('写一段记忆','new-memory');}
    if(selected.startsWith('AV'))add('记录这件藏品','new-interest');
    if(selected==='EX01'){add('启动街机','game',{primary:true});content.append(el('p','最高纪录 '+state.best+' 枚碎片'));}
    if(selected==='EX02'){add('切换舱内灯光','cycle-light',{primary:true});add('更换展柜','cycle-case');}
    if(selected==='EX03'){add('查看探索图鉴','journal',{primary:true});if(state.quest===8)add('登记展品','claim');}
    if(selected==='EX04')add('打开收藏架','jump',{value:'interests',primary:true});
    if(selected==='EX05')add('打开记忆档案','jump',{value:'archive',primary:true});
    if(selected==='EX06')add('打开策展工作台','jump',{value:'curate',primary:true});
    shell.replaceChildren(preview,content,buttons);
  }
  function curator() {
    all('[data-preference]').forEach(control=>{control.value=String(state[control.dataset.preference]);});
    const list=get('[data-order]');
    list.replaceChildren(...state.order.map((id,index)=>{
      const row=el('div');row.append(el('span',String(index+1).padStart(2,'0')+'　'+cards.get(id).name));
      const controls=el('div',null,'mv2-actions');
      const up=makeButton('↑','move-slot',{value:index+':-1',disabled:index===0});
      const down=makeButton('↓','move-slot',{value:index+':1',disabled:index===state.order.length-1});
      up.setAttribute('aria-label','提前'+cards.get(id).name);down.setAttribute('aria-label','后移'+cards.get(id).name);
      controls.append(up,down);row.append(controls);return row;
    }));
    const presets=get('[data-presets]');
    presets.replaceChildren(...state.presets.map((p,i)=>makeButton('应用「'+p.name+'」','preset',{value:i})));
  }
  function renderExtras(){
    const box=get('[data-scene-extras]');
    box.replaceChildren();
    const current=stages[view];
    if(!current){box.hidden=true;return;}
    box.hidden=false;
    const text=el('p',current.description);
    const controls=el('div',null,'mv2-actions');
    const add=(label,action)=>controls.append(makeButton(label,action));
    if(view==='galaxy')add('星系作品年表','culture');
    if(view==='lab'){add('机械装配','assemble');add('钩索测试 · 最佳 '+state.hookBest,'hook-test');}
    if(view==='arcade'){add('打捞 · '+state.best+' 碎片','game');add('晶体记忆 · '+state.gemBest+' 轮','gem-game');}
    if(view==='media')add('管理影音收藏','open-collections');
    if(view==='garden'){add('我的照片墙','open-album');add('新建胶囊','new-memory');}
    add(editing?'退出布置':'编辑展位','edit-places');
    box.append(text,controls);
    get('[data-layout-tools]').hidden=!editing;
    get('[data-grid]').checked=state.grid;
    get('[data-relocate]').value=view;
    const fixed=['SW02','SA03','RM03','RM01','EX03'].includes(selected);
    byAction('layout-move').disabled=fixed;
    byAction('layout-undo').disabled=!undo.length;
  }
  function render() {
    if(archiveOnly && !archiveViews.has(view))view='archive';
    const inScene=Boolean(displays[view]);
    panel.hidden=!inScene;
    all('[data-panel]').forEach(el=>{el.hidden=el.dataset.panel!==view;});
    all('[data-view]').forEach(el=>el.setAttribute('aria-current',String(el.dataset.view===view)));
    get('[data-dock]').hidden=!inScene;
    get('[data-location]').textContent=areaNames[view]||areaNames.hall;
    get('[data-room]').dataset.zone=view;
    get('[data-room]').dataset.editing=String(editing);
    get('[data-room]').dataset.grid=String(editing&&state.grid);
    get('[data-atrium-status]').textContent='已见 '+state.seen.length+' / '+exhibits.length+' 件 · 失落信号 '+state.quest+' / '+quest.length;
    if(inScene && decorRoom!==view){
      decorRoom=view;
      get('[data-stage-decoration]').replaceChildren(...({
        lab:['bulkhead','workbench','fixture','lab-vent'],galaxy:['window-planet'],rift:['gate'],
        arcade:['tile-carpet','lcd'],media:['radio','vhs'],garden:['garden-tree'],secret:['bulkhead']
      }[view]||[]).map((name,index)=>{
        const img=el('img');img.alt='';img.src=artPath(name);img.dataset.prop=String(index);return img;
      }));
    }
    get('[data-inspector]').hidden=folded;
    get('.mv2-show-inspector').hidden=!folded || !inScene;
    get('[data-layout]').dataset.wide=String(folded);
    byAction('fold').setAttribute('aria-expanded',String(!folded));
    byAction('sound').textContent=state.sound?'音效开':'音效关';pressed(byAction('sound'),state.sound);
    applyLook();questUI();scene();
    if(inScene){drawPins();inspection();renderExtras();}
    if(view==='curate' && !archiveOnly)curator();
  }
  function updateEffect(name) {
    save();render();
    const current=root.querySelector('[data-inspection] [data-command="'+name+'"]:not(:disabled)');
    if(current && document.activeElement===document.body)current.focus({preventScroll:true});
  }
  function scan() {
    const s=item('RM03');if(s.scanning)return;
    s.scanning=true;notify('正在校读 08–41 波段…');render();play('scan');
    clearTimeout(scanTimer);
    scanTimer=setTimeout(()=>{
      s.scanning=false;
      if(state.quest===0)advance(0,'已启动探测器。复扫刚才的跳频。');
      else if(state.quest===1)advance(1,'探测到重复脉冲。请唤醒维护机器人读取工位记录。');
      else notify('同一坐标仍在发出重复脉冲。');
      updateEffect('scan');
    },state.motion==='low'||localMotion()?40:650);
  }
  function claim() {
    if(state.quest===8){advance(8,'隐藏藏品已入馆。');if(!state.seen.includes('EX03'))state.seen.push('EX03');save();render();play('confirmed');}
    journal();
  }
  const actions={
    guide:()=>showGuide(),map:()=>{openView('hall');},journal,claim,scan,
    'atrium-quest':()=>actions['quest-next'](),
    'open-album':()=>{openView('archive');get('button[data-mode=album]').click();},
    'open-collections':()=>openView('interests'),
    'edit-places':()=>{editing=!editing;const id=selected;render();get('[data-exhibit-id="'+id+'"]')?.focus({preventScroll:true});},
    nudge:value=>shiftLayout(...value.split(':').map(Number)),
    'layout-scale':()=>{const p=coordinates(view,selected);changeLayout(selected,{...p,scale:(p.scale+1)%4});},
    'layout-spin':()=>{const p=coordinates(view,selected);changeLayout(selected,{...p,angle:(p.angle+45)%360});},
    'layout-layer':()=>{const p=coordinates(view,selected);changeLayout(selected,{...p,layer:(p.layer+1)%3});},
    'layout-flip':()=>{const p=coordinates(view,selected);changeLayout(selected,{...p,flip:!p.flip});},
    'layout-undo':()=>{
      const last=undo.pop();if(!last)return;
      if(last.data)state.layout[last.id]=last.data;else delete state.layout[last.id];
      view=last.view;selected=last.id;save();render();notify('已撤销一次布置。');
    },
    'layout-move':()=>{
      if(['SW02','SA03','RM03','RM01','EX03'].includes(selected))return;
      const zone=get('[data-relocate]').value;if(zone===view)return;
      const p=coordinates(zone,selected);
      changeLayout(selected,{...p,zone,x:52,y:83},{opens:true,check:true});
    },
    assemble:()=>openRobot({assets,selection:state.robot,showDialog,save:variant=>{
      state.robot=variant;save();dialog.close();render();notify('装配方案已入藏。');
    }}),
    culture:()=>openCulture({showDialog,collection:state.tracked,save}),
    'hook-test':()=>openHook({assets,showDialog,score:hits=>{state.hookBest=Math.max(state.hookBest,hits);save();get('[data-scene-extras]').dataset.score=String(state.hookBest);}}),
    'gem-game':()=>openGemGame({assets,showDialog,score:value=>{state.gemBest=Math.max(state.gemBest,value);save();}}),
    close:()=>dialog.close(),
    fold:()=>{folded=!folded;render();get(folded?'.mv2-show-inspector':'[data-inspector] [data-action=fold]').focus();},
    sound:()=>{state.sound=!state.sound;render();if(state.sound)play();else playingAudio?.pause();},
    auto:()=>{state.auto=!state.auto;save();scene();schedule();},
    lock:()=>{state.locked=!state.locked;save();scene();schedule();},
    'prev-scene':()=>{cycle(-1);schedule();},'next-scene':()=>{cycle(1);schedule();},
    'new-memory':archive.newMemory,'new-interest':archive.newInterest,export:archive.exportBackup,
    'preview-layout':()=>openView('hall'),
    'quest-next':()=>{const id=quest[state.quest]?.[0];if(id){openView(cards.get(id).zone);inspect(id,true);}},
    'more-pins':()=>{carouselPage=1-carouselPage;drawPins();get('.mv2-more-pins')?.focus({preventScroll:true});},
    inspect:id=>{
      if(id==='SA03' && state.quest===3)advance(3,'数据匣已找到。插入终端后尝试解码。');
      inspect(id,true);
    },
    jump:area=>{if(dialog.open)dialog.close();openView(area);},
    reference:archive.logReference,'link-memory':archive.linkMemory,'open-linked':archive.openLinked,
    game:()=>openArcade({root,assets,showDialog,play,score:value=>{
      if(value>state.best){state.best=value;save();if(value===thresholds.arcade)notify('远环徽章已解锁。');}
      return state.best;
    }}),
    enter:()=>{
      if(state.quest===7)advance(7,'已进入地下信号展馆。');
      if(state.quest<8){notify('通道缺少异常坐标。继续失落信号任务即可找到。');return;}
      save();openView('secret');inspect('EX03');
    },
    'request-reset':()=>{
      const content=el('div');content.append(el('p','将复位失落信号和任务设备。已见图鉴、私人记忆及街机纪录会保留。'),makeButton('确认重置','reset-quest'));
      showDialog('重置失落信号',content);
    },
    'reset-quest':()=>{
      clearTimeout(scanTimer);state.quest=0;
      const note=item('SA03').note;
      for(const id of ['RM01','RM03','SA03','SW02'])delete state.states[id];
      if(note)item('SA03').note=note;
      dialog.close();if(view==='secret')openView('hall');
      updateEffect('reset-quest');notify('失落信号已复位。');
    },
    'reset-layout':()=>{Object.assign(state,defaultSettings());save();render();notify('已恢复默认布置。');},
    preset:index=>{
      const preset=state.presets[Number(index)];if(!preset)return;
      const {name,...look}=preset;
      Object.assign(state,look,{order:[...look.order]});save();render();notify('已应用「'+name+'」。');
    },
    'move-slot':value=>{
      const [index,direction]=value.split(':').map(Number), other=index+direction;
      if(other<0||other>=state.order.length)return;
      [state.order[index],state.order[other]]=[state.order[other],state.order[index]];
      save();curator();
      root.querySelector('[data-command=move-slot][data-value="'+other+':'+direction+'"]:not(:disabled)')?.focus();
    }
  };
  const effects={
    'toggle-blade':s=>{s.on=!s.on;play('mechanical');},
    color:s=>{s.color=((s.color||0)+1)%bladeColors.length;},
    rotate:s=>{s.angle=((s.angle||0)+45)%360;},
    model:s=>{s.model=((s.model||0)+1)%models.length;},
    projection:s=>{s.projection=s.projection===false;},
    robot:s=>{
      s.awake=!s.awake;
      if(state.quest===2&&s.awake)advance(2,'机器人标记了观测窗下方的记忆数据匣。');
      else if(s.awake)notify('维修机器人已唤醒。可巡视或停靠。');
      play('mechanical');
    },
    move:s=>{
      s.shifted=!s.shifted;s.moving=true;
      setTimeout(()=>{s.moving=false;if(!panel.hidden)drawPins();},720);
      notify('机器人已移动到相邻展位。');play('mechanical');
    },
    dock:s=>{s.shifted=false;s.awake=false;notify('机器人已停靠并进入充能。');play('mechanical');},
    hook:s=>{s.extended=!s.extended;play('mechanical');},
    'find-cube':()=>advance(3,'数据匣已找到。插入终端后尝试解码。'),
    insert:s=>{s.inserted=!s.inserted;if(!s.inserted)s.decoded=false;play('mechanical');},
    decode:s=>{
      s.decoded=true;advance(4,'解码完成。下一步读取异常坐标。');play('confirmed');
    },
    coordinates:()=>{
      advance(5,'异常坐标 08–41。返回折跃环开启通道。');
    },
    gate:s=>{
      s.open=!s.open;if(s.open)advance(6,'折跃环已打开。坐标完整时可以穿过。');play('mechanical');
    },
    'cycle-light':()=>{const colors=['cyan','amber','violet','dim'];state.light=colors[(colors.indexOf(state.light)+1)%colors.length];},
    'cycle-case':()=>{const cases=['steel','glass','dark'];state.case=cases[(cases.indexOf(state.case)+1)%cases.length];}
  };
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button||button.disabled)return;
    const {action,command,value,view:area}=button.dataset;
    if(area){openView(area);return;}
    const name=action||command;
    if(actions[name]){actions[name](value);return;}
    if(effects[name]){effects[name](item(selected));updateEffect(name);}
  });
  const room=get('[data-room]');
  room.addEventListener('pointerdown',event=>{
    const button=event.target.closest('[data-exhibit-id]');
    if(!editing||!button||event.button!==0)return;
    drag={id:button.dataset.exhibitId,button,pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    room.setPointerCapture(event.pointerId);
  });
  room.addEventListener('pointermove',event=>{
    if(!drag||drag.pointer!==event.pointerId)return;
    if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4&&!drag.moved)return;
    const rect=room.getBoundingClientRect();
    const snap=value=>state.grid?Math.round(value/5)*5:value;
    drag.nx=bounded(snap((event.clientX-rect.x)*100/rect.width),8,92);
    drag.ny=bounded(snap((event.clientY-rect.y)*100/rect.height),32,97);
    drag.moved=true;
    drag.button.style.setProperty('--x',drag.nx+'%');drag.button.style.setProperty('--y',drag.ny+'%');
  });
  room.addEventListener('pointerup',event=>{
    if(!drag||drag.pointer!==event.pointerId)return;
    const current=drag;drag=null;
    selected=current.id;
    if(current.moved){
      const p=coordinates(view,current.id);
      changeLayout(current.id,{...p,x:current.nx,y:current.ny},{check:true});
    }else inspect(current.id);
  });
  room.addEventListener('pointercancel',()=>{drag=null;drawPins();});
  get('[data-grid]').addEventListener('change',event=>{
    state.grid=event.target.checked;save();get('[data-room]').dataset.grid=String(state.grid);
  });
  dialog.addEventListener('close',()=>queueMicrotask(()=>{if(displays[view])renderExtras();}));
  all('[data-preference]').forEach(control=>control.addEventListener('change',()=>{
    const key=control.dataset.preference;
    state[key]=key==='scene'?Number(control.value):control.value;
    if(key==='scene')schedule();
    save();render();
  }));
  get('[data-preset-form]').addEventListener('submit',event=>{
    event.preventDefault();
    const name=String(new FormData(event.currentTarget).get('name')||'').trim().slice(0,40);
    if(!name)return;
    state.presets=[...state.presets.filter(item=>item.name!==name),{name,layout:structuredClone(state.layout),order:[...state.order],light:state.light,case:state.case,decor:state.decor,motion:state.motion,scene:state.scene}].slice(-12);
    event.currentTarget.reset();save();curator();notify('布置「'+name+'」已保存。');
  });
  small.addEventListener('change',render);
  document.addEventListener('change',event=>{
    if(event.target.closest('.pu93-control'))queueMicrotask(()=>{applyLook();scene();});
  });
  window.addEventListener('storage',event=>{
    if(event.key==='pu.motion.v093')queueMicrotask(()=>{applyLook();scene();});
    if(event.key==='mpc.memoryVault.v021'){const sound=state.sound;state=loadState();state.sound=sound;render();}
  });
  get('[data-room]').tabIndex=-1;
  render();schedule();
}

