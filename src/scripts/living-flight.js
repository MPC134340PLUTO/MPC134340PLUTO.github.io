import * as progress from '../data/voyageProgress';
import { asteroid, controls, icon } from '../data/living-universe.js';
import { currentCraft, finishTraining, readLiving } from './living-state.js';
import { clamp, makeImages, paintFor, sprite, missionRecords, recordMission } from './fleet-runtime.js';
import { attachDirections, directionButtons } from './living-field.js';

const modes = {
  crossing:['陨石带穿越', '上下换道穿过八组陨石。空格可消耗能源启动脉冲。', 32],
  landing:['空间站对接', '方向键控制速度和进场方向。到达绿色泊位后松开方向键减速，按空格确认。', 45],
  gunnery:['太空射击', '移动并用方向键调整机首，空格向前发射。击中六架虚构训练机。', 55],
  tracking:['深空信号追踪', '搜索三个信号。雷达进入近场后，按空格沿顺序锁定。', 45],
};
const route = [[254,110],[462,245],[572,102]];

export function mountFlight(body, feedback, signal) {
  body.innerHTML = '<div class="lu-tools"><label>训练模式 <select data-program>'+Object.entries(modes).map(([id,[label]]) =>
    '<option value="'+id+'">'+label+'</option>').join('')+'</select></label><button class="lu-button" data-start-flight>开始</button>'+
    '<button class="lu-button" data-pause-flight disabled>暂停</button><button class="lu-button" data-leave-flight disabled>退出</button>'+
    '<span class="lu-lcd" data-telemetry></span></div><p data-flight-help></p>'+
    '<canvas class="lu-map" width="640" height="320" tabindex="0" aria-label="太空飞行模拟器"></canvas>'+
    '<div class="lu-map-controls">'+directionButtons+'<button class="lu-button" data-action>执行 · Space</button></div><p data-flight-record></p>';
  const canvas = body.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const get = makeImages();
  const keys = new Set();
  const select = body.querySelector('[data-program]');
  const start = body.querySelector('[data-start-flight]');
  const pause = body.querySelector('[data-pause-flight]');
  const leave = body.querySelector('[data-leave-flight]');
  const telemetry = body.querySelector('[data-telemetry]');
  let active = false, paused = false, settling = false, raf = 0, last = 0;
  let craft = currentCraft(), run;
  const W=640, H=320;

  function reset() {
    craft = currentCraft(readLiving());
    const mode = select.value;
    run = { mode, time:0, x:86, y:160, vx:0, vy:0, angle:Math.PI/2, shield:craft.stats.shield,
      cell:craft.stats.cell, cooldown:0, hit:0, score:0, targets:[], shots:[], goal:0 };
    if (mode === 'crossing') {
      for (let group=0;group<8;group++) {
        const gap = group%3 === 0 ? 2 : group%3 === 1 ? 1 : 3;
        for (let lane=0;lane<5;lane++) if (lane!==gap) {
          run.targets.push({x:680+group*420+(lane%2)*25,y:35+lane*62,lane,group,variant:'abcd'[(group+lane)%4]});
        }
      }
    }
    if (mode === 'gunnery') {
      for (let index=0;index<6;index++) run.targets.push({x:500+(index%2)*56,y:44+index*46,phase:index,variant:'scout'});
    }
    body.querySelector('[data-flight-help]').textContent=modes[mode][1];
    const records = missionRecords();
    body.querySelector('[data-flight-record]').textContent = Object.entries(modes).map(([id,[label]]) =>
      label+' '+records[id].wins+'/'+records[id].runs+' · 最高 '+records[id].best).join('　');
    draw();
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle='#091824'; ctx.fillRect(0,0,W,H);
    const backdrop=get(controls+'sky/'+(run.mode==='crossing'?'nebula-purple':'starfield')+'.webp');
    if(backdrop) ctx.drawImage(backdrop,0,0,W,H);
    function image(path,x,y,size) { const img=get(path); if(img)ctx.drawImage(img,x-size/2,y-size/2,size,size); }
    if (run.mode==='landing') {
      const station=get(controls+'iso/gate.png');
      if(station)ctx.drawImage(station,503,87,137,139);
      ctx.strokeStyle='#9ef2b7'; ctx.setLineDash([5,4]); ctx.strokeRect(516,137,55,46); ctx.setLineDash([]);
      ctx.fillStyle='#d9ffe9'; ctx.font='14px sans-serif'; ctx.fillText('泊位 · 向右进场',469,124);
    }
    if (run.mode==='tracking') {
      const [x,y] = route[Math.min(run.goal,2)];
      const distance = Math.round(Math.hypot(x-run.x,y-run.y));
      ctx.fillStyle='#cefcee'; ctx.font='14px monospace'; ctx.fillText('SIGNAL '+(run.goal+1)+' / 3 · '+distance+' m',18,28);
      if (distance<craft.stats.scanner*2.5) image(icon('satellite'),x,y,32);
      ctx.strokeStyle='#77e0c988'; ctx.beginPath(); ctx.arc(run.x,run.y,craft.stats.scanner,0,2*Math.PI); ctx.stroke();
    }
    for(const target of run.targets) {
      if (run.mode==='crossing') image(asteroid(target.variant),target.x,target.y,54);
      else image('/media/living-universe/drill-escort.png',target.x,target.y,40);
    }
    ctx.fillStyle='#ffd382';
    for(const shot of run.shots) ctx.fillRect(shot.x-2,shot.y-2,5,5);
    sprite(ctx,get,craft.ship,run.x,run.y,38,run.time,{
      angle:run.angle, engine:active&&!paused, shield:run.hit>0, paint:paintFor(craft.ship.id),
      fx:!matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    telemetry.textContent = Math.ceil(modes[run.mode][2]-run.time)+'s  ·  护盾 '+run.shield+'  ·  能量 '+Math.floor(run.cell)+'%  ·  得分 '+run.score;
  }

  function controlsForRun() {
    start.disabled=active||settling; select.disabled=active||settling; pause.disabled=!active; leave.disabled=!active;
    pause.textContent=paused?'继续':'暂停';
  }

  async function end(won, message) {
    if(!active) return;
    active=false; paused=false; settling=true; cancelAnimationFrame(raf); keys.clear(); controlsForRun();
    try {
      const settle = () => {
        const saved=progress.loadProgress();
        const reward=progress.recordRun(saved,run.score,1,won);
        if (!progress.saveProgress(saved)) throw Error('航行经验无法保存。');
        if (!recordMission(run.mode,run.score,won)) throw Error('航训历史无法保存。');
        return reward;
      };
      const reward = navigator.locks ? await navigator.locks.request('pu.voyage.progress.v2',settle) : settle();
      await finishTraining(craft.ship.id,run.mode,won);
      feedback.textContent=message+' · 星尘 +'+reward.credits+' · 经验 +'+reward.xp;
    } catch (error) { feedback.textContent=error.message; }
    finally { settling=false; reset(); controlsForRun(); }
  }

  function action() {
    if (!active || paused || run.cooldown>0) return;
    if (run.mode==='landing') {
      const inBay=run.x>515&&run.x<572&&Math.abs(run.y-160)<23;
      if (inBay&&Math.hypot(run.vx,run.vy)<28&&Math.abs(run.angle-Math.PI/2)<.27) {
        run.score=200+Math.floor((45-run.time)*3);
        void end(true,'空间站对接成功');
      } else feedback.textContent='对接要求：进入泊位，机首朝右，速度低于 28。当前速度 '+Math.round(Math.hypot(run.vx,run.vy))+'。';
      return;
    }
    if(run.cell<11) { feedback.textContent='能量不足，等待反应堆充能。'; return; }
    run.cell-=11; run.cooldown=.32;
    if(run.mode==='crossing') {
      run.targets=run.targets.filter(target=>Math.hypot(target.x-run.x,target.y-run.y)>craft.stats.pulseRadius);
    } else if(run.mode==='gunnery') {
      run.shots.push({x:run.x,y:run.y,vx:Math.sin(run.angle)*420,vy:-Math.cos(run.angle)*420});
    } else {
      const [x,y]=route[run.goal];
      if(Math.hypot(x-run.x,y-run.y)<=craft.stats.scanner) {
        run.goal++; run.score+=75;
        feedback.textContent='信号 '+run.goal+' 已锁定。';
        if(run.goal===route.length)void end(true,'完成三个信号定位');
      } else feedback.textContent='信号太远，继续沿雷达指示搜索。';
    }
  }

  function update(now) {
    if(!active||paused) return;
    const dt=Math.min(.06,(now-last)/1000);
    last=now; run.time+=dt; run.cooldown=Math.max(0,run.cooldown-dt); run.hit=Math.max(0,run.hit-dt);
    run.cell=Math.min(100,run.cell+craft.stats.recovery*dt);
    const dx=Number(keys.has('right'))-Number(keys.has('left'));
    const dy=Number(keys.has('down'))-Number(keys.has('up'));
    const power=craft.stats.speed*.76/Math.max(1,Math.hypot(dx,dy));
    if(dx||dy) run.angle=Math.atan2(dy,dx)+Math.PI/2;
    const ease=Math.min(1,dt*(run.mode==='landing' ? 3 : 12));
    run.vx+=(dx*power-run.vx)*ease; run.vy+=(dy*power-run.vy)*ease;
    run.x=clamp(run.x+run.vx*dt,18,W-18); run.y=clamp(run.y+run.vy*dt,18,H-18);
    if(run.mode==='crossing') {
      for (const rock of run.targets) {
        rock.x-=dt*(142+craft.stats.speed*.17);
        if(run.hit===0&&Math.hypot(rock.x-run.x,rock.y-run.y)<32) { run.shield--; run.hit=1; }
      }
      run.score=Math.floor(run.time*9)+(craft.stats.shield-run.shield===0?35:0);
      if(run.time>=24) { void end(true,'穿越陨石带成功'); return; }
    }
    if(run.mode==='gunnery') {
      for(const target of run.targets) {
        target.y+=Math.sin(run.time*1.8+target.phase)*dt*29;
        target.x-=dt*3;
        if(run.hit===0&&Math.hypot(target.x-run.x,target.y-run.y)<28) { run.shield--; run.hit=1; }
      }
      for(const shot of run.shots) {
        shot.x+=shot.vx*dt; shot.y+=shot.vy*dt;
        const hit=run.targets.find(target=>!target.defeated&&Math.hypot(shot.x-target.x,shot.y-target.y)<22);
        if(hit){hit.defeated=true;shot.spent=true;run.score+=40;}
      }
      run.targets=run.targets.filter(target=>!target.defeated);
      run.shots=run.shots.filter(shot=>!shot.spent&&shot.x>=0&&shot.x<=W&&shot.y>=0&&shot.y<=H);
      if(!run.targets.length) { void end(true,'射击训练成功'); return; }
    }
    if(run.shield<=0 || run.time>=modes[run.mode][2]) { void end(false,'训练未完成'); return; }
    draw(); raf=requestAnimationFrame(update);
  }

  function togglePause() {
    if(!active) return;
    paused=!paused; keys.clear(); cancelAnimationFrame(raf); controlsForRun();
    if(!paused){last=performance.now(); raf=requestAnimationFrame(update); canvas.focus();}
  }
  select.onchange=reset;
  start.onclick=()=>{if(active||settling)return;reset();active=true;paused=false;controlsForRun();canvas.focus();last=performance.now();raf=requestAnimationFrame(update);feedback.textContent='训练开始。';};
  pause.onclick=togglePause;
  leave.onclick=()=>{active=false;paused=false;cancelAnimationFrame(raf);keys.clear();reset();controlsForRun();feedback.textContent='已退出，未计入航训成绩。';};
  body.querySelector('[data-action]').onclick=action;
  attachDirections(body,canvas,keys,signal,action);
  document.addEventListener('visibilitychange',()=>{if (document.hidden&&active&&!paused) togglePause();},{signal});
  window.addEventListener('pagehide',()=>{if(active)leave.click();},{signal});
  reset();
  window.setTimeout(()=>{if(!active)draw();},450);
}
