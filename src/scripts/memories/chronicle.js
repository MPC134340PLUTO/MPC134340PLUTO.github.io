const storage='pu.memories.chronicle.v1';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const fromList=(value)=>Array.isArray(value)?value:[];
const element=(tag,label,cls)=>{
  const node=document.createElement(tag);
  if(label!=null)node.textContent=label;
  if(cls)node.className=cls;
  return node;
};
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
const read=()=>{
  try{
    const parsed=JSON.parse(localStorage.getItem(storage)??'{}');
    return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{};
  }catch{return {};}
};
function download(blob,filename) {
  const url=URL.createObjectURL(blob), link=element('a');
  link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),3500);
}
const windowTime=14000;
for(const root of document.querySelectorAll('[data-chronicle]'))mount(root);

function mount(root) {
  const q=id=>root.querySelector('[data-'+id+']'), set=(id,text)=>{q(id).textContent=text;};
  const images=JSON.parse(root.dataset.images), index=new Map(images.map(item=>[item.id,item]));
  const buttons=(title,action)=>{const b=element('button',title,'mc-button');b.type='button';b.onclick=action;return b;};
  const noteForm=q('note-form'), dialog=q('viewer'), viewer=q('viewer-image');
  let data=read(), mode='gallery', view='all', visible=[], featured=null, opener, playing=false;
  let slideTimer=0, shown=[], current=0, touchStart=null, editing=null;
  function commit(change){
    const fresh=read();
    if(Number(fresh.version)>1)return false;
    const next={...fresh,version:1};
    change(next);data=next;
    try{localStorage.setItem(storage,JSON.stringify(next));return true;}catch{return false;}
  }
  const favorites=()=>fromList(data.favorites);
  const history=()=>fromList(data.recent);
  const notes=()=>fromList(data.notes).filter(item=>item&&typeof item.id==='string'&&typeof item.title==='string');
  const isSaved=item=>favorites().includes(item.id);
  function remember(item) {
    commit(next=>{
      next.recent=[{id:item.id,at:new Date().toISOString()},...fromList(next.recent).filter(record=>record?.id!==item.id)].slice(0,60);
    });
  }
  function toggle(item,feedback) {
    const ok=commit(next=>{
      const f=fromList(next.favorites);
      next.favorites=f.includes(item.id)?f.filter(id=>id!==item.id):[item.id,...f];
    });
    if(feedback){
      pressed(feedback,isSaved(item));
      feedback.textContent=isSaved(item)?'取消收藏':'收藏';
    }
    if(dialog.open)paintViewerSave();
    if(view==='favorites')refresh();
    else for(const b of root.querySelectorAll('[data-image-save]'))if(b.dataset.imageSave===item.id){
      pressed(b,isSaved(item));b.textContent=isSaved(item)?'取消收藏':'收藏';
    }
    if(!ok)set('gallery-count','浏览器未能保存本地收藏。');
  }
  function thumb(item) {
    const figure=element('div',null,'mc-print');
    const image=element('img');
    image.src=item.src;image.alt=item.title;image.loading='lazy';image.decoding='async';image.draggable=false;
    image.addEventListener('error',()=>{image.hidden=true;figure.append(element('span','图片暂不可用','mc-hint'));},{once:true});
    figure.append(image);
    return figure;
  }
  function saveButton(item){
    const b=buttons(isSaved(item)?'取消收藏':'收藏',()=>toggle(item,b));
    b.dataset.imageSave=item.id;pressed(b,isSaved(item));return b;
  }
  function parentIndex(item,items=visible){return items.findIndex(m=>m.id===item.id);}
  function preview(item) {
    const b=buttons('放映这幅影像',()=>open(item,visible));
    b.className='mc-open-print';b.textContent='';
    b.setAttribute('aria-label','放映 '+item.title);b.append(thumb(item));
    return b;
  }
  function describe(item) {
    const cell=element('div',null,'mc-print-caption');
    cell.append(element('h3',item.title),element('small',item.category),element('p',item.note));
    return cell;
  }
  function exhibition(list){
    const grid=element('div',null,'mc-grid');
    for(const item of list){
      const card=element('article',null,'mc-gallery-card');
      card.append(preview(item),describe(item),saveButton(item));
      grid.append(card);
    }
    return grid;
  }
  function film(list){
    const tray=element('section',null,'mc-film');
    const panel=element('div',null,'mc-featured');
    const strip=element('div',null,'mc-filmstrip');
    strip.setAttribute('aria-label','胶卷缩略图');
    const update=item=>{
      featured=item;
      panel.replaceChildren(preview(item),describe(item),saveButton(item));
      for(const b of strip.querySelectorAll('button'))pressed(b,b.dataset.filmId===item.id);
    };
    for(const item of list){
      const b=buttons('',()=>update(item));
      b.dataset.filmId=item.id;
      b.append(thumb(item),element('span',item.title));
      strip.append(b);
    }
    update(list.includes(featured)?featured:list[0]);tray.append(panel,strip);return tray;
  }
  function journal(list) {
    const book=element('div',null,'mc-journal');
    for(const item of list){
      const sheet=element('article',null,'mc-journal-page');
      const caption=describe(item);
      caption.append(element('p',item.date||'影像未标注拍摄日期','mc-hint'),saveButton(item));
      sheet.append(preview(item),caption);book.append(sheet);
    }
    const notesLink=element('a','写一条私人手账 ↗','mc-button');
    notesLink.href='#private-notes';book.prepend(notesLink);return book;
  }
  function refresh(){
    const term=q('search').value.trim().toLocaleLowerCase(), type=q('filter').value;
    const records=view==='recent'?history().flatMap(record=>index.has(record?.id)?[index.get(record.id)]:[]):images;
    visible=records.filter(item=>(view!=='favorites'||isSaved(item))&&(!type||item.category===type)&&
      (!term||(item.title+' '+item.category+' '+item.note).toLocaleLowerCase().includes(term)));
    set('gallery-count',visible.length+' / '+images.length+' 幅影像');
    const container=q('gallery-view');
    container.replaceChildren(visible.length?{gallery:exhibition,film,journal}[mode](visible):
      element('p',view==='favorites'?'收藏匣为空，或当前筛选下没有结果。':view==='recent'?'暂无符合条件的浏览记录。':'没有匹配的影像。','mc-empty'));
    q('recall').disabled=!visible.length;
  }
  function switchMode(next){
    mode=next;
    for(const b of root.querySelectorAll('[data-mode]'))pressed(b,b.dataset.mode===mode);
    refresh();
  }
  function switchFilter(next){
    view=next;
    for(const b of root.querySelectorAll('[data-filter-view]'))pressed(b,b.dataset.filterView===view);
    refresh();
  }
  q('search').oninput=refresh;q('filter').onchange=refresh;
  for(const b of root.querySelectorAll('[data-mode],[data-open-mode]'))b.onclick=()=>switchMode(b.dataset.mode??b.dataset.openMode);
  for(const b of root.querySelectorAll('[data-filter-view]'))b.onclick=()=>switchFilter(view===b.dataset.filterView?'all':b.dataset.filterView);
  q('hero-vault').onclick=()=>{
    q('search').value=q('filter').value='';
    switchFilter('favorites');document.getElementById('exhibition').scrollIntoView({block:'start'});
  };
  for(const b of root.querySelectorAll('[data-hero-screen]'))b.onclick=()=>{
    const group=visible.length?visible:images;
    open(group.includes(featured)?featured:group[0],group);
  };
  q('recall').onclick=()=>{
    const saved=visible.filter(item=>isSaved(item)||history().some(record=>record?.id===item.id));
    const pool=saved.length?saved:visible;
    if(pool.length)open(pool[Math.floor(Math.random()*pool.length)],visible);
  };

  function paintViewerSave(){
    const item=shown[current];if(!item)return;
    pressed(q('viewer-save'),isSaved(item));set('viewer-save',isSaved(item)?'取消收藏':'收藏');
  }
  function show(photo){
    current=(photo+shown.length)%shown.length;
    const item=shown[current];
    if(!item)return;
    q('image-error').hidden=true;viewer.hidden=false;
    viewer.src=item.src;viewer.alt=item.title;
    q('original').href=item.src;
    set('viewer-title',item.title);set('viewer-info',item.note);
    set('viewer-source',item.license);set('viewer-count',(current+1)+' / '+shown.length);
    paintViewerSave();remember(item);
  }
  function open(item,group){
    if(!item)return;
    opener=document.activeElement;shown=[...group];
    const where=parentIndex(item,shown);
    if(where<0){shown=[item];}
    if(!dialog.open)dialog.showModal();
    show(Math.max(0,where));
    for(const b of root.querySelectorAll('[data-viewer-step],[data-play]'))b.disabled=shown.length<2;
  }
  function play(on){
    clearInterval(slideTimer);slideTimer=0;
    playing=on&&dialog.open&&shown.length>1&&!document.hidden;
    pressed(q('play'),playing);set('play',playing?'暂停播放':'自动播放');
    if(playing)slideTimer=setInterval(()=>show(current+1),Number(q('speed').value));
  }
  q('play').onclick=()=>play(!playing);
  q('speed').onchange=()=>{if(playing)play(true);};
  q('viewer-close').onclick=()=>dialog.close();
  q('viewer-save').onclick=()=>toggle(shown[current]);
  q('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement===dialog)await document.exitFullscreen();
      else if(dialog.requestFullscreen)await dialog.requestFullscreen();
      else dialog.classList.toggle('is-expanded');
    }catch{dialog.classList.toggle('is-expanded');}
  };
  for(const b of root.querySelectorAll('[data-viewer-step]'))b.onclick=()=>show(current+Number(b.dataset.viewerStep));
  viewer.onerror=()=>{if(dialog.open){viewer.hidden=true;q('image-error').hidden=false;}};
  dialog.addEventListener('keydown',event=>{
    if(event.target.matches('select')||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();show(current+(event.key==='ArrowLeft'?-1:1));
  });
  q('projector').addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'||event.pointerType==='pen')touchStart={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  q('projector').addEventListener('pointerup',event=>{
    if(touchStart?.id!==event.pointerId)return;
    const move=event.clientX-touchStart.x;
    if(Math.abs(move)>35&&Math.abs(move)>Math.abs(event.clientY-touchStart.y))show(current+(move<0?1:-1));
    touchStart=null;
  });
  q('projector').addEventListener('pointercancel',()=>{touchStart=null;});
  dialog.addEventListener('close',()=>{
    play(false);dialog.classList.remove('is-expanded');viewer.removeAttribute('src');
    if(document.fullscreenElement===dialog)void document.exitFullscreen().catch(()=>{});
    if(view==='recent')refresh();
    if(opener instanceof HTMLElement&&opener.isConnected)opener.focus();
  });
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});

  function renderNotes(){
    const book=q('notes'), sorted=[...notes()].sort((a,b)=>String(b.date??'').localeCompare(String(a.date??'')));
    book.replaceChildren();
    for(const note of sorted){
      const paper=element('article',null,'mc-note');
      paper.append(element('small',note.date||'未注明日期'),element('h3',note.title),element('p',note.text??''));
      if(note.tags)paper.append(element('p',note.tags,'mc-hint'));
      const item=index.get(note.image), actions=element('div',null,'mc-row');
      if(item)actions.append(buttons('查看关联影像',()=>open(item,[item])));
      actions.append(buttons('编辑',()=>loadNote(note)),buttons('删除',()=>{
        if(!confirm('删除这条本地手账？'))return;
        const ok=commit(next=>{next.notes=fromList(next.notes).filter(record=>record?.id!==note.id);});
        if(editing===note.id)clearEditor();renderNotes();
        set('note-status',ok?'手账已删除。':'未能保存删除结果。');
      }));
      paper.append(actions);book.append(paper);
    }
    if(!sorted.length)book.append(element('p','私人手账暂为空白。写一则笔记后，它会出现在这里。','mc-empty'));
  }
  function loadNote(note){
    editing=note.id;
    for(const field of ['title','date','text','tags','image'])noteForm.elements.namedItem(field).value=note[field]??'';
    set('editor-title','编辑手账');q('note-cancel').hidden=false;noteForm.elements.namedItem('title').focus();
  }
  function clearEditor(){
    editing=null;noteForm.reset();q('note-cancel').hidden=true;set('editor-title','写下一个片段');
  }
  q('note-cancel').onclick=clearEditor;
  noteForm.onsubmit=event=>{
    event.preventDefault();
    const a=new FormData(noteForm), title=String(a.get('title')??'').trim();
    if(!title){set('note-status','请填写标题。');return;}
    if(!editing&&notes().length>=150){set('note-status','已达到 150 条笔记。请先导出并删除不再需要的笔记。');return;}
    const id=editing??crypto.randomUUID();
    const ok=commit(next=>{
      const before=fromList(next.notes), existing=before.find(note=>note?.id===id);
      const entry={...existing,id,title,date:String(a.get('date')??''),text:String(a.get('text')??''),tags:String(a.get('tags')??''),
        image:index.has(a.get('image'))?a.get('image'):''};
      next.notes=[entry,...before.filter(record=>record?.id!==id)];
    });
    if(ok)clearEditor();renderNotes();set('note-status',ok?'手账已保存。':'浏览器未能写入手账。');
  };
  q('note-export').onclick=()=>download(new Blob([JSON.stringify({
    version:1,notes:notes(),favorites:favorites(),recent:history()
  },null,2)],{type:'application/json'}),'memory-chronicle.json');
  q('postcard-form').onsubmit=async event=>{
    event.preventDefault();
    const form=event.currentTarget, values=new FormData(form), item=index.get(values.get('art'));
    const submit=form.querySelector('button[type=submit]');
    submit.disabled=true;
    try{
      if(!item?.postcard)throw Error('请选择允许导出的原创插画。');
      await postcard(item,values,root.dataset.art);
      set('postcard-status','明信片 PNG 已导出。');
    }catch(error){set('postcard-status',error.message||'插画不可用，请换一张重试。');}
    finally{submit.disabled=false;}
  };
  window.addEventListener('storage',event=>{
    if(event.key===storage||event.key===null){data=read();refresh();renderNotes();if(dialog.open)paintViewerSave();}
  });

  const scenes=JSON.parse(root.dataset.scenes);
  const panes=[...root.querySelectorAll('.mc-window img')];
  const savedWindow=data.window??{};
  let activeLayer=0, scene=0, desired=0, imageJob=0, windowTimer=0;
  let auto=savedWindow.auto!==false, locked=savedWindow.locked===true;
  function settings(){
    commit(next=>{next.window={...next.window,auto,locked,scene:scenes[scene][0]};});
  }
  function windowStatus(){
    set('scene-name',scenes[scene][1]);set('scene-status',locked?'已锁定':reduced.matches?'减少动态 · 手动切换':auto?'每 14 秒轮换':'已暂停');
    pressed(q('window-auto'),auto);set('window-auto',auto?'暂停轮换':'继续轮换');q('window-auto').disabled=locked||reduced.matches;
    pressed(q('window-lock'),locked);set('window-lock',locked?'解除锁定':'锁定窗景');
  }
  function schedule(){
    clearTimeout(windowTimer);
    if(auto&&!locked&&!reduced.matches&&!document.hidden)windowTimer=setTimeout(()=>changeSky(scene+1),windowTime);
  }
  async function changeSky(target,persist=true){
    const next=(target+scenes.length)%scenes.length, job=++imageJob;
    desired=next;
    if(next!==scene){
      const incoming=panes[1-activeLayer];
      incoming.src=root.dataset.art+'window-'+scenes[next][0]+'.webp';
      try{await incoming.decode();}catch{if(job===imageJob){set('scene-status','窗景加载失败，当前画面已保留。');schedule();}return;}
      if(job!==imageJob)return;
      incoming.classList.add('is-current');panes[activeLayer].classList.remove('is-current');
      activeLayer=1-activeLayer;scene=next;
    }
    if(persist)settings();windowStatus();schedule();
  }
  for(const b of root.querySelectorAll('[data-window-step]'))b.onclick=()=>changeSky(desired+Number(b.dataset.windowStep));
  q('window-auto').onclick=()=>{auto=!auto;settings();windowStatus();schedule();};
  q('window-lock').onclick=()=>{locked=!locked;settings();windowStatus();schedule();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false);schedule();});
  window.addEventListener('pagehide',()=>{play(false);clearTimeout(windowTimer);});
  window.addEventListener('pageshow',schedule);
  reduced.addEventListener('change',()=>{windowStatus();schedule();});
  const initial=scenes.findIndex(([id])=>id===savedWindow.scene);
  void changeSky(Math.max(0,initial),false);
  refresh();renderNotes();
}

