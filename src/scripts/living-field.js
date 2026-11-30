import { asteroid, barriers, controls, icon, zones } from '../data/living-universe.js';
import { collectSample, currentCraft, readLiving, visitZone, watchLiving } from './living-state.js';
import { makeImages } from './fleet-runtime.js';

export const directionKeys = {ArrowUp:'up', w:'up', ArrowDown:'down', s:'down', ArrowLeft:'left', a:'left', ArrowRight:'right', d:'right'};
export const directionButtons = ['up','left','down','right'].map((id, index) =>
  '<button class="lu-button" type="button" data-dir="'+id+'" aria-label="'+['向上','向左','向下','向右'][index]+'">'+['↑','←','↓','→'][index]+'</button>').join('');

export function attachDirections(container, canvas, keys, signal, action) {
  canvas.addEventListener('keydown', event => {
    if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) action();
    }
    const key = directionKeys[event.key] ?? directionKeys[event.key.toLowerCase()];
    if (key) { event.preventDefault(); keys.add(key); }
  }, {signal});
  window.addEventListener('keyup', event => {
    keys.delete(directionKeys[event.key] ?? directionKeys[event.key.toLowerCase()]);
  }, {signal});
  canvas.addEventListener('blur', () => keys.clear(), {signal});
  window.addEventListener('blur', () => keys.clear(), {signal});
  for (const button of container.querySelectorAll('[data-dir]')) {
    const key = button.dataset.dir;
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (typeof button.setPointerCapture === 'function') button.setPointerCapture(event.pointerId);
      keys.add(key);
    }, {signal});
    for (const name of ['pointerup','pointercancel','lostpointercapture','blur','keyup']) {
      button.addEventListener(name, () => keys.delete(key), {signal});
    }
    button.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); keys.add(key); }
    }, {signal});
  }
}

