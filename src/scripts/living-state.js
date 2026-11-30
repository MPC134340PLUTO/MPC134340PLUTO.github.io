import { fleet } from '../data/fleet';
import { loadProgress, levelOf } from '../data/voyageProgress';
import { selected, unlocked } from './fleet-runtime.js';
import { capabilities, items, medals, modules, samples, tasks, zones } from '../data/living-universe.js';

export const storageKey = 'pu.livingUniverse.v1';
const shipIds = new Set(fleet.map(ship => ship.id));
const counters = new Set(medals.map(([, event]) => event).concat(['repair','charge','damage','data','training']));
const dictionary = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const bound = (value, max = 999) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
const timestamp = value => bound(value, 8640000000000000);
const validKeys = (object, keys, convert) => Object.fromEntries([...keys].filter(id =>
  Object.hasOwn(dictionary(object), id)).map(id => [id, convert(object[id], id)]));
const collection = new Set(items.filter(item => item.kind === 'collection').map(item => item.id));
export const exhibitSlots = {desk:'桌面', cabinet:'展柜', wall:'墙面'};

export function normalize(raw) {
  const record = dictionary(raw);
  const legacy = record.schema === 1 ? record : {};
  return {
    schema: 1,
    fittings: validKeys(legacy.fittings, shipIds, value => Object.fromEntries(modules.filter(
      item => dictionary(value)[item.slot] === item.id).map(item => [item.slot, item.id]))),
    service: validKeys(legacy.service, shipIds, value => ({
      hull: bound(dictionary(value).hull ?? 100, 100), cell: bound(dictionary(value).cell ?? 100, 100),
    })),
    items: validKeys(legacy.items, items.map(item => item.id), (value, id) => bound(value, id === 'energy-pack' ? 99 : 1)),
    discoveries: validKeys(legacy.discoveries, samples.map(sample => sample.id), timestamp),
    analyses: validKeys(legacy.analyses, samples.filter(sample => sample.kind === 'sample').map(sample => sample.id), timestamp),
    visited: validKeys(legacy.visited, zones.map(zone => zone.id), timestamp),
    tasks: validKeys(legacy.tasks, tasks.map(([id]) => id), value => value === 'claimed' ? 'claimed' : 'accepted'),
    counts: validKeys(legacy.counts, counters, value => bound(value, 100000)),
    earned: validKeys(legacy.earned, medals.map((_, id) => String(id)), timestamp),
    exhibition: validKeys(legacy.exhibition, Object.keys(exhibitSlots), value => collection.has(value) ? value : ''),
    shown: validKeys(legacy.shown, collection, timestamp),
    activity: Array.isArray(legacy.activity) ? legacy.activity.slice(0, 40).filter(entry =>
      entry && typeof entry.label === 'string' && timestamp(entry.at)).map(({label,at}) => ({label:label.slice(0,100), at:timestamp(at)})) : [],
  };
}

export function readLiving() {
  try { return normalize(JSON.parse(localStorage.getItem(storageKey) ?? 'null')); }
  catch { return normalize(null); }
}

export function currentCraft(state = readLiving()) {
  const progress = loadProgress();
  const ship = selected(fleet, progress, {levelOf});
  return {ship, progress, stats: capabilities(ship, progress, state)};
}

export function available(module, ship, progress) {
  return unlocked(ship, progress, {levelOf}) && levelOf(progress) >= module.level;
}

export function objective(state, name) {
  if (name === 'zones') return Object.values(state.visited).filter(Boolean).length;
  if (name === 'display') return Object.values(state.shown).filter(Boolean).length;
  return state.counts[name] ?? 0;
}

function addCount(state, name) {
  state.counts[name] = Math.min(100000, (state.counts[name] ?? 0) + 1);
}

function give(state, id) {
  state.items[id] = Math.min(id === 'energy-pack' ? 99 : 1, (state.items[id] ?? 0) + 1);
}

export async function updateLiving(change) {
  const commit = () => {
    const raw = localStorage.getItem(storageKey);
    let record;
    try { record = JSON.parse(raw ?? 'null'); } catch { record = null; }
    if (record && Number(record.schema) > 1) throw Error('此存档来自更新版本，请使用对应版本。');
    const state = normalize(record);
    const now = Date.now();
    const label = change(state, now);
    if (!label) return '';
    state.activity.unshift({label, at:now});
    state.activity.length = Math.min(40, state.activity.length);
    medals.forEach(([, event, threshold], id) => {
      if (!state.earned[id] && objective(state, event) >= threshold) state.earned[id] = now;
    });
    localStorage.setItem(storageKey, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent('pu:living'));
    return label;
  };
  try {
    return navigator.locks ? await navigator.locks.request(storageKey, commit) : commit();
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    throw Error('浏览器无法写入本地存档。');
  }
}

export function taskAction(id, action) {
  return updateLiving(state => {
    const task = tasks.find(entry => entry[0] === id);
    if (!task) throw Error('未找到任务。');
    const [, title,, event, target, reward,, previous] = task;
    if (action === 'accept' && !state.tasks[id] && (!previous || state.tasks[previous] === 'claimed')) {
      state.tasks[id] = 'accepted';
      return '接收任务 · ' + title;
    }
    if (action === 'claim' && state.tasks[id] === 'accepted' && objective(state, event) >= target) {
      state.tasks[id] = 'claimed';
      give(state, reward);
      return '领取奖励 · ' + title;
    }
    throw Error('任务状态已变化，或尚未满足条件。');
  });
}

