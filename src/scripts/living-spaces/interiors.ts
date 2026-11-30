import { download, local, openVault } from './store.js';

function preference(key: string, fallback: string) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}

function persist(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* The room remains usable during this visit. */ }
}

async function showRecent(deck: HTMLElement) {
  const panels = Array.from(deck.querySelectorAll<HTMLElement>('[data-local-recent]'));
  if (!panels.length) return;
  const atlas = local('pu.knowledgeAtlas.v020');
  const atlasProjects = Array.isArray(atlas?.projects) ? atlas.projects.filter(project=>
    project && !project.archived && typeof project.title==='string' && project.title.trim()
  ).map(project=>({title:project.title.trim(),kind:'项目',stamp:Number(project.updated)||0,tool:'projects'})) : [];
  const db = await openVault('ka');
  const stored = await db.all('records');
  const records = [...atlasProjects,...stored.filter(row => !row.trash && !row.id.startsWith('article:'))]
    .sort((a,b)=>(b.touched || b.stamp)-(a.touched || a.stamp));
  for (const panel of panels) {
    const kinds = panel.dataset.localRecent==='K04' ? ['笔记','摘录','知识卡'] : ['项目'];
    const choices = records.filter(item => panel.dataset.localRecent==='K01' || kinds.includes(item.kind)).slice(0,3);
    if (!choices.length) continue;
    const title = document.createElement('span');
    title.textContent = '近期私人记录';
    panel.replaceChildren(title);
    for (const item of choices) {
      const link = document.createElement('a');
      const url = new URL(panel.dataset.library!, location.origin);
      if (item.tool) {
        link.href = '#projects';
        link.dataset.tool = item.tool;
      } else {
        url.searchParams.set('record',item.id);
        link.href = url.href;
      }
      link.textContent = item.title;
      panel.append(link);
    }
    panel.hidden = false;
  }
}

export function mountDeck(deck: HTMLElement) {
  const tabs = Array.from(deck.querySelectorAll<HTMLButtonElement>('[data-deck-tab]'));
  const motionKey = 'pu.motion.v093';
  const syncMotion = () => { deck.dataset.still = String(document.hidden || preference(motionKey,'full') !== 'full'); };
  document.addEventListener('change',event=>{
    if (event.target instanceof Element && event.target.closest('.pu93-control')) queueMicrotask(syncMotion);
  });
  document.addEventListener('visibilitychange',syncMotion);
  addEventListener('storage',event=>{ if (event.key===motionKey || event.key===null) syncMotion(); });
  syncMotion();
  function select(room: string | null, save = false) {
    const chosen = tabs.find(btn => btn.dataset.deckTab === room) ?? tabs[0];
    for (const tab of tabs) {
      const active = tab === chosen;
      tab.setAttribute('aria-selected',String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute('aria-controls')!);
      if (panel) panel.hidden = !active;
    }
    if (save) {
      const url = new URL(location.href);
      url.searchParams.set('room',chosen.dataset.deckTab!);
      url.hash = '';
      history.replaceState(history.state,'',url);
    }
    return chosen;
  }
  select(new URLSearchParams(location.search).get('room'));
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click',()=>select(tab.dataset.deckTab!,true));
    tab.addEventListener('keydown',event=>{
      const keys: Record<string,number> = {Home:0,End:tabs.length-1,ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index-1,ArrowDown:index+1};
      if (!(event.key in keys)) return;
      event.preventDefault();
      const next = tabs[(keys[event.key]+tabs.length)%tabs.length];
      select(next.dataset.deckTab!,true).focus();
    });
  }
  deck.addEventListener('click',event=>{
    if (!(event.target instanceof Element) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest<HTMLAnchorElement>('a');
    if (!link) return;
    if (link.dataset.nextRoom) {
      event.preventDefault();
      select(link.dataset.nextRoom,true).focus();
    }
    const tool = link.dataset.tool;
    const existing = tool && document.querySelector<HTMLAnchorElement>(`#archive-tools [data-open="${tool}"]`);
    if (existing) {
      event.preventDefault();
      existing.click();
    }
  });
  const windowChoice = deck.querySelector<HTMLSelectElement>('[data-window-choice]');
  if (windowChoice) {
    const windowKey = 'pu.v042.p2.window';
    const window = deck.querySelector<HTMLElement>('#deck-K02 .deck-window')!;
    const prior = preference(windowKey,'0');
    windowChoice.value = ['0','1','2'].includes(prior) ? prior : '0';
    window.dataset.windowTone = windowChoice.value;
    windowChoice.addEventListener('change',()=>{
      window.dataset.windowTone = windowChoice.value;
      persist(windowKey,windowChoice.value);
    });
  }
  const garden = deck.querySelector<HTMLSelectElement>('[data-green-choice]');
  const preview = deck.querySelector<HTMLImageElement>('[data-green-preview]');
  if (garden && preview) {
    const gardenKey = 'pu.v044.m05.desktop';
    garden.value = preference(gardenKey,'default');
    if (!garden.value) garden.value = 'default';
    const paint = () => {
      preview.hidden = garden.value === 'default';
      if (!preview.hidden) preview.src = garden.dataset.art+'plants/'+garden.value+'.png';
      else preview.removeAttribute('src');
    };
    paint();
    garden.addEventListener('change',()=>{paint();persist(gardenKey,garden.value);});
  }
  const legacyKeys = ['pu.v042.p2.preview','pu.v042.p2.greenhouse','pu.v042.p2.window','pu.v042.p3.local.v1','pu-v042-p5-local-v1','pu-v042-p4-local-v1'];
  const legacy = Object.fromEntries(legacyKeys.map(key=>[key,preference(key,'')]).filter(([,value])=>value));
  if (Object.keys(legacy).length) {
    const recovery = deck.querySelector<HTMLElement>('[data-room-recovery]')!;
    recovery.hidden = false;
    recovery.querySelector('button')?.addEventListener('click',()=>{
      download(new Blob([JSON.stringify({ storage:legacy },null,2)],{type:'application/json'}),'Pixel_Universe_legacy_interiors.json');
    });
  }
  showRecent(deck).catch(()=>{ /* Local records may be unavailable in a restricted browser. */ });
}
