(()=>{
 'use strict';
 const root=document.getElementById('pu-stellar');if(!root||root.dataset.mounted)return;root.dataset.mounted='1';
 const $=key=>root.querySelector('[data-stellar-'+key+']');const audio=$('audio');
 const tracks=[{id:'exploration',name:'Exploration Theme',author:'Cleyton Kauffman · CC0',file:'exploration.ogg'}, {id:'graveyard',name:'Space Graveyard',author:'TinyWorlds · CC0',file:'space-graveyard.mp3'}];
 const base=root.dataset.base||'';const path=(root.dataset.path||'/').slice(base.length)||'/';
 const deep=/^\/(observatory|solar-system|hangar|explore)(\/|$)/.test(path);
 const game=/^\/(game|games|unknown-horizons)(\/|$)/.test(path);
 const key='pu.stellar.v010.preferences', resumeKey='pu.stellar.v010.resume';
 function read(store,k){try{return JSON.parse(store.getItem(k)||'null')||{}}catch{return {}}}
 function write(store,k,value){try{store.setItem(k,JSON.stringify(value))}catch{}}
 let stored=read(localStorage,key),saved=read(sessionStorage,resumeKey);
 let prefs={volume:Number.isFinite(stored.volume)?Math.max(0,Math.min(1,stored.volume)):.2,muted:stored.muted===true,auto:stored.auto!==false,paused:stored.paused===true,mode:['scene','fixed','all'].includes(stored.mode)?stored.mode:'scene',track:stored.track};
 let index=prefs.mode==='scene'?(deep?1:0):Math.max(0,tracks.findIndex(t=>t.id===prefs.track));
 let epoch=0,fade=0,blocked=false,other=null,resumeOther=false,starting=false,failed=false;
 const save=()=>{prefs.track=tracks[index].id;write(localStorage,key,prefs)};
 const checkpoint=()=>write(sessionStorage,resumeKey,{track:tracks[index].id,time:Number.isFinite(audio.currentTime)?audio.currentTime:0});
 const status=t=>{$('status').textContent=t;};
 function render(){const track=tracks[index];$('title').textContent=track.name;$('author').textContent=track.author;$('toggle').textContent=audio.paused?'播放':'暂停';$('mini').textContent=failed?'加载失败':other?'音频接管':game?'游戏模式':blocked?'点按开启':audio.paused?'已暂停':'播放中';$('mute').textContent=prefs.muted?'取消静音':'静音';$('mute').setAttribute('aria-pressed',String(prefs.muted));$('volume').value=Math.round(prefs.volume*100);$('percent').textContent=Math.round(prefs.volume*100)+'%';$('mode').value=prefs.mode;$('auto').checked=prefs.auto;root.dataset.playing=String(!audio.paused);}
 function cancelFade(){cancelAnimationFrame(fade);fade=0}
 function fadeTo(target,ms=700){cancelFade();const initial=audio.volume,start=performance.now();const run=t=>{let f=Math.min(1,(t-start)/ms);audio.volume=Math.max(0,Math.min(1,initial+(target-initial)*f));if(f<1)fade=requestAnimationFrame(run)};fade=requestAnimationFrame(run);}
 function select(i,position=0){epoch++;starting=false;cancelFade();audio.pause();index=i;failed=false;blocked=false;const revision=epoch;audio.src=base+'/media/stellar-soundtrack/'+tracks[i].file;audio.loop=prefs.mode!=='all';audio.volume=0;audio.muted=prefs.muted;if(position>0)audio.addEventListener('loadedmetadata',()=>{if(epoch!==revision)return;try{audio.currentTime=Math.min(position,Math.max(0,audio.duration-.2))}catch{}},{once:true});save();render();}
 async function play(user=false){if(game||other||starting)return; if(user){prefs.paused=false;save()}else if(!prefs.auto||prefs.paused)return;
  const revision=epoch;starting=true;failed=false;try{await audio.play();if(revision!==epoch)return;blocked=false;status('');fadeTo(prefs.volume,1300)}catch(e){if(revision!==epoch)return;blocked=e?.name==='NotAllowedError';failed=!blocked;status(blocked?'浏览器限制有声自动播放，点击播放或首次普通操作后开启。':'音频暂时不可用，请尝试下一曲。')}finally{if(revision===epoch){starting=false;render()}}
 }
 function pause(user=true){epoch++;starting=false;cancelFade();checkpoint();audio.pause();if(user){prefs.paused=true;blocked=false;save();status('已暂停，页面切换后仍保持暂停。')}render()}
 function next(){const was=!audio.paused||blocked;select((index+1)%tracks.length);if(prefs.mode==='scene')prefs.mode='fixed';audio.loop=prefs.mode!=='all';save();if(was||!prefs.paused)play(true);else render()}
 $('open').addEventListener('click',()=>{const p=document.getElementById('pu-stellar-panel');p.hidden=!p.hidden;$('open').setAttribute('aria-expanded',String(!p.hidden));});
 $('toggle').addEventListener('click',()=>audio.paused?play(true):pause());$('next').addEventListener('click',next);
 $('mute').addEventListener('click',()=>{prefs.muted=!prefs.muted;audio.muted=prefs.muted;save();render()});
 $('volume').addEventListener('input',()=>{prefs.volume=Number($('volume').value)/100;cancelFade();audio.volume=prefs.volume;save();render()});
 $('auto').addEventListener('change',()=>{prefs.auto=$('auto').checked;if(!prefs.auto){pause(false);status('自动播放已关闭。')}else{prefs.paused=false;play(true)}save();render()});
 $('mode').addEventListener('change',()=>{prefs.mode=$('mode').value;const was=!audio.paused;if(prefs.mode==='scene'&&index!==(deep?1:0)){select(deep?1:0);if(was)play(true)}audio.loop=prefs.mode!=='all';save();render()});
 audio.addEventListener('ended',()=>{if(prefs.mode==='all'){select((index+1)%tracks.length);if(!prefs.paused)play(true)}});
 audio.addEventListener('timeupdate',checkpoint);audio.addEventListener('play',render);audio.addEventListener('pause',render);audio.addEventListener('error',()=>{failed=true;status('音频加载失败，请检查本地资源。');render()});
 // Existing radio player and video take over without changing the user's own pause preference.
 document.addEventListener('play',e=>{const media=e.target;if(!(media instanceof HTMLMediaElement)||media===audio||media.muted||media.volume===0)return;if(!media.matches('video,audio[data-audio],audio[data-music-audio]'))return;resumeOther=resumeOther||!audio.paused;other=media;pause(false);status('其他页面音频正在播放，背景音乐已暂停。');render()},true);
 function released(e){if(e.target!==other)return;other=null;const resume=resumeOther;resumeOther=false;status('');render();if(resume&&!prefs.paused&&prefs.auto)play()}
 document.addEventListener('pause',released,true);document.addEventListener('ended',released,true);
 document.addEventListener('click',e=>{if(!e.isTrusted||root.contains(e.target)||e.target.closest?.('a,button,input,select,textarea,label,summary,video,audio,[role=button]'))return;if(blocked&&prefs.auto&&!prefs.paused&&!other)play()},true);
 document.addEventListener('keydown',e=>{if(e.isTrusted&&blocked&&prefs.auto&&!prefs.paused&&!other&&e.key!=='Tab'&&!e.target.closest?.('input,textarea,select,button,a'))play()},true);
 window.addEventListener('pagehide',()=>{checkpoint();save()});window.addEventListener('pageshow',e=>{if(e.persisted&&prefs.auto&&!prefs.paused&&!other)play()});
 select(index,saved.track===tracks[index].id?Math.max(0,Number(saved.time)||0):0);audio.loop=prefs.mode!=='all';
 if(game){status('游戏使用独立音频，退出后恢复背景音乐。');$('toggle').disabled=true;$('next').disabled=true;render()}else if(prefs.auto&&!prefs.paused)play();else{status('点击播放开启星海声景。');render()}
})();
