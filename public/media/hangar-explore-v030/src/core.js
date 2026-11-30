'use strict';
window.PU=(()=>{
    const $=id=>document.getElementById(id);
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const key='pu.hangar-explore.site.v030';
    const defaults=()=>({version:1,selected:'scout',voyage:{credits:0,xp:0,runs:0,wins:0,best:0,maxWave:0,upgrades:{shield:0,pulse:0,drive:0}},explore:{sector:0,mode:'wide',p:{az:48,r:56,band:68},echo:{},records:[],log:[],marks:[],selected:null},audio:false,reduced:false});
    let data=defaults(),persistent=true;
    try {
        const saved=JSON.parse(localStorage.getItem(key)||'null');
        if(saved?.version===1){
            data={...data,...saved,voyage:{...data.voyage,...saved.voyage,upgrades:{...data.voyage.upgrades,...saved.voyage?.upgrades}},explore:{...data.explore,...saved.explore,p:{...data.explore.p,...saved.explore?.p}}};
            for(const name of ['log','records','marks'])if(!Array.isArray(data.explore[name]))data.explore[name]=[];
            if(!data.explore.echo||typeof data.explore.echo!=='object'||Array.isArray(data.explore.echo))data.explore.echo={};
            if(![0,1].includes(data.explore.sector))data.explore.sector=0;
            for(const [name,max] of [['az',359],['r',100],['band',100]])data.explore.p[name]=clamp(Number(data.explore.p[name])||0,0,max);
            for(const k of ['shield','pulse','drive'])data.voyage.upgrades[k]=clamp(Math.floor(Number(data.voyage.upgrades[k]))||0,0,3);
            for(const k of ['credits','xp','runs','wins'])data.voyage[k]=clamp(Math.floor(Number(data.voyage[k]))||0,0,1e8);
        }
    }catch{persistent=false;}
    SiteBridge.refresh(data);
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const reduce=()=>data.reduced||motion.matches;
    const events=Object.freeze(['ship:selected','ship:upgraded','voyage:settled','science:discovered','research:experiment-completed','explore:record-saved','collection:unlocked']);
    const slot=()=>$('storage-state').textContent=persistent&&SiteBridge.ok?'正式站点 · 本机存档':'存储异常 · 正式记录可能未保存，请检查浏览器存储';
    function save(event,detail){
        SiteBridge.commit(data,event,detail);
        try{localStorage.setItem(key,JSON.stringify({...data,selected:undefined,voyage:undefined}));persistent=true;}catch{persistent=false;}
        slot();
        if(events.includes(event))dispatchEvent(new CustomEvent('prototype:'+event,{detail}));
    }
    const pictures=new Map();
    function image(src){
        if(!pictures.has(src)){
            const im=new Image();
            im.onload=()=>dispatchEvent(new Event('asset-ready'));
            pictures.set(src,im);im.src=src;
        }
        const im=pictures.get(src);
        return im.complete&&im.naturalWidth?im:null;
    }
    function el(tag,text,cls){
        const node=document.createElement(tag);
        if(text!==undefined)node.textContent=text;
        if(cls)node.className=cls;
        return node;
    }
    const button=(text,cb)=>{const node=el('button',text);node.type='button';node.onclick=cb;return node;};
    const pressed=(node,value)=>node.setAttribute('aria-pressed',String(value));
    const link=(text,href,external=false)=>{const node=el('a',text);node.href=href;if(external){node.target='_blank';node.rel='noopener noreferrer';}return node;};
    function modal(title,children){
        $('modal-title').textContent=title;
        $('modal-content').replaceChildren(...children);
        if(!$('modal').open)$('modal').showModal();
    }
    const audioKey='pu.audio.nightShift.v1';
    let currentAudio,lastAudio=0;
    function audioPrefs(){
        try {
            const saved=JSON.parse(localStorage.getItem(audioKey)||'null');
            if(saved&&typeof saved.muted==='boolean')return saved;
        }catch{}
        return {muted:!data.audio,main:55,effects:65};
    }
    function stopAudio(){currentAudio?.pause();}
    function sound(name){
        const settings=audioPrefs(),now=performance.now();
        const volume=clamp(Number(settings.main)||0,0,100)*clamp(Number(settings.effects)||0,0,100)/10000;
        if(settings.muted||!volume||document.hidden||now-lastAudio<120)return;
        lastAudio=now;
        stopAudio();
        currentAudio=new Audio('assets/audio/'+name+'.ogg');
        currentAudio.volume=volume;
        currentAudio.play().catch(()=>{});
    }
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAudio();});
    addEventListener('pagehide',stopAudio);
    function download(name,value){
        const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
        const a=link('',url);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function camera(canvas,{min=.64,max=2.6,point,redraw,enter,changed}){
        const ctx=canvas.getContext('2d'),state={x:0,y:0,z:1};
        let w=0,h=0;
        const update=()=>{changed?.(state);redraw();};
        function resize(){
            const box=canvas.getBoundingClientRect();
            if(!box.width||!box.height)return;
            const d=Math.min(devicePixelRatio||1,2);
            w=box.width;h=box.height;
            canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
            redraw();
        }
        function surface(){
            if(w<1||!canvas.width)return null;
            ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
            ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);
            return {ctx,w,h};
        }
        function move(x,y){state.x=clamp(state.x+x,-w*1.35,w*1.35);state.y=clamp(state.y+y,-h*1.3,h*1.3);update();}
        function zoom(z,x=w/2,y=h/2){
            const next=clamp(z,min,max),ratio=next/state.z;
            state.x=x-w/2-(x-w/2-state.x)*ratio;state.y=y-h/2-(y-h/2-state.y)*ratio;state.z=next;move(0,0);
        }
        function reset(){state.x=state.y=0;state.z=1;update();}
        const pointers=new Map();
        let primary=null,total=0;
        const pos=e=>({x:e.offsetX,y:e.offsetY});
        canvas.addEventListener('pointerdown',e=>{
            if(e.pointerType==='mouse'&&e.button!==0)return;
            pointers.set(e.pointerId,pos(e));canvas.setPointerCapture(e.pointerId);
            if(pointers.size===1){primary=e.pointerId;total=0;}else total=99;
        });
        canvas.addEventListener('pointermove',e=>{
            const last=pointers.get(e.pointerId);if(!last)return;
            const p=pos(e),other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];pointers.set(e.pointerId,p);
            if(other){
                const before=Math.hypot(last.x-other.x,last.y-other.y),after=Math.hypot(p.x-other.x,p.y-other.y);
                if(before>4&&after>4)zoom(state.z*after/before,(p.x+other.x)/2,(p.y+other.y)/2);
                return;
            }
            const dx=p.x-last.x,dy=p.y-last.y;total+=Math.hypot(dx,dy);if(total>4)move(dx,dy);
        });
        const end=(e,click)=>{if(click&&pointers.size===1&&e.pointerId===primary&&total<5)point?.(pos(e));pointers.delete(e.pointerId);};
        canvas.addEventListener('pointerup',e=>end(e,true));canvas.addEventListener('pointercancel',e=>end(e,false));
        canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(state.z*(e.deltaY<0?1.16:.86),e.offsetX,e.offsetY);},{passive:false});
        canvas.addEventListener('keydown',e=>{
            const action={ArrowLeft:()=>move(32,0),ArrowRight:()=>move(-32,0),ArrowUp:()=>move(0,32),ArrowDown:()=>move(0,-32),'+':()=>zoom(state.z*1.2),'=':()=>zoom(state.z*1.2),'-':()=>zoom(state.z*.83),Home:reset,Enter:enter}[e.key];
            if(action){e.preventDefault();action();}
        });
        new ResizeObserver(resize).observe(canvas);
        return {ctx,state,surface,zoom,reset,resize,move,set:(x,y)=>move(x-state.x,y-state.y)};
    }
    function route(){
        const hash=location.hash.slice(1).split('?')[0];
        const name=hash==='explore'?hash:'hangar';
        for(const view of ['hangar','explore'])$(view+'-page').hidden=view!==name;
        document.querySelectorAll('[data-page]').forEach(a=>{if(a.dataset.page===name)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
        dispatchEvent(new CustomEvent('workspace',{detail:name}));
    }
    function prefs(){
        const audio=document.querySelector('[data-sound]'),anim=document.querySelector('[data-motion]');
        const enabled=!audioPrefs().muted;
        pressed(audio,enabled);audio.textContent=enabled?'音效开启':'静音';
        pressed(anim,reduce());anim.textContent=reduce()?'动效已减少':'减少动效';
    }
    document.querySelector('[data-sound]').onclick=()=>{
        const settings=audioPrefs();
        data.audio=settings.muted;
        try{localStorage.setItem(audioKey,JSON.stringify({...settings,muted:!data.audio}));}catch{}
        save();prefs();if(data.audio)sound('button-click');else stopAudio();
    };
    document.querySelector('[data-motion]').onclick=()=>{data.reduced=!data.reduced;save();prefs();dispatchEvent(new Event('motion-change'));};
    motion.onchange=()=>{prefs();dispatchEvent(new Event('motion-change'));};
    document.querySelector('.skip').onclick=e=>{e.preventDefault();$('content').focus();};
    addEventListener('hashchange',route);
    document.addEventListener('DOMContentLoaded',()=>{
        SiteBridge.wire();slot();route();prefs();
    });
    const sync=()=>{SiteBridge.refresh(data);slot();dispatchEvent(new Event('site-progress'));};
    addEventListener('storage',e=>{
        if(SiteBridge.keys.includes(e.key)||e.key===null)sync();
        if(e.key===audioKey||e.key===null){prefs();if(audioPrefs().muted)stopAudio();}
    });
    addEventListener('pageshow',e=>{if(e.persisted){sync();prefs();}});
    return {$,clamp,data,save,el,button,image,modal,pressed,link,sound,download,reduce,camera};
})();