export function fitModule(id, remove = false) {
  return updateLiving(state => {
    const {ship, progress} = currentCraft(state);
    const module = modules.find(item => item.id === id);
    if (!module || (!remove && !available(module, ship, progress))) throw Error('当前舰船或领航员等级未达要求。');
    const fitting = state.fittings[ship.id] ??= {};
    if (remove) {
      if (fitting[module.slot] !== id) throw Error('该模块没有装配。');
      delete fitting[module.slot];
      return ship.name + ' · 卸下' + module.name;
    }
    if (fitting[module.slot] === id) throw Error('该模块已装配。');
    fitting[module.slot] = id;
    addCount(state, 'fit');
    return ship.name + ' · 装配' + module.name;
  });
}

export function serviceCraft(action) {
  return updateLiving(state => {
    const {ship} = currentCraft(state);
    const service = state.service[ship.id] ??= {hull:100, cell:100};
    if (action === 'inspect') {
      if (!(state.counts.inspection > 0)) addCount(state, 'inspection');
      return ship.name + ' · 舰体 ' + service.hull + '% · 电芯 ' + service.cell + '%';
    }
    const recharge = action === 'charge' || action === 'consume';
    const key = recharge ? 'cell' : 'hull';
    if (service[key] === 100) throw Error(recharge ? '当前电芯已满。' : '当前舰体无需维修。');
    if (action === 'consume') {
      if (!(state.items['energy-pack'] > 0)) throw Error('没有可用的能源单元。');
      state.items['energy-pack']--;
    }
    service[key] = 100;
    addCount(state, recharge ? 'charge' : 'repair');
    return ship.name + (recharge ? ' · 电芯充能完成' : ' · 舰体维修完成');
  });
}

export function finishTraining(shipId, mode, won) {
  if (!shipIds.has(shipId)) return Promise.resolve('');
  return updateLiving(state => {
    const service = state.service[shipId] ??= {hull:100, cell:100};
    service.hull = Math.max(10, service.hull - (won ? 4 : 15));
    service.cell = Math.max(12, service.cell - (won ? 12 : 22));
    addCount(state, 'training');
    if (won && ['guard','landing','nebula','crossing'].includes(mode)) addCount(state, mode);
    return (won ? '完成航训 · ' : '航训已结算 · ') + ({guard:'星光守卫',dock:'轨道穿行',nebula:'星云采集',landing:'空间站对接',crossing:'陨石带穿越'}[mode] ?? '飞行训练');
  });
}

export function recordUpgrade() {
  return updateLiving(state => {
    addCount(state, 'upgrade');
    return '完成舰船强化';
  });
}

export function visitZone(id) {
  if (!zones.some(zone => zone.id === id)) return Promise.resolve('');
  return updateLiving((state, now) => {
    if (state.visited[id]) return '';
    state.visited[id] = now;
    return '进入区域 · ' + zones.find(zone => zone.id === id).name;
  });
}

export function collectSample(id, zoneId) {
  return updateLiving((state, now) => {
    const zone = zones.find(zone => zone.id === zoneId);
    const sample = samples.find(sample => sample.id === id);
    if (!sample || !zone?.landmarks.some(([target]) => target === id)) throw Error('当前区域没有该目标。');
    if (state.discoveries[id]) throw Error('该目标已归档。');
    const {stats} = currentCraft(state);
    const pending = samples.filter(item => item.kind === 'sample' && state.items[item.id] && !state.analyses[item.id]).length;
    if (sample.kind === 'sample' && pending >= stats.cargo) throw Error('样本货舱已满。请先返回观测站分析。');
    state.discoveries[id] = now;
    give(state, id);
    addCount(state, 'scan');
    addCount(state, sample.kind);
    return '已取得 · ' + sample.name;
  });
}

export function analyzeSample(id, method) {
  return updateLiving((state, now) => {
    const sample = samples.find(item => item.id === id && item.kind === 'sample');
    if (!sample || !state.items[id] || state.analyses[id]) throw Error('没有这份待分析的样本。');
    if (method !== sample.source) throw Error('参照资料与样本不符，请对照仪器提示。');
    state.analyses[id] = now;
    addCount(state, 'analysis');
    return '科研归档 · ' + sample.name;
  });
}

export function saveExhibits(draft) {
  return updateLiving((state, now) => {
    const placements = Object.entries(draft).filter(([slot]) => Object.hasOwn(exhibitSlots, slot));
    const contents = placements.map(([, id]) => id).filter(Boolean);
    if (new Set(contents).size !== contents.length) throw Error('每件藏品只能陈列在一个位置。');
    if (contents.some(id => !collection.has(id) || !state.items[id])) throw Error('只能陈列已取得的收藏。');
    state.exhibition = Object.fromEntries(placements);
    for (const id of contents) state.shown[id] ??= now;
    return '保存个人舱展品布置';
  });
}

export function watchLiving(signal, refresh) {
  window.addEventListener('pu:living', refresh, {signal});
  window.addEventListener('pageshow', refresh, {signal});
  window.addEventListener('storage', event => {
    if (!event.key || [storageKey,'pu.ship.v1','pu.voyage.progress.v2','pu.voyage.missions.v1'].includes(event.key)) refresh();
  }, {signal});
}
