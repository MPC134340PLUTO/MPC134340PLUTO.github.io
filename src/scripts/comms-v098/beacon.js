import atlas from '../../data/comms-atlas-v097.json';
import { emotions, actions } from '../../data/comms-v098/letters.astro-data.js';
import { science, rare } from '../../data/comms-v098/astronomy.js';
import { calendarDay, make, pressed, query, read, write } from './common.js';
import { pickRandom, withClaimLock } from './beacon-random.mjs';

const dKey='pu.oracle.v1', vKey='pu.oracle.vault.v096', aKey='pu.oracle.atlas.v097', sKey='pu.oracle.sky.v098';
const scenes=[
 ['violet','蓝紫星云'],['cyan','冷青星海'],['gold','金色星尘'],['red','深红远云'],
 ['zenith','观测夜空'],['chart','星图卷轴'],['dawn','黎明星云'],
];
const labels={emotion:'星海短笺',action:'行动提示',science:'科学观测',rare:'稀有回波',legacy:'恒星档案'};
const unique=(value)=>Array.isArray(value)?[...new Set(value)]:[];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const catalogFor=(groups,key)=>groups.map(([title,body,challenge],i)=>({
  id:'v098-'+key+'-'+String(i+1).padStart(3,'0'),title,body,challenge,kind:key,
}));

for(const root of document.querySelectorAll('[data-beacon98]')) mount(root);

