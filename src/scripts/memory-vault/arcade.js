export function openArcade({root,assets,showDialog,score,play}) {
  const dialog=root.querySelector('[data-dialog]');
  const wrapper=document.createElement('section');
  wrapper.className='mv2-game';
  wrapper.innerHTML='<p>收集青色碎片，避开陨石。方向键、WASD 或按住方向按钮控制，P 键暂停。</p><p data-game-hud role="status"></p><canvas width="480" height="270" aria-label="星尘打捞行动" tabindex="0"></canvas><div class="mv2-actions" aria-label="方向控制"><button data-direction="left" aria-label="左">←</button><button data-direction="up" aria-label="上">↑</button><button data-direction="down" aria-label="下">↓</button><button data-direction="right" aria-label="右">→</button></div><div class="mv2-actions"><button data-game="pause">开始</button><button data-game="restart">重新开始</button><button data-game="exit">退出</button></div>';
  const hud=wrapper.querySelector('[data-game-hud]');
  const canvas=wrapper.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const images=['scout.png','meteor.png','scene-deep.webp'].map(name=>{const img=new Image();img.src=assets+name;return img;});
  const keys={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'up',w:'up',ArrowDown:'down',s:'down'};
  let held=new Set(), paused=true, stopped=false, running=false, finished=false, remaining=45, points=0, best=score(), elapsed=0, invincible=0, player, fragments, meteors, timestamp, frame;
  const pause=wrapper.querySelector('[data-game=pause]');
  const position=()=>({x:24+Math.random()*432,y:28+Math.random()*215});
  function reset() {
    held.clear();remaining=45;points=0;elapsed=0;invincible=0;finished=false;timestamp=undefined;
    player={x:240,y:135};
    fragments=[{x:277,y:135},position(),position(),position()];
    meteors=[{x:80,y:60,vx:31,vy:26},{x:374,y:210,vx:-34,vy:-21},{x:105,y:220,vx:39,vy:-35},{x:375,y:70,vx:-41,vy:31}];
  }
  function setPause(value) {
    paused=value;timestamp=undefined;held.clear();
    pause.textContent=finished?'已结束':paused?(running?'继续':'开始'):'暂停';
    pause.disabled=finished;
    hud.textContent='碎片 '+points+' · 最高 '+best+' · '+Math.ceil(remaining)+' 秒'+(finished?(points>=12?' · 徽章已解锁':' · 航行结束') : paused && running?' · 暂停':'');
  }
  function sprite(image,x,y,w,h,fallback) {
    if(image.complete && image.naturalWidth)ctx.drawImage(image,x-w/2,y-h/2,w,h);
    else{ctx.fillStyle=fallback;ctx.fillRect(x-w/2,y-h/2,w,h);}
  }
  function draw() {
    ctx.imageSmoothingEnabled=false;
    sprite(images[2],240,135,480,270,'#091b2a');
    ctx.fillStyle='#02132799';ctx.fillRect(0,0,480,270);
    ctx.strokeStyle='#6fccd127';ctx.strokeRect(12,12,456,246);
    for(const target of fragments) {
      ctx.fillStyle='#64fff2';ctx.fillRect(target.x-4,target.y-4,8,8);
      ctx.fillStyle='#bdfdf6';ctx.fillRect(target.x-1,target.y-6,2,12);
    }
    for(const rock of meteors)sprite(images[1],rock.x,rock.y,28,28,'#916a59');
    ctx.globalAlpha=invincible>0 && Math.floor(elapsed*12)%2 ? .36:1;
    sprite(images[0],player.x,player.y,40,30,'#e7aa7f');
    ctx.globalAlpha=1;
  }
  function tick(now) {
    if(stopped)return;
    if(!paused && !finished) {
      const dt=timestamp ? Math.min(.06,(now-timestamp)/1000):0;
      const horizontal=Number(held.has('right'))-Number(held.has('left'));
      const vertical=Number(held.has('down'))-Number(held.has('up'));
      const speed=138*dt/(horizontal&&vertical?Math.SQRT2:1);
      player.x=Math.min(463,Math.max(17,player.x+horizontal*speed));
      player.y=Math.min(253,Math.max(17,player.y+vertical*speed));
      remaining=Math.max(0,remaining-dt);elapsed+=dt;invincible=Math.max(0,invincible-dt);
      for(const item of fragments) if(Math.hypot(player.x-item.x,player.y-item.y)<13) {
        Object.assign(item,position());points++;best=Math.max(best,score(points));play('confirmed');
      }
      for(const item of meteors){
        item.x+=item.vx*dt;item.y+=item.vy*dt;
        if(item.x<17||item.x>463)item.vx*= -1;
        if(item.y<17||item.y>253)item.vy*= -1;
        if(!invincible && Math.hypot(player.x-item.x,player.y-item.y)<20) {
          invincible=1.25;remaining=Math.max(0,remaining-3);play('mechanical');
        }
      }
      const label='碎片 '+points+' · 最高 '+best+' · '+Math.ceil(remaining)+' 秒';
      if(hud.textContent!==label)hud.textContent=label;
      if(remaining===0){finished=true;setPause(true);}
      timestamp=now;
    }
    draw();
    frame=requestAnimationFrame(tick);
  }
  function toggle(){if(finished)return;running=true;setPause(!paused);canvas.focus();}
  const controls=new AbortController();
  const config={signal:controls.signal};
  dialog.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()==='p' && !event.repeat){event.preventDefault();toggle();return;}
    const direction=keys[event.key] || keys[event.key.toLowerCase()];
    if(direction && !paused){event.preventDefault();held.add(direction);}
  },config);
  window.addEventListener('keyup',event=>held.delete(keys[event.key] || keys[event.key.toLowerCase()]),config);
  window.addEventListener('blur',()=>{if(running&&!finished)setPause(true);},config);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!finished)setPause(true);},config);
  wrapper.querySelectorAll('[data-direction]').forEach(control=>{
    control.addEventListener('pointerdown',event=>{if(paused)return;control.setPointerCapture(event.pointerId);held.add(control.dataset.direction);});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])control.addEventListener(type,()=>held.delete(control.dataset.direction));
  });
  pause.addEventListener('click',toggle);
  wrapper.querySelector('[data-game=restart]').addEventListener('click',()=>{reset();running=true;setPause(false);canvas.focus();});
  wrapper.querySelector('[data-game=exit]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{stopped=true;cancelAnimationFrame(frame);controls.abort();held.clear();},{once:true});
  reset();setPause(true);showDialog('星尘打捞行动',wrapper);frame=requestAnimationFrame(tick);
}

