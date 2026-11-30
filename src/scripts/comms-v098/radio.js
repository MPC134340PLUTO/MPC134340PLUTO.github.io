import { calendarDay, fingerprint, make, pressed, query, read, write } from './common.js';
import { legacyKey, protectForm, radioApi, signalKey } from './radio-api.js';

const favoritesKey='pu.radio.favorites.v096';
const draftKey='pu.radio.draft.v098';
const incomingKey='pu.comms.reply.v096';
const bands={night:'夜航',science:'观测',workshop:'工作台',open:'公共呼叫'};
const topics=[
  '今晚哪件小事值得记进航行日志？','你最近读到的哪一句话最想分享？','如果空间站有一扇窗，你希望看见什么？',
  '有没有一个问题，你想交给下一位夜航者？','最近你把哪件困难的事变得简单了一点？','你会给久未谋面的朋友寄什么星际明信片？',
  '描述今晚你注意到的一种声音。','如果今晚只推荐一首歌，你选哪一首？','你最近一次观察夜空是在什么时候？',
  '分享你在某个项目里解决的一次小卡顿。','给远行的陌生人留一句问候。','哪个知识点让你第一次意识到自己还想继续研究？',
];
function tagged(message) {
  const match=message.match(/^\s*#(夜航|观测|工作台|公共呼叫)(?:\s|$)/);
  const band=Object.keys(bands).find(id=>bands[id]===match?.[1])??'open';
  return {band, text:match?message.slice(match[0].length).trimStart():message};
}
const date = value => value?.slice(0,10)??'';
const takeText=(value,length)=>value.length>length?value.slice(0,length)+'…':value;
const isFavorite=(values, message)=>values.has(legacyKey(message));

for(const root of document.querySelectorAll('[data-radio98]')) mount(root);

function mount(root) {
  const q=query(root), archive=root.dataset.archive==='yes', api=radioApi(root.dataset.api);
  const t=(key,value)=>{q(key).textContent=value;};
  const endpoint=new URL(root.dataset.directory,location.href);
  const raw=read(favoritesKey,[]);
  let stars=new Set(Array.isArray(raw)?raw.filter(key=>typeof key==='string'):[]);
  let entries=[], filtered=[], index=0, page=0, only=false, band='all', selected=null;
  let timer=0, loading=false, loadError=false, supported=true;
  let healthState='unknown';
  const size=7;
  function flip(m) {
    if(!m)return;
    const id=legacyKey(m);
    const current=read(favoritesKey,[]);
    if(Array.isArray(current))stars=new Set(current);
    if(stars.has(id))stars.delete(id);else stars.add(id);
    if(!write(favoritesKey,[...stars])) t('link-state','浏览器未能保存收藏。');
    filter();
  }
  function linkFor(m) {
    const url=new URL(endpoint);
    if(m){url.searchParams.set('signal',signalKey(m));url.hash='echo';}
    return url.href;
  }
  function stop() {
    clearInterval(timer);timer=0;
    if(q('auto')){pressed(q('auto'),false);t('auto','自动播报');}
  }
  function advance(delta) {
    if(filtered.length){index=(index+delta+filtered.length)%filtered.length;listen();}
  }
  function listen() {
    const m=filtered[index], num=filtered.length;
    t('count',num+' 条公开广播');
    t('signal-meta',m?bands[tagged(m.message).band]+' / '+date(m.created_at):'公共频段');
    t('signal-name',m?.name??'频段暂无讯息');
    t('signal-body',m?tagged(m.message).text:loadError?'连接中断。你可以重试刷新。':'此筛选下暂时没有公开广播。');
    const tune=q('tune');
    tune.max=String(Math.max(1,num));tune.value=String(index+1);tune.disabled=num<2;
    t('tune-label',m?(index+1)+' / '+num:'—');
    for(const key of ['prev','next','auto','random'])q(key).disabled=num<2;
    q('signal-star').disabled=!m;
    const favored=!!m&&isFavorite(stars,m);
    pressed(q('signal-star'),favored);t('signal-star',favored?'取消收藏':'收藏');
    q('thread-link').href=linkFor(m);
    if(num<2)stop();
  }
  function archiveList() {
    const active=document.activeElement?.dataset?.signal;
    const list=q('archive-list');
    list.replaceChildren();
    const length=filtered.length,pages=Math.max(1,Math.ceil(length/size));
    page=Math.min(page,pages-1);
    t('count',length+' 条');
    for(const m of filtered.slice(page*size,page*size+size)){
      const {band,text}=tagged(m.message);
      const item=make('button',null,'rf-card');
      item.type='button';item.dataset.signal=signalKey(m);
      item.setAttribute('aria-current',String(selected===m));
      item.append(make('small',bands[band]+'  /  '+date(m.created_at)+(m.replies!==null?'  ·  '+m.replies+' 条回响':'')+(isFavorite(stars,m)?'  ·  已收藏':'')),
        make('strong',m.name),make('span',takeText(text,154)));
      item.onclick=()=>thread(m,true);
      list.append(item);
      if(active===item.dataset.signal)item.focus({preventScroll:true});
    }
    if(!length)list.append(make('p',loading?'正在读取…':'没有符合条件的公开广播。'));
    t('page',(page+1)+' / '+pages);
    q('prev-page').disabled=page===0;q('next-page').disabled=page+1>=pages;
    if(selected)pressed(q('thread-star'),isFavorite(stars,selected));
  }
  function filter() {
    const previous=filtered[index];
    const term=q('search')?.value.trim().toLocaleLowerCase()??'';
    filtered=entries.filter(m=>(!only||isFavorite(stars,m))&&(band==='all'||tagged(m.message).band===band)
      &&(!term||(m.name+' '+m.message+' '+bands[tagged(m.message).band]).toLocaleLowerCase().includes(term)));
    if(!archive){
      index=Math.max(0,filtered.indexOf(previous));listen();return;
    }
    const mode=q('sort').value;
    filtered.sort((a,b)=>mode==='popular'?(b.replies??0)-(a.replies??0)||b.created_at.localeCompare(a.created_at):
      mode==='oldest'?a.created_at.localeCompare(b.created_at):b.created_at.localeCompare(a.created_at));
    archiveList();
  }
  async function load() {
    if(loading)return;
    loading=true;loadError=false;t('link-state','正在同步公开讯息');
    try{
      const history=new Map(), cursors=new Set();
      let cursor=null;
      do {
        const result=await api.page(cursor);
        for(const record of result.entries){const key=signalKey(record);if(!history.has(key))history.set(key,record);}
        entries=[...history.values()];
        supported=entries.some(m=>m.id!==null);
        if(archive)q('sort').querySelector('[value=popular]').disabled=!entries.some(m=>m.replies!==null);
        filter();
        if(archive&&!selected){
          const id=new URL(location.href).searchParams.get('signal');
          const requested=entries.find(m=>signalKey(m)===id||signalKey({...m,id:null})===id);
          if(requested)void thread(requested,false);
        }
        if(!archive)break;
        cursor=result.next;
        if(!cursor||cursors.has(cursor))break;
        cursors.add(cursor);
      }while(cursor);
      t('link-state',supported?'公开广播已同步':'旧版公共档案已同步 · 当前接口最多返回最近 100 条');
      if(archive&&selected){const fresh=entries.find(m=>m.id===selected.id&&m.id!==null)||entries.find(m=>legacyKey(m)===legacyKey(selected));if(fresh&&fresh.id!==selected.id&&!controls.busy)await thread(fresh,false);}
      if(!supported&&archive)void diagnose();
      if(archive&&!selected&&new URL(location.href).searchParams.has('signal'))t('thread-empty','未找到该讯息，可能已撤回或超出当前档案范围。');
    }catch{loadError=true;t('link-state',entries.length?'同步未完成 · 正在显示已读取部分':'连接中断 · 请刷新重试。');}
    finally{loading=false;filter();}
  }
  q('only').onclick=()=>{only=!only;page=0;pressed(q('only'),only);filter();};
  window.addEventListener('storage',event=>{
    if(event.key!==favoritesKey&&event.key!==null)return;
    const values=read(favoritesKey,[]);stars=new Set(Array.isArray(values)?values:[]);filter();
  });
  if(!archive){
    q('prev').onclick=()=>advance(-1);q('next').onclick=()=>advance(1);
    q('random').onclick=()=>{if(filtered.length>1)advance(1+Math.floor(Math.random()*(filtered.length-1)));};
    q('auto').onclick=()=>{if(timer){stop();return;}timer=setInterval(()=>advance(1),7500);pressed(q('auto'),true);t('auto','暂停播报');};
    q('tune').oninput=()=>{stop();index=Number(q('tune').value)-1;listen();};
    q('signal-star').onclick=()=>flip(filtered[index]);
    q('refresh').onclick=load;
    for(const element of root.querySelectorAll('[data-station]'))element.onclick=()=>{
      for(const b of root.querySelectorAll('[data-station]'))pressed(b,b===element);
      band=element.dataset.station;filter();
    };
    const audio=q('audio');
    audio.volume=.24;
    const audioLabel=()=>{t('music',audio.paused?'播放夜航音乐':'暂停夜航音乐');pressed(q('music'),!audio.paused);};
    audio.onplay=audio.onpause=audioLabel;
    q('music').onclick=async()=>{if(audio.paused){try{await audio.play();}catch{t('music','音乐加载失败，重试');}}else audio.pause();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();audio.pause();}});
    window.addEventListener('pagehide',()=>{stop();audio.pause();});
    transmit(root,api,q,t);
  }

  let target=null, records=[], nextReply=null, reading=null, parent=null, controls;
  let retry;
  async function diagnose(){try{const h=await api.health();healthState=h.replies===true?'ready':'migration';}catch{healthState='legacy'}if(archive&&target&&!target.id)t('thread-status',healthState==='migration'?'评论数据库尚未初始化，请站主启用回响迁移。':healthState==='ready'?'接口已启用，请刷新档案以取得稳定讯息编号。':'当前服务器仍使用旧接口，站主启用新版 Worker 后即可回复。');}
  if(archive){
    const form=q('comment-form');
    retry=make('button','重试连接回响','rf-button');retry.type='button';retry.hidden=true;retry.onclick=async()=>{retry.disabled=true;try{await load();if(target?.id)await echoes();else await diagnose()}finally{retry.disabled=false}};q('thread-status').after(retry);
    const replyNow=make('button','在这条留言下回复','rf-button');replyNow.type='button';replyNow.hidden=true;replyNow.dataset.replyNow='';replyNow.onclick=()=>{setParent(null);form.scrollIntoView({block:'nearest'});form.querySelector('textarea').focus()};q('thread-message').after(replyNow);
    controls=protectForm(form,root.dataset.sitekey,async payload=>{
      if(!target?.id) throw Error('请先选择一条可回复的讯息。');
      const response=await api.echo(target.id,{...payload,parent_id:parent?.id??null});
      if(response.status!=='pending')throw Error('没能确认审核状态，请先检查后再重试。');
      form.querySelector('textarea').value='';
      setParent(null);
      controls.status('回响已发送，审核通过后会出现在此处。');
    });
    q('search').oninput=()=>{page=0;filter();};q('sort').onchange=()=>{page=0;filter();};
    q('band').onchange=()=>{band=q('band').value;page=0;filter();};
    q('prev-page').onclick=()=>{page--;archiveList();};q('next-page').onclick=()=>{page++;archiveList();};
    q('thread-star').onclick=()=>flip(selected);
    q('more-replies').onclick=()=>echoes(true);
    q('refresh-replies').onclick=()=>echoes();
    q('cancel-reply').onclick=()=>setParent(null);
  }
  function setParent(reply) {
    parent=reply;
    q('replying').hidden=q('cancel-reply').hidden=!reply;
    t('replying',reply?'回复「'+reply.name+'」的回响':'');
  }
  function drawEchoes() {
    const list=q('replies');list.replaceChildren();
    const roots=records.filter(item=>item.parent_id==null);
    const children=new Map();
    for(const item of records)if(item.parent_id!=null){
      if(!children.has(item.parent_id))children.set(item.parent_id,[]);
      children.get(item.parent_id).push(item);
    }
    const append=(item,isChild)=>{
      const card=make('article',null,'rf-echo');
      if(isChild)card.dataset.child='';
      card.append(make('small',item.name+' · '+date(item.created_at)),make('p',item.message,'rf-echo-body'));
      if(!isChild){
        const button=make('button','回复','rf-button');button.type='button';
        button.onclick=()=>{setParent(item);q('comment-form').querySelector('textarea').focus();};card.append(button);
      }
      list.append(card);
    };
    for(const item of roots){append(item,false);for(const reply of children.get(item.id)??[])append(reply,true);}
    if(!roots.length)list.append(make('p','还没有已公开回响。'));
  }
  async function echoes(more=false) {
    if(!target?.id)return;
    const controller=new AbortController(), current=target;
    reading?.abort();reading=controller;
    q('more-replies').disabled=q('refresh-replies').disabled=true;
    try{
      const result=await api.comments(current.id,more?nextReply:null,controller.signal);
      if(target!==current)return;
      records=more?[...records,...result.records]:result.records;nextReply=result.next;
      t('thread-status','');drawEchoes();
      q('more-replies').hidden=!nextReply;
      q('comment-form').hidden=false;retry.hidden=true;root.querySelector('[data-reply-now]').hidden=false;
      void controls.start();
    }catch(error){
      if(target===current&&!controller.signal.aborted){retry.hidden=false;t('thread-status',error.status===404?'当前服务器尚未启用回响，或这条讯息已撤回。':'暂时无法读取回响，请重试连接。');}
    }finally{if(target===current)q('more-replies').disabled=q('refresh-replies').disabled=false;}
  }
  async function thread(message,scroll) {
    if(controls.busy)return;
    if(selected!==message){
      q('comment-form').querySelector('textarea').value='';
      controls.status('');
    }
    selected=target=message;reading?.abort();records=[];nextReply=null;
    q('thread-empty').hidden=true;q('thread-body').hidden=false;q('comment-form').hidden=true;
    q('refresh-replies').hidden=!message.id;retry.hidden=!!message.id;root.querySelector('[data-reply-now]').hidden=true;
    q('replies').replaceChildren();q('more-replies').hidden=true;setParent(null);
    t('thread-meta',bands[tagged(message.message).band]+' · '+date(message.created_at));
    t('thread-name',message.name);t('thread-message',tagged(message.message).text);
    t('thread-status',message.id?'正在接收回响…':'当前电台仍使用旧版接口。管理员启用回响接口后即可公开回复。');
    archiveList();
    if(scroll){
      history.replaceState(null,'',linkFor(message));
      if(matchMedia('(max-width: 930px)').matches)q('thread').scrollIntoView({block:'start'});
    }
    if(message.id)await echoes();else void diagnose();
  }
  void load();
}

