import { exhibits, startingOrder, scenes, memoryTypes, interestTypes } from './catalog.js';
import { wings, robotParts, culture } from './wings.js';
const key = 'mpc.memoryVault.v021';
const oldKey = 'mpc.memoryVault.v020';
const ids = new Set(exhibits.map(e => e.id));
const types = new Set(['image/png','image/jpeg','image/webp','image/gif']);
const stores = ['memories','interests'];
const photoLimit = 5 * 1024 * 1024;
export const backupLimit = 96 * 1024 * 1024;
const edges = {light:['cyan','amber','violet','dim'],case:['steel','glass','dark'],decor:['grid','warm','quiet'],motion:['system','low']};
const defaultLook = {light:'cyan',case:'steel',decor:'grid',motion:'system',scene:0};
const text = (value,limit) => typeof value === 'string' ? value.trim().slice(0,limit) : '';
const number = (value,max,fallback=0) => Number.isInteger(value) && value >= 0 && value <= max ? value : fallback;
export const validLink = (value) => {
  try {
    const url = new URL(value);
    return ['http:','https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
};
const realDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10) === value ? value : '';
};
const roomIds = new Set(wings.map(wing=>wing.id));
function layout(value){
  const entries=Object.entries(value && typeof value==='object' ? value : {});
  return Object.fromEntries(entries.filter(([key,row])=>ids.has(key) && row && roomIds.has(row.zone)).map(([key,row])=>[key,{
    zone:row.zone, x:Math.max(8,number(row.x,92,48)),y:Math.max(32,number(row.y,97,76)), scale:number(row.scale,3,1),
    angle:number(row.angle,315), layer:number(row.layer,2,1), flip:row.flip===true
  }]));
}
const settings = (value={}) => {
  const order = Array.isArray(value.order) ? value.order.filter(id=>ids.has(id)) : [];
  const look = Object.fromEntries(Object.entries(edges).map(([k, choices]) => [k,choices.includes(value[k]) ? value[k] : defaultLook[k]]));
  return {...look, layout:layout(value.layout),scene:number(value.scene,scenes.length-1),order:[...new Set([...order,...startingOrder])]};
};
export const defaultSettings = () => settings();
export function sanitizeState(value, legacy=false) {
  const input = value && typeof value === 'object' ? value : {};
  const states = {};
  for (const id of ids) {
    const item = input.states?.[id];
    if (!item || typeof item !== 'object') continue;
    states[id] = {
      on: item.on === true || item.active === true, color:number(item.color,3), angle:number(item.angle,315),
      model:number(item.model,2), moving:false, shifted:item.shifted === true, awake:item.awake === true,
      extended:item.extended === true, inserted:item.inserted === true, decoded:item.decoded === true,
      projection:item.projection !== false, open:item.open === true, note:text(item.note,128)
    };
  }
  if(legacy){
    states.SW01={on:input.states?.SW01===true};
    states.SW02={awake:input.quest>=2};
    states.SW04={model:number(input.states?.SW04,2)};
    states.RM01={open:input.quest>=4};
    states.RM04={color:number(input.states?.RM04,2)};
    states.SA02={extended:input.states?.SA02===true};
    states.SA03={inserted:input.quest>=3,decoded:input.quest>=3};
    input.scene=[0,2,3,4][number(input.scene,3)];
  }
  return {
    version:2,...settings(input), auto:input.auto !== false, locked:input.locked === true, sound:input.sound === true,
    quest:legacy ? [0,2,4,5,9][number(input.quest,4)] : number(input.quest,9),
    seen:Array.isArray(input.seen) ? [...new Set(input.seen.filter(id=>ids.has(id)))] : [],
    best:number(input.best,9999), gemBest:number(input.gemBest,12), hookBest:number(input.hookBest,9999),
    robot:Object.fromEntries(robotParts.map(([key])=>[key,number(input.robot?.[key],2)])),
    tracked:Array.isArray(input.tracked)? [...new Set(input.tracked.filter(title=>culture.some(row=>row[2]===title)))] : [],
    grid:input.grid===true,
    presets:Array.isArray(input.presets) ? input.presets.slice(0,12).filter(p=>p && text(p.name,40)).map(p=>({name:text(p.name,40),...settings(p)})) : [],
    states
  };
}
export function loadState() {
  try {
    const current = localStorage.getItem(key);
    return current ? sanitizeState(JSON.parse(current)) : sanitizeState(JSON.parse(localStorage.getItem(oldKey)),true);
  } catch { return sanitizeState(); }
}
export function saveState(state) {
  localStorage.setItem(key,JSON.stringify({...state,sound:false}));
}
export function localMotion() {
  const root = document.documentElement;
  let setting;
  try { setting=window.PU93?.getMode?.() || localStorage.getItem('pu.motion.v093'); } catch {}
  return matchMedia('(prefers-reduced-motion: reduce)').matches ||
    ['off','lite'].includes(setting) ||
    ['low','reduced','off','none'].includes(root.dataset.motion) ||
    ['true','1'].includes(root.dataset.reduceMotion);
}
let dbPromise;
function database() {
  dbPromise ||= new Promise((resolve,reject) => {
    const req = indexedDB.open('mpc-memory-vault-v020',1);
    req.onupgradeneeded = () => stores.forEach(name => req.result.createObjectStore(name,{keyPath:'id'}));
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); dbPromise = undefined; };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('请关闭其他正在升级档案的标签页，再重试。'));
  }).catch(error => {dbPromise = undefined; throw error;});
  return dbPromise;
}
export async function inDB(names,mode,task) {
  const db = await database();
  return new Promise((resolve,reject) => {
    const transaction = db.transaction(names,mode);
    let request;
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error || new Error('档案事务已取消。'));
    try { request = task(transaction); }
    catch(error) {transaction.abort(); reject(error);}
  });
}
export const getAll = (name) => inDB([name],'readonly',tx=>tx.objectStore(name).getAll());
const storageRecord = (name,record) => name==='memories' ? {...record,tags:tags(record.tags).join(', ')} : record;
export const putRecord = (name,record) => inDB([name],'readwrite',tx=>tx.objectStore(name).put(storageRecord(name,record)));
export const deleteRecord = (name,id) => inDB([name],'readwrite',tx=>tx.objectStore(name).delete(id));
export const tags = (value) => [...new Set((Array.isArray(value) ? value : String(value || '').split(/[,，、]/)).map(t=>text(t,40)).filter(Boolean))].slice(0,20);
export function cleanRecord(name,value) {
  const id = text(value?.id,128);
  const title = text(value?.title,100);
  if (!id || !title) throw new Error('备份含缺少 ID 或标题的档案。');
  const common = {id,title,created:number(value.created,Number.MAX_SAFE_INTEGER,Date.now()),body:text(value.body,10000),tags:tags(value.tags),favorite:value.favorite === true,recordVersion:2};
  if(name === 'interests') return {...common,category:interestTypes.includes(value.category) ? value.category : '其他',url:validLink(value.url),progress:text(value.progress,100),platform:text(value.platform,80),rating:number(Number(value.rating),10),collected:value.collected===true||value.collected==='on',milestone:realDate(value.milestone)};
  return {...common,date:realDate(value.date),category:memoryTypes.includes(value.category) ? value.category : '其他',photo:value.photo instanceof Blob ? value.photo : null};
}
export async function verifiedPhoto(file) {
  if (!types.has(file.type) || !file.size || file.size > photoLimit) throw new Error('照片须为可读的 PNG、JPEG、WebP 或 GIF，最大 5 MB。');
  const bitmap = await createImageBitmap(file).catch(()=>{throw new Error('无法读取照片文件。');});
  bitmap.close();
  return file;
}
function encode(file) {
  return new Promise((resolve,reject)=>{
    if (!(file instanceof Blob)) return resolve(null);
    const reader = new FileReader();
    reader.onload = ()=>resolve(reader.result);
    reader.onerror = ()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}
async function decode(data) {
  if (!data) return null;
  const match = typeof data === 'string' && data.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match || match[2].length > Math.ceil(photoLimit*4/3)+4) throw new Error('备份含无效照片。');
  return verifiedPhoto(new Blob([Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0))],{type:match[1]}));
}
export async function makeBackup(state) {
  const [memories,interests] = await Promise.all(stores.map(getAll));
  const records = [];
  for (const item of memories) records.push({...item,photo:await encode(item.photo)});
  return {format:'mpc-memory-vault',version:2,state:{...state,sound:false},memories:records,interests};
}
export async function validateBackup(file) {
  if(file.size > backupLimit) throw new Error('备份超出 96 MB 导入上限。');
  const input = JSON.parse(await file.text());
  if (input?.format !== 'mpc-memory-vault' || ![1,2].includes(input.version) || stores.some(name=>!Array.isArray(input[name]) || input[name].length > 10000)) throw new Error('无法识别这份 Memory Vault 备份。');
  const memories = [];
  for (const item of input.memories) memories.push({...cleanRecord('memories',item),photo:await decode(item.photo)});
  return {memories,interests:input.interests.map(item=>cleanRecord('interests',item)),state:sanitizeState(input.state,input.version===1)};
}
export function mergeBackup(backup) {
  return inDB(stores,'readwrite',tx=>{
    for (const name of stores) {
      const store = tx.objectStore(name);
      backup[name].forEach(item=>store.put(storageRecord(name,item)));
    }
  });
}
export async function readLegacyNotes() {
  const raw = localStorage.getItem('pu.memories.chronicle.v1');
  if(!raw || localStorage.getItem('mpc.memoryVault.chronicle-imported')) return;
  let state;
  try {state = JSON.parse(raw);} catch {return;}
  const items = Array.isArray(state?.notes) ? state.notes : [];
  const rows = items.filter(item=> item && (item.body || item.text || item.content || item.title)).map((item,index)=>cleanRecord('memories',{
    id:'chronicle-'+(item.id || index),title:item.title || '旧版私人笔记',date:realDate(item.date),category:'其他',body:item.body || item.text || item.content,created:item.created,tags:item.tags
  }));
  await inDB(['memories'],'readwrite',tx=>{
    const store = tx.objectStore('memories');
    for (const row of rows) {
      const existing = store.get(row.id);
      existing.onsuccess = () => { if (!existing.result) store.put(storageRecord('memories',row)); };
    }
  });
  localStorage.setItem('mpc.memoryVault.chronicle-imported','1');
}

