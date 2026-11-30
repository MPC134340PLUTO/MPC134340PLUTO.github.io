import {openVault,clean,tags,date,url,local,list,button,by,anchor,report,wireBackup,uid,validId,attachment,decode} from './store.js';
import {fileType,extractPDF,exifDate} from './media.js';

const kaKinds=['站内文章','外部资料','PDF','文本','图片','笔记','摘录','知识卡','文献','项目'];
const mvKinds=['照片','私人记忆','影视动画','游戏作品','音乐','艺术','图文','原创展品','其他'];
const writingKinds=['笔记','摘录','知识卡'];
const frames=['bronze','ivory','graphite'];
const settingName=value=>clean(value,75);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const titleFrom=file=>file.name.replace(/\.[^.]+$/,'').slice(0,240);
const cleanRef=value=>typeof value==='string'&&/^\/(?!\/)[\w\-./%]+\/$/.test(value)?value:'';
function selectOptions(element,values,blank,chosen=element.value){
 const options=values.map(x=>Array.isArray(x)?new Option(x[1],x[0]):new Option(x,x));
 element.replaceChildren(...(blank==null?options:[new Option(blank,''),...options]));
 if([...element.options].some(o=>o.value===chosen))element.value=chosen;
}
function quality(raw,ids=null){
 const value={};
 for(const [id,r] of Object.entries(raw||{}).slice(0,600)){
   if(!validId(id)||ids&&!ids.has(id)||!r||typeof r!=='object')continue;
   value[id]={x:clamp(Number(r.x)||50,6,94),y:clamp(Number(r.y)||50,12,88),
    w:clamp(Number(r.w)||24,12,43),z:clamp(Number(r.z)||1,1,900),f:frames.includes(r.f)?r.f:'bronze'};
 }
 return value;
}
function backupSettings(rows,ids){
 const keys=new Set();
 return rows.slice(0,250).map(s=>{
  if(!s||!validId(s.id)||keys.has(s.id))throw Error('备份含重复或无效的设置 ID。');
  keys.add(s.id);
  if(s.id.startsWith('layout:')){
   const positions=quality(s.value?.positions,ids);
   if(Object.keys(positions).length!==Object.keys(s.value?.positions||{}).length)throw Error('布局引用了找不到的照片。');
   const auto = typeof s.value?.auto === 'boolean' ? {auto:s.value.auto} : {};
   return {id:s.id,value:{name:settingName(s.value?.name)||'布局',positions,...auto}};
  }
  if(s.id.startsWith('shelf:')){
    const members=list(s.value?.members);
    if(members.some(id=>!ids.has(id))||s.value?.cover&&!ids.has(s.value.cover))throw Error('展览引用了不存在的条目。');
    return {id:s.id,value:{name:settingName(s.value?.name),desc:clean(s.value?.desc,500),members:[...new Set(members)],cover:s.value?.cover||''}};
  }
  if(s.id==='look')return {id:s.id,value:{dark:s.value?.dark===true,props:s.value?.props===true}};
  throw Error('备份含未知设置。');
 });
}

