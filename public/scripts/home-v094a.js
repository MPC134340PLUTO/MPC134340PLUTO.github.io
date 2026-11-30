(()=>{'use strict';
const root=document.getElementById('mpc-home');if(!root||root.dataset.pu94)return;
const $=id=>document.getElementById('mpc-home-'+id), scene=$('scene'),data=$('data'),route=$('route'),content=$('content'),dock=$('dockPanel');if(!scene||!data||!route||!content||!dock)return;
let config;try{config=JSON.parse(data.textContent)}catch{return}if(!Array.isArray(config.scenes)||!Array.isArray(config.destinations))return;
const profiles={
  "deep": {
    "label": "深空远航",
    "routes": [
      "galaxy",
      "observatory",
      "archive"
    ],
    "ships": [
      [
        "vehicle-1.png",
        151,
        61,
        3
      ],
      [
        "fighter-a.png",
        34,
        37,
        3
      ]
    ],
    "rocks": [
      "rock-big-a.png",
      "rock-med-a.png",
      "rock-small-a.png"
    ],
    "decor": [
      "star.png",
      "rotary.png"
    ]
  },
  "violet": {
    "label": "紫雾航线",
    "routes": [
      "galaxy",
      "memories",
      "radio"
    ],
    "ships": [
      [
        "vehicle-2.png",
        160,
        103,
        3
      ],
      [
        "fighter-b.png",
        36,
        33,
        3
      ]
    ],
    "rocks": [
      "rock-big-b.png",
      "rock-med-b.png",
      "rock-small-b.png"
    ],
    "decor": [
      "star2.png",
      "rotary2.png"
    ]
  },
  "crimson": {
    "label": "赤色星域",
    "routes": [
      "solar",
      "observatory",
      "archive"
    ],
    "ships": [
      [
        "vehicle-3.png",
        328,
        147,
        3
      ],
      [
        "fighter-c.png",
        36,
        46,
        3
      ]
    ],
    "rocks": [
      "rock-big-c.png",
      "rock-med-c.png",
      "rock-small-c.png"
    ],
    "decor": [
      "blackhole.png",
      "star.png"
    ]
  },
  "orbit": {
    "label": "近地轨道",
    "routes": [
      "solar",
      "cabin",
      "workbench"
    ],
    "ships": [
      [
        "fighter-a.png",
        34,
        37,
        3
      ],
      [
        "vehicle-1.png",
        151,
        61,
        3
      ]
    ],
    "rocks": [
      "rock-med-a.png",
      "rock-small-a.png",
      "rock-big-a.png"
    ],
    "decor": [
      "planet.png",
      "star2.png"
    ]
  },
  "frontier": {
    "label": "边境巡航",
    "routes": [
      "hangar",
      "voyage",
      "radio"
    ],
    "ships": [
      [
        "fighter-b.png",
        36,
        33,
        3
      ],
      [
        "vehicle-2.png",
        160,
        103,
        3
      ]
    ],
    "rocks": [
      "rock-med-b.png",
      "rock-small-b.png",
      "rock-big-b.png"
    ],
    "decor": [
      "rotary.png",
      "rotary2.png"
    ]
  },
  "last": {
    "label": "星海尽头",
    "routes": [
      "memories",
      "collection",
      "friends"
    ],
    "ships": [
      [
        "fighter-c.png",
        36,
        46,
        3
      ],
      [
        "fighter-d.png",
        34,
        42,
        3
      ]
    ],
    "rocks": [
      "rock-med-c.png",
      "rock-small-c.png",
      "rock-big-c.png"
    ],
    "decor": [
      "star.png",
      "star2.png"
    ]
  }
}, base='/media/home-v094a/art/',key='pu.home.v094a.layers';let enabled=true;try{enabled=localStorage.getItem(key)!=='off'}catch{};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');let activeId='',layer=null,onscreen=true,raf=0;
const E=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};const img=(src,cls)=>{let e=E('img',cls);e.src=src;e.alt='';e.draggable=false;return e};
root.dataset.pu94='ready';root.classList.add('pu94-home');
const button=E('button','pu94-env');button.type='button';const icon=img('/media/ui-v092b/icons/signal.png');const bt=E('span');button.append(icon,bt);dock.append(button);
const rail=E('section','pu94-nearby');rail.setAttribute('aria-label','当前场景关联航线');const title=E('div','pu94-near-title'),titleImg=img('/media/ui-v091/nav-galaxy.png'),tc=E('div'),label=E('strong'),code=E('small','','NEARBY / 航线推荐');code.textContent='NEARBY / 航线推荐';tc.append(label,code);title.append(titleImg,tc);const links=E('nav','pu94-near-links');links.setAttribute('aria-label','关联目的地');rail.append(title,links);content.prepend(rail);
function state(){try{return JSON.parse(localStorage.getItem('mpc.home.v03')||'{}')||{}}catch{return {}}}
function selection(){const el=route.querySelector('[data-scene][aria-current="true"]');const id=el?.dataset.scene||state().scene||config.scenes[0]?.id;return profiles[id]?id:Object.keys(profiles)[0]}
function updateState(){button.setAttribute('aria-pressed',String(enabled));bt.textContent=enabled?'环境图层：开':'环境图层：关';if(!layer)return;layer.hidden=!enabled;const old=state();const mode=reduced.matches||root.classList.contains('motion-off')||old.motion===false?'off':window.PU93?.getMode?.()||'full';layer.dataset.motion=mode;layer.dataset.paused=String(document.hidden||!onscreen||Boolean(document.querySelector('dialog[open]')));layer.dataset.ships=old.ships===false?'off':'on'}
function renderRail(id){const p=profiles[id], s=config.scenes.find(x=>x.id===id);label.textContent=(s?.cn||p.label)+' · 关联航线';links.replaceChildren();for(const destId of p.routes){const d=config.destinations.find(x=>x.id===destId);if(!d||!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(d.href))continue;const a=E('a','dest');a.href=d.href;a.dataset.id=d.id;const t=E('span');t.append(E('strong','',d.cn),E('small','',d.en));a.append(img(d.navIcon||'/media/ui-v091/nav-galaxy.png'),t,E('span','pu94-arrow','»'));links.append(a)}}
function build(id){const p=profiles[id];layer=E('div','pu94-layer');layer.dataset.scene=id;layer.setAttribute('aria-hidden','true');layer.append(E('div','pu94-dust'));const xy=(e,x,y)=>{e.style.left=x+'%';e.style.top=y+'%';return e};
 // Sparse peripheral objects. Existing foreground ships/hotspots keep their original z-index and collision logic.
 p.decor.forEach((f,i)=>{let e=img(base+f,'pu94-orb');xy(e,i?96:68,i?14:11);if(f==='planet.png'){e.style.width='clamp(38px,8vw,140px)';e.style.opacity='.4'}layer.append(e)});
 p.rocks.forEach((f,i)=>{const e=xy(img(base+f,'pu94-rock'),[78,94,59][i],[70,58,82][i]);e.style.animationDelay=(-i*3)+'s';layer.append(e)});
 p.ships.forEach(([f,w,h,n],i)=>{const e=xy(E('div','pu94-sprite'),i?95:63,i?77:22);e.style.width=i?'clamp(22px,3.7vw,62px)':'clamp(30px,5vw,86px)';e.style.aspectRatio=w+'/'+h;e.style.backgroundImage=`url("${base+f}")`;e.style.animationDelay=(-i*.18)+'s';layer.append(e)});
 scene.append(layer);updateState()}
function sync(){raf=0;const id=selection();if(activeId!==id){activeId=id;renderRail(id);layer?.remove();layer=null}if(!layer||layer.parentNode!==scene)build(id);updateState()}
function schedule(){if(!raf)raf=requestAnimationFrame(sync)}
button.onclick=()=>{enabled=!enabled;try{localStorage.setItem(key,enabled?'on':'off')}catch{}updateState()};
const mo=new MutationObserver(schedule);mo.observe(scene,{childList:true});mo.observe(route,{subtree:true,attributes:true,attributeFilter:['aria-current'],childList:true});mo.observe(root,{attributes:true,attributeFilter:['class']});
const dialogs=new MutationObserver(updateState);document.querySelectorAll('dialog').forEach(d=>dialogs.observe(d,{attributes:true,attributeFilter:['open']}));
let io;if('IntersectionObserver'in window){io=new IntersectionObserver(e=>{onscreen=e[0].isIntersecting;updateState()});io.observe(root.querySelector('.hero')||scene)}
const wake=()=>schedule();document.addEventListener('visibilitychange',wake);reduced.addEventListener('change',wake);document.addEventListener('change',wake);document.addEventListener('click',wake);window.addEventListener('storage',e=>{if(e.key===key){enabled=e.newValue!=='off'}schedule()});window.addEventListener('pageshow',wake);
// Native links, home commands, existing data, and original scene animation stay unchanged.
schedule();
})();
/* PU HOME V025 — one text introduction per existing visual scene. */
(()=>{'use strict';
const root=document.getElementById('mpc-home');
const actions=root?.querySelector('.copy .actions'), route=document.getElementById('mpc-home-route'), data=document.getElementById('mpc-home-data');
if(!actions||!route||!data||root.querySelector('.pu24-bulletin'))return;
let config;try{config=JSON.parse(data.textContent)}catch{return}
if(!Array.isArray(config.scenes)||!Array.isArray(config.destinations))return;
const introductions={
 deep:{id:'galaxy',text:'以星系图谱为远航起点，在星域地图中了解各个空间的位置、航线与功能。选择感兴趣的目的地即可直接进入观测站、知识档案、个人舱等区域，适合首次访问时了解整个像素宇宙。'},
 violet:{id:'radio',text:'宇宙电台是星际旅途中的通信与交流空间。这里可以浏览公开广播、按频道查找讯息、收藏喜欢的留言，也可以发出自己的文字广播，与其他访问者分享旅途见闻。'},
 crimson:{id:'observatory',text:'深空观测站汇集空间站、真实天图、科学实验室与科研档案。既可以浏览天文资料、了解观测对象，也可以进入模拟探测与开放式深空探索工作区，体验不同的科研与探索任务。'},
 orbit:{id:'solar',text:'沿着太阳系轨道了解行星与其他天体，浏览它们的尺度、运动特征及相关天文知识。可通过现有天体观测入口继续深入探索，在星环之间感受真实宇宙的空间尺度。'},
 frontier:{id:'hangar',text:'星际机库是舰船停泊、整备与远航的出发地。可以查看舰船和不同甲板空间，进入航行训练体验飞船操控，并通过开放式探索入口继续驶向未知边境。'},
 last:{id:'memories',text:'记忆星球收藏个人生活与文化兴趣，包含影音收藏室、私人记忆温室及星海影廊。在这里浏览摄影、音乐、影视和其他记忆内容，感受探索旅途之外更私人、更宁静的一面。'}
};
const el=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
const box=el('section','pu24-bulletin');box.setAttribute('aria-label','当前星域的区域介绍');
const link=el('a','pu24-bulletin-link dest'),body=el('span','pu24-bulletin-copy'),title=el('strong'),desc=el('span');body.append(title,desc);link.append(body);box.append(link);actions.after(box);
function safe(d){try{const u=new URL(d.href,location.href);return u.origin===location.origin&&/^https?:$/.test(u.protocol)&&typeof d.cn==='string'}catch{return false}}
let shown='';
function sync(){
 const selected=route.querySelector('[data-scene][aria-current="true"]');
 // The existing carousel is the sole source of truth. Do not start a separate timer.
 let id=selected?.dataset.scene;
 if(!id){try{id=JSON.parse(localStorage.getItem('mpc.home.v03')||'{}')?.scene}catch{}}
 if(!config.scenes.some(s=>s.id===id))id=config.scenes[0]?.id;
 const info=introductions[id],dest=config.destinations.find(d=>d.id===info?.id);
 if(!info||!dest||!safe(dest)){box.hidden=true;shown='';return}
 if(shown===id)return;
 shown=id;box.hidden=false;box.dataset.scene=id;
 title.textContent=dest.cn;desc.textContent=info.text;link.href=dest.href;link.dataset.id=dest.id;link.setAttribute('aria-label','进入'+dest.cn);
}
const style=el('style');style.textContent=`#mpc-home .pu24-bulletin{pointer-events:auto;max-width:570px;margin:18px 0 0;padding:0;border:0!important;background:none!important;box-shadow:none!important;min-width:0;color:#e5f3ff;text-shadow:0 1px 3px #050916,0 0 7px #050916}#mpc-home .pu24-bulletin[hidden]{display:none!important}#mpc-home .pu24-bulletin-link{display:block;padding:0;min-width:0;color:inherit;text-decoration:none;background:none!important;border:0!important;box-shadow:none!important;clip-path:none!important}#mpc-home .pu24-bulletin-copy{display:grid;gap:6px;min-width:0}#mpc-home .pu24-bulletin-copy strong{font-size:16px;line-height:1.4;color:#edf6ff}#mpc-home .pu24-bulletin-link:hover strong{text-decoration:underline;text-underline-offset:4px;color:var(--accent,#a8d7ee)}#mpc-home .pu24-bulletin-link:focus-visible{outline:2px solid var(--accent,#a8d7ee);outline-offset:4px}#mpc-home .pu24-bulletin-copy>span{font-size:13px;line-height:1.75;color:#d9e6f0;overflow-wrap:anywhere}#mpc-home:not(.immersive):not(.imm) .hero:has(.pu24-bulletin){height:auto;min-height:max(690px,calc(100svh - 64px));max-height:none}#mpc-home.immersive .pu24-bulletin,#mpc-home.imm .pu24-bulletin{display:none}@media(max-width:800px){#mpc-home .pu24-bulletin{max-width:100%;margin-top:14px}#mpc-home:not(.immersive):not(.imm) .hero:has(.pu24-bulletin){min-height:790px}}`;document.head.append(style);
const observer=new MutationObserver(sync);observer.observe(route,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current']});window.addEventListener('pageshow',sync);sync();
})();

/* UNKNOWN HORIZONS main entry: no additional carousel timer. */
(()=>{
 const root=document.getElementById('mpc-home'), actions=root?.querySelector('.copy .actions');
 if(!actions||actions.querySelector('[data-id="unknown-horizons"]'))return;
 const a=document.createElement('a');a.className='secondary dest';a.dataset.id='unknown-horizons';a.href='/unknown-horizons/';
 const im=document.createElement('img');im.src='/media/unknown-horizons-entry/icon.png';im.alt='';im.className='nav-icon';im.width=24;im.height=24;
 const label=document.createElement('span');label.textContent='星海回响';const arrow=document.createElement('span');arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');a.append(im,label,arrow);actions.append(a);
 const style=document.createElement('style');style.textContent='#mpc-home .copy .actions{flex-wrap:wrap}#mpc-home .copy .actions [data-id="unknown-horizons"] .nav-icon{width:24px;height:24px;image-rendering:pixelated;object-fit:contain}';document.head.append(style);
})();
