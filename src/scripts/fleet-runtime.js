import { capabilities } from '../data/living-universe.js';

export const ROOT='/media/hangar-v02/';
export const selectedKey='pu.ship.v1', paintKey='pu.fleet.paint.v1';
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)??'null')??fallback}catch{return fallback}};
export function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
export function selected(fleet,p,api){let id='';try{id=localStorage.getItem(selectedKey)||''}catch{}return fleet.find(s=>s.id===id&&unlocked(s,p,api))||fleet[0]}
export function unlocked(s,p,api){return api.levelOf(p)>=s.level&&p.wins>=s.wins}
export function setSelected(id){try{localStorage.setItem(selectedKey,id);window.dispatchEvent(new CustomEvent('pu:living'));return true}catch{return false}}
export function paintFor(id){const v=read(paintKey,{})?.[id];return [0,75,165,-45].includes(v)?v:0}
export function setPaint(id,v){const raw=read(paintKey,{}),paints=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};return write(paintKey,{...paints,[id]:v})}
export function text(root,key,value){root.querySelectorAll(`[data-${key}]`).forEach(el=>el.textContent=String(value))}
export function pressed(root,key,v){root.querySelectorAll(`[data-${key}]`).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[key]===String(v))))}
export function makeImages(){const m=new Map();return url=>{if(!m.has(url)){const img=new Image();img.src=url;m.set(url,img)}const img=m.get(url);return img.complete&&img.naturalWidth?img:null}}
export function sprite(c,get,s,x,y,size,t,{engine=false,shield=false,damage=false,pulse=false,paint=0,angle=0,boost=false,fx=true}={}){
 const [x0,y0,x1,y1]=s.bodyBox,scale=size/Math.max(x1-x0,y1-y0),w=s.frame*scale,ox=-(x0+x1)/2*scale,oy=-(y0+y1)/2*scale;
 c.save();c.translate(Math.round(x),Math.round(y));c.rotate(angle);c.imageSmoothingEnabled=false;
 const layer=(key,frame,alpha=1)=>{let l=s.layers[key];if(!l)return;let im=get(l.src);if(!im)return;let n=Math.floor(frame)%l.frames;c.save();c.globalAlpha*=alpha;c.drawImage(im,n*s.frame,0,s.frame,s.frame,Math.round(ox),Math.round(oy),Math.round(w),Math.round(w));c.restore()};
 if(engine){if(boost){c.save();c.globalAlpha=.3;c.scale(1,1.12);layer('engine',fx?t*18:0);c.restore()}layer('engine',fx?t*12:0)}
 let body=get(s.body);if(body){if(paint)c.filter=`hue-rotate(${paint}deg)`;c.drawImage(body,Math.round(ox),Math.round(oy),Math.round(w),Math.round(w));c.filter='none'}
 if(shield){if(s.layers.shield)layer('shield',fx?t*10:0,.86);else{c.strokeStyle='#77dede';c.lineWidth=2;c.globalAlpha=.65;c.beginPath();c.ellipse(0,0,(x1-x0)*scale*.68,(y1-y0)*scale*.68,0,0,Math.PI*2);c.stroke();c.globalAlpha=1}}if(pulse){if(s.layers.pulse)layer('pulse',fx?t*13:0);else{c.strokeStyle='#97e8ef';c.lineWidth=2;c.strokeRect(-size*.45,-size*.45,size*.9,size*.9)}}if(damage){let im=get(ROOT+'env/explosion.png');if(im){let n=fx?Math.floor(t*9)%7:2;c.drawImage(im,n*48,0,48,48,Math.round(size*.08),Math.round(-size*.1),Math.round(size*.35),Math.round(size*.35))}}
 c.restore();
}
export function stats(progress, ship) {
 const value=read('pu.livingUniverse.v1', {});
 const state=value?.schema===1?value:{};
 return capabilities(ship,progress,{
  fittings:state.fittings??{},
  service:Object.fromEntries([[ship.id,{
   hull:typeof state.service?.[ship.id]?.hull==='number'?clamp(state.service[ship.id].hull,0,100):100,
   cell:typeof state.service?.[ship.id]?.cell==='number'?clamp(state.service[ship.id].cell,0,100):100,
  }]]),
 });
}
export const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const trainingModes=['guard','dock','nebula','crossing','landing','gunnery','tracking'];
export const missionKey='pu.voyage.missions.v1';
export function missionRecords(){const obj=read(missionKey,{}),out={};for(const id of trainingModes){const a=obj?.[id]??{};out[id]={runs:Number.isFinite(a.runs)?clamp(Math.floor(a.runs),0,1e8):0,wins:Number.isFinite(a.wins)?clamp(Math.floor(a.wins),0,1e8):0,best:Number.isFinite(a.best)?clamp(Math.floor(a.best),0,1e5):0}}return out}
export function recordMission(id,score,won){const m=missionRecords();if(!m[id])return false;m[id].runs++;m[id].wins+=Number(won);m[id].best=Math.max(m[id].best,score);return write(missionKey,m)}