export async function mount(root){
 const q=attr=>root.querySelector('[data-'+attr+']');
 const a=attr=>Array.from(root.querySelectorAll('[data-'+attr+']'));
 const scope=root.dataset.living,mv=scope==='mv',kinds=mv?mvKinds:kaKinds;
 const tell=value=>{q('status').textContent=value;};
 const source=JSON.parse(q('public').textContent||'[]');
 const catalog=new Map(source.map(r=>[r.id,{...r,kind:r.kind||'站内文章',tag:r.tag||[],label:r.label||''}]));
 const panel=q('editor'),target=q('dialog-body');
 let db,records=[],current,settings=[],mode='wall',page=0,zoom=1,wallRows=[],wallMaterial=[],activeLayout='layout:default';
 let undo=[],redo=[],serial=0,epoch=0,interestUrl=[],dialogUrl=[];
 let drag=null;
 const get=id=>records.find(x=>x.id===id);
 const layoutEntry=id=>settings.find(row=>row.id===id);
 const layoutValue=()=>layoutEntry(activeLayout)?.value||{};
 const automatic=()=>{
   const value=layoutValue();
   return value.auto ?? !Object.keys(value.positions||{}).length;
 };
 const layout=()=>automatic()?autoPositions():layoutValue().positions||{};
 const dismiss=urls=>urls.splice(0).forEach(URL.revokeObjectURL);
 panel.addEventListener('close',()=>dismiss(dialogUrl));
 const linkFor=row=>url(row.url)||cleanRef(row.ref);
 const failure=e=>tell(report(e));
 function show(label,content){
   q('dialog-title').textContent=label;target.replaceChildren(content);
   if(!panel.open)panel.showModal();
 }
 function field(form,name,label,options){
   const row=by('label',label,options.full?'full':'');
   let input=by(options.rows?'textarea':options.values?'select':'input');
   input.name=name;
   if(options.rows)input.rows=options.rows;
   if(options.values)selectOptions(input,options.values,options.blank);
   if(options.type)input.type=options.type;
   if(options.max)input.maxLength=options.max;
   if(options.min!=null)input.min=options.min;
   if(options.maximum!=null)input.max=options.maximum;
   if(options.required)input.required=true;
   input.value=options.value??'';
   row.append(input);form.append(row);return input;
 }
 const safe=job=>Promise.resolve().then(job).catch(failure);
 async function refresh(){
   [records,settings]=await Promise.all([db.all('records'),db.all('settings')]);
   settings.sort((a,b)=>a.id==='layout:default'?-1:b.id==='layout:default'?1:0);
   if(!layoutEntry(activeLayout))activeLayout='layout:default';
   const shelves=settings.filter(s=>s.id.startsWith('shelf:')).map(s=>s.value.name);
   selectOptions(q('shelf'),[...new Set([...shelves,...records.filter(r=>!r.trash).map(r=>r.label).filter(Boolean)])],'全部');
   if(mv){
     selectOptions(q('layout'),settings.filter(s=>s.id.startsWith('layout:')).map(s=>[s.id,s.value.name]),null,activeLayout);
     selectOptions(q('photo'),records.filter(r=>!r.trash&&r.source&&r.kind==='照片').map(r=>[r.id,r.title]),'选择照片');
   }
   await render();
 }
 async function storeRow(row,att){
   await db.put(row,att?.info,att?.preview);
   await refresh();
 }
 function picked(){
   const query=q('search').value.trim().toLowerCase(),shelf=q('shelf').value,bin=q('trash').checked;
   const kind=q('kind')?.value, favorite=q('favorites')?.checked;
   const category=settings.find(s=>s.id.startsWith('shelf:')&&s.value.name===shelf);
   const result=records.filter(row=>row.trash===bin&&(!shelf||shelf===row.label||list(category?.value.members).includes(row.id))&&(!kind||(kind==='writing'?writingKinds.includes(row.kind):kind===row.kind))&&
    (!favorite||row.favorite)&&(!query||[row.title,row.body,row.quote,row.kind,row.label,row.tag.join(' ')].join(' ').toLowerCase().includes(query)));
   const sort=q('sort')?.value;
   return result.sort(sort==='name'?(x,y)=>x.title.localeCompare(y.title,'zh-CN'):
    sort==='new'?(x,y)=>(y.born??y.stamp)-(x.born??x.stamp):(x,y)=>y.stamp-x.stamp);
 }
 function openEditor(row={},rel){
   const form=by('form','','ls-edit');
   const title=field(form,'title','标题',{required:true,value:row.title,max:240,full:true});
   const kind=field(form,'kind','类别',{values:kinds,value:row.kind||(mv?'私人记忆':'笔记')});
   const group=field(form,'label',mv?'相册或展览':'书架或项目',{value:row.label,max:65});
   const knownGroups=settings.filter(x=>x.id.startsWith('shelf:')).map(x=>x.value.name);
   const datalist=by('datalist');datalist.id='ls-shelf-names';datalist.replaceChildren(...knownGroups.map(x=>new Option(x,x)));
   group.setAttribute('list',datalist.id);form.append(datalist);
   const when=field(form,'date','日期',{type:'date',value:row.date});
   const labels=field(form,'tag','标签',{value:list(row.tag).join('、'),max:250});
   const link=field(form,'url','来源网址（可选）',{type:'url',value:row.url,full:true,max:1200});
   const body=field(form,'body',mv?'说明或私人记忆':'正文或笔记',{rows:6,full:true,max:180000,value:row.body});
   let quote,related,rating,progress;
   if(!mv)quote=field(form,'quote','原文摘录',{rows:3,value:row.quote,max:8000,full:true});
   if(mv){
    rating=field(form,'rating','个人评分 0–10',{type:'number',min:0,maximum:10,value:row.rating??0});
    progress=field(form,'progress','观看或阅读进度 %',{type:'number',min:0,maximum:100,value:row.progress??0});
   }
   const links=records.filter(r=>r.id!==row.id&&!r.trash).map(r=>[r.id,r.title]);
   related=field(form,'related','关联内容',{values:links,blank:'选择关联条目',full:true,value:rel||row.links?.[0]||''});
   const selected=new Set(list(row.links));
   if(rel)selected.add(rel);
   const chips=by('div','','ls-row full');
   const draftKey=!mv?'pu.v044.ka.draft.'+(row.id||rel||'new'):null;
   const draftFields=[title,kind,group,when,labels,link,body,quote].filter(Boolean);
   const draftStatus=by('small','','full');
   function saveDraft(){
     if(!draftKey)return;
     const values=Object.fromEntries(draftFields.map(input=>[input.name,input.value]));
     try{
       localStorage.setItem(draftKey,JSON.stringify({values,links:[...selected]}));
       draftStatus.textContent='草稿已保存到当前浏览器';
     }catch{draftStatus.textContent='当前浏览器无法保存草稿，请先保存条目。';}
   }
   if(draftKey){
     try{
       const draft=JSON.parse(localStorage.getItem(draftKey)||'null');
       if(draft?.values){
         for(const input of draftFields)if(typeof draft.values[input.name]==='string')input.value=draft.values[input.name];
         if(!kinds.includes(kind.value))kind.value=row.kind||'笔记';
         selected.clear();
         for(const id of list(draft.links))if(validId(id)&&get(id)&&!get(id).trash)selected.add(id);
         draftStatus.textContent='已恢复本地草稿';
       }
     }catch{ /* Existing saved records remain available. */ }
     form.addEventListener('input',event=>{if(event.target!==related)saveDraft();});
     form.append(draftStatus);
   }
   const drawLinks=()=>chips.replaceChildren(...Array.from(selected,id=>button((get(id)?.title||id)+' ×',()=>{selected.delete(id);drawLinks();saveDraft();})));
   related.addEventListener('change',()=>{if(related.value)selected.add(related.value);related.value='';drawLinks();saveDraft();});drawLinks();
   const add=by('button','保存');add.className='full';form.append(chips,add);
   form.addEventListener('submit',e=>{
    e.preventDefault();add.disabled=true;
    safe(async()=>{
      if(link.value&&!url(link.value))throw Error('请输入可访问的 HTTP 或 HTTPS 来源网址。');
      if(!title.value.trim())throw Error('请填写标题。');
      await storeRow({...row,id:row.id||uid(),title:title.value,kind:kind.value,label:group.value,tag:tags(labels.value),date:when.value,url:link.value,body:body.value,
        quote:quote?.value||row.quote,links:[...selected],rating:rating?.value||row.rating,progress:progress?.value||row.progress,stamp:Date.now()});
      if(draftKey)try{localStorage.removeItem(draftKey);}catch{ /* The saved entry is already committed. */ }
      panel.close();tell('已保存 '+title.value+'。');
    }).finally(()=>{add.disabled=false;});
   });
   show(row.id?'编辑条目':'新增条目',form);
 }
 async function showRecord(row,located=''){
   dismiss(dialogUrl);
   const box=by('div');
   const info=[row.kind,row.label,row.date,row.tag.join(' · '),row.rating?row.rating+'/10':''].filter(Boolean);
   if(info.length)box.append(by('p',info.join('  /  ')));
   const actions=by('div','','ls-row');
   const link=linkFor(row);
   if(link)actions.append(anchor(row.ref?'原站内容 ↗':'来源 ↗',link));
   const thumb=await (row.source ? db.get('sources',row.source):undefined);
   if(thumb){
    const uri=URL.createObjectURL(thumb.blob);dialogUrl.push(uri);
    const orig=anchor('查看原件 ↗',uri);
    const down=button('下载原件',()=>{const d=by('a');d.href=uri;d.download=thumb.name||row.title;d.click();});
    actions.append(orig,down);
    if(thumb.blob.type.startsWith('image/')){
      const container=by('div','','ls-original'),image=by('img');image.src=uri;image.alt=row.title;image.style.width='min(100%, '+thumb.width+'px)';
      let scale=1;
      container.append(image);box.append(container);
      const size=n=>{scale=clamp(scale+n,1,4);image.style.width=scale===1?'min(100%, '+thumb.width+'px)':Math.round(thumb.width*scale)+'px';};
      actions.append(button('放大 ＋',()=>size(.35)),button('缩小 −',()=>size(-.35)),button('全屏',()=>safe(()=>container.requestFullscreen())));
    }
   }
   const read=by('article','','ls-paper');read.tabIndex=0;
   const toc=by('div','','ls-row');
   const content=row.body||row.quote;
   if(content){
     for(const line of content.split(/\n/)){
      if(/^#{1,5}\s/.test(line)){
       const h=by('h4',line.replace(/^#+\s/,''));read.append(h);
       toc.append(button(h.textContent,()=>h.scrollIntoView({block:'nearest'})));
      }else read.append(document.createTextNode(line+'\n'));
     }
     if(toc.childElementCount)box.append(toc);
     box.append(read);
   }else if(row.kind==='PDF')box.append(by('p','此 PDF 未取得可检索文字，原始文件可直接打开。扫描件需要单独 OCR。'));
   actions.append(button('编辑',()=>openEditor(get(row.id)||row)));
   const collections=settings.filter(s=>s.id.startsWith('shelf:'));
   if(collections.length&&!row.trash){
     const choose=by('select');choose.setAttribute('aria-label','加入已有专题');
     selectOptions(choose,collections.map(s=>[s.id,s.value.name]),null,collections.find(s=>s.value.name===q('shelf').value)?.id);
     const active=()=>collections.find(s=>s.id===choose.value);
     const toggle=button('',()=>safe(async()=>{
       const shelf=active();
       const members=list(shelf.value.members);
       const owned=members.includes(row.id);
       await db.setting(shelf.id,{...shelf.value,members:owned?members.filter(id=>id!==row.id):[...members,row.id]});
       await refresh();tell(owned?'已取下。':'已加入。');panel.close();
     }));
     const repaint=()=>{toggle.textContent=list(active().value.members).includes(row.id)?'从专题取下':'加入专题';};
     choose.addEventListener('change',repaint);repaint();actions.append(choose,toggle);
     if(mv)actions.append(button('设为专题封面',()=>safe(async()=>{
       const shelf=active();
       await db.setting(shelf.id,{...shelf.value,cover:row.id});await refresh();tell('专题封面已保存。');panel.close();
     })));
   }
   const pin=button(row.favorite?'取消收藏':'收藏',()=>safe(async()=>{
     const value=await db.get('records',row.id);await storeRow({...value,favorite:!value.favorite});await showRecord(get(row.id));
   }));
   if(!row.trash)actions.append(pin);
   if(!mv&&!row.trash){
    actions.append(button('放置书签',()=>safe(async()=>{
      const value=await db.get('records',row.id);
      await storeRow({...value,bookmark:read.scrollHeight>read.clientHeight?read.scrollTop/(read.scrollHeight-read.clientHeight):0,stamp:Date.now()});tell('阅读位置已保存。');
    })),button('摘录与新笔记',()=>{
      const sel=window.getSelection(),contained=sel?.anchorNode&&sel.focusNode&&read.contains(sel.anchorNode)&&read.contains(sel.focusNode);
      const quote=contained?clean(sel.toString(),8000):'';
      openEditor({kind:quote?'摘录':'笔记',quote,offset:quote?Math.max(0,content.indexOf(quote)):0,label:row.label},row.id);
    }));
    const sequence=picked().filter(r=>!r.trash),index=sequence.findIndex(r=>r.id===row.id);
    for(const [label,adjacent] of [['上一册',sequence[index-1]],['下一册',sequence[index+1]]]){
      if(adjacent)actions.append(button(label,()=>safe(()=>openRecord(adjacent))));
    }
   }
   actions.append(button(row.trash?'从回收站恢复':'移到回收站',()=>safe(async()=>{
    if(!row.trash&&mv){
      const count=settings.filter(s=>s.id.startsWith('layout:')&&s.value.positions?.[row.id]).length;
      if(count&&!confirm('这张照片出现在 '+count+' 个墙面方案。放入回收站后隐藏，恢复时可回到原位。继续？'))return;
    }
    const value=await db.get('records',row.id);await storeRow({...value,trash:!value.trash});
    panel.close();tell(row.trash?'条目已恢复。':'已放入回收站。');
   })));
   box.append(actions);
   const related=records.filter(p=>!p.trash&&(row.links.includes(p.id)||p.links.includes(row.id)));
   if(related.length){
     const path=by('div','','ls-row');path.append(by('span','关联'));
     related.forEach(p=>{
       const quote=row.links.includes(p.id)&&row.quote&&p.body.includes(row.quote);
       path.append(button(p.title+(quote?' · 定位摘录':''),()=>safe(()=>openRecord(p,quote?row.quote:''))));
     });box.append(path);
   }
   show(row.title,box);
   if(content)requestAnimationFrame(()=>{
     read.scrollTop=row.bookmark*Math.max(0,read.scrollHeight-read.clientHeight);
     if(!located)return;
     const start=read.textContent.indexOf(located.trim().split('\n')[0]);
     if(start<0)return;
     const scan=document.createTreeWalker(read,NodeFilter.SHOW_TEXT);
     let offset=start,node;
     while((node=scan.nextNode())){
       if(offset<node.length)break;
       offset-=node.length;
     }
     if(!node)return;
     const range=document.createRange();
     range.setStart(node,offset);range.setEnd(node,Math.min(node.length,offset+located.trim().split('\n')[0].length));
     const mark=window.getSelection();mark.removeAllRanges();mark.addRange(range);
     read.scrollTop+=range.getBoundingClientRect().top-read.getBoundingClientRect().top-18;
   });
 }
 async function openRecord(row,located=''){
   current=row.id;
   if(!mv&&!row.trash){
    await db.put({...row,stamp:Date.now()});
    records=await db.all('records');
   }
   await showRecord(get(current)||row,located);
 }
 async function importFiles(files){
   if(!files.length)return;
   const incoming=files.slice(0,40);
   const result=[],groups=new Set(await db.all('sources').then(rows=>rows.map(r=>r.id)));
   for(const file of incoming){
    try{
     const mime=fileType(file);
     if(!mime||mv&&!['image/jpeg','image/png','image/webp'].includes(mime))throw Error('不支持的文件类型');
     const copy=await attachment(file,mime,file.name,mv?18*1024*1024:undefined);
     if(groups.has(copy.info.id)){result.push(file.name+' 已存在');continue;}
     let kind,body='',taken='';
     if(mime.startsWith('image/')){kind=mv?'照片':'图片';if(mv)taken=await exifDate(copy.info.blob);}
     else if(mime==='application/pdf'){kind='PDF';body=await extractPDF(file);}
     else{kind='文本';body=(await file.text()).slice(0,175000);}
     const shelf=q('shelf').value;
     await db.put({id:'file:'+copy.info.id,title:titleFrom(file)||file.name,kind,body,date:taken,label:shelf,source:copy.info.id},copy.info,copy.preview);
     groups.add(copy.info.id);result.push(file.name+' 已保存'+(kind==='PDF'&&!body?'（仅原件）':''));
    }catch(e){result.push(file.name+' '+report(e));}
   }
   await refresh();tell(result.join(' · ')+(files.length>40?' · 单批最多 40 个文件。':''));
 }
 function renderGraph(){
   const graph=q('graph'),term=q('graph-search').value.toLowerCase();
   const edges=[];
   for(const row of records){
     if(row.trash)continue;
     for(const id of row.links){
       const p=get(id);if(p&&!p.trash&&(!term||(row.title+' '+p.title+' '+row.label+' '+p.label).toLowerCase().includes(term)))edges.push([p,row]);
     }
   }
   graph.replaceChildren();
   if(!edges.length){graph.append(by('p','没有匹配的已保存关联。'));return;}
   const canvas=by('canvas'),height=Math.max(100,Math.min(edges.length,35)*42+26);
   canvas.width=Math.round(710*zoom);canvas.height=Math.round(height*zoom);
   const ctx=canvas.getContext('2d');ctx.scale(zoom,zoom);ctx.font='14px "Microsoft YaHei"';
   const links=by('ul');
   for(const [i,[source,note]] of edges.slice(0,35).entries()){
    const y=22+i*42;
    ctx.fillStyle='#efc99e';ctx.fillText(source.title,24,y,270);
    ctx.fillStyle='#9bd4c9';ctx.fillText(note.title,377,y,310);
    ctx.beginPath();ctx.moveTo(299,y-4);ctx.lineTo(366,y-4);ctx.strokeStyle='#719a91';ctx.stroke();
    const li=by('li');li.append(button(source.title,()=>safe(()=>openRecord(source))),document.createTextNode(' ↔ '),button(note.title,()=>safe(()=>openRecord(note))));links.append(li);
   }
   graph.append(canvas,links);
 }
 function wallPos(p,photo){
   const area=q('wall'),ratio=photo?.ratio||1.45;
   const width=p.w, height=Math.min(77,width*area.clientWidth/(ratio*Math.max(1,area.clientHeight)));
   return {...p,x:clamp(p.x,width/2+1,99-width/2),y:clamp(p.y,height/2+2,98-height/2)};
 }
 function autoPositions(){
   const photos=records.filter(row=>!row.trash&&row.source&&row.kind==='照片').slice(0,6);
   if(photos.length===1)return {[photos[0].id]:{x:50,y:50,w:36,z:1,f:'bronze'}};
   const places=photos.length<=3?[[20,51,27],[53,46,31],[84,54,23]]:[
     [18,28,22],[51,24,25],[83,32,20],[22,75,26],[52,73,20],[80,74,24],
   ];
   return Object.fromEntries(photos.map((photo,i)=>{
     const [x,y,max]=places[i];
     const ratio=wallMaterial.find(item=>item.id===photo.id)?.ratio||1.45;
     const w=Math.max(10,Math.min(max,Math.round(max*Math.sqrt(Math.min(1,ratio)))));
     return [photo.id,{x:photos.length===2?29+i*42:x,y,w,z:i+1,f:frames[i%frames.length]}];
   }));
 }
 function wallDraw(){
   if(!mv)return;
   const wall=q('wall');wall.replaceChildren();
   const positions=layout();
   if(mode!=='wall'||q('trash').checked)return;
   const visible=wallMaterial.filter(p=>positions[p.id]);
   if(!visible.length){wall.append(by('p',wallRows.length?'在墙面策展中选择要挂出的照片。':'导入照片后，影廊会自动布展。','ls-empty-wall'));return;}
   for(const item of visible){
     const p=wallPos(positions[item.id],item),image=by('img');
     image.src=item.url;image.alt=item.title;
     const frame=button('',null,'ls-frame');frame.dataset.photoId=item.id;frame.dataset.trim=p.f;
     frame.setAttribute('aria-label',item.title+'，查看原片');
     frame.style.left=p.x+'%';frame.style.top=p.y+'%';frame.style.width=p.w+'%';frame.style.zIndex=p.z;
     frame.style.setProperty('--max-frame-height',Math.max(1,wall.clientHeight*(automatic()&&visible.length>3?.39:.75))+'px');
     frame.append(image);
     frame.addEventListener('click',()=>{if(drag?.moved)return;safe(()=>openRecord(get(item.id)));});
     frame.addEventListener('pointerdown',e=>{
       if(!q('curation').open||root.dataset.clean==='true'||e.button!==0)return;
       frame.setPointerCapture(e.pointerId);
       drag={id:item.id,x:e.clientX,y:e.clientY,orig:p,frame,moved:false};
       q('photo').value=item.id;
     });
     frame.addEventListener('pointermove',e=>{
       if(!drag||drag.frame!==frame||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3&&!drag.moved)return;
       const box=wall.getBoundingClientRect();drag.moved=true;
       const px=drag.orig.x+(e.clientX-drag.x)*100/box.width,py=drag.orig.y+(e.clientY-drag.y)*100/box.height;
       const snap=n=>q('snap').checked?Math.round(n/4)*4:n;
       drag.next=wallPos({...p,x:snap(px),y:snap(py)},item);
       frame.style.left=drag.next.x+'%';frame.style.top=drag.next.y+'%';
     });
     frame.addEventListener('pointercancel',()=>{drag=null;wallDraw();});
     frame.addEventListener('pointerup',()=>{
       if(drag?.frame!==frame)return;
       const next=drag.next; if(!next){drag=null;return;}
       setTimeout(()=>{drag=null;},0);
       safe(()=>setLayout({...layout(),[item.id]:next}));
     });
     frame.addEventListener('keydown',e=>{
       const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
       if(!direction||!q('curation').open||root.dataset.clean==='true')return;
       e.preventDefault(); const step=e.shiftKey?6:2;
       const next=wallPos({...p,x:p.x+direction[0]*step,y:p.y+direction[1]*step},item);
       safe(async()=>{await setLayout({...layout(),[item.id]:next});q('wall').querySelector('[data-photo-id="'+item.id+'"]')?.focus();});
     });
     wall.append(frame);
   }
 }
 function layoutSnapshot(){
   return {auto:automatic(),positions:structuredClone(layoutValue().positions||{})};
 }
 async function applyLayout(value){
   await db.setting(activeLayout,{name:layoutEntry(activeLayout)?.value.name||'默认墙面',...value});
   settings=await db.all('settings');
   wallDraw();
   q('undo').disabled=!undo.length;q('redo').disabled=!redo.length;
 }
 async function setLayout(next,auto=false){
   undo.push(layoutSnapshot());if(undo.length>45)undo.shift();
   redo=[];await applyLayout({auto,positions:next});
 }
 function activePhoto(){return get(q('photo').value);}
 function layoutAction(op){
   const photo=activePhoto();if(!photo){tell('请先从策展面板选择照片。');return;}
   const before=layout(),fallback={x:25+(Object.keys(before).length%3)*24,y:43,w:24,z:1,f:'bronze'};
   const point={...(before[photo.id]||fallback)};
   if(op==='remove'){
    const next={...before};delete next[photo.id];safe(()=>setLayout(next));return;
   }
   if(op==='style'){point.f=q('frame').value;point.w=Number(q('scale').value);}
   if(op==='z')point.z=Math.min(900,1+Math.max(1,...Object.values(before).map(v=>v.z)));
   safe(()=>setLayout({...before,[photo.id]:point}));
 }
 function renderCatalog(items,mode){
   const container=q('records');container.replaceChildren();
   const gallery=['album','slide'].includes(mode),perPage=mode==='album'?2:1;
   const count=Math.max(1,Math.ceil(items.length/perPage));
   page=clamp(page,0,count-1);
   q('prev').disabled=!gallery||page===0;q('next').disabled=!gallery||page+1===count;
   q('gallery-page').textContent=gallery?(page+1)+' / '+count:'';
   if(!items.length){container.append(by('p','没有符合条件的内容。'));return;}
   if(gallery){
    const canvas=by('div','','ls-'+mode);
    for(const item of items.slice(page*perPage,page*perPage+perPage)){
     const image=wallMaterial.find(v=>v.id===item.id),btn=button(item.title,()=>safe(()=>openRecord(item)));
     if(image){const p=by('img');p.src=image.url;p.alt=item.title;btn.prepend(p);}
     canvas.append(btn);
    }
    container.append(canvas);return;
   }
   const itemsView=by('ol','','ls-catalog');
   for(const row of items.slice(0,250)){
    const li=by('li'),title=by('div');
    title.append(button(row.title,()=>safe(()=>openRecord(row)),'ls-record-button'),
     by('small',[row.kind,row.label,row.date||'',row.rating?row.rating+'/10':''].filter(Boolean).join(' · ')));
    const pin=button(row.favorite?'已藏':'收藏',()=>safe(async()=>{
     const r=await db.get('records',row.id);await storeRow({...r,favorite:!r.favorite});}));
    pin.setAttribute('aria-pressed',String(row.favorite));li.append(title,pin);itemsView.append(li);
   }
   container.append(itemsView);
 }
 async function render(){
   const items=picked();
   if(!mv){
    q('count').textContent=items.length+' 条资料';
    const shelf=q('records');shelf.replaceChildren();
    for(const row of items.slice(0,250)){
     const n=button('',()=>safe(()=>openRecord(row)),'ls-spine');
     n.dataset.record=row.id;n.append(by('strong',row.title),by('small',[row.kind,row.label].filter(Boolean).join(' · ')));shelf.append(n);
    }
    if(!items.length)shelf.append(by('p','没有符合条件的藏书。'));
    renderGraph();return;
   }
   const token=++epoch;wallRows=items.filter(r=>r.kind==='照片'&&r.source);
   const checks=await Promise.all(wallRows.slice(0,250).map(async row=>{
    const [p,file]=await Promise.all([db.get('previews',row.source),db.get('sources',row.source)]);
    return p&&file?{row,blob:p.blob,ratio:file.width/file.height}:null;
   }));
   if(token!==epoch)return;
   dismiss(interestUrl);
   wallMaterial=checks.filter(Boolean).map(({row,blob,ratio})=>{
     const href=URL.createObjectURL(blob);interestUrl.push(href);return {id:row.id,url:href,title:row.title,ratio};
   });
   const group=settings.find(s=>s.id.startsWith('shelf:')&&s.value.name===q('shelf').value);
   const cover=get(group?.value.cover);
   q('count').textContent=items.length+' 条收藏 · '+wallRows.length+' 张照片'+(group?.value.desc?' · '+group.value.desc:'');
   if(cover&&!cover.trash)q('count').append(document.createTextNode(' · '),button('封面：'+cover.title,()=>safe(()=>openRecord(cover)),'ls-record-button'));
   for(const tab of a('mode'))tab.setAttribute('aria-pressed',String(tab.dataset.mode===mode));
   const publication=['album','slide','wall'].includes(mode)?wallRows:items;
   const dated=mode==='line'?publication.slice().sort((x,y)=>(y.date||'').localeCompare(x.date||'')||y.stamp-x.stamp):publication;
   renderCatalog(dated,mode);wallDraw();
 }
 function nameDialog(isLayout){
   const form=by('form','','ls-edit');
   const title=field(form,'title',isLayout?'新布局名称':mv?'展览或相册名称':'书架名称',{required:true,full:true,max:75});
   const desc=isLayout?null:field(form,'desc',mv?'展览说明':'书架说明',{rows:3,max:500,full:true});
   const submit=by('button','保存');form.append(submit);
   form.addEventListener('submit',e=>{
    e.preventDefault();submit.disabled=true;
    safe(async()=>{
      const name=settingName(title.value);if(!name)throw Error('请输入名称。');
      if(!isLayout&&settings.some(s=>s.id.startsWith('shelf:')&&s.value.name===name))throw Error('已经有这个名称。');
      if(isLayout){
       const id='layout:'+uid();await db.setting(id,{name,...layoutSnapshot()});activeLayout=id;undo=[];redo=[];
      }else await db.setting('shelf:'+uid(),{name,desc:clean(desc.value,500)});
      await refresh();if(!isLayout)q('shelf').value=name;await render();panel.close();
    }).finally(()=>{submit.disabled=false;});
   });
   show(isLayout?'复制当前墙面方案':mv?'创建主题展览':'新建私人书架',form);
 }
 async function migrateOldMemory(old){
   const title=clean(old.title,240);
   if(!title)return;
   const file=old.photo instanceof Blob?old.photo:typeof old.photo==='string'?await decode(old.photo,18*1024*1024):null;
   const att=file?await attachment(file,file.type,title+'.'+(file.type.split('/')[1]||'jpg'),18*1024*1024):null;
   const id='old-mv:'+String(old.id||uid()).replace(/[^\w:.-]/g,'-').slice(0,165);
   if(await db.get('records',id))return;
   await db.put({id,title,kind:att?'照片':'私人记忆',body:old.body,date:old.date,tag:old.tags,label:old.category,source:att?.info.id},att?.info,att?.preview);
 }
 async function migrate(){
   if(await db.get('settings','migration'))return;
   const oldShelf=local('pu.archive.shelf.v1'),oldKA=local('pu.knowledgeAtlas.v020'),oldSample=local('pu.knowledgeAtlas.v040.art');
   for(const row of catalog.values()){
    if(await db.get('records',row.id))continue;
    const pin=!mv&&(list(oldShelf.saved).some(ref=>row.ref.endsWith(ref))||list(oldSample.pins).includes(row.id.slice(8)));
    await db.put({...row,favorite:pin,stamp:0});
   }
   if(!mv){
     for(const [kind,rows] of [['摘录',list(oldKA.excerpts)],['笔记',list(oldSample.notes)],['文献',list(oldKA.papers)],['项目',list(oldKA.projects)],['知识卡',list(oldKA.cards)]]){
      for(const r of rows){
        const ref='article:'+r.article;
        const title=r.title||r.front||r.topic||catalog.get(ref)?.title||'旧版资料';
        const id='old-ka:'+String(r.id||title).replace(/[^\w:.-]/g,'-').slice(0,167);
        if(await db.get('records',id))continue;
        await db.put({id,title,kind,label:r.topic||r.shelf,quote:r.quote,body:r.note||r.body||r.back,url:r.url,progress:r.progress,
         links:catalog.has(ref)?[ref]:[]});
      }
     }
   }else{
     const entries=typeof indexedDB.databases==='function'?await indexedDB.databases():[];
     for(const spec of [['mpc-memory-vault-v020','memories'],['mpc-memory-vault-v020','interests'],['memory-district-art-v040','records']]){
      if(!entries.some(d=>d.name===spec[0]))continue;
      const result=await new Promise((ok,bad)=>{
       const req=indexedDB.open(spec[0]);req.onerror=()=>bad(req.error);
       req.onsuccess=()=>{
        const former=req.result;if(!former.objectStoreNames.contains(spec[1])){former.close();ok([]);return;}
        const t=former.transaction(spec[1],'readonly'),r=t.objectStore(spec[1]).getAll();
        t.oncomplete=()=>{former.close();ok(r.result);};t.onerror=()=>{former.close();bad(t.error);};
       };
      });
      for(const item of result){
       if(spec[1]==='interests'){
        const id='old-interest:'+String(item.id||uid()).replace(/[^\w:.-]/g,'-').slice(0,160);
        const kind={游戏:'游戏作品',影视:'影视动画',音乐:'音乐',读物:'图文'}[item.category]||'其他';
        if(item.title&&!await db.get('records',id))await db.put({id,title:item.title,kind,body:item.body,tag:item.tags,
         date:item.milestone,url:item.url,rating:item.rating,note:item.progress,favorite:item.favorite});
       }else await migrateOldMemory(item);
      }
     }
   }
   await db.setting('migration',true);
 }
 async function legacyImport(value){
   const format=value?.format;
   if(mv&&(format==='mpc-memory-vault'||format==='pu-mv-v040-art')){
     const rows=list(value.records||value.memories);
     if(rows.length>4000)throw Error('旧备份记录太多。');
     for(const row of rows)await migrateOldMemory(row);
     return rows.length;
   }
   if(!mv&&(format==='mpc-knowledge-atlas'||format==='pu-ka-v040-art')){
     const rows=list(value.notes||value.data?.excerpts);
     if(rows.length>2000)throw Error('旧备份记录太多。');
     for(const row of rows){
      const ref='article:'+row.article,source=catalog.get(ref);
      const id='file-old:'+String(row.id||uid()).replace(/[^\w:.-]/g,'-').slice(0,165);
      if(await db.get('records',id))continue;
      await db.put({id,title:row.title||source?.title||'旧版摘录',kind:'摘录',quote:row.quote,body:row.note||row.body,links:source?[ref]:[]});
     }
     for(const row of list(value.data?.papers))if(row.title){
      const id='file-paper:'+String(row.id||uid()).replace(/[^\w:.-]/g,'-').slice(0,165);
      if(!await db.get('records',id))await db.put({id,title:row.title,kind:'文献',body:row.note,url:row.url,label:row.shelf});
     }
     return rows.length;
   }
   throw Error('无法用当前分区打开这份备份。');
 }
 try{
   db=await openVault(scope);await migrate();
   if(mv&&!await db.get('settings','layout:default'))await db.setting('layout:default',{name:'默认墙面',positions:{}});
   const query=new URLSearchParams(location.search),view=query.get('view'),kind=query.get('kind');
   if(mv&&a('mode').some(tab=>tab.dataset.mode===view))mode=view;
   if(q('kind'))selectOptions(q('kind'),mv?kinds:[['writing','笔记、摘录与知识卡'],...kinds],'全部',kind||'');
   await refresh();
   q('new').addEventListener('click',()=>openEditor());
   q('shelf-add').addEventListener('click',()=>nameDialog(false));
   q('clean')?.addEventListener('change',()=>{root.dataset.clean=String(q('clean').checked);});
   for(const key of ['search','shelf','sort','trash','kind','favorites'])q(key)?.addEventListener('input',()=>{page=0;safe(render);});
   if(mv){
    for(const item of a('mode'))item.addEventListener('click',()=>{mode=item.dataset.mode;page=0;safe(render);});
    for(const [key,dir] of [['prev',-1],['next',1]])q(key).addEventListener('click',()=>{page+=dir;safe(render);});
    q('layout-add').addEventListener('click',()=>nameDialog(true));
    q('layout').addEventListener('change',()=>{activeLayout=q('layout').value;undo=[];redo=[];safe(render);});
    q('layout-reset').addEventListener('click',()=>{if(confirm('用自动布局替换当前布展？可以撤销。'))safe(()=>setLayout({},true));});
    for(const [key,op] of [['place','place'],['unplace','remove'],['raised','z']])q(key).addEventListener('click',()=>layoutAction(op));
    for(const key of ['frame','scale'])q(key).addEventListener('change',()=>layoutAction('style'));
    q('photo').addEventListener('change',()=>{
      const value=layout()[q('photo').value];if(value){q('frame').value=value.f;q('scale').value=value.w;}
    });
    q('undo').addEventListener('click',()=>{const last=undo.pop();if(last){redo.push(layoutSnapshot());safe(()=>applyLayout(last));}});
    q('redo').addEventListener('click',()=>{const next=redo.pop();if(next){undo.push(layoutSnapshot());safe(()=>applyLayout(next));}});
    new ResizeObserver(()=>wallDraw()).observe(q('wall'));
    q('undo').disabled=q('redo').disabled=true;
   }else{
    q('graph-search').addEventListener('input',renderGraph);
    for(const [key,n] of [['zoom-out',-.15],['zoom-in',.15],['zoom-reset',0]])q(key).addEventListener('click',()=>{zoom=n?clamp(zoom+n,.55,2.5):1;renderGraph();});
   }
   wireBackup(root,scope,db,tell,refresh,backupSettings,legacyImport);
   const requested=query.get('record');
   const saved=requested&&validId(requested)?get(requested):null;
   if(saved&&!saved.trash)await openRecord(saved);
 }catch(e){failure(e);}
}
