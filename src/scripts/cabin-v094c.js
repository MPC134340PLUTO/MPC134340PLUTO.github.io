/* V0.9.4C: window-only animation and optional visit controls. No changes to cabin save schema. */
export function cabinAtmosphere(root,canvas,redraw,canDraw,resolve=p=>p){
 const key='mpc.cabin.atmosphere.v094c', modes=['off','quiet','traffic'];let mode='quiet',tick=0,visible=true,started=false,timer=0;
 try{const v=localStorage.getItem(key);if(modes.includes(v))mode=v}catch{}
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const globalMotion=()=>{try{return window.PU93?.getMode?.()||localStorage.getItem('pu.motion.v093')||'full'}catch{return 'full'}};
 const active=()=>mode!=='off'&&!media.matches&&globalMotion()!=='off'&&root.dataset.mode!=='edit';
 const files=['vehicle-1.png','vehicle-2.png','vehicle-3.png'];
 const ships=files.map(f=>{const im=new Image();im.src=resolve('/media/home-v094a/art/'+f);return im});
 const mk=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt)x.textContent=txt;if(cls)x.className=cls;return x};
 const dock=root.querySelector('.scene-dock'), bar=mk('div',null,'c94-controls');
 const label=mk('label','舷窗动态 / WINDOW');const select=mk('select');select.setAttribute('aria-label','舷窗动态');for(const [v,n] of [['off','静态'],['quiet','远景航行'],['traffic','轨道交通']]){const o=mk('option',n);o.value=v;select.append(o)}select.value=mode;label.append(select);
 const status=mk('span',null,'c94-status');status.setAttribute('role','status'); const snap=mk('button','保存舱室影像','c94-snap');snap.type='button';
 const note=mk('span','艺术窗景 · 不代表实际天体位置','c94-note');bar.append(label,snap,status,note);dock.append(bar);
 function sync(){status.textContent=mode==='off'?'静态视窗':active()?'环境动态已启用':'环境动态暂停';select.value=mode;}
 select.addEventListener('change',()=>{if(!modes.includes(select.value))return;mode=select.value;try{localStorage.setItem(key,mode)}catch{}sync();redraw()});
 snap.addEventListener('click',()=>{try{canvas.toBlob(blob=>{if(!blob){status.textContent='影像尚未就绪';return}const u=URL.createObjectURL(blob),a=mk('a');a.href=u;a.download='OH-02-cabin.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);status.textContent='影像已生成'},'image/png')}catch{status.textContent='浏览器限制影像导出'}});
 const hotspotIcons={'/observatory/':'scan','/cabin/workbench/':'settings','/archive/':'bookmark','/memories/':'camera'};
 for(const a of root.querySelectorAll('.scene-image a[href]')){let p;try{p=new URL(a.href,location.href).pathname}catch{continue}const name=hotspotIcons[p];if(!name)continue;a.classList.add('c94-hot');a.title=a.getAttribute('aria-label')||'';const im=mk('img');im.alt='';im.src=resolve('/media/ui-v092b/icons/'+name+'.png');im.setAttribute('aria-hidden','true');a.prepend(im)}
 const obs=new IntersectionObserver(es=>{visible=es[0]?.isIntersecting??true});obs.observe(dock);
 const observer=new MutationObserver(sync);observer.observe(root,{attributes:true,attributeFilter:['data-mode']});media.addEventListener('change',()=>{sync();redraw()});
 function paint(ctx,bounds){if(!active())return;const [l,t,r,b]=bounds,w=r-l,h=b-t;const count=mode==='traffic'?3:1;ctx.save();ctx.beginPath();ctx.rect(l,t,w,h);ctx.clip();ctx.imageSmoothingEnabled=false;
 for(let i=0;i<count;i++){const im=ships[i];if(!im.complete||!im.naturalWidth)continue;const fw=Math.floor(im.naturalWidth/3), fh=im.naturalHeight, dw=[32,27,40][i],dh=Math.max(1,Math.round(dw*fh/fw));const phase=(tick*(.9+i*.25)+i*113)%(w+dw*2),x=l-dw+phase,y=t+[.24,.61,.39][i]*h;ctx.globalAlpha=[.78,.62,.68][i];const frame=Math.floor(tick/2+i)%3;ctx.drawImage(im,fw*frame,0,fw,fh,Math.round(x),Math.round(y),dw,dh)}ctx.restore();}
 function start(){if(started)return;started=true;sync();timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);obs.disconnect();observer.disconnect();return}if(document.hidden||!visible||root.querySelector('dialog[open]')||!active()||!canDraw())return;tick+=globalMotion()==='lite'?1:2;redraw()},160)}
 return {paint,start};
}
