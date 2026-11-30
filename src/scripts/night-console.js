const articlePath = location.pathname.match(/\/archive\/articles\/[\w-]+\/?$/)?.[0];
if(articlePath) {
  try {
    const key='pu.archive.shelf.v1', value=JSON.parse(localStorage.getItem(key)||'{}');
    const old=Array.isArray(value.read)?value.read:[];
    const path=articlePath.replace(/\/?$/,'/');
    if(!old.includes(path))localStorage.setItem(key,JSON.stringify({...value,read:[path,...old].slice(0,500)}));
  }catch{}
}
const root = document.querySelector('[data-night-console]');
if (root) {
  const config = JSON.parse(root.querySelector('[data-night-config]').textContent);
  const destinations = new Map(config.registry.map(p => [p.id,p]));
  const byShip = new Map(config.fleet.map(s=>[s.id,s.name]));
  const key = 'pu.audio.nightShift.v1';
  const settings = {muted:true, main:55, effects:65};
  const number = value => Math.max(0,Math.min(100,Number(value)||0));
  function read(key,fallback) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
  }
  function refresh() {
    const saved = read(key,{});
    for (const kind of ['main','effects']) {
      if (typeof saved[kind] === 'number') settings[kind] = number(saved[kind]);
      root.querySelector('[data-ns-volume="'+kind+'"]').value = settings[kind];
    }
    settings.muted = typeof saved.muted === 'boolean' ? saved.muted : read('pu.hangar-explore.site.v030',{}).audio !== true;
    mute.textContent = settings.muted ? '静音' : '音效已开启';
    mute.setAttribute('aria-pressed',String(settings.muted));
    let ship;
    try { ship = byShip.get(localStorage.getItem('pu.ship.v1')); } catch {}
    root.querySelector('[data-ns-craft]').textContent = ship ? ' · '+ship : '';
  }
  function persist() {
    try { localStorage.setItem(key,JSON.stringify(settings)); }
    catch { output.textContent='浏览器无法保存音效设置，当前页面仍可试听。'; }
  }
  const mute = root.querySelector('[data-ns-mute]');
  const output = root.querySelector('[data-ns-output]');
  const form = root.querySelector('form');
  const path = new URL(root.dataset.nightAudio, location.href).href;
  let audio, last = 0;
  function play() {
    const now = performance.now();
    if (settings.muted || !settings.main || !settings.effects || document.hidden || now-last<120) return;
    last=now;
    audio ??= new Audio(path);
    audio.volume=settings.main*settings.effects/10000;
    audio.currentTime=0;
    audio.play().catch(()=>{});
  }
  mute.onclick=()=>{
    settings.muted=!settings.muted;
    persist();
    mute.setAttribute('aria-pressed',String(settings.muted));
    mute.textContent=settings.muted?'静音':'音效已开启';
    if(settings.muted)audio?.pause();else play();
  };
  for(const input of root.querySelectorAll('[data-ns-volume]')){
    input.oninput=()=>{settings[input.dataset.nsVolume]=number(input.value);persist();};
    input.onchange=play;
  }
  const commands = {map:'galaxy', hangar:'hangar', deck:'fleet-deck', explore:'obs-explore', cabin:'cabin', archive:'archive', log:'obs-research'};
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const cmd = String(new FormData(form).get('command')).trim().toLowerCase().replace(/^\//,'');
    if(cmd==='help'){
      output.textContent = 'help · '+Object.keys(commands).filter(k=>destinations.has(commands[k])).join(' · ')+' · status';
    }else if(cmd==='status'){
      const progress = read('pu.voyage.progress.v2',{});
      const recent = read('pu.navigation.v091',{}).recent;
      const visit = Array.isArray(recent)?destinations.get(recent[0])?.name:null;
      output.textContent='星尘 '+(Number.isFinite(progress.credits)?progress.credits:0)+(visit?' · 最近到访 '+visit:'');
    }else if(Object.hasOwn(commands,cmd)&&destinations.has(commands[cmd])){
      const next=destinations.get(commands[cmd]);play();
      if(!window.PU93?.navigate(next.href,'terminal'))location.assign(next.href);
    }else output.textContent='未知指令，输入 help 查看可用指令。';
  });
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',event=>{if([null,key,'pu.ship.v1'].includes(event.key)){refresh();if(settings.muted)audio?.pause();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio?.pause();});
  window.addEventListener('pagehide',()=>audio?.pause());
  refresh();
}
