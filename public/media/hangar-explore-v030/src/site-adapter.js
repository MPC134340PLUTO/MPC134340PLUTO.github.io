'use strict';
window.SiteBridge=(()=>{
 const keys=['pu.ship.v1','pu.voyage.progress.v2','pu.voyage.guard.best.v1','pu.observatory.discovery.v060','pu.observatory.journal.v070'];
 const base=location.pathname.split('media/hangar-explore-v030/')[0];
 const supported=/^https?:$/.test(location.protocol)&&location.pathname.includes('media/hangar-explore-v030/');
 let ok=supported;
 const num=(v,max=1e8)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
 const parse=(key, fallback)=>{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw);};
 function readArray(key){const a=parse(key,[]);if(!Array.isArray(a)||a.some(x=>!x||typeof x!=='object'||typeof x.id!=='string'))throw Error('Invalid array: '+key);return a;}
 function readProgress(){const p=parse(keys[1],{});if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Invalid progress');return {credits:num(p.credits),xp:num(p.xp),runs:num(p.runs),wins:num(p.wins),best:Math.max(num(p.best),num(Number(localStorage.getItem(keys[2])))),maxWave:num(p.maxWave,6),upgrades:{shield:num(p.upgrades?.shield,3),pulse:num(p.upgrades?.pulse,3),drive:num(p.upgrades?.drive,3)}};}
 function unlocked(s,p){return !!s&&1+Math.floor(p.xp/150)>=s.level&&p.wins>=s.wins;}
 function refresh(data){if(!supported){ok=false;return;}try{
   const p=readProgress();Object.assign(data.voyage,p);const id=localStorage.getItem(keys[0]);data.selected=unlocked(Data.fleet.find(s=>s.id===id),p)?id:Data.fleet[0].id;
   const discoveries=readArray(keys[3]);for(const r of discoveries){if(!Data.targets.some(t=>t.id===r.id))continue;if(!data.explore.records.some(x=>x?.id===r.id)){data.explore.records.push({...r,archived:false,note:''});data.explore.echo[r.id]={level:5,power:0};}}
   ok=true;
 }catch(e){ok=false;console.warn('V030 storage read:',e.message);}}
 function select(data,id){if(!supported)return false;try{const p=readProgress();Object.assign(data.voyage,p);if(!unlocked(Data.fleet.find(s=>s.id===id),p))return false;localStorage.setItem(keys[0],id);data.selected=id;ok=true;return true;}catch(e){ok=false;return false;}}
 function commit(data,event,detail){if(!supported){ok=false;return;}if(!['science:discovered','explore:record-saved'].includes(event))return;try{
   const r=data.explore.records.find(x=>x.id===detail?.id),target=Data.targets.find(t=>t.id===r?.id);if(!r||!target)throw Error('Unknown target');
   // Only explicit discoveries are written, never import prototype data or rewrite unrelated entries.
   const arr=readArray(keys[3]);if(!arr.some(x=>x.id===r.id)){arr.unshift({id:r.id,at:r.identifiedAt||r.at||new Date().toISOString()});localStorage.setItem(keys[3],JSON.stringify(arr));}
   if(event==='explore:record-saved'&&typeof r.note==='string'&&r.note.trim()){
     const notes=readArray(keys[4]),id='v030-discovery-'+r.id,existing=notes.find(x=>x.id===id);
     const note={...existing,id,title:'深空探索 · '+target.name,body:r.note.slice(0,900),tag:'模拟探索',at:r.recordedAt||new Date().toISOString()};
     // Preserve unrelated journal entries, including entries beyond the legacy UI cap.
     localStorage.setItem(keys[4],JSON.stringify([note,...notes.filter(x=>x.id!==id)]));
   }ok=true;
 }catch(e){ok=false;console.warn('V030 official record not saved:',e.message);}}
 const collectionKey='pu.observatory.prototype.v041';
 function readCollection(){
    const state=parse(collectionKey,{});
    if(!state||typeof state!=='object'||Array.isArray(state)||(state.favorites!==undefined&&!Array.isArray(state.favorites)))throw Error('Invalid collection');
    return state;
 }
 function isFavorite(id){try{return (readCollection().favorites||[]).includes(id);}catch{return false;}}
 function toggleFavorite(id){
    if(!supported)return false;
    try{
       if(!Data.targets.some(t=>t.id===id)||!readArray(keys[3]).some(r=>r.id===id))return false;
       const state=readCollection(),old=state.favorites||[];
       const favorites=old.includes(id)?old.filter(k=>k!==id):[...old,id];
       localStorage.setItem(collectionKey,JSON.stringify({...state,favorites}));
       return true;
    }catch{return false;}
 }
 function href(path){return base+path;}
 function link(label,path){const a=document.createElement('a');a.textContent=label;a.href=href(path);a.target='_top';return a;}
 function wire(){for(const a of document.querySelectorAll('[data-site]')){a.href=href(a.dataset.site);a.target='_top';}for(const a of document.querySelectorAll('[data-page],.brand')){const path=a.dataset.page==='explore'?'observatory/explore/':'hangar/deck/';a.href=href(path);a.target='_top';}}
 return {keys,refresh,select,commit,isFavorite,toggleFavorite,link,wire,get ok(){return ok;}};
})();
