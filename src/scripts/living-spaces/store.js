const names=['records','sources','previews','settings'];
export const validId=value=>typeof value==='string'&&/^[\w:.-]{1,185}$/.test(value);
export const uid=()=>crypto.randomUUID();
export const clean=(value,max=160)=>typeof value==='string'?value.trim().slice(0,max):'';
export const list=value=>Array.isArray(value)?value:[];
export const tags=value=>[...new Set((Array.isArray(value)?value:String(value||'').split(/[,，、]/)).map(t=>clean(t,45)).filter(Boolean))].slice(0,20);
export function url(value){
  try{const a=new URL(value);return ['http:','https:'].includes(a.protocol)&&!a.username&&!a.password?a.href:'';}catch{return '';}
}
export function date(value){
  if(!/^\d{4}-\d\d-\d\d$/.test(value))return '';
  const dt=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(dt)&&new Date(dt).toISOString().slice(0,10)===value?value:'';
}
export function local(key){
  try{return JSON.parse(localStorage.getItem(key)||'null')||{};}catch{return {};}
}
export const by=(tag,body,cls)=>{
  const n=document.createElement(tag);if(body)n.textContent=body;if(cls)n.className=cls;return n;
};
export function button(body,fn,cls){
  const b=by('button',body,cls);b.type='button';if(fn)b.addEventListener('click',fn);return b;
}
export function anchor(title,link){
  const a=by('a',title);a.href=link;a.target='_blank';a.rel='noopener noreferrer';return a;
}
export async function digest(blob){
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
}
const hashId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const fileMax=24*1024*1024;
export const backupMax=240*1024*1024;
const types=new Set(['application/pdf','text/plain','text/markdown','image/jpeg','image/png','image/webp','image/gif']);
export function record(input){
  const title=clean(input?.title,240), id=input?.id;
  if(!validId(id)||!title)throw Error('备份中有缺少 ID 或标题的记录。');
  const links=[...new Set(list(input.links).filter(validId))].slice(0,100);
  const pos=Number(input.progress);
  const mark=Number(input.rating);
  return {
    id,title,kind:clean(input.kind,40),body:clean(input.body,180000),quote:clean(input.quote,8000),
    label:clean(input.label,65),tag:tags(input.tag),date:date(input.date),url:url(input.url),
    source:hashId(input.source)?input.source:'',links,bookmark:Math.max(0,Math.min(Number(input.bookmark)||0,1)),
    favorite:input.favorite===true,trash:input.trash===true,progress:Number.isFinite(pos)?Math.max(0,Math.min(pos,100)):0,
    rating:Number.isFinite(mark)?Math.max(0,Math.min(mark,10)):0,
    frame:['bronze','ivory','graphite'].includes(input.frame)?input.frame:'bronze',
    note:clean(input.note,2100),offset:Math.max(0,Math.min(Number(input.offset)||0,180000)),
    stamp:Number.isSafeInteger(input.stamp)?input.stamp:Date.now(),
    born:Number.isSafeInteger(input.born)?input.born:Number.isSafeInteger(input.stamp)?input.stamp:Date.now(),
    ref:clean(input.ref,250)
  };
}
function readData(blob){
  return new Promise((ok,bad)=>{
    const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>bad(r.error);r.readAsDataURL(blob);
  });
}
export async function decode(data,max=fileMax){
  const m=typeof data==='string'&&data.match(/^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if(!m||!types.has(m[1])||m[2].length>Math.ceil(max*4/3)+4)throw Error('备份里存在无效或过大的附件。');
  const bytes=Uint8Array.from(atob(m[2]),x=>x.charCodeAt(0));
  if(!bytes.length||bytes.length>max)throw Error('附件尺寸无效。');
  return new Blob([bytes],{type:m[1]});
}
export async function imagePreview(blob){
  const img=await createImageBitmap(blob);
  try{
    const scale=Math.min(1,480/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    return {width:img.width,height:img.height,blob:await new Promise(res=>canvas.toBlob(res,'image/webp',.83))};
  }finally{img.close();}
}
export async function attachment(blob,mime,name,limit=fileMax){
  if(!types.has(mime)||!blob.size||blob.size>limit)throw Error('文件类型无效或超出 '+Math.floor(limit/1048576)+' MiB。');
  const b=blob.type===mime?blob:new Blob([blob],{type:mime});
  const id=await digest(b);
  const info={id,name:clean(name,200),blob:b};
  let preview;
  if(mime.startsWith('image/')){
    const p=await imagePreview(b);info.width=p.width;info.height=p.height;
    if(p.blob)preview={id,blob:p.blob};
  }
  if(mime==='application/pdf'&&!(await b.slice(0,1024).text()).includes('%PDF-'))throw Error('文件缺少 PDF 标头。');
  return {info,preview};
}
export async function openVault(scope){
  const db=await new Promise((ok,bad)=>{
    const r=indexedDB.open('pixel-universe-v041-'+scope,1);
    r.onupgradeneeded=()=>names.forEach(n=>r.result.createObjectStore(n,{keyPath:'id'}));
    r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);
    r.onblocked=()=>bad(Error('请关闭正在阻塞数据库升级的其他页面。'));
  });
  db.onversionchange=()=>db.close();
  function tx(parts,mode,fn){
    return new Promise((ok,bad)=>{
      const t=db.transaction(parts,mode);
      const objects=Object.fromEntries(parts.map(p=>[p,t.objectStore(p)]));
      let req;
      t.oncomplete=()=>ok(req?.result);
      t.onerror=t.onabort=()=>bad(t.error||Error('事务未完成。'));
      try{req=fn(objects);}catch(e){t.abort();bad(e);}
    });
  }
  const all=table=>tx([table],'readonly',s=>s[table].getAll());
  const get=(table,id)=>tx([table],'readonly',s=>s[table].get(id));
  async function put(row,source,preview){
    const normalized=record(row);
    return tx(names.slice(0,3),'readwrite',s=>{
      if(source)s.sources.put(source);
      if(preview)s.previews.put(preview);
      s.records.put(normalized);
    });
  }
  const setting=(id,value)=>tx(['settings'],'readwrite',s=>s.settings.put({id,value}));
  function snapshot(){
    return new Promise((ok,bad)=>{
      const t=db.transaction(names,'readonly'),queries=names.map(n=>t.objectStore(n).getAll());
      t.oncomplete=()=>ok(Object.fromEntries(names.map((n,i)=>[n,queries[i].result])));
      t.onerror=t.onabort=()=>bad(t.error||Error('无法读取备份。'));
    });
  }
  async function saveBackup(){
    const view=await snapshot();
    const total=view.sources.reduce((sum,a)=>sum+a.blob.size,0);
    if(total*1.36>backupMax)throw Error('附件体积过大，请分批保存原始资料。');
    const sources=[];
    for(const a of view.sources){const {blob,...rest}=a;sources.push({...rest,data:await readData(blob)});}
    return {format:'pixel-universe-living-spaces',version:1,scope,records:view.records,sources,settings:view.settings.filter(x=>x.id!=='migration')};
  }
  async function restoreBackup(data,settingsCheck){
    if(data?.format!=='pixel-universe-living-spaces'||data.scope!==scope||data.version!==1||!Array.isArray(data.records)||!Array.isArray(data.sources)||data.records.length>6000||data.sources.length>2000)throw Error('备份类别或格式不匹配。');
    const incoming=data.records.map(record), keys=new Set(incoming.map(a=>a.id));
    if(keys.size!==incoming.length)throw Error('备份含重复记录 ID。');
    const built=new Map();
    for(const raw of data.sources){
      if(!hashId(raw?.id)||built.has(raw.id))throw Error('备份附件 ID 无效或重复。');
      const blob=await decode(raw.data);
      if(await digest(blob)!==raw.id)throw Error('备份附件 SHA-256 不匹配，已停止恢复。');
      const a=await attachment(blob,blob.type,raw.name);
      built.set(raw.id,a);
    }
    const prev=await snapshot();
    const present=new Set(prev.records.map(a=>a.id));
    const blobs=new Set([...prev.sources.map(a=>a.id),...built.keys()]);
    const ids=new Set([...present,...keys]);
    if(incoming.some(r=>r.source&&!blobs.has(r.source)||r.links.some(id=>!ids.has(id))))throw Error('备份含缺失附件或失效关联。');
    const settings=settingsCheck(list(data.settings),ids);
    let added=0;
    await tx(names,'readwrite',s=>{
      for(const a of built.values()){
        if(prev.sources.some(p=>p.id===a.info.id))continue;
        s.sources.put(a.info);if(a.preview)s.previews.put(a.preview);
      }
      for(const a of incoming)if(!present.has(a.id)){s.records.add(a);added++;}
      const settingsKeys=new Set(prev.settings.map(a=>a.id));
      for(const a of settings){
        if(!settingsKeys.has(a.id))s.settings.add(a);
        else if(a.id==='layout:default'&&!Object.keys(prev.settings.find(x=>x.id===a.id)?.value?.positions||{}).length)s.settings.put(a);
      }
    });
    return added;
  }
  return {all,get,put,setting,saveBackup,restoreBackup};
}
export function download(blob,name){
  const u=URL.createObjectURL(blob);const a=by('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2500);
}
export function report(error){
  return error?.name==='QuotaExceededError'?'浏览器本地空间不足，请先备份并腾出空间。':error?.message||'本地操作未完成。';
}
export function wireBackup(root,scope,store,message,refresh,check,legacyImport){
  root.querySelector('[data-export]').addEventListener('click',async()=>{
    try{
      const blob=new Blob([JSON.stringify(await store.saveBackup())],{type:'application/json'});
      if(blob.size>backupMax)throw Error('备份超过 240 MiB。');
      download(blob,scope+'-v041-backup.json');message('已准备本地备份，含原始附件。');
    }catch(e){message(report(e));}
  });
  // File restore intentionally disabled in public build.
}
