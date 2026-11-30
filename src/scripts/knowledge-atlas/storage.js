import { subjects } from '../../data/knowledge-atlas/catalog.js';

const KEY='pu.knowledgeAtlas.v020';
const SHELF='pu.archive.shelf.v1';
export const fileLimit=4*1024*1024;
const version=1;
const space=()=>({version,papers:[],projects:[],terms:{},links:[],history:[],reader:{theme:'paper',font:'serif',size:17,positions:{}},cards:[],excerpts:[],events:[],topics:{}});
const trim=(value,n)=>typeof value==='string'?value.trim().slice(0,n):'';
const isObject=value=>value && typeof value==='object' && !Array.isArray(value);
const keepId=value=>typeof value==='string'&&/^[\w:-]{1,128}$/.test(value)?value:'';
const group=value=>/^[a-z][a-z0-9-]{0,40}$/.test(value??'')?value:'research';
const validTime=value=>Number.isSafeInteger(value)&&value>=0?value:0;
export const uid=()=>globalThis.crypto?.randomUUID?.()||'rec-'+Date.now().toString(36)+Math.random().toString(36).slice(2);
const list=(values,max=1000)=>{
  if(!Array.isArray(values)||values.length>max)throw new Error('列表格式无效，或包含过多记录。');
  return values;
};
export function safeURL(value){
  try{
    const url=new URL(value);
    return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';
  }catch{return '';}
}
export function cleanDOI(value){
  const raw=trim(value,650).replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,'').replace(/^doi\s*:\s*/i,'');
  let doi;
  try{doi=decodeURIComponent(raw);}catch{doi=raw;}
  return /^10\.\d{4,9}\/[^\s<>\u0000-\u001f]+$/i.test(doi)?doi.toLowerCase():'';
}
function stableRows(rows,normalizer){
  const output=new Map();
  for(const row of rows){
    const normalized=normalizer(row);
    output.set(normalized.id,normalized);
  }
  return [...output.values()];
}
const textFields=(row,keys,size=12000)=>Object.fromEntries(keys.map(k=>[k,trim(row[k],size)]));
export function paper(v){
  if(!isObject(v)||!trim(v.title,500))throw new Error('论文标题不能为空。');
  const doi=cleanDOI(v.doi);
  if(v.doi && !doi)throw new Error('请输入有效 DOI，如 10.1128/mbio.01735-25。');
  const url=safeURL(v.url);
  if(v.url && !url)throw new Error('文献链接必须为有效 HTTP 或 HTTPS 地址。');
  const authors=Array.isArray(v.authors)?v.authors:String(v.authors||'').split(/\r?\n|[;；]/);
  const year=String(v.year||'').trim();
  if(year&&!/^\d{4}$/.test(year))throw new Error('年份须为四位数字。');
  return {
    id:keepId(v.id)||uid(),
    title:trim(v.title,500),authors:authors.map(a=>trim(a,260)).filter(Boolean).slice(0,200),
    journal:trim(v.journal,300),year,doi,url,subject:group(v.subject),keywords:trim(v.keywords,500),shelf:trim(v.shelf,90),
    progress:['待读','阅读中','读完'].includes(v.progress)?v.progress:'待读',
    favorite:Boolean(v.favorite),updated:validTime(v.updated)||Date.now(),
    ...textFields(v,['rating','note','question','method','result','meaning','limits','figures','unknown','terms'])
  };
}
export function project(v,validPapers){
  if(!isObject(v)||!trim(v.title,250))throw new Error('项目名称不能为空。');
  const parsed=Number(v.progress||0);
  if(!Number.isFinite(parsed)||parsed<0||parsed>100)throw new Error('进度须在 0–100 之间。');
  return {
    id:keepId(v.id)||uid(),title:trim(v.title,250),archived:!!v.archived,progress:parsed,updated:validTime(v.updated),
    papers:Array.isArray(v.papers)?[...new Set(v.papers.map(keepId).filter(id=>id&&(!validPapers||validPapers.has(id))))].slice(0,100):[],
    ...textFields(v,['question','goals','tasks','methods','evidence','experiments','data','next','milestone','draft','code'])
  };
}
function link(v){
  if(!isObject(v)||!keepId(v.from)||!keepId(v.to)||v.from===v.to||!trim(v.note,220))throw new Error('备份含无效知识关联。');
  return {id:keepId(v.id)||uid(),from:v.from,to:v.to,note:trim(v.note,220)};
}
function normalize(v){
  if(!isObject(v)||v.version!==version)throw new Error('备份数据版本不受支持。');
  const papers=mergePapers([],list(v.papers));
  const paperIds=new Set(papers.map(p=>p.id));
  const privateRows=(key,limit,fn)=>stableRows(list(v[key]??[],limit),fn);
  const storedRead=isObject(v.reader)?v.reader:{};
  const fraction=x=>Number.isFinite(x)?Math.min(1,Math.max(0,x)):0;
  const positions=Object.fromEntries(Object.entries(isObject(storedRead.positions)?storedRead.positions:{}).filter(([k,r])=>keepId(k)&&isObject(r)).slice(0,500).map(([k,r])=>[k,{progress:fraction(r.progress),...(r.bookmark==null?{}:{bookmark:fraction(r.bookmark)})}]));
  const reader={theme:['paper','night','linen'].includes(storedRead.theme)?storedRead.theme:'paper',font:storedRead.font==='sans'?'sans':'serif',size:Number.isInteger(storedRead.size)?Math.max(14,Math.min(25,storedRead.size)):17,positions};
  const cards=privateRows('cards',1000,r=>({id:keepId(r?.id)||uid(),front:trim(r?.front,1800),back:trim(r?.back,1800),topic:trim(r?.topic,65),due:validTime(r?.due),count:validTime(r?.count)})).filter(r=>r.front&&r.back);
  const excerpts=privateRows('excerpts',600,r=>({id:keepId(r?.id)||uid(),article:keepId(r?.article),title:trim(r?.title,500),quote:trim(r?.quote,3500),note:trim(r?.note,350),at:validTime(r?.at)})).filter(r=>r.title&&r.quote&&r.at);
  const events=privateRows('events',400,r=>({id:keepId(r?.id)||uid(),kind:'收藏',title:trim(r?.title,500),at:validTime(r?.at)})).filter(r=>r.title&&r.at);
  const topics=Object.fromEntries(Object.entries(isObject(v.topics)?v.topics:{}).filter(([key])=>keepId(key)).slice(0,500).map(([key,name])=>[key,trim(name,75)]).filter(([,label])=>label));

  const terms=Object.fromEntries(Object.entries(isObject(v.terms)?v.terms:{}).slice(0,2000).filter(([k])=>keepId(k)).map(([k,r])=>[k,{favorite:!!r?.favorite,last:validTime(r?.last),due:validTime(r?.due),count:Math.min(100000,validTime(r?.count))}]));
  return {
    version,papers,reader,cards,excerpts,events,topics,projects:stableRows(list(v.projects),p=>project(p,paperIds)),
    links:stableRows(list(v.links,2000),link),
    terms,history:list(v.history,1000).filter(item=>isObject(item)&&keepId(item.id)&&validTime(item.at)).slice(0,200).map(x=>({id:x.id,at:x.at}))
  };
}
export function mergePapers(old, incoming, errors=[]) {
  const normalized=new Map();
  const seen=new Set();
  for(const item of [...old,...incoming]){
    const p=paper(item);
    if(p.doi&&seen.has(p.doi)){errors.push('已跳过重复 DOI '+p.doi);continue;}
    if(normalized.has(p.id)){errors.push('已跳过重复 ID '+p.id);continue;}
    if(p.doi)seen.add(p.doi);
    normalized.set(p.id,p);
  }
  if(normalized.size>1000)throw new Error('文献数量超过 1000 条。');
  return [...normalized.values()];
}
export function createStore(notify){
  let current=space(),available=true,storage;
  try{
    storage=localStorage;
    const stored=storage.getItem(KEY);
    if(stored) current=normalize(JSON.parse(stored));
  }catch{available=false;notify('本地存储不可用或现有存档有误。请备份可读数据再处理。');}
  function latest(){
    if(!available)return current;
    const data=storage.getItem(KEY);
    return data?normalize(JSON.parse(data)):space();
  }
  function commit(change){
    const next=latest();
    change(next);
    const cleaned=normalize(next);
    if(available)storage.setItem(KEY,JSON.stringify(cleaned));
    current=cleaned;
    return cleaned;
  }
  function updateFromTabs(){
    try{current=latest();}catch{notify('另一个标签页的存档暂时无法读取。');}
  }
  function shelf(){
    try{
      const raw=JSON.parse(localStorage.getItem(SHELF)||'{}');
      if(!isObject(raw))return {saved:[],read:[]};
      return {...raw,saved:[...new Set(list(raw.saved??[]).filter(validHref))],read:[...new Set(list(raw.read??[]).filter(validHref))]};
    }catch{return {saved:[],read:[]};}
  }
  function saveShelf(value){localStorage.setItem(SHELF,JSON.stringify(value));}
  function validHref(value){return typeof value==='string'&&/^\/archive\/articles\/[a-z0-9-]+\/$/.test(value);}
  function exportAll(){return {format:'mpc-knowledge-atlas',version,data:current,shelf:shelf()};}
  function restore(value){
    if(!isObject(value)||value.format!=='mpc-knowledge-atlas'||value.version!==version||!isObject(value.shelf))throw new Error('无法识别知识档案备份。');
    const incoming=normalize(value.data);
    const restoredShelf={saved:list(value.shelf.saved).filter(validHref),read:list(value.shelf.read).filter(validHref)};
    const existingShelf=shelf();
    const base=latest();
    const errors=[];
    const papers=mergePapers(base.papers,incoming.papers,errors);
    const next=normalize({
      version,papers,projects:[...incoming.projects,...base.projects],
      terms:{...incoming.terms,...base.terms},
      reader:{...(base.cards.length||Object.keys(base.reader.positions).length?base.reader:incoming.reader),positions:{...incoming.reader.positions,...base.reader.positions}},
      cards:[...incoming.cards,...base.cards],excerpts:[...incoming.excerpts,...base.excerpts],
      events:[...new Map([...incoming.events,...base.events].map(r=>[r.id,r])).values()].sort((a,b)=>b.at-a.at).slice(0,400),
      topics:{...incoming.topics,...base.topics},
      links:[...incoming.links,...base.links],
      history:[...new Map([...incoming.history,...base.history].map(r=>[r.id,r])).values()].sort((a,b)=>b.at-a.at).slice(0,200)
    });
    if(available){
      storage.setItem(KEY,JSON.stringify(next));
      try{saveShelf({...existingShelf,saved:[...new Set([...existingShelf.saved,...restoredShelf.saved])],read:[...new Set([...existingShelf.read,...restoredShelf.read])]});}
      catch(error){storage.setItem(KEY,JSON.stringify(base));throw error;}
    }
    current=next;
    return errors;
  }
  return {get:()=>current,commit,updateFromTabs,shelf,saveShelf,exportAll,restore,available:()=>available,key:KEY,shelfKey:SHELF};
}