function mount(root) {
  const q=query(root), t=(key,value)=>{q(key).textContent=value;};
  let day=calendarDay();
  const archive=JSON.parse(root.dataset.stars).map(star=>({
    id:star.id,title:star.cn||star.name,sub:[star.name,star.constellation].filter(Boolean).join(' · '),
    body:star.fortune,challenge:star.challenge,fact:star.fact,source:star.source,kind:'legacy',
  }));
  const newLetters=[
    ...catalogFor(emotions,'emotion'),...catalogFor(actions,'action'),
    ...science.map((entry,i)=>({...entry,id:'v098-science-'+String(i+1).padStart(3,'0'),kind:'science'})),
    ...catalogFor(rare,'rare'),
  ];
  const letters=[...newLetters,...archive], byId=new Map(letters.map(m=>[m.id,m]));
  const resolvedId=id=>byId.has(id)?id:(typeof id==='string'&&/^\d+$/.test(id)?Number(id):id);
  const unlocked = entry => entry.kind!=='rare' || handbook.solved.length>=3;
  const knownQuiz = new Set(atlas.map(entry=>entry.id));
  let vault, handbook;
  function sync() {
    const raw=read(vKey,{}), notes=read(aKey,{});
    vault={...raw, favorites:unique(raw.favorites).map(resolvedId).filter(id=>byId.has(id)),
      history:Array.isArray(raw.history)?raw.history.filter(r=>r&&byId.has(resolvedId(r.id))).slice(0,150):[]};
    handbook={...notes,saved:unique(notes.saved).filter(id=>knownQuiz.has(id)),solved:unique(notes.solved).filter(id=>knownQuiz.has(id))};
  }
  sync();
  let current=null, currentKind=null, charging=false, tab='catalog', page=0, atlasIndex=0, atlasOnly=false, answered=null;
  const cap=7;
  const getToday=()=>{
    const daily=read(dKey,null);
    const saved=daily?.date===day?byId.get(resolvedId(daily.id)):null;
    if(saved)return saved;
    // Recover a previously received day if the local date is revisited.
    const history=read(vKey,{}).history;
    const old=Array.isArray(history)?history.find(r=>r?.date===day&&r.kind==='daily'&&byId.has(resolvedId(r.id))):null;
    return old?byId.get(resolvedId(old.id)):null;
  };
  const orient=kind=>{
    t('mode',kind==='daily'?'今日信标已校准':kind==='free'?'自由校准 · 新来讯':'信号匣 · 回顾来讯');
    q('today').hidden=kind==='daily'||!getToday();
  };
  function savePressed() {
    const saved=!!current&&vault.favorites.includes(current.id);
    pressed(q('save'),saved);t('save',saved?'取消收藏':'收藏信标');
  }
  function show(entry,kind,scroll) {
    current=entry;currentKind=kind;orient(kind);
    q('letter-idle').hidden=true;q('letter').hidden=false;
    t('postcode',labels[entry.kind]+' / '+String(entry.id).replace('v098-',''));
    t('title',entry.title);t('subtitle',entry.sub||'');t('text',entry.body);t('letter-status','');
    q('challenge-wrap').hidden=!entry.challenge;t('challenge-text',entry.challenge??'');
    q('fact-wrap').hidden=!entry.fact;t('fact',entry.fact??'');
    const cite=q('source');cite.hidden=true;
    if(entry.source)try{
      const url=new URL(entry.source);
      if(url.protocol==='https:'){cite.href=url.href;cite.hidden=false;}
    }catch{}
    savePressed();
    q('daily').disabled=!!getToday()||charging;
    t('daily',getToday()?'今日信标已接收':'接收今日信标');
    if(scroll)q('letter').scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
  }
  function addHistory(entry,kind) {
    sync();
    vault.history=[{id:entry.id,date:day,kind},...vault.history.filter(r=>
      !(resolvedId(r.id)===entry.id&&r.date===day&&r.kind===kind))].slice(0,150);
    return write(vKey,vault);
  }
  function updateDailyControls() {
    const today=getToday();
    q('daily').disabled=!!today||charging;
    t('daily',today?'今日信标已接收':'接收今日信标');
    q('today').hidden=currentKind==='daily'||!today;
  }
  function refreshDay() {
    const next=calendarDay();
    if(next!==day){
      day=next;t('day',day);
      if(currentKind==='daily'){
        const today=getToday();
        if(today)show(today,'daily',false);
        else {currentKind='archive';orient('archive');}
      }
    }
    updateDailyControls();
  }
  async function draw(kind) {
    if(charging)return;
    refreshDay();charging=true;
    q('daily').disabled=q('free').disabled=true;
    root.dataset.charging='';t('decode','正在校准星环…');
    if(!reduced.matches)await new Promise(resolve=>setTimeout(resolve,570));
    let entry, claimDate, ok=false, failure='';
    try {
      ({entry,ok,claimDate}=await withClaimLock(dKey,()=>{
        // Re-read date and data only once the cross-tab lock has been acquired.
        refreshDay();sync();
        if(kind==='daily'){
          const previous=getToday();
          if(previous)return {entry:previous,claimDate:day,ok:addHistory(previous,'daily')};
          const catalog=letters.filter(letter=>unlocked(letter)&&letter.kind!=='rare');
          const picked=pickRandom(catalog);
          if(!picked)return {entry:null,ok:false};
          if(!write(dKey,{date:day,id:picked.id}))throw new Error('DAILY_SAVE');
          return {entry:picked,claimDate:day,ok:addHistory(picked,'daily')};
        }
        // Avoid repeats even after refresh or switching tabs: use the most recent
        // received free/daily signal as well as the currently displayed letter.
        const last=vault.history.find(r=>r.kind==='random'||r.kind==='daily');
        const lastId=last?resolvedId(last.id):null;
        const available=letters.filter(letter=>unlocked(letter)&&letter.id!==current?.id&&letter.id!==lastId&&
          (q('draw-category').value==='all'||letter.kind===q('draw-category').value));
        const picked=pickRandom(available);
        return {entry:picked,ok:picked?addHistory(picked,'random'):false};
      }));
    } catch(error) {
      failure=error?.message==='DAILY_SAVE'?'浏览器无法保存本日记录，请允许网站本地存储后重试。':'本地随机或跨标签页存储暂不可用，请检查浏览器设置后重试。';
    }
    charging=false;delete root.dataset.charging;q('free').disabled=false;refreshDay();
    if(failure){t('decode',failure);return;}
    if(!entry){t('decode',q('draw-category').value==='rare'&&!unlocked({kind:'rare'})?'稀有回波尚未解锁：请在观测手册答对 3 道题。':'当前分类没有其他来讯，请切换类别。');return;}
    show(entry,kind==='daily'&&claimDate!==day?'archive':kind,true);drawShelf();
    t('decode',ok?'已接收「'+entry.title+'」':'已接收，浏览器未能保存接收历史。');
  }
  function drawShelf(){
    const list=q('catalog'), filter=q('category').value, term=q('letter-search').value.trim().toLocaleLowerCase();
    const choices=tab==='catalog'?letters.map(entry=>({entry})):tab==='history'?
      vault.history.flatMap(record=>{const entry=byId.get(resolvedId(record.id));return entry?[{entry,date:record.date}]:[];}):
      vault.favorites.map(id=>({entry:byId.get(id)})).filter(x=>x.entry);
    const view=choices.filter(({entry})=>(filter==='all'||entry.kind===filter)&&(!term||(unlocked(entry)?[entry.title,entry.body,entry.sub,labels[entry.kind]].join(' '):'未解码回波').toLocaleLowerCase().includes(term)));
    const pages=Math.max(1,Math.ceil(view.length/cap));
    page=Math.min(page,pages-1);
    t('vault-summary',view.length+' 条 · '+({catalog:'来讯图鉴',favorites:'已收藏',history:'接收历史'})[tab]);
    t('catalog-page',(page+1)+' / '+pages);
    t('rare-progress',unlocked({kind:'rare'})?'稀有回波已解锁，可在图鉴阅读和校准。':
      '观测手册答对 '+handbook.solved.length+' / 3 道题后解锁稀有回波。');
    [...q('unlock-segments').children].forEach((el,i)=>el.classList.toggle('is-lit',i<handbook.solved.length));
    q('page-back').disabled=page===0;q('page-next').disabled=page+1>=pages;
    list.replaceChildren();
    for(const {entry,date} of view.slice(page*cap,page*cap+cap)){
      const allowed=unlocked(entry), button=make('button',null,'sb-item');button.type='button';
      button.disabled=!allowed;button.dataset.letterId=String(entry.id);
      button.dataset.kind=entry.kind;button.setAttribute('aria-current',String(current?.id===entry.id));
      const mark=make('span',({emotion:'✦',action:'➤',science:'✧',rare:'◆',legacy:'★'})[entry.kind],'sb-item-icon');mark.setAttribute('aria-hidden','true');
      const name=make('span',null,'sb-item-name');name.append(make('strong',allowed?entry.title:'未解码回波'),make('small',date||labels[entry.kind]));
      button.append(mark,name,make('span',allowed?(vault.favorites.includes(entry.id)?'★':'›'):'锁定','sb-item-end')); 
      button.onclick=()=>{if(!charging){show(entry,'archive',true);for(const el of list.querySelectorAll('[data-letter-id]'))el.setAttribute('aria-current',String(el.dataset.letterId===String(entry.id)));}};
      list.append(button);
    }
    if(!view.length)list.append(make('p','此分类还没有记录。'));
  }
  q('daily').onclick=()=>draw('daily');q('free').onclick=()=>draw('free');
  q('today').onclick=()=>{refreshDay();const entry=getToday();if(entry&&!charging)show(entry,'daily',false);};
  q('save').onclick=()=>{
    if(!current)return;
    sync();
    vault.favorites=vault.favorites.includes(current.id)?vault.favorites.filter(id=>id!==current.id):[current.id,...vault.favorites];
    t('letter-status',write(vKey,vault)?'收藏已更新。':'未能写入本地收藏。');drawShelf();savePressed();
  };
  q('copy').onclick=async()=>{
    if(!current)return;
    try{await navigator.clipboard.writeText(current.title+'\n'+current.body);t('letter-status','短笺已复制。');}
    catch{t('letter-status','剪贴板不可用。可选择正文复制或导出星光卡。');}
  };
  q('export').onclick=async()=>{
    if(!current)return;
    try{await exportCard(current,root.dataset.art+scenes[scene][0]+'.webp');t('letter-status','星光卡已导出。');}
    catch{t('letter-status','暂时无法导出星光卡，请重试。');}
  };
  q('radio-link').onclick=event=>{
    if(!current)return;
    try{sessionStorage.setItem('pu.comms.reply.v096',('收到「'+current.title+'」\n'+current.body+'\n\n我想说：').slice(0,500));}
    catch{event.preventDefault();t('letter-status','浏览器无法带入草稿，可先复制短笺。');}
  };
  for(const button of root.querySelectorAll('[data-shelf]'))button.onclick=()=>{
    tab=button.dataset.shelf;page=0;
    for(const other of root.querySelectorAll('[data-shelf]'))pressed(other,other===button);
    drawShelf();
  };
  q('category').onchange=()=>{page=0;drawShelf();};q('letter-search').oninput=()=>{page=0;drawShelf();};
  q('page-back').onclick=()=>{page--;drawShelf();};q('page-next').onclick=()=>{page++;drawShelf();};

  function openAtlas(reset=true){
    if(reset)answered=null;
    const theme=q('atlas-category').value;
    const pool=atlas.filter(entry=>(theme==='all'||entry.category===theme)&&(!atlasOnly||handbook.saved.includes(entry.id)));
    const entry=pool[(atlasIndex%pool.length)||0];
    q('atlas-card').hidden=!entry;
    t('atlas-progress',handbook.solved.length+' / '+atlas.length+' 题已答对'+(entry?' · '+(atlasIndex%pool.length+1)+' / '+pool.length:' · 此筛选下无卡片'));
    q('atlas-next').disabled=pool.length<2;
    if(!entry)return;
    t('atlas-id',entry.id);t('atlas-title',entry.title);t('atlas-body',entry.body);t('question',entry.question);
    q('atlas-link').href=entry.source;
    const slot=q('answers');slot.replaceChildren();
    const solved=handbook.solved.includes(entry.id);
    t('quiz-status',answered===false?'再核对一下观测卡里的线索。':solved?'已答对。':'');
    for(const [i,option] of entry.options.entries()){
      const button=make('button',option,'sb-button');button.type='button';button.disabled=solved;
      if(solved&&i===entry.answer)pressed(button,true);
      button.onclick=()=>{
        sync();
        answered=i===entry.answer;
        if(answered&&!handbook.solved.includes(entry.id)){
          handbook.solved.push(entry.id);write(aKey,handbook);drawShelf();
        }
        openAtlas(false);
      };slot.append(button);
    }
    const saved=handbook.saved.includes(entry.id);
    pressed(q('atlas-save'),saved);t('atlas-save',saved?'取消收藏观测卡':'收藏观测卡');
    q('atlas-save').onclick=()=>{
      sync();
      handbook.saved=handbook.saved.includes(entry.id)?handbook.saved.filter(id=>id!==entry.id):[entry.id,...handbook.saved];
      write(aKey,handbook);openAtlas(false);
    };
  }
  q('atlas-next').onclick=()=>{atlasIndex++;openAtlas();};
  q('atlas-category').onchange=()=>{atlasIndex=0;openAtlas();};
  q('atlas-only').onclick=()=>{atlasOnly=!atlasOnly;pressed(q('atlas-only'),atlasOnly);atlasIndex=0;openAtlas();};
  window.addEventListener('storage',event=>{
    if(event.key!==null&&![dKey,vKey,aKey].includes(event.key))return;
    refreshDay();sync();drawShelf();openAtlas();savePressed();
    const today=getToday();
    if(today&&(!current||currentKind==='daily'))show(today,'daily',false);
    updateDailyControls();
  });

  const layers=[...root.querySelectorAll('.sb-backdrops img')];
  const preferred=read(sKey,{});
  const lockedId=scenes.findIndex(([id])=>id===preferred.lock);
  let scene=0,nextScene=0,layer=0,step=0,timer=0,lock=lockedId>=0;
  const sceneStatus=()=>{
    t('preview-name',scenes[scene][1]);q('sky-preview').src=layers[layer].src;
    t('sky-name',scenes[scene][1]);t('sky-no',String(scene+1).padStart(2,'0')+' / 07');
    t('lock',lock?'解除锁定':'锁定背景');pressed(q('lock'),lock);
    t('scene-policy',lock?'保持此背景':reduced.matches?'减少动态 · 手动切换':'18 秒自动轮换');
  };
  const schedule=()=>{
    clearTimeout(timer);
    if(!lock&&!document.hidden&&!reduced.matches)timer=setTimeout(()=>visitSky((scene+1)%scenes.length),18000);
  };
  async function visitSky(index){
    const job=++step;nextScene=index;
    if(index!==scene){
      const incoming=layers[1-layer];
      incoming.src=root.dataset.art+scenes[index][0]+'.webp';
      try{await incoming.decode();}catch{if(step===job)t('scene-policy','背景暂不可用');schedule();return;}
      if(step!==job)return;
      incoming.classList.add('is-on');layers[layer].classList.remove('is-on');layer=1-layer;scene=index;
    }
    if(lock)write(sKey,{lock:scenes[scene][0]});
    sceneStatus();schedule();
  }
  q('back').onclick=()=>visitSky((nextScene+scenes.length-1)%scenes.length);
  q('forward').onclick=()=>visitSky((nextScene+1)%scenes.length);
  q('lock').onclick=()=>{lock=!lock;write(sKey,lock?{lock:scenes[scene][0]}:{});sceneStatus();schedule();};
  let dayTimer=0;
  const watchDay=()=>{clearInterval(dayTimer);refreshDay();if(!document.hidden)dayTimer=setInterval(refreshDay,15000);};
  document.addEventListener('visibilitychange',()=>{schedule();watchDay();});
  window.addEventListener('focus',refreshDay);
  window.addEventListener('pagehide',()=>{clearTimeout(timer);clearInterval(dayTimer);});
  window.addEventListener('pageshow',()=>{schedule();watchDay();});
  reduced.addEventListener('change',()=>{sceneStatus();schedule();});
  void visitSky(lockedId>=0?lockedId:Math.floor(Math.random()*scenes.length));
  t('day',day);drawShelf();openAtlas();watchDay();
  if(getToday()){show(getToday(),'daily',false);drawShelf();}
}

