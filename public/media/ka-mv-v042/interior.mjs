// Native same-page components. No iframe, no separate server or installer.
for(const section of document.querySelectorAll('[data-pu42]')){
  const stage=section.querySelector('[data-stage]'),status=section.querySelector('[data-pu42-status]');
  const buttons=[...section.querySelectorAll('[data-room-id]')], allowed=new Map(buttons.map(b=>[b.dataset.roomId,b]));
  const entries=new Map();let epoch=0;
  const base=section.dataset.base||'';
  const links={K01:[['私人藏书阁',base+'/archive/library/'],['全部研究工具','#archive-tools']],K02:[['导入资料、阅读及摘录',base+'/archive/library/']],K03:[['完整文献管理','#reading']],K04:[['资料笔记与摘录',base+'/archive/library/']],K05:[['已有知识关联',base+'/archive/library/#knowledge-links'],['站内知识图谱','#graph']],K06:[['已有研究项目','#projects'],['数据实验台','#charts']],M04:[['影视音乐收藏',base+'/memories/gallery/']],M05:[['记忆胶囊与私人档案',base+'/memories/collection/']],M06:[['导入真实照片、编辑照片墙',base+'/memories/gallery/'],['历史记忆档案',base+'/memories/collection/']]};
  function go(id){if(id==='library'){location.assign(base+'/archive/library/');return}if(id==='gallery'){location.assign(base+'/memories/gallery/');return}if(allowed.has(id))select(id);}
  function actions(id){const nav=section.querySelector('[data-room-actions]');nav.replaceChildren(...(links[id]||[]).map(([text,href])=>{const a=document.createElement('a');a.textContent=text+' ↗';a.href=href;if(href.startsWith('#'))a.addEventListener('click',e=>{const tool=document.querySelector('.v042-archive-tools [data-open="'+href.slice(1)+'"]');if(tool){e.preventDefault();tool.click()}});return a}));}
  async function select(id){const b=allowed.get(id);if(!b)return;const token=++epoch,phase=b.dataset.phase;buttons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));section.querySelector('[data-current-title]').textContent=b.dataset.roomTitle;section.querySelector('[data-current-desc]').textContent=b.dataset.roomDesc;section.querySelector('[data-current-code]').textContent=id+' / INTERIOR';actions(id);status.textContent='正在载入空间…';
    try{let entry=entries.get(phase);if(!entry){const host=document.createElement('div');host.hidden=true;const root=host.attachShadow({mode:'open'});stage.append(host);entry={host,ready:import(new URL(phase+'/mount.mjs',import.meta.url).href).then(m=>m.mount(root,go))};entries.set(phase,entry);}
      const controller=await entry.ready;if(token!==epoch)return;controller.select(id);for(const v of entries.values())v.host.hidden=v!==entry;section.querySelector('[data-fallback]').hidden=true;status.textContent='';
    }catch(err){if(token!==epoch)return;const failed=entries.get(phase);if(failed){failed.host.remove();entries.delete(phase)}status.textContent='空间载入失败：'+String(err.message||err)+'。原有管理入口仍可使用。';const f=section.querySelector('[data-fallback]');for(const v of entries.values())v.host.hidden=true;f.querySelector('img').src=new URL(phase+'/scenes/'+id+'/scene.png',import.meta.url).href;f.hidden=false;}
  }
  buttons.forEach(b=>b.addEventListener('click',()=>select(b.dataset.roomId)));
  const requested=new URLSearchParams(location.search).get('room');select(allowed.has(requested)?requested:buttons[0].dataset.roomId);
}
