const media = '/media/';
export const controls = media + 'hangar-explore-v030/assets/';
export const icon = name => media + 'pu-controls-v022/' + name + '.png';
export const prop = number => media + 'night-shift/lab/prop-' + number + '.png';
export const asteroid = variant => media + 'hangar-v02/env/asteroids/asteroid-' + variant + '.png';

export const slots = {
  drive: ['推进器', 'engine', '速度', [12, 24, 38]],
  power: ['反应堆', 'pulse', '能量恢复', [4, 8, 13]],
  shield: ['护盾', 'shield', '护盾格', [1, 2, 3]],
  scanner: ['扫描仪', 'radar', '扫描半径', [12, 25, 38]],
  weapon: ['脉冲武器', 'cross', '脉冲半径', [15, 35, 55]],
  cargo: ['货舱', 'computer', '采样上限', [1, 2, 3]],
};

export const modules = Object.entries(slots).flatMap(([slot, [name, art, stat, levels]]) =>
  levels.map((value, tier) => ({
    id: slot + (tier + 1), slot, name: ['通用', '进阶', '远航'][tier] + name,
    image: icon(art), stat, value, level: [1, 2, 4][tier],
    source: ['空间站标准配发', '航行等级 2', '航行等级 4'][tier],
  })),
);

const specialists = {
  scout: ['侦察舰', 12, 0, 1], comet: ['高速舰', 2, 0, 1],
  farview: ['科研舰', 35, 0, 2], dread: ['重装舰', 0, 2, 1],
  ark: ['深空远航舰', 15, 1, 3], atlas: ['重装舰', 0, 2, 2],
  silver: ['高速舰', 5, 0, 1], verdant: ['科研舰', 25, 0, 2],
  starlight: ['深空远航舰', 19, 1, 2], shadow: ['侦察舰', 18, 0, 1],
};

export const craftRole = id => (specialists[id] ?? ['多用途舰', 8, 1, 2])[0];
export function capabilities(ship, progress, state) {
  const [, scan, armor, cargo] = specialists[ship.id] ?? ['多用途舰', 8, 1, 2];
  const installed = state.fittings[ship.id] ?? {};
  const level = 1 + Math.floor(progress.xp/150);
  const bonus = slot => modules.find(item =>
    item.slot === slot && item.id === installed[slot] && level >= item.level)?.value ?? 0;
  const service = state.service[ship.id] ?? { hull: 100, cell: 100 };
  return {
    speed: Math.round(ship.speed * (1 + progress.upgrades.drive * .07) + bonus('drive')),
    shield: Math.max(1, 3 + armor + progress.upgrades.shield + bonus('shield') - (service.hull < 40 ? 1 : 0)),
    pulse: Math.max(.1, 2.2 - progress.upgrades.pulse * .25),
    pulseRadius: 115 + bonus('weapon'),
    recovery: 11 + bonus('power'),
    scanner: 61 + scan + bonus('scanner'),
    cargo: cargo + bonus('cargo'),
    hull: service.hull, cell: service.cell,
  };
}

export const zones = [
  { id: 'belt', name: '陨石矿带', tone: '#53392f', scene: 'nebula-purple', description: '沿旧采矿线复查岩芯和失效中继器。', landmarks: [
    ['basalt', '玄武岩', 'sample', 133, 150, 'rock', '模拟岩芯的细晶结构与快速冷却模型相符。', 'lunar'],
    ['olivine', '橄榄石', 'sample', 247, 84, 'rock', '在模拟图谱中辨认橄榄石颗粒。', 'asteroid'],
    ['nickel', '铁镍样本', 'sample', 442, 260, 'rock', '对照陨石资料，比较金属组分。', 'meteor'],
    ['melt', '撞击熔融样本', 'sample', 583, 120, 'rock', '比较模拟熔融物与撞击盆地资料。', 'lunar'],
    ['relay', '失效中继器', 'data', 550, 337, 'satellite', '恢复中继，取得废弃采矿记录。'],
  ] },
  { id: 'ice', name: '冰封行星系统', tone: '#234760', scene: 'nebula-blue', description: '在冰层与剪切裂缝间回收低温样本。', landmarks: [
    ['ice-core', '冰层岩芯', 'sample', 143, 141, 'planet', '比较模拟冰岩混合物和纯冰的反射。', 'asteroid'],
    ['silicate', '硅酸盐样本', 'sample', 284, 83, 'rock', '在模拟剖面中比对硅酸盐材料。', 'asteroid'],
    ['ice-dust', '冰尘混合物', 'sample', 438, 261, 'planet', '观察颗粒包裹层的模拟反射变化。', 'asteroid'],
    ['feldspar', '长石样本', 'sample', 567, 134, 'rock', '比较模拟硅酸盐样本的不同组分。', 'asteroid'],
    ['probe', '冰下探测器', 'data', 551, 338, 'telescope', '已取出探测器的虚构信号记录。'],
  ] },
  { id: 'ruin', name: '废弃空间站', tone: '#334b4d', scene: 'starfield', description: '操作地面维修机器人，恢复终端并调查科研货柜。', landmarks: [
    ['pyroxene', '辉石样本', 'sample', 137, 144, 'rock', '比对模拟硅酸盐的反射特征。', 'asteroid'],
    ['breccia', '角砾样本', 'sample', 262, 78, 'rock', '比较模拟岩屑和月面撞击地貌。', 'lunar'],
    ['meteor', '石质陨石样本', 'sample', 423, 257, 'rock', '用参考资料读懂石质陨石的分类。', 'meteor'],
    ['glass', '样本玻璃珠', 'sample', 574, 111, 'rock', '在模拟样本中定位熔融后冷却的玻璃质颗粒。', 'lunar'],
    ['logbook', '维修终端', 'data', 557, 340, 'computer', '终端恢复，取得空间站撤离日志。'],
  ] },
];
export const barriers = [
  [[240,190,146,58,'b'], [437,100,68,101,'c'], [487,303,38,58,'d']],
  [[225,176,160,49,'a'], [436,110,60,85,'d'], [485,300,35,63,'b']],
  [[228,180,165,68,'cargo1'], [436,99,66,101,'workshop'], [484,297,39,64,'power']],
];

