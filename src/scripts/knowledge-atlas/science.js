import { concepts, subjects, scienceSources } from '../../data/knowledge-atlas/catalog.js';
import { specimens, timeLevels, evolution, elements, geochemistry } from '../../data/knowledge-atlas/science.js';
import { hp, anchor, control, options, press, query, includesAll } from './ui.js';

const photos={
  basalt:{item:'NMNH 70585-1',id:'m35929b370a695447d940781670a397fa0',label:'玄武岩与橄榄石馆藏标本'},
  pyrite:{item:'NMNH 135625-00',id:'m32c018cc770994f6c9c115bc53781c43a',label:'方解石上的黄铁矿馆藏标本'}
};
const english={
 mohs:'Mohs hardness scale','rock-cycle':'rock cycle',gssp:'Global Boundary Stratotype Section and Point',
 'deep-time':'deep time',trace:'trace element',plate:'plate tectonics',doi:'digital object identifier',
 index:'binary search',provenance:'data provenance','thin-section':'thin section',assemblage:'fossil assemblage'
};
const shortlist=['mineral','petrology','fossils','geochemistry','stratigraphy','history','tectonics','research'];
const timeRead=([cn,start,end,en,note])=>cn+' · '+en+' · '+start+' → '+end+' Ma'+(note?' · '+note:'');
export function mountScience(context){
  const {q,notify,store,show,close,refresh,open}=context;
  const compareItems=new Set();
  function specimenBlock(a,photo=false){
    const card=hp('article');
    card.append(hp('div',a.group+(a.kind?' / '+a.kind:''),'ka-spec-label'),hp('h3',a.cn),hp('p',a.en));
    if(a.formula)card.append(hp('p',a.formula+' · '+a.system));
    if(a.hard)card.append(hp('p',a.id==='pyrite'?'莫氏硬度约 6–6.5':'莫氏硬度 '+a.hard));
    card.append(hp('p',a.feature),anchor('资料或馆藏 ↗',a.url));
    const verified=photos[a.id];
    if(photo&&verified){
      const frame=hp('div');
      const link=control('加载 Smithsonian CC0 照片',()=>{
        link.disabled=true;
        const photo=hp('img',null,'ka-spec-photo');
        photo.referrerPolicy='no-referrer';photo.alt=verified.label;photo.tabIndex=0;
        const zoom=()=>{photo.dataset.zoom=String(photo.dataset.zoom!=='true');};
        photo.addEventListener('click',zoom);
        photo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();zoom();}});
        const caption=hp('p',verified.item+' · Smithsonian NMNH · CC0');
        photo.addEventListener('load',()=>{frame.replaceChildren(photo,caption);},{once:true});
        photo.addEventListener('error',()=>{link.disabled=false;frame.append(hp('p','原馆藏图像当前不可用，可打开资料链接。'));},{once:true});
        photo.src='https://ids.si.edu/ids/deliveryService?id='+encodeURIComponent('ark:/65665/'+verified.id)+'&max=1200';
      });
      frame.append(link);card.append(frame);
    }
    return card;
  }
  function renderSpecimens(){
    const target=q('[data-specimens]');target.replaceChildren();
    const group=q('[data-spec-group]').value,filter=q('[data-spec-q]').value;
    const records=specimens.filter(s=>(!group||group===s.group)&&includesAll(filter,s.cn,s.en,s.formula,s.group,s.kind,s.feature));
    if(q('[data-spec-sort]').value==='hard')records.sort((a,b)=>(a.hard??Infinity)-(b.hard??Infinity));
    q('[data-spec-count]').textContent=records.length+' / '+specimens.length+' 条标本资料';
    if(!records.length)target.append(hp('p','未找到符合条件的标本。','ka-empty'));
    for(const a of records){
      const card=specimenBlock(a);
      const actions=hp('div',null,'ka-actions');
      const compare=control(compareItems.has(a.id)?'已选对比':'加入对比',()=>{
        if(compareItems.has(a.id))compareItems.delete(a.id);
        else if(compareItems.size<2)compareItems.add(a.id);
        else{notify('已选择两件标本，请先取消一项。');return;}
        renderSpecimens();
        const current=q('[data-specimens]').querySelector('[data-specimen="'+a.id+'"] button:last-child');
        current?.focus({preventScroll:true});
      });
      card.dataset.specimen=a.id;
      press(compare,compareItems.has(a.id));
      actions.append(control('检视',()=>show(a.cn,specimenBlock(a,true))),compare);card.append(actions);target.append(card);
    }
    const button=q('[data-action=compare]');
    button.textContent='对比（'+compareItems.size+' / 2）';button.disabled=compareItems.size<2;
  }
  q('[data-action=compare]').addEventListener('click',()=>{
    const wrapper=hp('div',null,'ka-comparison');
    for(const id of compareItems)wrapper.append(specimenBlock(specimens.find(r=>r.id===id),true));
    show('并排比较标本',wrapper);
  });
  for(const selector of ['[data-spec-q]','[data-spec-group]','[data-spec-sort]'])q(selector).addEventListener('input',renderSpecimens);

  const level=q('[data-time-level]'),pick=q('[data-time-pick]'),bars=q('[data-time-bars]'),wrap=q('[data-time-wrap]');
  let zoom=1,index=0;
  function renderTime(){
    const rows=timeLevels[level.value];
    index=Math.min(index,rows.length-1);
    options(pick,rows.map((r,i)=>[String(i),r[0]+' · '+r[1]+' Ma']));
    pick.value=String(index);
    const max=rows[0][1], span=max-rows.at(-1)[2];
    bars.style.width=zoom*100+'%';
    bars.replaceChildren();
    for(const [i,row] of rows.entries()){
      const button=control(row[0],()=>chooseAge(i,false));
      button.title=timeRead(row);button.setAttribute('aria-label',timeRead(row));
      button.style.left=(max-row[1])/span*100+'%';
      button.style.width=(row[1]-row[2])/span*100+'%';
      press(button,i===index);bars.append(button);
    }
    const description=q('[data-time-detail]');
    description.textContent=timeRead(rows[index])+'。数值用于定位，正式界线以 ICS 原表标注为准。';
  }
  function chooseAge(i,scroll){
    index=i;
    renderTime();
    if(scroll){
      const btn=bars.children[index];
      wrap.scrollLeft=btn.offsetLeft-wrap.clientWidth/2+btn.clientWidth/2;
    }
  }
  level.addEventListener('change',()=>{zoom=1;index=0;renderTime();wrap.scrollLeft=0;});
  pick.addEventListener('change',()=>chooseAge(Number(pick.value),true));
  q('[data-section=time]').querySelectorAll('[data-time-zoom]').forEach(btn=>btn.addEventListener('click',()=>{
    const mode=btn.dataset.timeZoom;
    zoom=mode==='reset'?1:Math.max(1,Math.min(9,zoom*(mode==='in'?1.5:1/1.5)));
    chooseAge(index,mode!=='reset');
    if(mode==='reset')wrap.scrollLeft=0;
  }));
  const list=q('[data-evolution]');
  evolution.forEach(([age,name,detail,kind,source])=>{
    const item=hp('li');
    const button=control(age+' Ma',()=>{
      level.value='宙';zoom=2;
      const i=timeLevels['宙'].findIndex(([_,start,end])=>age<=start&&age>=end);
      chooseAge(Math.max(0,i),true);
      q('[data-time-detail]').append(hp('p',name+' · '+kind));
    });
    item.append(button,hp('strong',name+' · '+kind),hp('p',detail+' '),anchor('来源 ↗',source));list.append(item);
  });

  const table=q('[data-elements]');
  let selectedElement=null;
  function displayElement(e){
    selectedElement=e;
    const detail=q('[data-element-detail]');
    detail.replaceChildren(hp('strong',e.cn+' · '+e.sym+' · 原子序数 '+e.z),hp('p',geochemistry[e.sym]||'元素组成、标准原子量及同位素请查 IUPAC 原表。'));
    if(e.z>=57&&e.z<=71)detail.append(hp('p','镧系。地球化学中稀土元素还通常包括钇和钪。'));
    detail.append(anchor('IUPAC 数据 ↗',scienceSources.elements));
    Array.from(table.children).forEach(btn=>press(btn,Number(btn.dataset.z)===selectedElement.z));
  }
  for(const e of elements){
    const item=control(e.sym,()=>displayElement(e));
    item.dataset.z=e.z;item.dataset.inner=String(e.row>7);
    item.setAttribute('aria-label',e.cn+' '+e.sym+' '+e.z);item.setAttribute('aria-pressed','false');
    item.style.gridColumn=String(e.col);item.style.gridRow=String(e.row);item.append(hp('small',e.z));table.append(item);
  }
  q('[data-element-q]').addEventListener('input',event=>{
    const value=query(event.target.value);
    let first;
    for(const e of elements){
      const hit=!value||[e.sym,e.cn,String(e.z)].some(t=>query(t)===value);
      table.children[e.z-1].dataset.dim=String(!hit);
      if(hit)first||=e;
    }
    if(value&&first)displayElement(first);
    else if(value)q('[data-element-detail]').textContent='没有匹配元素。';
  });
  function renderTerms(){
    const target=q('[data-terms]');target.replaceChildren();
    const rows=store.get().terms;
    const word=q('[data-term-q]').value,fav=q('[data-term-fav]').checked,due=q('[data-term-due]').checked;
    for(const [id,name,subject,text,url] of concepts){
      const r=rows[id]??{favorite:false,last:0,due:0,count:0};
      if((fav&&!r.favorite)||(due&&r.due>Date.now())||!includesAll(word,name,english[id],text,subjects[subject]))continue;
      const card=hp('article');card.append(hp('small',subjects[subject]),hp('h3',name),hp('p',english[id]),hp('p',text),anchor('依据 ↗',url));
      if(r.last)card.append(hp('p','复习 '+r.count+' 次 · 下次 '+new Date(r.due).toLocaleDateString('zh-CN')));
      const save=control(r.favorite?'已收藏':'收藏术语',()=>{
        try{store.commit(data=>{data.terms[id]={...r,favorite:!r.favorite};});refresh();}catch(error){notify(error.message);}
      });
      press(save,r.favorite);
      const review=control('标记已复习',()=>{
        try{store.commit(data=>{
          const now=Date.now();const count=r.count+1;
          data.terms[id]={...r,count,last:now,due:now+[1,3,7,14,30][Math.min(count-1,4)]*86400000};
        });refresh();notify('已记录本次复习。');}catch(error){notify(error.message);}
      });
      const actions=hp('div',null,'ka-actions');actions.append(save,review);card.append(actions);target.append(card);
    }
    if(!target.children.length)target.append(hp('p','没有符合条件的术语。','ka-empty'));
  }
  for(const selector of ['[data-term-q]','[data-term-fav]','[data-term-due]'])q(selector).addEventListener('input',renderTerms);
  renderTime();renderSpecimens();displayElement(elements[7]);
  return {renderTerms,renderSpecimens};
}
