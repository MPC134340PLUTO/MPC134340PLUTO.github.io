/* V0.9.4B: additive atlas layer, no replacement of core map or its storage. */
(()=>{'use strict';
const base='/media/galaxy-v094b/art/', prefs='pu.galaxy.v094b';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const el=(tag,cl,text)=>{const n=document.createElement(tag);if(cl)n.className=cl;if(text!=null)n.textContent=text;return n};
const image=(src,cl='')=>{const im=el('img',cl);im.src=src;im.alt='';im.draggable=false;return im};
function init(root){
 if(root.dataset.pu94b)return;
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
 const world=$('[data-world]'),view=$('[data-view]'),panel=$('[data-panel]'),toolbar=$('.toolbar'),map=$('[data-map]'),config=$('[data-galaxy-config]');
 if(!world||!view||!panel||!toolbar||!map||!config||!root.dataset.ready)return;
 let cfg;try{cfg=JSON.parse(config.textContent)}catch{return}
 if(!Array.isArray(cfg.nodes)||!Array.isArray(cfg.edges)||!cfg.sectors||!cfg.nodes.every(n=>typeof n.id==='string'&&typeof n.name==='string'&&Number.isFinite(n.x)&&Number.isFinite(n.y)))return;
 const by=new Map(cfg.nodes.map(n=>[n.id,n])),buttons=new Map(all('.node').map(b=>[b.dataset.id,b]));
 if(!buttons.size)return;
 root.dataset.pu94b='1';let settings={decor:true,trace:true,all:false};try{const d=JSON.parse(localStorage.getItem(prefs)||'null');for(const k of Object.keys(settings))if(typeof d?.[k]==='boolean')settings[k]=d[k]}catch{}
 function persist(){try{localStorage.setItem(prefs,JSON.stringify(settings))}catch{}}
 const strip=el('div','pu94b-strip'),stats=el('div','pu94b-stats');stats.append(image(base+'tile-25.png'),el('span','',`${cfg.nodes.length} 个目的地 · ${cfg.edges.length} 条航线`));strip.append(stats);
 const toggles=el('div','pu94b-toggles');const controls={};
 for(const [key,label,icon] of [['decor','环境层','tile-07.png'],['trace','航线脉冲','tile-04.png'],['all','全节点','tile-27.png']]){const b=el('button','pu94b-toggle');b.type='button';b.append(image(base+icon),el('span','',label));b.onclick=()=>{settings[key]=!settings[key];persist();sync()};controls[key]=b;toggles.append(b)}strip.append(toggles);toolbar.after(strip);
 // Layer is behind actual nodes; no pointer targets, no impact on hit tests or transform.
 const decor=el('div','pu94b-decor');decor.setAttribute('aria-hidden','true');world.prepend(decor);
 const pos=(n,x,y,w)=>{n.style.left=x+'px';n.style.top=y+'px';n.style.setProperty('--size',w+'px');decor.append(n)};
 const ships=['dove','ligher','lightning','ninja','paranoid','saboteur','turtle','ufo'];
 const shipPositions=[[170,152],[340,340],[750,105],[1104,220],[124,455],[460,488],[725,420],[1030,635]];
 ships.forEach((s,i)=>{const n=el('i','pu94b-fleet');n.style.setProperty('--sheet',`url('${base}jull-${s}.png')`);n.style.setProperty('--frames',s==='turtle'?'1':'4');n.style.setProperty('--delay',(-i*.13)+'s');n.style.setProperty('--turn',(i%2?45:-35)+'deg');pos(n,...shipPositions[i],24)});
 const traffic=[[93,240],[386,275],[455,80],[920,95],[1010,220],[780,275],[90,580],[290,647],[495,607],[962,330],[1130,430],[805,680]];
 traffic.forEach(([x,y],i)=>{const n=image(base+`shmup-${String(i).padStart(2,'0')}.png`,'pu94b-traffic');n.style.setProperty('--turn',(i%3-1)*45+'deg');pos(n,x,y,13)});
 const spark=['star_01','star_02','star_04','star_06','star_07','magic_01','magic_02','circle_04'];
 const sparkPos=[[70,100],[470,160],[680,75],[1140,90],[65,735],[335,465],[1070,745],[695,540]];
 spark.forEach((s,i)=>pos(image(base+'fx-'+s+'.png','pu94b-spark'),...sparkPos[i],i>4?42:28));
 const beacons=[[505,245,3],[655,180,8],[700,450,16],[960,470,26],[215,390,28],[640,680,29]];
 beacons.forEach(([x,y,i])=>pos(image(base+`tile-${String(i).padStart(2,'0')}.png`,'pu94b-beacon'),x,y,15));
 // Reuse previous verified home art, not duplicated files.
 [['rock-big-a.png',455,330,27],['rock-med-b.png',493,318,18],['rock-small-c.png',479,350,13],['rock-big-c.png',1123,600,25],['rock-med-a.png',1100,616,16],['rock-small-b.png',1145,625,12],['rotary.png',655,95,32],['star2.png',50,420,26]].forEach(([s,x,y,w])=>pos(image('/media/home-v094a/art/'+s,'pu94b-rock'),x,y,w));
 // Restore unique map art as main visual; keep V091 common destination icon as a badge.
 for(const [id,b] of buttons){const n=by.get(id),im=b.querySelector('img');if(!n||!im)continue;const icon=im.getAttribute('src');if(typeof n.art==='string'&&/^[\w.-]+\.png$/i.test(n.art)){const art='/media/galaxy-v02/'+n.art;if(icon&&icon!==art){const badge=image(icon,'pu94b-node-icon');b.append(badge);im.addEventListener('error',()=>{if(im.getAttribute('src')!==icon)im.src=icon},{once:true});im.src=art;}}}
 const detail=el('section','pu94b-itinerary');detail.setAttribute('aria-label','航线规划');const hd=el('div','pu94b-itinerary-head');hd.append(image(base+'tile-27.png'),el('strong','','航线规划'),el('small','','ROUTE PLAN'));const routeInfo=el('p','pu94b-route-info'),steps=el('div','pu94b-steps');detail.append(hd,routeInfo,steps);const go=$('[data-go]');if(go)go.before(detail);else panel.append(detail);
 const dir=$('[data-dir]');let lastId='',lastFilter='';
 function path(id){const queue=[['home']],seen=new Set(['home']);while(queue.length){const p=queue.shift(),last=p[p.length-1];if(last===id)return p;for(const edge of cfg.edges){if(!Array.isArray(edge)||!edge.includes(last))continue;const next=edge[0]===last?edge[1]:edge[0];if(by.has(next)&&!seen.has(next)){seen.add(next);queue.push([...p,next])}}}return null}
 function update(){const selected=all('.node[aria-pressed="true"]')[0];const id=selected?.dataset.id;const n=by.get(id);const visible=!!n&&!selected.classList.contains('filtered')&&!panel.classList.contains('no-match');const filter=all('.node.filtered').map(b=>b.dataset.id).join(',');if(lastId===id&&lastFilter===filter&&detail.hidden===!visible)return;lastId=id;lastFilter=filter;detail.hidden=!visible;if(!visible)return;
 const p=path(id);steps.replaceChildren();routeInfo.textContent=p?`${p.length-1} 段航线 · 中央枢纽出发 · 非实际天文距离`:'无已知连通航线';if(!p)return;
 p.forEach((v,i)=>{const dest=by.get(v),node=buttons.get(v),b=el('button','pu94b-step');b.type='button';b.disabled=!node||node.classList.contains('filtered');b.setAttribute('aria-current',v===id?'step':'false');b.append(el('small','',String(i+1).padStart(2,'0')),el('span','',dest.name));b.onclick=()=>{node?.click();$('[data-focus]')?.click()};steps.append(b)});
 }
 function sync(){for(const k of Object.keys(controls))controls[k].setAttribute('aria-pressed',String(settings[k]));root.classList.toggle('pu94b-no-decor',!settings.decor);root.classList.toggle('pu94b-all',settings.all);let globalMode='full';try{globalMode=localStorage.getItem('pu.motion.v093')||'full'}catch{}const off=reduced.matches||document.hidden||map.hidden||$('[data-motion]')?.getAttribute('aria-pressed')==='false'||globalMode!=='full';root.classList.toggle('pu94b-still',off);root.classList.toggle('pu94b-trace',settings.trace&&!off);}
 let scheduled=false;function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;update();sync()})}
 const obs=new MutationObserver(schedule);for(const b of buttons.values())obs.observe(b,{attributes:true,attributeFilter:['aria-pressed','class']});obs.observe(panel,{attributes:true,attributeFilter:['class']});obs.observe(map,{attributes:true,attributeFilter:['hidden']});const motion=$('[data-motion]');if(motion)obs.observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
 reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);window.addEventListener('storage',e=>{if(e.key==='pu.motion.v093')sync()});document.addEventListener('change',e=>{if(e.target?.getAttribute?.('aria-label')==='全站导航动效')queueMicrotask(sync)});
 // Sector metadata in directory, unchanged original filter and click behavior.
 function markDirectory(){if(!dir)return;for(const b of dir.querySelectorAll('.dir-item')){if(b.dataset.pu94b)continue;const img=b.querySelector('img'),n=cfg.nodes.find(n=>n.navIcon&&img?.getAttribute('src')===n.navIcon)||cfg.nodes.find(n=>img?.getAttribute('src')==='/media/galaxy-v02/'+n.art);if(n&&cfg.sectors[n.category]){b.style.setProperty('--sector',cfg.sectors[n.category].color);b.dataset.pu94b='1'}}}
 if(dir)new MutationObserver(markDirectory).observe(dir,{childList:true});markDirectory();update();sync();
}
function boot(){for(const root of document.querySelectorAll('[data-galaxy-v02]')){if(root.dataset.ready)init(root);else{const obs=new MutationObserver(()=>{if(root.dataset.ready){obs.disconnect();queueMicrotask(()=>init(root))}});obs.observe(root,{attributes:true,attributeFilter:['data-ready']})}}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