export const sources = {
  lunar: ['NASA · 月球撞击坑与玄武岩月海', 'https://science.nasa.gov/moon/lunar-craters/'],
  meteor: ['NASA · 流星和陨石', 'https://science.nasa.gov/solar-system/meteors-meteorites/facts/'],
  asteroid: ['NASA · 小行星有何成分', 'https://science.nasa.gov/solar-system/asteroids/facts/'],
};

export const samples = zones.flatMap(zone => zone.landmarks.map(([id,name,kind,,,art,detail,source]) =>
  ({id, name, kind, image: icon(art), detail, source, zone: zone.name})));
export const items = [
  ...samples,
  { id:'station-model', name:'空间站缩尺模型', kind:'collection', image:media+'living-universe/station-model.png', detail:'科研任务奖励，可在个人舱展柜陈列。' },
  { id:'craft-model', name:'巡航舰缩尺模型', kind:'collection', image:media+'living-universe/craft-model.png', detail:'舰队检查奖励，可在个人舱桌面陈列。' },
  { id:'signal-medal', name:'远域信号徽章', kind:'collection', image:icon('satellite'), detail:'深空探索奖励，可在个人舱墙面陈列。' },
  { id:'energy-pack', name:'应急能源单元', kind:'supply', image:icon('pulse'), detail:'通过物品栏为当前舰船充能。' },
];
export const taskGroups = {
  fleet:'舰队', training:'训练', exploration:'探索', research:'科研', collection:'收藏',
};
export const tasks = [
  ['inspection','完成首检','fleet','inspection',1,'craft-model','/hangar/#living-service'],
  ['fit','装配首件模块','fleet','fit',1,'energy-pack','/hangar/#living-service'],
  ['upgrade','舰船强化','fleet','upgrade',1,'energy-pack','/hangar/#upgrade'],
  ['repair','舰体保养','fleet','repair',1,'energy-pack','/hangar/#living-service'],
  ['charge','补给作业','fleet','charge',1,'energy-pack','/hangar/#living-service'],
  ['training','完成一场航训','training','training',1,'energy-pack','/hangar/voyage/','inspection'],
  ['flight-three','航训三次','training','training',3,'energy-pack','/hangar/voyage/','training'],
  ['guard','守护星光核心','training','guard',1,'energy-pack','/hangar/voyage/'],
  ['dock','完成正式对接','training','landing',1,'energy-pack','/hangar/voyage/#living-training'],
  ['nebula','穿过紫晶星云','training','nebula',1,'energy-pack','/hangar/voyage/'],
  ['belt','穿越陨石带','training','crossing',1,'energy-pack','/hangar/voyage/#living-training'],
  ['signal','找到首个未知信号','exploration','scan',1,'signal-medal','/observatory/explore/#living-field'],
  ['survey','勘察三处信号','exploration','scan',3,'energy-pack','/observatory/explore/#living-field','signal'],
  ['regions','调查三个区域','exploration','zones',3,'energy-pack','/observatory/explore/#living-field'],
  ['first-data','检索废弃设备','exploration','data',1,'energy-pack','/observatory/explore/#living-field'],
  ['archive','完成科研归档','research','analysis',1,'station-model','/observatory/#living-lab','signal'],
  ['catalog','建立样本索引','research','analysis',4,'energy-pack','/observatory/#living-lab','archive'],
  ['sampling','采集首个岩芯','research','sample',1,'energy-pack','/observatory/explore/#living-field'],
  ['display','陈列首件收藏','collection','display',1,'energy-pack','/cabin/#living-display','archive'],
  ['curator','陈列三件不同藏品','collection','display',3,'energy-pack','/cabin/#living-display','display'],
];
export const medals = [
  ['首检签名','inspection',1],['首装试验','fit',1],['航训记录','training',1],
  ['认证对接','landing',1],['陨石导航','crossing',1],['星光守卫','guard',1],
  ['星云穿行','nebula',1],['三域巡查','zones',3],['信号样本','scan',1],
  ['地质采集','sample',1],['科研归档','analysis',1],['样本目录','analysis',4],
  ['舰船成长','upgrade',1],['舱室策展','display',1],['废站档案','data',1],
];
