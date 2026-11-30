import { cleanRecord, getAll, putRecord, deleteRecord, verifiedPhoto, makeBackup, validateBackup, mergeBackup, backupLimit, validLink, readLegacyNotes } from './storage.js';
const format = new Intl.Collator('zh-CN',{numeric:true});
const node = (tag, value, className) => {
  const result = document.createElement(tag);
  if(value) result.textContent = value;
  if(className) result.className = className;
  return result;
};
const button = (label, action) => {
  const result = node('button',label);
  result.type = 'button';
  result.addEventListener('click',action);
  return result;
};
const message = error => error?.name === 'QuotaExceededError' ? '本地空间不足。请先备份再清理存储。' : error?.message || '私人档案暂时不可用。';
const match = (values, query) => values.join(' ').toLocaleLowerCase().includes(query);
export function mountArchive({root,showDialog,notify,openView,currentState,restoreState}) {
  const select = q => root.querySelector(q);
  let mode = 'cabinet';
  let memories = [], interests = [], filtered = [];
  let linkedExhibit, dialogPhoto, memoryIndex = -1;
  let thumbnails=[];
  const dialog = select('[data-dialog]');
  const dialogBody = select('[data-dialog-body]');
  const revokePhoto = () => { if(dialogPhoto) URL.revokeObjectURL(dialogPhoto); dialogPhoto = undefined; };
  dialog.addEventListener('close',()=>{revokePhoto(); memoryIndex = -1;});
  const report = error => notify(message(error));

  async function refresh() {
    try {
      [memories,interests] = await Promise.all(['memories','interests'].map(getAll));
      memories = memories.map(row=>({...row,...cleanRecord('memories',row)}));
      interests = interests.map(row=>({...row,...cleanRecord('interests',row)}));
      render();
    } catch(error) {report(error);}
  }

  function render() {
    const field = name => select('[data-field='+name+']');
    const q = field('q').value.trim().toLocaleLowerCase();
    const tag = field('tag').value.trim().toLocaleLowerCase();
    const from = field('from').value;
    const to = field('to').value;
    filtered = memories.filter(item=> mode !== 'search' || (
      match([item.title,item.body,...item.tags],q) &&
      (!field('category').value || item.category === field('category').value) &&
      (!tag || item.tags.some(t=>t.toLocaleLowerCase()===tag)) &&
      (!from || item.date >= from) && (!to || item.date && item.date <= to) &&
      (!field('favorite').checked || item.favorite)));
    const sort = mode==='search' ? field('sort').value : 'desc';
    filtered.sort((a,b)=>{
      if(sort==='title') return format.compare(a.title,b.title);
      if(!a.date || !b.date) return (Number(Boolean(b.date))-Number(Boolean(a.date))) || b.created-a.created;
      return (sort==='asc' ? a.date.localeCompare(b.date):b.date.localeCompare(a.date)) || b.created-a.created;
    });
    const list = select('[data-records]');
    for(const url of thumbnails)URL.revokeObjectURL(url);
    thumbnails=[];
    const visible = mode==='album' ? filtered.filter(item=>item.photo instanceof Blob) : filtered;
    filtered=visible;
    list.dataset.mode = mode;
    list.replaceChildren();
    if (!filtered.length) list.append(node('p',memories.length ? (mode==='album'?'相册尚无照片。编辑记忆胶囊并添加图片。':'没有符合条件的档案。') : '这里还没有私人记忆。新建一枚胶囊，留下你的第一份记录。','mv2-empty'));
    let group;
    filtered.forEach((item,index)=>{
      const month = item.date ? item.date.slice(0,7) : '日期未填写';
      if(mode==='timeline' && group!==month) {
        group=month;
        list.append(node('h3',group));
      }
      const card = node('article',null,'mv2-record');
      const identity = node('div');
      if(mode==='album'){
        const photo=node('img',null,'mv3-thumbnail');photo.alt=item.title+'的私人照片';
        photo.src=URL.createObjectURL(item.photo);thumbnails.push(photo.src);photo.loading='lazy';
        const cover=button('',()=>viewMemory(index));cover.setAttribute('aria-label','查看 '+item.title);
        cover.className='mv3-album-button';cover.append(photo);identity.append(cover);
      }
      if(mode==='cabinet') {
        const icon = node('span',item.photo ? '▣' : '▤','mv2-memory-icon');
        icon.setAttribute('aria-hidden','true'); identity.append(icon);
      }
      const name = button(item.title,()=>viewMemory(index));
      name.className = 'mv2-record-title';
      identity.append(name);
      const links = node('div',null,'mv2-actions');
      const favorite = button(item.favorite ? '已收藏' : '收藏',()=>toggle('memories',item));
      favorite.setAttribute('aria-pressed',String(item.favorite));
      links.append(favorite,button('编辑',()=>edit('memories',item)));
      card.append(identity,node('p',[item.date || '日期未填写', item.category,...item.tags].join(' · ')),links);
      list.append(card);
    });
    const interest = name=>select('[data-interest-filter='+name+']');
    const picks = interests.filter(item=>
      match([item.title,item.body,item.progress,item.platform,...item.tags],interest('q').value.trim().toLocaleLowerCase()) &&
      (!interest('category').value || item.category===interest('category').value) &&
      (!interest('favorite').checked || item.favorite)).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||b.created-a.created);
    const target=select('[data-interests]');
    target.replaceChildren();
    if(!picks.length) target.append(node('p',interests.length?'没有符合条件的私人收藏。':'你的私人收藏架还空着。可以从作品感想或阅读清单开始。','mv2-empty'));
    for(const item of picks) {
      const card=node('article',null,'mv2-record');
      card.append(node('h3',item.title),node('p',[item.category,...item.tags].join(' · ')));
      if(item.body) card.append(node('p',item.body.length>150?item.body.slice(0,150)+'…':item.body));
      if(item.progress)card.append(node('p','进度 · '+item.progress));
      const info=[item.platform,item.rating ? item.rating+'/10' : '',item.collected?'已入藏':'',item.milestone].filter(Boolean);
      if(info.length)card.append(node('p',info.join(' · ')));
      const actions=node('div',null,'mv2-actions');
      const favorite=button(item.favorite?'已收藏':'收藏',()=>toggle('interests',item));
      favorite.setAttribute('aria-pressed',String(item.favorite));
      actions.append(favorite,button('编辑',()=>edit('interests',item)),button('删除',()=>remove('interests',item)));
      if(item.url) {
        const link=node('a','出处 ↗');
        link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';actions.append(link);
      }
      card.append(actions);target.append(card);
    }
  }

  async function toggle(store,item) {
    try {await putRecord(store,{...item,favorite:!item.favorite});await refresh();}
    catch(error){report(error);}
  }
  function remove(store,item) {
    const prompt=node('div');
    prompt.append(node('p','确定删除「'+item.title+'」？如需保留，请先导出备份。'));
    const controls=node('div',null,'mv2-actions');
    controls.append(button('取消',()=>dialog.close()),button('确认删除',async()=>{
      try{await deleteRecord(store,item.id);dialog.close();await refresh();notify('记录已删除。');}
      catch(error){prompt.append(node('p',message(error)));}
    }));
    prompt.append(controls);
    showDialog('删除私人记录',prompt);
    memoryIndex=-1;
  }
  function viewMemory(index) {
    const item = filtered[index];
    if(!item) return;
    memoryIndex=index; revokePhoto();
    const content=node('article');
    content.append(node('p',[item.date || '日期未填写',item.category,...item.tags].join(' · ')),node('p',item.body || '没有填写正文。','mv2-prose'));
    if(item.photo instanceof Blob) {
      dialogPhoto=URL.createObjectURL(item.photo);
      const photo=node('img',null,'mv2-photo');
      photo.src=dialogPhoto;photo.alt=item.title+'的私人照片';photo.tabIndex=0;
      const zoom=()=>{photo.dataset.zoom=String(photo.dataset.zoom!=='true');photo.setAttribute('aria-label',photo.dataset.zoom==='true'?'缩小私人照片':'放大私人照片');};
      photo.setAttribute('aria-label','放大私人照片');
      photo.addEventListener('click',zoom);
      photo.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();zoom();}});
      content.append(photo);
    }
    const actions=node('div',null,'mv2-actions');
    const prev=button('上一项',()=>viewMemory(index-1)), next=button('下一项',()=>viewMemory(index+1));
    prev.disabled=index<=0;next.disabled=index>=filtered.length-1;
    actions.append(prev,next,button('编辑',()=>edit('memories',item)),button('删除',()=>remove('memories',item)));
    content.append(actions);
    showDialog(item.title,content);
  }
  dialog.addEventListener('keydown',event=>{
    if(memoryIndex<0 || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();viewMemory(memoryIndex+(event.key==='ArrowLeft'?-1:1));
  });
  function edit(store,item,seed) {
    const kind=store==='memories'?'memory':'interest';
    const form=select('[data-template='+kind+']').content.firstElementChild.cloneNode(true);
    const data=item || seed;
    memoryIndex=-1;
    revokePhoto();
    if(data) for(const field of ['title','date','category','body','url','progress','tags','platform','rating','milestone']) {
      if(form.elements.namedItem(field) && data[field]!=null) form.elements.namedItem(field).value=Array.isArray(data[field]) ? data[field].join(', ') : data[field];
    }
    if(kind==='interest')form.elements.collected.checked=item?.collected===true;
    if(item?.photo) form.querySelector('[data-remove-photo]').hidden=false;
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const fields=new FormData(form);
      const errorNode=form.querySelector('[data-form-error]');
      const submit=form.querySelector('button:not([type])');
      submit.disabled=true; errorNode.textContent='';
      try {
        const record=cleanRecord(store,{...item,...Object.fromEntries(fields),collected:fields.has('collected'),id:item?.id || crypto.randomUUID(),created:item?.created || Date.now()});
        if(store==='memories') {
          record.photo=fields.has('removePhoto') ? null : item?.photo || null;
        } else if(fields.get('url') && !validLink(fields.get('url'))) throw new Error('请填写有效的 HTTP 或 HTTPS 链接。');
        await putRecord(store,record);
        dialog.close();await refresh();notify('已保存「'+record.title+'」。');
      } catch(error){errorNode.textContent=message(error);}
      finally {submit.disabled=false;}
    });
    showDialog(item ? '编辑私人记录' : kind==='memory'?'新建记忆胶囊':'新增私人收藏',form);
  }
  function setMode(value) {
    mode=value;
    select('[data-filters]').hidden=mode!=='search';
    root.querySelectorAll('[data-mode]').forEach(el=>{ if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(el.dataset.mode===mode)); });
    render();
  }
  root.querySelectorAll('button[data-mode]').forEach(el=>el.addEventListener('click',()=>setMode(el.dataset.mode)));
  root.querySelectorAll('[data-field],[data-interest-filter]').forEach(el=>el.addEventListener('input',render));
  // File restore intentionally disabled.
  async function exportBackup() {
    try {
      const data=await makeBackup(currentState());
      const file=new Blob([JSON.stringify(data)],{type:'application/json'});
      if(file.size > backupLimit) throw new Error('完整备份超过 96 MB。请减少照片体积，再导出。');
      const url=URL.createObjectURL(file), link=node('a');
      link.href=url;link.download='memory-vault-backup.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);notify('已导出完整备份，含私人照片。');
    } catch(error){report(error);}
  }
  setMode(mode);
  readLegacyNotes().catch(report).finally(refresh);
  return {
    newMemory:()=>edit('memories'),
    newInterest:()=>edit('interests'),
    exportBackup,
    linkMemory() {
      openView('archive');
      if(!memories.length) {notify('先新建或恢复一枚记忆胶囊，便可与数据匣关联。');return;}
      const content=node('div',null,'mv2-actions');
      for(const item of memories) content.append(button(item.title,()=>{
        linkedExhibit=item.id;
        currentState().states.SA03 ||= {};
        currentState().states.SA03.note=linkedExhibit;
        restoreState(currentState());
        dialog.close();notify('数据匣已关联「'+item.title+'」。');
      }));
      showDialog('选择要关联的记忆胶囊',content);
    },
    openLinked() {
      linkedExhibit=currentState().states.SA03?.note;
      if(!memories.some(item=>item.id===linkedExhibit)){notify('数据匣没有可读的关联记录。');return;}
      openView('archive');setMode('cabinet');
      const index=filtered.findIndex(item=>item.id===linkedExhibit);
      if(index>=0)viewMemory(index);
    },
    logReference() {
      openView('interests');
      edit('interests',undefined,{title:'SANABI',category:'游戏',url:'https://store.steampowered.com/app/1562700/SANABI/'});
    }
  };
}