function transmit(root,api,q,t) {
  const form=q('message-form'), name=form.elements.namedItem('name'), text=form.elements.namedItem('message'), band=form.elements.namedItem('band');
  const draft=read(draftKey,{});
  text.value=typeof draft.message==='string'?draft.message.slice(0,500):'';
  name.value=typeof draft.name==='string'?draft.name.slice(0,24):'';
  band.value=Object.hasOwn(bands,draft.band)?draft.band:'';
  const prefix=()=>band.value?'#'+bands[band.value]+'\n':'';
  const size=()=>{
    t('char',(text.value.length+prefix().length)+' / 500');
    write(draftKey,{name:name.value,message:text.value,band:band.value});
  };
  const add=value=>{
    text.value=(text.value.trimEnd()+(text.value.trim()?'\n':'')+value).slice(0,500-prefix().length);
    size();text.focus();
  };
  form.addEventListener('input',size);band.onchange=size;size();
  let i=fingerprint(calendarDay())%topics.length;
  const topic=()=>t('prompt',topics[i]);topic();
  q('prompt-new').onclick=()=>{i=(i+1+Math.floor(Math.random()*(topics.length-1)))%topics.length;topic();};
  q('prompt-use').onclick=()=>add(topics[i]+'\n');
  q('clear').onclick=()=>{text.value='';size();text.focus();};
  try{
    const incoming=sessionStorage.getItem(incomingKey);
    if(incoming){
      q('incoming').hidden=false;
      const clear=()=>{sessionStorage.removeItem(incomingKey);q('incoming').hidden=true;};
      q('import').onclick=()=>{add(incoming);clear();};
      q('discard').onclick=clear;
    }
  }catch{}
  const control=protectForm(form,root.dataset.sitekey,async payload=>{
    payload.message=prefix()+payload.message;
    if(payload.message.length>500)throw Error('包含频道标签的讯息不能超过 500 个字符。');
    root.dataset.transmitting='';
    try{
      const result=await api.send(payload);
      if(result.status!=='pending')throw Error('没能确认审核状态，请先检查后再重试。');
      text.value='';size();control.status('广播已发射，等待站主审核。');
    }finally{
      setTimeout(()=>delete root.dataset.transmitting,700);
    }
  });
  void control.start();
}