export function mountField(body, feedback, signal) {
  body.innerHTML = '<div class="lu-tools"><label>区域 <select data-zone>'+zones.map(zone =>
    '<option value="'+zone.id+'">'+zone.name+'</option>').join('')+'</select></label>'+
    '<button class="lu-button" data-enter type="button">进入区域</button>'+
    '<button class="lu-button" data-leave type="button" disabled>退出区域</button>'+
    '<a href="/observatory/#living-lab">返回科研设施 ↗</a></div>'+
    '<p class="lu-field-info" data-field-info>使用方向键、WASD 或触屏移动。空格扫描，靠近已识别目标后再次交互。</p>'+
    '<canvas class="lu-map" width="640" height="320" tabindex="0" aria-label="深空勘察地图"></canvas>'+
    '<div class="lu-map-controls">'+directionButtons+'<button class="lu-button" data-scan type="button">扫描 / 采集</button></div>';
  const canvas = body.querySelector('canvas');
  const surface = canvas.getContext('2d');
  const keyboard = new Set();
  const pick = body.querySelector('[data-zone]');
  const enter = body.querySelector('[data-enter]');
  const leave = body.querySelector('[data-leave]');
  const info = body.querySelector('[data-field-info]');
  const image = makeImages();
  const W = canvas.width, H = canvas.height;
  let zone = zones[0], zoneIndex = 0, state = readLiving(), craft = currentCraft(state);
  let player = {x:70,y:159}, seen = new Set(), active = false, busy = false;
  let frame = 0, last = 0, scanUntil = 0, facing = 1;

  const img = (path,x,y,w,h) => {
    const sprite = image(path);
    if (sprite) surface.drawImage(sprite, Math.round(x), Math.round(y), w, h);
  };
  function draw(now) {
    const cameraY = Math.round(Math.max(0, Math.min(60, player.y - 150)));
    surface.imageSmoothingEnabled = false;
    surface.fillStyle = zone.tone;
    surface.fillRect(0,0,W,H);
    img(controls+'sky/'+zone.scene+'.webp',0,0,W,H);
    surface.save();
    surface.translate(0,-cameraY);
    surface.globalAlpha = .62;
    const terrain = zone.id === 'ruin' ? '/media/hangar-v02/env/floor.png' :
      asteroid(zone.id === 'ice' ? 'd' : 'a');
    for (let step=0;step<8;step++) img(terrain,step*84,zone.id === 'ruin' ? 332 : 371,84,40);
    surface.globalAlpha = 1;
    for (const [x,y,w,h,art] of barriers[zoneIndex]) {
      surface.fillStyle = zone.tone;
      surface.fillRect(x,y,w,h);
      img(zone.id === 'ruin' ? controls+'iso/'+art+'.png' : asteroid(art),x,y,w,h);
    }
    for (const [id,name,,x,y,art] of zone.landmarks) {
      if (!seen.has(id) && !state.discoveries[id] && Math.hypot(x-player.x,y-player.y)>135) continue;
      surface.globalAlpha = state.discoveries[id] ? .33 : seen.has(id) ? 1 : .45;
      img(icon(art),x-15,y-15,30,30);
      if (seen.has(id)) {
        surface.fillStyle = '#e3fff4';
        surface.font = '12px sans-serif';
        surface.fillText(name,Math.min(x-11,W-110),y-21);
      }
    }
    surface.globalAlpha = 1;
    if (now < scanUntil) {
      surface.strokeStyle = '#a6f0db';
      surface.globalAlpha = .65;
      surface.beginPath();
      const progress = Math.max(0,1-(scanUntil-now)/420);
      surface.arc(player.x,player.y,craft.stats.scanner*progress,0,Math.PI*2);
      surface.stroke();
      surface.globalAlpha = 1;
    }
    surface.translate(Math.round(player.x),Math.round(player.y));
    surface.scale(facing,1);
    const moving = keyboard.size && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    img(zone.id === 'ruin' ? controls+'iso/droid.png' : craft.ship.src,-18,-19+(moving ? Math.floor(now/130)%2 : 0),36,36);
    surface.restore();
  }

  function loop(now) {
    if (!active || document.hidden) return;
    const dt = last ? Math.min(.05,(now-last)/1000) : 0;
    last = now;
    const dx = Number(keyboard.has('right'))-Number(keyboard.has('left'));
    const dy = Number(keyboard.has('down'))-Number(keyboard.has('up'));
    const scale = (zone.id === 'ruin' ? 148 : 80 + craft.stats.speed*.33)*dt/(Math.hypot(dx,dy)||1);
    const allowed = (x,y) => x>=15 && x<=W-15 && y>=15 && y<=365 &&
      barriers[zoneIndex].every(([a,b,w,h]) => x<a-9 || x>a+w+9 || y<b-9 || y>b+h+9);
    if (dx) facing = Math.sign(dx);
    if (allowed(player.x+dx*scale,player.y)) player.x += dx*scale;
    if (allowed(player.x,player.y+dy*scale)) player.y += dy*scale;
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  async function scan() {
    if (!active || busy) return;
    const target = zone.landmarks.filter(([id]) => !state.discoveries[id]).reduce((closest, candidate) =>
      !closest || distance(candidate) < distance(closest) ? candidate : closest, null);
    function distance([,,,x,y]) { return Math.hypot(x-player.x,y-player.y); }
    if (!target || distance(target)>craft.stats.scanner) {
      feedback.textContent = '扫描范围内没有未归档目标。移动探测器继续搜索。';
      scanUntil = performance.now()+420;
      return;
    }
    const [id,name] = target;
    if (!seen.has(id)) {
      seen.add(id);
      scanUntil = performance.now()+420;
      feedback.textContent = '已定位 '+name+'。靠近至 34 米后再次交互。';
      return;
    }
    if (distance(target)>34) {
      feedback.textContent = '请靠近 '+name+' 后采集。距离 '+Math.round(distance(target))+' 米。';
      return;
    }
    busy = true;
    try { feedback.textContent = await collectSample(id,zone.id); }
    catch (error) { feedback.textContent = error.message; }
    finally { busy = false; }
  }
  function stop() {
    active = false; last = 0; keyboard.clear(); cancelAnimationFrame(frame);
    enter.disabled = false; pick.disabled = false; leave.disabled = true;
  }
  enter.onclick = () => {
    zoneIndex = zones.findIndex(candidate => candidate.id === pick.value);
    zone = zones[zoneIndex];
    player = {x:70,y:zone.id==='ruin'?145:154};
    seen = new Set(); active = true; last = 0;
    enter.disabled = true; pick.disabled = true; leave.disabled = false;
    info.textContent = zone.name+' · '+zone.description+'  当前扫描半径 '+craft.stats.scanner+' 米。';
    feedback.textContent = '区域已启动。虚构勘察，请移动后扫描。';
    canvas.focus();
    frame = requestAnimationFrame(loop);
    visitZone(zone.id).catch(error => { feedback.textContent = error.message; });
  };
  leave.onclick = () => { stop(); feedback.textContent = '已退出区域，勘察记录已保留。'; };
  body.querySelector('[data-scan]').onclick = scan;
  attachDirections(body,canvas,keyboard,signal,scan);
  watchLiving(signal, () => {state=readLiving(); craft=currentCraft(state);});
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame); keyboard.clear(); last=0;
    if (active && !document.hidden) frame=requestAnimationFrame(loop);
  }, {signal});
  window.addEventListener('pagehide',stop,{signal});
  draw(0);
}