function lines(ctx,text,width) {
  const output=[];
  for(const paragraph of text.split('\n')){
    let buffer='';
    for(const char of paragraph){
      if(buffer&&ctx.measureText(buffer+char).width>width){output.push(buffer);buffer=char;}else buffer+=char;
    }
    output.push(buffer);
  }
  return output;
}
async function exportCard(entry,art) {
  const canvas=document.createElement('canvas');canvas.width=960;
  const ctx=canvas.getContext('2d');
  const sections=[entry.body,...(entry.challenge?['航行小挑战 · '+entry.challenge]:[]),...(entry.fact?['科学观测 · '+entry.fact]:[])];
  ctx.font='31px "Microsoft YaHei",sans-serif';
  const body=sections.map(text=>lines(ctx,text,776));
  canvas.height=Math.max(550,300+body.reduce((sum,line)=>sum+line.length*47+17,0));
  const img=new Image();img.src=art;await img.decode();
  ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,960,canvas.height);
  ctx.fillStyle='#1c172ae5';ctx.fillRect(53,52,854,canvas.height-104);
  ctx.strokeStyle='#f3c991';ctx.lineWidth=3;ctx.strokeRect(53,52,854,canvas.height-104);
  ctx.fillStyle='#eac695';ctx.font='23px monospace';ctx.fillText('MPC / STARDUST BEACON · '+calendarDay(),90,116);
  ctx.font='bold 47px "Microsoft YaHei",sans-serif';ctx.fillStyle='#ffdfa4';ctx.fillText(entry.title,90,182);
  ctx.font='31px "Microsoft YaHei",sans-serif';ctx.fillStyle='#f8eee4';let y=246;
  for(const block of body){for(const line of block){ctx.fillText(line,90,y);y+=47;}y+=17;}
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(Error('PNG')),'image/png'));
  const url=URL.createObjectURL(blob), anchor=document.createElement('a');
  anchor.href=url;anchor.download='stardust-'+entry.id+'.png';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
