import { controls, craftRole, icon, items, medals, modules, samples, slots, sources, taskGroups, tasks, zones } from '../data/living-universe.js';
import { levelOf } from '../data/voyageProgress';
import { missionRecords } from './fleet-runtime.js';
import {
  analyzeSample, available, currentCraft, exhibitSlots, fitModule, objective, readLiving, saveExhibits,
  serviceCraft, taskAction, watchLiving,
} from './living-state.js';
import { mountField } from './living-field.js';
import { mountFlight } from './living-flight.js';

const quote = value => String(value ?? '').replace(/[&<>"']/g, ch =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const photo = path => '<img src="'+quote(path)+'" alt="" width="32" height="32" loading="lazy">';
const button = (name, command, id='', disabled=false) => '<button class="lu-button" type="button" data-command="'+command+'" data-id="'+id+'"'+
  (disabled?' disabled':'')+'>'+name+'</button>';
const option = (key,label,selected='') => '<option value="'+key+'"'+(selected===key?' selected':'')+'>'+label+'</option>';
const date = value => value ? new Date(value).toLocaleDateString('zh-CN') : '—';
const detail = (image, text, actions='') => '<article class="lu-item">'+photo(image)+'<div>'+text+'</div>'+actions+'</article>';
const external = id => sources[id] ? '<a href="'+sources[id][1]+'" target="_blank" rel="noopener">'+sources[id][0]+'</a>' : '';
const itemName = id => items.find(item => item.id === id)?.name ?? '—';

function geology(body) {
  const sky = controls+'science/';
  body.innerHTML = '<p>月球月海是玄武岩平原。撞击形成盆地后，玄武质熔岩填入部分低地。'+external('lunar')+'</p>'+
    '<p>部分小行星由硅酸盐和铁镍组成。陨石可按主要组成区分为石质、铁质和石铁质。'+external('asteroid')+' · '+external('meteor')+'</p>'+
    '<div class="lu-geology-figure"><figure><img loading="lazy" src="'+sky+'565701main_tycho_cpeak_oblique.webp" alt="月球第谷撞击坑的中央峰"><figcaption>月球第谷撞击坑 · NASA/GSFC/ASU</figcaption></figure>'+
    '<figure><img loading="lazy" src="'+sky+'ESP_092146_1390_RED.browse.webp" alt="HiRISE 拍摄的火星地表"><figcaption>火星地表 · NASA/JPL-Caltech/University of Arizona</figcaption></figure></div>'+
    '<h3>撞击能量示意</h3><p>在理想化模型中比较质量和速度。剖面用于展示相对变化，不预测实际撞击坑直径。</p>'+
    '<div class="lu-row"><label>撞击体质量（千克） <input type="range" min="1" max="1000" value="250" data-mass></label>'+
    '<label>速度（千米/秒） <input type="range" min="1" max="25" value="8" data-speed></label><output class="lu-lcd"></output></div>'+
    '<canvas class="lu-map" width="640" height="320" aria-label="教学用途的撞击剖面示意"></canvas>';
  const canvas = body.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  function redraw() {
    const m = Number(body.querySelector('[data-mass]').value), v = Number(body.querySelector('[data-speed]').value);
    const energy = .5*m*(v*1000)**2;
    const width = 35+Math.log10(energy)*16, depth = 7+Math.log10(energy)*7;
    body.querySelector('output').textContent = m+' kg · '+v+' km/s · '+energy.toExponential(2)+' J';
    ctx.fillStyle='#102733'; ctx.fillRect(0,0,640,320);
    for(let layer=0;layer<5;layer++){
      const y=118+layer*26;
      ctx.fillStyle=['#d4a077','#ab7d65','#866762','#6c565b','#493f4f'][layer];
      ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(320-width,y);
      ctx.quadraticCurveTo(320,y+depth*1.8,320+width,y);
      ctx.lineTo(640,y); ctx.lineTo(640,320); ctx.lineTo(0,320); ctx.fill();
    }
    ctx.fillStyle='#fbe4b5'; ctx.font='14px sans-serif'; ctx.fillText('表层剖面 · 相对示意',20,38);
  }
  body.oninput=redraw;
  redraw();
}

export function mountLivingStation(root) {
  if (root.dataset.mounted) return;
  root.dataset.mounted='true';
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const panel = root.dataset.livingPanel;
  const body = root.querySelector('[data-lu-body]');
  const feedback = root.querySelector('[data-lu-feedback]');
  if (panel==='field') return mountField(body,feedback,signal);
  if (panel==='training') return mountFlight(body,feedback,signal);
  if (panel==='geology') return geology(body);
  let selectedTab = 'tasks', filter = 'all', query = '', draft, pending = false;
  let state, craft;
  const audio = new Audio(controls+'audio/button-click.ogg');

  function play() {
    try {
      const settings = JSON.parse(localStorage.getItem('pu.audio.nightShift.v1') ?? '{}');
      if (settings.muted !== false || document.hidden) return;
      audio.volume=Math.min(1,Math.max(0,Number(settings.main)*Number(settings.effects)/10000 || 0));
      audio.currentTime=0;
      audio.play().catch(()=>{});
    } catch {}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();},{signal});
  window.addEventListener('pagehide',()=>audio.pause(),{signal});

  function service() {
    const {ship,stats,progress}=craft;
    const portrait = root.querySelector('[data-lu-ship]');
    if (portrait) portrait.src=ship.src;
    return '<div class="lu-row"><h3>'+ship.name+' · '+craftRole(ship.id)+'</h3><span class="lu-lcd">LV '+levelOf(progress)+' · DUST '+progress.credits+'</span>'+
      '<a href="/hangar/voyage/#living-training">进入训练 ↗</a></div>'+
      '<div class="lu-tools"><label>舰体 <meter class="lu-meter" max="100" value="'+stats.hull+'"></meter> '+stats.hull+'%</label>'+
      '<label>电芯 <meter class="lu-meter" max="100" value="'+stats.cell+'"></meter> '+stats.cell+'%</label>'+
      button('舰船检查','inspect')+button('维修','repair','',stats.hull===100)+button('充能','charge','',stats.cell===100)+'</div>'+
      '<p>速度 '+stats.speed+' · 护盾 '+stats.shield+' · 扫描 '+stats.scanner+' m · 货舱 '+stats.cargo+' · 能量恢复 '+stats.recovery+'/s · 脉冲半径 '+stats.pulseRadius+'</p>'+
      '<label>装备类型 <select data-lu-filter>'+option('all','全部',filter)+Object.entries(slots).map(([id,[name]])=>option(id,name,filter)).join('')+'</select></label>'+
      modules.filter(item=>filter==='all'||item.slot===filter).map(item=>{
        const current = modules.find(module=>module.id===state.fittings[ship.id]?.[item.slot]);
        const equipped=current?.id===item.id;
        const delta=item.value-(current?.value ?? 0);
        return detail(item.image,'<strong>'+item.name+'</strong> · '+item.source+
          '<p>'+item.stat+' +'+item.value+' · '+(equipped?'当前装备': '相较当前 '+(delta>0?'+':'')+delta)+'</p>',
          equipped?button('卸下','remove',item.id):button('装配','fit',item.id,!available(item,ship,progress)));
      }).join('');
  }

  function lab() {
    const pending = samples.filter(item=>item.kind==='sample'&&state.items[item.id]&&!state.analyses[item.id]);
    const archive = samples.filter(item=>state.analyses[item.id]);
    return '<div class="lu-row"><p>将虚构探测样本与公开资料比对，样本分析完成后自动生成本地档案。</p>'+
      '<a href="/observatory/research/#living-geology">行星地质研究所 ↗</a></div>'+
      '<h3>待分析样本 · '+pending.length+'</h3>'+
      (pending.map(item=>detail(item.image,'<strong>'+item.name+'</strong> · '+item.zone+
        '<p>'+item.detail+'</p><label>参照资料 <select data-method="'+item.id+'">'+option('','请选择')+
        Object.entries(sources).map(([id,[name]])=>option(id,name)).join('')+'</select></label>',button('分析并归档','analyze',item.id))).join('')||
        '<p class="lu-muted">暂无待分析样本。<a href="/observatory/explore/#living-field">进入勘察区</a></p>')+
      '<h3>科研记录 · '+archive.length+'</h3>'+
      (archive.map(item=>detail(item.image,'<strong>'+item.name+'</strong> · '+date(state.analyses[item.id])+
        '<p>'+item.detail+' '+external(item.source)+'</p>')).join('')||'<p class="lu-muted">尚无研究记录。</p>');
  }

  function display() {
    const owned=items.filter(item=>item.kind==='collection'&&state.items[item.id]);
    const placements=draft??state.exhibition;
    return '<p>已取得的收藏可显示在上方舱室画面。保存后在三个陈列位置恢复。</p>'+
      '<div class="lu-tools">'+Object.entries(exhibitSlots).map(([id,name])=>
        '<label>'+name+' <select data-exhibit="'+id+'">'+option('','空置',placements[id]??'')+
        owned.map(item=>option(item.id,item.name,placements[id])).join('')+'</select></label>').join('')+'</div>'+
      '<div class="lu-tools">'+button('保存陈列','display','',!draft)+button('取消修改','cancel','',!draft)+button('清空预览','clear','',!owned.length)+'</div>'+
      (owned.length?'':'<p>暂无收藏。可领取舰船检查、未知信号与科研归档任务奖励。</p>');
  }

  function profile() {
    const labels={tasks:'任务',inventory:'物品栏',record:'领航员记录',medals:'成就'};
    const tabs='<nav class="lu-tools lu-tabs" aria-label="档案视图">'+Object.entries(labels).map(([id,name])=>
      '<button class="lu-button" type="button" aria-pressed="'+(selectedTab===id)+'" data-command="tab" data-id="'+id+'">'+name+'</button>').join('')+'</nav>';
    if(selectedTab==='tasks') {
      const list=tasks.filter(([, ,group])=>filter==='all'||filter===group);
      return tabs+'<label>任务类别 <select data-lu-filter>'+option('all','全部',filter)+Object.entries(taskGroups).map(([id,name])=>option(id,name,filter)).join('')+'</select></label>'+
        list.map(([id,title,group,event,target,reward,href,previous])=>{
          const value=Math.min(target,objective(state,event));
          const status=state.tasks[id];
          const eligible=!previous||state.tasks[previous]==='claimed';
          const label=status==='claimed'?'已领取':status==='accepted'?(value===target?'已完成':'进行中'):eligible?'未接受':'等待前置任务';
          const action=status==='claimed'?'':status==='accepted'?button('领取','claim',id,value<target):button('接受','accept',id,!eligible);
          return detail(icon(group==='research'?'telescope':group==='fleet'?'ship':'marker'),
            '<strong>'+title+'</strong> · '+label+'<p><progress class="lu-meter" max="'+target+'" value="'+value+'"></progress> '+value+'/'+target+
            ' · 奖励 '+itemName(reward)+' · <a href="'+href+'">前往活动</a></p>'+
            (!eligible?'<small>前置：'+tasks.find(entry=>entry[0]===previous)[1]+'</small>':''),action);
        }).join('');
    }
    if(selectedTab==='inventory') {
      const types={sample:'科研样本',data:'档案数据',collection:'收藏品',supply:'消耗品'};
      const view=items.filter(item=>state.items[item.id]>0&&(filter==='all'||filter===item.kind)&&
        (item.name+item.detail).includes(query.trim()));
      return tabs+'<div class="lu-tools"><label>物品类别 <select data-lu-filter>'+option('all','全部',filter)+
        Object.entries(types).map(([id,name])=>option(id,name,filter)).join('')+'</select></label>'+
        '<label>搜索物品 <input type="search" data-query value="'+quote(query)+'"></label></div>'+
        (view.map(item=>detail(item.image,'<strong>'+item.name+' × '+state.items[item.id]+'</strong> · '+types[item.kind]+
          '<p>'+item.detail+' · 来源：'+(item.zone??'空间站任务')+'</p>',item.kind==='supply'?button('使用','consume',item.id,craft.stats.cell===100):
          item.kind==='collection'?'<a class="lu-button" href="/cabin/#living-display">陈列</a>':'')).join('')||'<p>没有符合条件的已取得物品。</p>')+
        '<p><a href="/hangar/#living-service">查看已配发装备和装配状态 ↗</a></p>';
    }
    if(selectedTab==='medals') return tabs+medals.map(([label,event,target],id)=>detail(icon(state.earned[id]?'dot':'cross'),
      '<strong>'+label+'</strong><p>'+(state.earned[id]?'解锁于 '+date(state.earned[id]):'进度 '+Math.min(target,objective(state,event))+'/'+target)+'</p>')).join('');
    const records=Object.entries(missionRecords()).filter(([,entry])=>entry.runs>0);
    const readRecent = () => { try { return JSON.parse(localStorage.getItem('pu.navigation.v091')??'{}').recent?.filter(id=>typeof id==='string').slice(0,4)??[]; } catch { return []; } };
    const names = {home:'首页',galaxy:'银河图谱',hangar:'舰队机库',voyage:'航行训练',cabin:'个人舱','obs-explore':'深空探索',archive:'档案馆',observatory:'观测站','fleet-deck':'舰队甲板','obs-research':'科研档案'};
    return tabs+detail(craft.ship.src,'<strong>'+craft.ship.name+' · '+craftRole(craft.ship.id)+'</strong><p>等级 '+levelOf(craft.progress)+
      ' · 星尘 '+craft.progress.credits+' · 经验 '+craft.progress.xp+' · 航训 '+craft.progress.runs+' 次 · 最高 '+craft.progress.best+'</p>')+
      '<p>任务已领取 '+Object.values(state.tasks).filter(status=>status==='claimed').length+' · 成就 '+Object.keys(state.earned).length+
      ' · 发现 '+Object.keys(state.discoveries).length+' · 样本归档 '+Object.keys(state.analyses).length+' · 已装配 '+Object.values(state.fittings[craft.ship.id]??{}).length+' · 收藏 '+
      items.filter(item=>item.kind==='collection'&&state.items[item.id]).length+' · 陈列 '+Object.values(state.exhibition).filter(Boolean).length+'</p>'+
      '<p>已探索：'+(zones.filter(zone=>state.visited[zone.id]).map(zone=>zone.name).join('、')||'暂无')+'</p>'+
      '<p>近期访问：'+(readRecent().map(id=>names[id]).filter(Boolean).join('、')||'暂无')+'</p>'+
      '<h3>航训成绩</h3>'+ (records.length?'<ul>'+records.map(([id,entry])=>'<li>'+
        ({guard:'星光守卫',dock:'轨道穿行',nebula:'紫晶星云',crossing:'陨石带穿越',landing:'空间站对接',gunnery:'太空射击',tracking:'信号追踪'})[id]+
        ' · '+entry.wins+'/'+entry.runs+' · '+entry.best+'</li>').join('')+'</ul>':'<p>暂无成绩。</p>')+
      '<h3>发现与归档</h3>'+ (Object.keys(state.discoveries).length?'<ul>'+samples.filter(item=>state.discoveries[item.id]).map(item=>
        '<li>'+item.name+' · '+item.zone+' · '+date(state.discoveries[item.id])+(state.analyses[item.id]?' · 已分析':'')+'</li>').join('')+'</ul>':'<p>暂无勘察记录。</p>')+
      '<h3>活动历史</h3><ol>'+state.activity.map(entry=>'<li>'+quote(entry.label)+' · '+date(entry.at)+'</li>').join('')+'</ol>';
  }

  function render() {
    state=readLiving(); craft=currentCraft(state);
    const active=body.contains(document.activeElement) ? document.activeElement : null;
    const focus=[active?.dataset.command,active?.dataset.id];
    const searching=active?.matches('[data-query]');
    const filterFocus=active?.matches('[data-lu-filter]');
    const exhibitFocus=active?.dataset.exhibit;
    body.innerHTML=({service,lab,display,profile})[panel]();
    if(searching) {
      const replacement=body.querySelector('[data-query]');
      replacement?.focus({preventScroll:true});
      replacement?.setSelectionRange(query.length,query.length);
    } else if(filterFocus) body.querySelector('[data-lu-filter]')?.focus({preventScroll:true});
    else if(exhibitFocus) body.querySelector('[data-exhibit="'+exhibitFocus+'"]')?.focus({preventScroll:true});
    else if(focus[0]) {
      [...body.querySelectorAll('[data-command]')].find(candidate=>candidate.dataset.command===focus[0]&&candidate.dataset.id===focus[1])?.focus({preventScroll:true});
    }
  }

  function preview() {
    window.dispatchEvent(new CustomEvent('pu:exhibitPreview',{detail:draft??null}));
  }
  body.addEventListener('change', event=>{
    const input=event.target;
    if(input.matches('[data-lu-filter]')) { filter=input.value; render(); }
    if(input.dataset.exhibit) {
      draft={...(draft??state.exhibition),[input.dataset.exhibit]:input.value};
      preview(); render();
    }
  },{signal});
  body.addEventListener('input',event=>{
    if(event.target.matches('[data-query]')){query=event.target.value;render();}
  },{signal});
  body.addEventListener('click',async event=>{
    const action=event.target.closest('[data-command]');
    if(!action||pending) return;
    const {command,id}=action.dataset;
    play();
    if(command==='tab'){selectedTab=id;filter='all';query='';render();return;}
    if(command==='clear'||command==='cancel'){draft=command==='clear'?{}:undefined;preview();render();return;}
    const operations = {
      accept:()=>taskAction(id,'accept'), claim:()=>taskAction(id,'claim'),
      fit:()=>fitModule(id), remove:()=>fitModule(id,true),
      inspect:()=>serviceCraft(command), repair:()=>serviceCraft(command), charge:()=>serviceCraft(command), consume:()=>serviceCraft(command),
      analyze:()=>analyzeSample(id,body.querySelector('[data-method="'+id+'"]').value),
      display:()=>saveExhibits(draft??{}),
    };
    if(!operations[command]) return;
    pending=true;
    try {
      feedback.textContent=await operations[command]();
      if(command==='display'){draft=undefined;preview();}
    } catch(error) {feedback.textContent=error.message;}
    finally{pending=false;render();}
  },{signal});
  watchLiving(signal,()=>{if(!pending)render();});
  render();
}
