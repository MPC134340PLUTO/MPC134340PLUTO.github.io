const key='pu.friends.atlas.v1';
const viewBox={width:1000,height:720};
const anchors=[[.29,.36],[.70,.63],[.69,.26],[.36,.72],[.78,.44],[.17,.68]];
const namespace='http://www.w3.org/2000/svg';

function load() {
  try{
    const data=JSON.parse(localStorage.getItem(key)??'{}');
    return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
  }catch{return {};}
}
function save(state) {
  try{localStorage.setItem(key,JSON.stringify(state));return true;}
  catch{return false;}
}
function element(tag,label,classname) {
  const node=document.createElement(tag);
  if(label!=null)node.textContent=label;
  if(classname)node.className=classname;
  return node;
}
function link(href,label,className) {
  const a=element('a',label,className);
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';
  return a;
}
function payload(data) {
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=element('a');
  a.href=url;a.download='starlink-passport.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));
function format(date) {
  const timestamp=new Date(date);
  return Number.isFinite(timestamp.getTime())?timestamp.toLocaleString('zh-CN'):'暂无';
}
for(const root of document.querySelectorAll('[data-starlink]'))mount(root);

function mount(root) {
  const q=id=>root.querySelector('[data-'+id+']'), text=(id,value)=>{q(id).textContent=value;};
  const sites=JSON.parse(root.dataset.friends);
  const map=q('map'),plane=q('plane'), ink=q('routes');
  const button=(name,callback)=>{const b=element('button',name,'sa-button');b.type='button';b.onclick=callback;return b;};
  let data=load(),filtered=[],active=null,only=false,scale=1,x=0,y=0,drag;
  const favorites=()=>Array.isArray(data.favorites)?data.favorites:[];
  const visits=()=>data.visits&&typeof data.visits==='object'&&!Array.isArray(data.visits)?data.visits:{};
  const point=(index)=>{
    const [px,py]=anchors[index]??[.14+((index*73)%65)/100,.19+((index*47)%61)/100];
    return [px*viewBox.width,py*viewBox.height];
  };
  function commit(change){
    const latest=load();
    if(Number(latest.version)>1)return false;
    data={...latest,version:1};
    change(data);
    return save(data);
  }
  function badge(site) {
    const icon=element('span',site.name.slice(0,1),'sa-site-icon');
    if(site.icon){
      const img=element('img');img.src=site.icon;img.alt='';img.referrerPolicy='no-referrer';img.width=34;img.height=34;img.loading='lazy';
      img.onload=()=>icon.replaceChildren(img);
    }
    return icon;
  }
  const record=site=>{
    const at=new Date().toISOString();
    const ok=commit(state=>{
      const before=visits(), current=before[site.url]??{};
      state.visits={...before,[site.url]:{...current,first:current.first??at,last:at,count:(Number.isSafeInteger(current.count)?current.count:0)+1}};
    });
    renderPassport();renderProfile();
    if(!ok)text('status','浏览器未能保存访问记录。');
  };
  function visitLink(site) {
    const a=link(site.url,'访问网站 ↗','sa-button sa-primary');
    const log=event=>{if(event.type==='click'||event.button===1)record(site);};
    a.addEventListener('click',log);a.addEventListener('auxclick',log);
    return a;
  }
  function toggleFavorite(site) {
    const ok=commit(state=>{
      const saved=favorites();
      state.favorites=saved.includes(site.url)?saved.filter(id=>id!==site.url):[...saved,site.url];
    });
    filter();
    if(!ok)text('status','浏览器未能保存收藏。');
  }
  async function copy(value,status){
    try{await navigator.clipboard.writeText(value);text(status,'已复制。');}
    catch{
      const fallback=q('copy-fallback');
      fallback.value=value;fallback.hidden=false;fallback.focus();fallback.select();
      text('exchange-status','剪贴板不可用，请复制已选中的文字。');
    }
  }
  function select(site,focus=false) {
    const mapFocus=document.activeElement?.matches('[data-node]');
    active=site;renderMap();renderProfile();summary();
    if(focus)q('profile').querySelector('h2')?.focus({preventScroll:true});
    else if(mapFocus)q('nodes').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  }
  function renderMap() {
    const nodes=q('nodes');nodes.replaceChildren();ink.replaceChildren();
    const list=q('map-list');list.replaceChildren();
    for(const site of filtered){
      const index=sites.indexOf(site);
      const [a,b]=point(index);
      const path=document.createElementNS(namespace,'path');
      path.setAttribute('d','M 490 366 Q '+((a+490)/2)+' '+(b>366?b+76:b-54)+' '+a+' '+b);
      if(site===active)path.setAttribute('class','sa-current-route');
      ink.append(path);
      const node=button(site.name,()=>select(site));
      node.className='sa-node';
      node.dataset.node=String(index);
      node.style.left=(a/10)+'%';node.style.top=(b/7.2)+'%';
      const pin=element('img');pin.src=root.dataset.art+'pin.png';pin.alt='';pin.width=36;pin.height=36;pin.draggable=false;
      node.prepend(pin);
      if(favorites().includes(site.url))node.append(element('small','★','sa-small-star'));
      press(node,site===active);nodes.append(node);
      const selectButton=button(site.name,()=>select(site,true));press(selectButton,site===active);list.append(selectButton);
    }
    if(!filtered.length)list.append(element('p','未找到符合条件的友邻。'));
  }
  function renderProfile() {
    const profile=q('profile');profile.replaceChildren();
    if(!active){profile.append(element('h2','等待选中友邻'),element('p','调整筛选后，在星图或列表选择一个站点。'));return;}
    const site=active, saved=favorites().includes(site.url);
    const top=element('div',null,'sa-profile-id'),label=element('h2',site.name);
    label.tabIndex=-1;top.append(badge(site),label);
    profile.append(top,element('p',site.description,'sa-profile-description'),element('p',site.url,'sa-url'));
    const tags=element('div',null,'sa-row');
    for(const tag of site.tags??[])tags.append(element('span',tag,'sa-tag'));
    profile.append(tags);
    const actions=element('div',null,'sa-row sa-profile-actions');
    const star=button(saved?'取消收藏':'收藏节点',()=>toggleFavorite(site));press(star,saved);
    actions.append(visitLink(site),star,button('复制网址',()=>copy(site.url,'status')));
    if(site.rss)actions.append(link(site.rss,'订阅 RSS ↗','sa-button'));
    profile.append(actions,element('p','最近从本站打开 · '+format(visits()[site.url]?.last),'sa-profile-history'));
  }
  function summary(){
    const directory=q('directory');directory.replaceChildren();
    for(const site of filtered){
      const row=element('article',null,'sa-directory-row');
      const info=element('div');info.append(element('h3',site.name),element('p',site.description),
        element('small',(site.tags??[]).join(' · ')));
      const inspect=button('查看档案',()=>{select(site,true);q('profile').scrollIntoView({block:'nearest'});});
      if(active===site)press(inspect,true);
      const controls=element('div',null,'sa-row');controls.append(inspect,visitLink(site));
      row.append(badge(site),info,controls);directory.append(row);
    }
    if(!filtered.length)directory.append(element('p','没有符合条件的站点。试试清空关键词或切换标签。'));
    text('count',filtered.length+' / '+sites.length+' 个真实站点');
  }
  function renderPassport(){
    const book=q('passport');book.replaceChildren();
    const rows=sites.filter(s=>visits()[s.url]?.last).sort((a,b)=>String(visits()[b.url].last).localeCompare(String(visits()[a.url].last)));
    for(const site of rows){
      const entry=visits()[site.url], row=element('article',null,'sa-record');
      row.append(element('h3',site.name+' · '+entry.count+' 次'),
        element('p','首访 '+format(entry.first)+' · 最近 '+format(entry.last)));
      book.append(row);
    }
    if(!rows.length)book.append(element('p','第一次点击「访问网站」后，航行记录会出现在这里。','sa-empty'));
    q('clear').disabled=!rows.length;
  }
  function filter() {
    const term=q('search').value.trim().toLocaleLowerCase(), tag=q('tag').value;
    filtered=sites.filter(site=>(!only||favorites().includes(site.url))&&(!tag||site.tags?.includes(tag))&&
      (!term||[site.name,site.url,site.description,...(site.tags??[])].join(' ').toLocaleLowerCase().includes(term)));
    if(!filtered.includes(active))active=filtered[0]??null;
    q('random').disabled=!filtered.length;
    renderMap();renderProfile();summary();
  }
  function position(){
    const w=map.clientWidth,h=map.clientHeight;
    x=clamp(x,-w*.66,w*.66);y=clamp(y,-h*.66,h*.66);
    plane.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    text('scale',Math.round(scale*100)+'%');
    q('zoom="in"').disabled=scale>=2.4;
    q('zoom="out"').disabled=scale<=.75;
  }
  function zoom(delta){scale=clamp(Number((scale+delta).toFixed(2)),.75,2.4);position();}
  const reset=()=>{scale=1;x=y=0;position();};
  q('zoom="in"').onclick=()=>zoom(.25);q('zoom="out"').onclick=()=>zoom(-.25);q('center').onclick=reset;
  map.addEventListener('pointerdown',event=>{
    if(event.target.closest('button')||event.button!==0)return;
    drag={id:event.pointerId,x:event.clientX-x,y:event.clientY-y};
    map.setPointerCapture(event.pointerId);map.dataset.dragging='';
  });
  map.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    x=event.clientX-drag.x;y=event.clientY-drag.y;position();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])map.addEventListener(event,()=>{drag=null;delete map.dataset.dragging;});
  map.addEventListener('keydown',event=>{
    if(event.target!==map)return;
    const offsets={ArrowLeft:[36,0],ArrowRight:[-36,0],ArrowUp:[0,36],ArrowDown:[0,-36]};
    if(offsets[event.key]){event.preventDefault();const [dx,dy]=offsets[event.key];x+=dx;y+=dy;position();}
    if(event.key==='+'||event.key==='='){event.preventDefault();zoom(.25);}
    if(event.key==='-'){event.preventDefault();zoom(-.25);}
    if(event.key==='Home'){event.preventDefault();reset();}
  });
  q('random').onclick=()=>{
    if(!filtered.length)return;
    const options=filtered.length>1?filtered.filter(n=>n!==active):filtered;
    select(options[Math.floor(Math.random()*options.length)],true);
    reset();text('status','已定位 '+active.name+'，选择「访问网站」即可打开。');
  };
  q('search').oninput=()=>{filter();if(filtered.length===1)reset();};
  q('tag').onchange=filter;
  q('favorites').onclick=()=>{only=!only;press(q('favorites'),only);filter();};
  for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>{
    const enabled=b.dataset.view==='map';
    q('map-panel').hidden=!enabled;q('list-panel').hidden=enabled;
    for(const el of root.querySelectorAll('[data-view]'))press(el,el===b);
  };
  q('export').onclick=()=>payload({version:1,visits:visits(),favorites:favorites()});
  q('clear').onclick=()=>{q('confirm').hidden=false;q('clear-no').focus();};
  q('clear-no').onclick=()=>{q('confirm').hidden=true;q('clear').focus();};
  q('clear-yes').onclick=()=>{
    const ok=commit(state=>{state.visits={};});
    q('confirm').hidden=true;renderPassport();renderProfile();
    text('passport-status',ok?'访问记录已清除，收藏仍在。':'未能保存清除结果。');
    q('export').focus();
  };
  q('copy="markdown"').onclick=()=>copy('[像素宇宙](https://mpc134340pluto.me/) — 算法、科研与开发实践的个人站点','exchange-status');
  q('copy="html"').onclick=()=>copy('<a href="https://mpc134340pluto.me/">像素宇宙</a>','exchange-status');
  q('apply').onclick=()=>{
    try{
      const draft='友链交换申请\n网站名称：\n网站地址：\n一句简介：\n图标地址（可选）：';
      if(!sessionStorage.getItem('pu.comms.reply.v096'))sessionStorage.setItem('pu.comms.reply.v096',draft);
    }catch{}
  };
  window.addEventListener('storage',event=>{if(event.key===key||event.key===null){data=load();filter();renderPassport();}});
  filter();renderPassport();position();
}