async function postcard(item,fields,art) {
  const image=new Image(), source=new URL(item.src,location.href);
  if(source.origin!==location.origin)throw Error('当前插画无法安全导出。');
  image.src=source.href;
  try{await image.decode();}catch{throw Error('插画未能加载，请稍后重试。');}
  const canvas=document.createElement('canvas');canvas.width=1040;canvas.height=780;
  const p=canvas.getContext('2d'), dark=fields.get('theme')==='night';
  p.fillStyle=dark?'#303957':'#f0d8b0';p.fillRect(0,0,1040,780);
  p.strokeStyle=dark?'#baa3a1':'#946857';p.lineWidth=3;p.strokeRect(23,23,994,734);
  if(fields.get('frame')==='double'){p.lineWidth=2;p.strokeRect(30,30,980,720);}
  p.imageSmoothingEnabled=false;
  const ratio=Math.min(930/image.width,510/image.height), w=image.width*ratio,h=image.height*ratio;
  p.drawImage(image,(1040-w)/2,42+(510-h)/2,w,h);
  p.fillStyle=dark?'#f1d6bb':'#483141';
  p.font='bold 40px Microsoft YaHei,sans-serif';
  p.fillText(String(fields.get('title')||item.title).slice(0,35),54,610,830);
  p.font='27px Microsoft YaHei,sans-serif';
  const message=String(fields.get('message')??'').slice(0,140);
  let y=656,line='';
  for(const char of message){
    if(char==='\n'||p.measureText(line+char).width>860){p.fillText(line,54,y);line=char==='\n'?'':char;y+=31;}
    else line+=char;
    if(y>719)break;
  }
  if(y<=719)p.fillText(line,54,y);
  p.font='18px monospace';p.fillText('MPC / MEMORY CHRONICLE '+String(fields.get('date')??''),54,741);
  if(fields.has('stamp')){
    const stamp=new Image();stamp.src=art+'postmark.png';await stamp.decode();p.drawImage(stamp,899,613,87,87);
  }
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(Error('生成 PNG 失败。')),'image/png'));
  download(blob,'memory-chronicle-postcard.png');
}
