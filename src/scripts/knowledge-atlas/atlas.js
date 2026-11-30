import { floors, subjects, concepts, sourceFor } from '../../data/knowledge-atlas/catalog.js';
import { createStore, uid } from './storage.js';
import { hp, control, anchor, press, includesAll } from './ui.js';
import { mountRecords } from './records.js';
import { mountReader, mountJournal } from './reader.js';
import { mountGraph } from './graph.js';
import { mountCharts } from './charts.js';

export function mountAtlas(root){
  const q=selector=>root.querySelector(selector);
  const all=selector=>[...root.querySelectorAll(selector)];
  const articles=JSON.parse(q('[data-article-data]').textContent);
  const shelfStatus=q('[data-status]');
  const notify=message=>{shelfStatus.textContent=message;};
  const store=createStore(notify);
  const dialog=q('[data-dialog]');
  const show=(title,body)=>{
    q('#ka-dialog-title').textContent=title;
    q('[data-dialog-body]').replaceChildren(body);
    if(!dialog.open)dialog.showModal();
    else q('[data-action=close]').focus();
  };
  const close=()=>dialog.close();
  q('[data-action=close]').addEventListener('click',close);

  let selected='catalog',active='catalog',flight='all',solo='LA',folded=false,sound=false,audio;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion(){
    let chosen;
    try{chosen=window.PU93?.getMode?.()||localStorage.getItem('pu.motion.v093');}catch{}
    root.dataset.motion=motion.matches||['off','lite'].includes(chosen)?'low':'full';
  }
  function beep(){
    if(!sound||document.hidden)return;
    audio||=new Audio(root.dataset.assets+'archive-chime.ogg');
    audio.currentTime=0;
    let shared;
    try{shared=JSON.parse(localStorage.getItem('pu.audio.nightShift.v1'));}catch{}
    audio.volume=shared&&Number.isFinite(shared.main)&&Number.isFinite(shared.effects)?Math.max(0,Math.min(1,shared.main*shared.effects/10000)):.35;
    if(audio.volume)audio.play().catch(()=>{});
  }
  function expandRooms(){
    all('[data-floor]').forEach((floor,i)=>floor.hidden=flight==='all'?false:floor.dataset.floor!==solo);
    all('[data-floor-button]').forEach(btn=>press(btn,flight==='solo'&&btn.dataset.floorButton===solo));
    const button=q('[data-action=all-floors]');
    press(button,flight==='all');
    button.textContent=flight==='all'?'全景已展开':'展开全景';
    q('.ka-complex').dataset.focus=flight==='solo'?'true':'false';
  }
  function inspect(btn){
    for(const hotspot of all('[data-room]'))press(hotspot,hotspot===btn);
    const floor=btn.closest('[data-floor]').dataset.floor;
    selected=btn.dataset.room;
    q('[data-location]').textContent=floor+' / '+btn.dataset.name;
    q('[data-room-title]').textContent=btn.dataset.name;
    q('[data-room-detail]').textContent=btn.dataset.desc;
    q('[data-enter]').href='#'+(selected==='saved'?'catalog':selected);
    if(folded)toggleInspector(false);
  }
  function toggleInspector(value){
    folded=value;
    q('[data-inspector]').hidden=folded;
    q('[data-action=unfold]').hidden=!folded;
    q('[data-hero]').dataset.wide=String(folded);
    q('[data-action=fold]').setAttribute('aria-expanded',String(!folded));
  }
  function open(id,go=true){
    const desired=id==='saved'?'catalog':id;
    if(!all('[data-section]').some(e=>e.dataset.section===desired))return;
    active=desired;
    if(id==='saved'){
      q('[data-article-filter]').elements.namedItem('state').value='saved';
      renderArticles();
    }
    all('[data-section]').forEach(e=>e.hidden=e.dataset.section!==active);
    all('[data-open]').forEach(e=>e.setAttribute('aria-current',String(e.dataset.open===active)));
    if(go){
      const target=q('[data-section="'+active+'"]');
      if(location.hash!=='#'+active)history.pushState(null,'','#'+active);
      const heading=target.querySelector('h2');
      heading.tabIndex=-1;heading.focus({preventScroll:true});
      target.scrollIntoView({block:'start',behavior:root.dataset.motion==='low'?'instant':'smooth'});
    }
  }
  all('[data-room]').forEach(btn=>btn.addEventListener('click',()=>{inspect(btn);beep();}));
  all('[data-floor-button]').forEach(btn=>btn.addEventListener('click',()=>{
    flight='solo';solo=btn.dataset.floorButton;
    expandRooms();
    const first=q('[data-floor="'+solo+'"] [data-room]');inspect(first);beep();
  }));
  q('[data-action=all-floors]').addEventListener('click',()=>{
    flight='all';expandRooms();beep();
  });
  q('[data-action=fold]').addEventListener('click',()=>{toggleInspector(true);q('[data-action=unfold]').focus();});
  q('[data-action=unfold]').addEventListener('click',()=>{toggleInspector(false);q('[data-action=fold]').focus();});
  q('[data-action=sound]').addEventListener('click',e=>{
    sound=!sound;press(e.currentTarget,sound);e.currentTarget.textContent=sound?'音效开':'音效关';
    if(sound)beep();else audio?.pause();
  });
  all('[data-open]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();open(a.dataset.open);}));
  q('[data-enter]').addEventListener('click',e=>{e.preventDefault();open(selected);beep();});
  window.addEventListener('popstate',()=>open(location.hash.slice(1)||'catalog',false));
  motion.addEventListener('change',syncMotion);
  document.addEventListener('change',e=>{if(e.target.closest('.pu93-control'))queueMicrotask(syncMotion);});

  const filter=q('[data-article-filter]'),catalog=q('[data-articles]');
  const rows=new Map(all('[data-entry]').map(row=>[row.dataset.entry,row]));
  const dateSort=(a,b,dir)=>!a.date||!b.date?Number(!!b.date)-Number(!!a.date):dir*a.date.localeCompare(b.date);
  function renderArticles(){
    const {q:keyword,subject,category,state,sort}=Object.fromEntries(new FormData(filter));
    const shelf=store.shelf(),activity=new Map(store.get().history.map(r=>[r.id,r.at]));
    const topic=q('[data-topic-filter]')?.value||'';
    const set=articles.filter(a=>(!subject||a.subjects.includes(subject))&&(!category||a.category===category)&&
      (state==='saved'?shelf.saved.includes(a.href):state==='read'?shelf.read.includes(a.href):state==='unread'?!shelf.read.includes(a.href):state==='recent'?activity.has(a.id)||shelf.read.includes(a.href):true)&&
      includesAll(keyword,a.title,a.body,a.description,a.tags,a.categoryLabel,store.get().topics[a.id]) && (!topic || store.get().topics[a.id]===topic));
    if(state==='recent')set.sort((a,b)=>(activity.get(b.id)||0)-(activity.get(a.id)||0)||shelf.read.indexOf(a.href)-shelf.read.indexOf(b.href));
    else if(sort!=='title')set.sort((a,b)=>dateSort(a,b,sort==='new'?-1:1)||a.title.localeCompare(b.title,'zh-CN'));
    const included=new Set(set.map(a=>a.id));
    for(const a of articles){
      const row=rows.get(a.id), kept=shelf.saved.includes(a.href),seen=shelf.read.includes(a.href);
      row.hidden=!included.has(a.id);
      const button=row.querySelector('[data-save]');
      press(button,kept);button.textContent=kept?'已收藏':'收藏';
      const old=row.querySelector('.ka-read-state');
      if(old)old.remove();
      if(seen)row.querySelector('small')?.append(hp('span',' · 已阅读','ka-read-state'));
    }
    for(const a of set)catalog.append(rows.get(a.id));
    q('[data-article-count]').textContent=set.length+' / '+articles.length+' 篇文章';
    q('[data-article-empty]').hidden=set.length>0;
    const topics=q('[data-subject-detail]');topics.replaceChildren();
    if(subject && subjects[subject]){
      topics.append(hp('h3',subjects[subject]),anchor('打开学科资料 ↗',sourceFor(subject)));
      for(const [id,name,category,description] of concepts)if(category===subject){
        topics.append(hp('p',name+' · '+description),control('查看术语节点',()=>{open('graph');graph.pick('c:'+id);}));
      }
      if(!set.length)topics.append(hp('p','此筛选下可继续浏览公开学科资料。'));
    }else{
      const labels=hp('div',null,'ka-actions');
      for(const s of ['algorithm','web','network','writing','data','research'])labels.append(control(subjects[s],()=>{
        filter.elements.namedItem('subject').value=s;renderArticles();
      }));
      topics.append(hp('p','快速定位学科'),labels);
    }
  }
  const context={root,q,store,articles,notify,show,close,open,refresh};
  const records=mountRecords(context),graph=mountGraph(context),reader=mountReader(context),journal=mountJournal(context);
  mountCharts(context);
  function refresh(){renderArticles();records.render();journal.render();graph.render();}
  filter.addEventListener('submit',event=>{event.preventDefault();renderArticles();});
  filter.addEventListener('input',renderArticles);
  filter.addEventListener('reset',()=>queueMicrotask(renderArticles));
  q('[data-quick]').addEventListener('submit',e=>{
    e.preventDefault();filter.reset();filter.elements.namedItem('q').value=q('#ka-quick').value;renderArticles();open('catalog');
  });
  catalog.addEventListener('click',e=>{
    const preview=e.target.closest('[data-preview]');
    if(preview){reader.read(preview.dataset.preview);return;}
    const save=e.target.closest('[data-save]'),link=e.target.closest('[data-article-link]');
    try{
      if(save){
        const a=articles.find(a=>a.id===save.dataset.save),data=store.shelf();
        const kept=data.saved.includes(a.href);
        data.saved=kept?data.saved.filter(url=>url!==a.href):[a.href,...data.saved].slice(0,1000);
        store.saveShelf(data);if(!kept)store.commit(s=>{s.events=[{id:uid(),kind:'收藏',title:a.title,at:Date.now()},...s.events].slice(0,400);});renderArticles();save.focus({preventScroll:true});notify(kept?'已移除收藏。':'已加入原有文章收藏。');
      }
      if(link){
        const a=articles.find(a=>a.id===link.dataset.articleLink);
        store.commit(data=>{data.history=[{id:a.id,at:Date.now()},...data.history.filter(r=>r.id!==a.id)].slice(0,200);});
      }
    }catch(error){notify(error.name==='QuotaExceededError'?'本地存储空间不足。':error.message);}
  });
  window.addEventListener('pageshow',()=>{store.updateFromTabs();refresh();});
  window.addEventListener('storage',e=>{
    if(e.key===store.key||e.key===store.shelfKey){store.updateFromTabs();refresh();}
    if(e.key==='pu.motion.v093')syncMotion();
  });
  const topicLabel=hp('label','自定义主题');
  const topicPicker=hp('select');topicPicker.dataset.topicFilter='';
  topicLabel.append(topicPicker);filter.prepend(topicLabel);
  function updateTopics(){
    const previous=topicPicker.value;
    topicPicker.replaceChildren(new Option('全部',''),...[...new Set(Object.values(store.get().topics))].sort().map(v=>new Option(v,v)));
    topicPicker.value=previous;
  }
  q('[data-topic-edit]').addEventListener('click',()=>{
    const form=hp('form'),association=hp('select'),input=hp('input'),save=hp('button','保存主题');
    association.replaceChildren(...articles.map(a=>new Option(a.title,a.id)));input.maxLength=75;
    function showValue(){input.value=store.get().topics[association.value]||'';}
    association.addEventListener('change',showValue);showValue();
    const articleLabel=hp('label','文章'),nameLabel=hp('label','主题名称（清空可移除）');
    articleLabel.append(association);nameLabel.append(input);form.append(articleLabel,nameLabel,save,control('取消',close));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      try{store.commit(state=>{state.topics[association.value]=input.value.trim();});updateTopics();refresh();close();}
      catch(error){notify(error.message);}
    });
    show('整理主题书架',form);
  });
  for(const button of all('[data-shelf-mode]'))button.addEventListener('click',()=>{
    catalog.dataset.shelf=button.dataset.shelfMode;
    all('[data-shelf-mode]').forEach(el=>press(el,el===button));
  });
  press(q('[data-shelf-mode=shelf]'),true);
  updateTopics();
  q('[data-room=catalog]').setAttribute('aria-pressed','true');
  syncMotion();expandRooms();refresh();
  open(location.hash.slice(1)==='archive-index'?'catalog':location.hash.slice(1)||'catalog',false);
}
