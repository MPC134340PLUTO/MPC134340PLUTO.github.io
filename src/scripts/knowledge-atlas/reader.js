import { hp, control, anchor, options, includesAll, press } from './ui.js';
import { uid } from './storage.js';

function makeText(content){
  const fragment=document.createDocumentFragment(), headings=[];
  let code=null,list=null,para=[];
  const flush=()=>{if(para.length)fragment.append(hp('p',para.join(' ')));para=[];};
  const endList=()=>{if(list)fragment.append(list);list=null;};
  for(const raw of content.replace(/\r/g,'').split('\n')){
    if(raw.startsWith('```')){
      flush();endList();
      if(code){const pre=hp('pre');pre.append(hp('code',code.join('\n')));fragment.append(pre);code=null;}
      else code=[];
      continue;
    }
    if(code){code.push(raw);continue;}
    const heading=raw.match(/^(#{1,6})\s+(.+)$/);
    const bullet=raw.match(/^\s*[-*+]\s+(.+)$/);
    if(heading){
      flush();endList();
      const h=hp('h'+Math.min(5,heading[1].length+1),heading[2]);h.id='reading-line-'+headings.length;
      headings.push(h);fragment.append(h);
    }else if(bullet){
      flush();list||=hp('ul');list.append(hp('li',bullet[1]));
    }else if(!raw.trim()){flush();endList();}
    else if(raw.startsWith('> ')){flush();endList();fragment.append(hp('blockquote',raw.slice(2)));}
    else{endList();para.push(raw);}
  }
  flush();endList();
  if(code)fragment.append(hp('pre',code.join('\n')));
  return {fragment,headings};
}
export function mountReader({q,store,articles,notify,show,close,open,refresh}){
  const paper=q('[data-reader-paper]');
  let index=-1,pending,restoreFrame;
  function patch(change){
    try{store.commit(change);return true;}
    catch(e){notify(e.message);return false;}
  }
  function prefs(){
    const p=store.get().reader;
    paper.dataset.theme=p.theme;paper.style.setProperty('--reader-size',p.size+'px');
    paper.style.setProperty('--reader-font',p.font==='serif'?'"Songti SC",SimSun,serif':'system-ui,sans-serif');
    q('[data-reader-theme]').value=p.theme;
    q('[data-reader-font]').value=p.font;
    q('[data-reader-size]').value=String(p.size);
  }
  function measure(){
    const max=paper.scrollHeight-paper.clientHeight;
    return max<=0?1:Math.max(0,Math.min(1,paper.scrollTop/max));
  }
  function progress(){
    const r=measure();
    q('[data-read-progress]').value=Math.round(r*100);
    q('[data-read-pct]').textContent=Math.round(r*100)+'%';
    return r;
  }
  function restore(value){
    cancelAnimationFrame(restoreFrame);
    restoreFrame=requestAnimationFrame(()=>{paper.scrollTop=value*Math.max(0,paper.scrollHeight-paper.clientHeight);progress();});
  }
  function read(id,go=true){
    const i=articles.findIndex(a=>a.id===id);if(i<0)return;
    if(pending){clearTimeout(pending);pending=undefined;}
    index=i;const a=articles[i],record=store.get().reader.positions[id]||{};
    const {fragment,headings}=makeText(a.body);
    paper.replaceChildren(hp('h2',a.title),hp('p',a.description,'ka-reader-lede'),fragment);
    q('[data-full-article]').href=a.href;
    q('[data-reader-prev]').disabled=i===0;q('[data-reader-next]').disabled=i===articles.length-1;
    options(q('[data-reader-toc]'),[['','前往章节'],...headings.map(h=>[h.id,h.textContent])]);
    if(go)open('reader');
    prefs();restore(record.progress||0);
    press(q('[data-reader-bookmark]'),record.bookmark!=null);
    q('[data-reader-goto]').disabled=record.bookmark==null;
    if(go)patch(data=>{
      data.history=[{id,at:Date.now()},...data.history.filter(r=>r.id!==id)].slice(0,200);
    });
  }
  function savePosition(bookmark){
    if(index<0)return;
    const id=articles[index].id,value=progress();
    patch(data=>{
      const next=data.reader.positions[id]||{};
      data.reader.positions[id]={...next,progress:value,...(bookmark?{bookmark:value}:{})};
    });
  }
  paper.addEventListener('scroll',()=>{
    progress();
    if(index<0||paper.closest('[hidden]'))return;
    clearTimeout(pending);pending=setTimeout(()=>{pending=undefined;savePosition(false);},240);
  },{passive:true});
  q('[data-reader-toc]').addEventListener('change',event=>{
    const heading=Array.from(paper.querySelectorAll('h2,h3,h4,h5')).find(n=>n.id===event.target.value);
    heading?.scrollIntoView({block:'nearest',behavior:'instant'});
    paper.focus({preventScroll:true});
  });
  for(const key of ['theme','font','size'])q('[data-reader-'+key+']').addEventListener('input',event=>{
    const old=measure();
    patch(data=>{data.reader[key]=key==='size'?Number(event.target.value):event.target.value;});prefs();restore(old);
  });
  q('[data-reader-bookmark]').addEventListener('click',()=>{
    savePosition(true);press(q('[data-reader-bookmark]'),true);q('[data-reader-goto]').disabled=false;
    notify('书签已更新。');
  });
  q('[data-reader-goto]').addEventListener('click',()=>restore(store.get().reader.positions[articles[index]?.id]?.bookmark||0));
  for(const [key,delta] of [['prev',-1],['next',1]])q('[data-reader-'+key+']').addEventListener('click',()=>{
    savePosition(false);const a=articles[index+delta];if(a)read(a.id,false);
  });
  q('[data-reader-excerpt]').addEventListener('click',()=>{
    if(index<0)return;
    const text=window.getSelection()?.toString().trim().slice(0,3500)||'';
    const selection=window.getSelection();
    const form=hp('form'),field=hp('textarea');field.name='quote';field.rows=5;field.maxLength=3500;
    field.value=selection?.anchorNode&&paper.contains(selection.anchorNode)?text:'';
    field.required=true;
    const label=hp('label','摘录文字');label.className='ka-wide';label.append(field);
    const note=hp('input');note.name='note';note.maxLength=350;
    const noteLabel=hp('label','想法');noteLabel.append(note);
    const save=hp('button','保存摘录');save.type='submit';
    form.append(label,noteLabel,save,control('取消',close));
    const article=articles[index];
    form.addEventListener('submit',event=>{
      event.preventDefault();if(!field.value.trim())return;
      if(patch(data=>data.excerpts.unshift({id:uid(),article:article.id,title:article.title,quote:field.value,note:note.value,at:Date.now()}))){
        close();refresh();notify('摘录已存入知识足迹。');
      }
    });
    show('保存个人摘录',form);
  });
  if(articles.length)read(articles[0].id,false);
  return {read};
}
export function mountJournal({q,store,articles,refresh,notify,show,close}){
  const cards=q('[data-custom-cards]'),track=q('[data-journal]');
  let revealed=new Set();
  function update(action){
    try{store.commit(action);refresh();}
    catch(e){notify(e.message);}
  }
  function edit(card){
    const form=hp('form');
    for(const [key,label] of [['front','问题'],['back','答案'],['topic','主题']]){
      const field=key==='topic'?hp('input'):hp('textarea');field.name=key;field.maxLength=key==='topic'?65:1800;field.value=card?.[key]||'';
      field.required=key!=='topic';if(field.tagName==='TEXTAREA')field.rows=3;
      const node=hp('label',label,'ka-wide');node.append(field);form.append(node);
    }
    const save=hp('button','保存卡片');save.type='submit';form.append(save,control('取消',close));
    form.addEventListener('submit',e=>{
      e.preventDefault();const values=Object.fromEntries(new FormData(form));
      update(data=>{
        const value={id:card?.id||uid(),due:card?.due||0,count:card?.count||0,...values};
        if(card)data.cards=data.cards.map(r=>r.id===card.id?value:r);else data.cards.unshift(value);
      });close();
    });
    show(card?'编辑知识卡片':'新建知识卡片',form);
  }
  q('[data-new-card]').addEventListener('click',()=>edit());
  for(const key of ['[data-card-q]','[data-only-due]','[data-journal-kind]','[data-journal-from]','[data-journal-to]'])q(key).addEventListener('input',render);
  function render(){
    const {cards:rows,history,excerpts,projects,events}=store.get();
    const query=q('[data-card-q]').value,due=q('[data-only-due]').checked;
    cards.replaceChildren();
    for(const c of rows.filter(c=>(!due||c.due<=Date.now())&&includesAll(query,c.front,c.back,c.topic))){
      const card=hp('article',null,'ka-flash');
      card.append(hp('small',c.topic||'未设主题'),hp('h3',c.front));
      if(revealed.has(c.id))card.append(hp('p',c.back));
      const actions=hp('div',null,'ka-actions');
      actions.append(control(revealed.has(c.id)?'遮住答案':'翻看答案',()=>{
        if(revealed.has(c.id))revealed.delete(c.id);else revealed.add(c.id);
        render();
      }),control('编辑',()=>edit(c)));
      if(revealed.has(c.id))actions.append(control('已掌握',()=>update(d=>{
        const r=d.cards.find(k=>k.id===c.id);
        if(r){r.count++;r.due=Date.now()+[1,3,7,14][Math.min(r.count-1,3)]*86400000;}
      })),control('稍后再练',()=>update(d=>{const r=d.cards.find(k=>k.id===c.id);if(r)r.due=0;})));
      actions.append(control('删除',()=>{
        const inner=hp('div');inner.append(hp('p','删除「'+c.front+'」？'),control('确认删除',()=>{update(d=>d.cards=d.cards.filter(r=>r.id!==c.id));close();}),control('取消',close));show('删除卡片',inner);
      }));
      card.append(actions);cards.append(card);
    }
    if(!cards.children.length)cards.append(hp('p','没有符合条件的私人知识卡片。','ka-empty'));
    const k=q('[data-journal-kind]').value,from=q('[data-journal-from]').value,to=q('[data-journal-to]').value;
    const articleOf=id=>articles.find(a=>a.id===id);
    const timeline=[...articles.filter(a=>a.date).map(a=>({kind:'发布',title:a.title,at:Date.parse(a.date),url:a.href})),
      ...history.flatMap(r=>articleOf(r.id)?[{kind:'阅读',title:articleOf(r.id).title,at:r.at,url:articleOf(r.id).href}]:[]),
      ...events,...excerpts.map(e=>({kind:'摘录',title:e.title,detail:e.quote,at:e.at})),
      ...projects.flatMap(p=>p.updated?[{kind:'项目',title:p.title,at:p.updated,detail:p.milestone||p.next}]:[])];
    track.replaceChildren();
    for(const row of timeline.sort((a,b)=>b.at-a.at).slice(0,350)){
      const day=new Date(row.at).toLocaleDateString('sv-SE');
      if((k&&k!==row.kind)||(from&&day<from)||(to&&day>to))continue;
      const item=hp('li');item.append(hp('time',day),hp('small',row.kind),row.url?anchor(row.title,row.url):hp('strong',row.title));
      if(row.detail)item.append(hp('p',row.detail));
      track.append(item);
    }
    if(!track.childNodes.length)track.append(hp('li','当前没有可显示的真实足迹。'));
  }
  return {render};
}
