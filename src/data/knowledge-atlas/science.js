import { scienceSources } from './catalog.js';

const mineral = (id,cn,en,formula,system,hard,feature,url) => ({id,cn,en,group:'矿物',formula,system,hard,feature,url:url||'https://handbookofmineralogy.org/'});
const rock = (id,cn,en,kind,feature,url) => ({id,cn,en,group:'岩石',kind,feature,url:url||scienceSources.rocks});
const fossil = (id,cn,en,feature) => ({id,cn,en,group:'化石',kind:'类群',feature,url:scienceSources.fossils});
export const specimens = [
  mineral('talc','滑石','Talc','Mg₃Si₄O₁₀(OH)₂','单斜晶系',1,'莫氏硬度标尺中最软的标准矿物。',scienceSources.mohs),
  mineral('gypsum','石膏','Gypsum','CaSO₄·2H₂O','单斜晶系',2,'含结晶水的硫酸盐，可在蒸发岩层出现。',scienceSources.mohs),
  mineral('calcite','方解石','Calcite','CaCO₃','三方晶系',3,'常见菱面体解理，是石灰岩的主要矿物。','https://naturalhistory.si.edu/object/nmnhmineralsciences_1082522'),
  mineral('fluorite','萤石','Fluorite','CaF₂','等轴晶系',4,'颜色多样，常见八面体解理。',scienceSources.mohs),
  mineral('apatite','磷灰石','Apatite group','Ca₅(PO₄)₃(F,Cl,OH)','六方晶系为常见',5,'含磷酸根的矿物组。',scienceSources.mohs),
  mineral('orthoclase','正长石','Orthoclase','KAlSi₃O₈','单斜晶系',6,'钾长石的一种，常见两组近直交解理。',scienceSources.mohs),
  mineral('quartz','石英','Quartz','SiO₂','三方晶系',7,'室温常见 α 石英，缺少明显解理，可呈贝壳状断口。','https://www.si.edu/object/quartz%3Anmnhmineralsciences_1155781'),
  mineral('topaz','黄玉','Topaz','Al₂SiO₄(F,OH)₂','斜方晶系',8,'常见一组完全底面解理。',scienceSources.mohs),
  mineral('corundum','刚玉','Corundum','Al₂O₃','三方晶系',9,'红宝石与蓝宝石是常见宝石变种。',scienceSources.mohs),
  mineral('diamond','金刚石','Diamond','C','等轴晶系',10,'碳的一种晶体结构，位于莫氏硬度表顶端。',scienceSources.mohs),
  mineral('pyrite','黄铁矿','Pyrite','FeS₂','等轴晶系',6,'金属光泽，硬度约 6–6.5、暗色条痕。','https://naturalhistory.si.edu/object/nmnhmineralsciences_1072987'),
  mineral('hematite','赤铁矿','Hematite','Fe₂O₃','三方晶系',null,'形态多样，红褐色条痕是常用识别线索。'),
  mineral('magnetite','磁铁矿','Magnetite','Fe₃O₄','等轴晶系',null,'常见强磁性，可参与形成铁矿石。'),
  mineral('olivine','橄榄石','Olivine group','(Mg,Fe)₂SiO₄','斜方晶系',null,'常见于镁铁质及超镁铁质岩石。','https://naturalhistory.si.edu/object/nmnhmineralsciences_1211847'),
  mineral('muscovite','白云母','Muscovite','KAl₂(AlSi₃O₁₀)(OH)₂','单斜晶系为常见',null,'可沿完全底面解理分成薄片。'),
  mineral('biotite','黑云母','Biotite group','K(Mg,Fe)₃(AlSi₃O₁₀)(OH,F)₂','单斜晶系为常见',null,'深色云母，多成分系列，上式为常用简式。'),
  mineral('albite','钠长石','Albite','NaAlSi₃O₈','三斜晶系',null,'斜长石固溶系列的富钠端员。'),
  mineral('dolomite','白云石','Dolomite','CaMg(CO₃)₂','三方晶系',null,'含镁碳酸盐矿物，白云岩的常见组分。'),
  mineral('galena','方铅矿','Galena','PbS','等轴晶系',null,'密度较大，常见立方体解理。'),
  mineral('halite','石盐','Halite','NaCl','等轴晶系',null,'典型立方体解理，可由高盐水蒸发结晶。'),
  rock('granite','花岗岩','Granite','侵入火成岩','多为粗粒，典型组分有石英和长石，矿物颗粒通常肉眼可分。'),
  rock('basalt','玄武岩','Basalt','喷出火成岩','常为细粒镁铁质火山岩，样品可见气孔或斑晶。','https://naturalhistory.si.edu/object/nmnhmineralsciences_1211847'),
  rock('gabbro','辉长岩','Gabbro','侵入火成岩','典型组分包括斜长石与辉石，通常为粗粒。'),
  rock('rhyolite','流纹岩','Rhyolite','喷出火成岩','富硅火山岩，可有条带状流纹构造。'),
  rock('andesite','安山岩','Andesite','喷出火成岩','中性火山岩，常含斜长石斑晶。'),
  rock('obsidian','黑曜岩','Obsidian','喷出火成岩','火山玻璃，快速冷却时结晶受到限制。'),
  rock('sandstone','砂岩','Sandstone','碎屑沉积岩','由砂粒沉积后，经压实或胶结形成。'),
  rock('shale','页岩','Shale','碎屑沉积岩','细粒泥质岩，常可沿层面劈开。'),
  rock('conglomerate','砾岩','Conglomerate','碎屑沉积岩','常含磨圆的砾级碎屑，可记录搬运条件。'),
  rock('limestone','石灰岩','Limestone','碳酸盐沉积岩','主要含碳酸钙，在适当环境中可保存化石。'),
  rock('chert','燧石岩','Chert','化学或生物成因沉积岩','以微晶石英为主，常有贝壳状断口。'),
  rock('slate','板岩','Slate','变质岩','低级变质中可形成贯穿岩石的板劈理。'),
  rock('schist','片岩','Schist','变质岩','定向排列的片状矿物常形成片理。'),
  rock('gneiss','片麻岩','Gneiss','变质岩','常见明暗矿物条带，可由多种原岩变质而来。'),
  rock('marble','大理岩','Marble','变质岩','碳酸盐岩变质重结晶，常含方解石或白云石。'),
  fossil('trilobite','三叶虫','Trilobita','古生代海生节肢动物，分节背甲的化石最常见。'),
  fossil('ammonoid','菊石类','Ammonoidea','已灭绝的海生头足类，多见盘卷壳体。'),
  fossil('brachiopod','腕足动物','Brachiopoda','固着或附着生活的海生类群，常见两瓣壳体。'),
  fossil('graptolite','笔石','Graptolithina','某些浮游笔石在古生代地层对比中常用。'),
  fossil('crinoid','海百合','Crinoidea','棘皮动物，化石中常见脱落的茎节。'),
  fossil('coral','珊瑚','Corals','群体骨骼可记录礁体发育与海洋沉积环境。'),
  fossil('foraminifera','有孔虫','Foraminifera','有壳的一类微体生物，化石可用于地层与环境分析。'),
  fossil('pollen','花粉与孢子','Pollen and spores','部分可在沉积物中保存，用于回顾植被和古环境。'),
  fossil('stromatolite','叠层石','Stromatolite','具有层状外形的沉积构造，许多由微生物席与沉积作用共同形成。'),
  fossil('tracefossil','遗迹化石','Trace fossil','记录行为的足迹、潜穴或其他遗迹。'),
];
export const timeLevels = {
  '宙': [['冥古宙',4567,4031,'Hadean','4031 ± 3'],['太古宙',4031,2500,'Archean'],['元古宙',2500,538.8,'Proterozoic'],['显生宙',538.8,0,'Phanerozoic','538.8 ± 0.6']],
  '代': [['古元古代',2500,1600,'Paleoproterozoic'],['中元古代',1600,1000,'Mesoproterozoic'],['新元古代',1000,538.8,'Neoproterozoic'],['古生代',538.8,251.902,'Paleozoic'],['中生代',251.902,66,'Mesozoic'],['新生代',66,0,'Cenozoic']],
  '纪': [['埃迪卡拉纪',635,538.8,'Ediacaran','底界约 635'],['寒武纪',538.8,486.85,'Cambrian'],['奥陶纪',486.85,443.1,'Ordovician','486.85 ± 1.5'],['志留纪',443.1,419.62,'Silurian'],['泥盆纪',419.62,358.86,'Devonian'],['石炭纪',358.86,298.9,'Carboniferous'],['二叠纪',298.9,251.902,'Permian'],['三叠纪',251.902,201.4,'Triassic'],['侏罗纪',201.4,143.1,'Jurassic'],['白垩纪',143.1,66,'Cretaceous'],['古近纪',66,23.04,'Paleogene'],['新近纪',23.04,2.58,'Neogene'],['第四纪',2.58,0,'Quaternary']],
  '世': [['古新世',66,56,'Paleocene'],['始新世',56,33.9,'Eocene'],['渐新世',33.9,23.04,'Oligocene'],['中新世',23.04,5.333,'Miocene'],['上新世',5.333,2.58,'Pliocene'],['更新世',2.58,.0117,'Pleistocene'],['全新世',.0117,0,'Holocene']],
  '期': [['格陵兰期',.0117,.0082,'Greenlandian'],['诺斯格里皮期',.0082,.0042,'Northgrippian'],['梅加拉亚期',.0042,0,'Meghalayan']],
};
export const evolution = [
  [4540,'地球形成','放射性同位素测年给出约 45.4 亿年的地球年龄。','估计',scienceSources.age],
  [4000,'早期地壳','地球早期存在地壳。现存记录稀少，不同样本约束不同过程。','年代为教学定位',scienceSources.timeline],
  [3500,'早期生命证据','古老的微生物活动与地层证据仍受样品、保存与解释限制。','估计与研究中',scienceSources.timeline],
  [2400,'大氧化事件','大气氧长期升高的显著阶段，过程有区域差异。','约 24 亿年前',scienceSources.timeline],
  [1000,'超大陆演化','十亿年尺度上涉及大陆聚合、裂解与后续重新拼合。','年代为教学定位',scienceSources.timeline],
  [538.8,'寒武纪开端','作为地质尺度定位点，不能等同于所有现代动物群同时出现。','ICS 纪界',scienceSources.ics],
  [251.902,'二叠纪末灭绝','海洋与陆地生态经历重大生物危机。','ICS 纪界',scienceSources.ics],
  [66,'白垩纪末灭绝','白垩纪至古近纪界线附近发生大规模生物灭绝。','ICS 纪界',scienceSources.ics],
  [2.58,'第四纪环境变化','冰期、间冰期交替，气候与陆地和海洋环境相互作用。','ICS 纪界',scienceSources.ics],
];
const syms='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
const names='氢 氦 锂 铍 硼 碳 氮 氧 氟 氖 钠 镁 铝 硅 磷 硫 氯 氩 钾 钙 钪 钛 钒 铬 锰 铁 钴 镍 铜 锌 镓 锗 砷 硒 溴 氪 铷 锶 钇 锆 铌 钼 锝 钌 铑 钯 银 镉 铟 锡 锑 碲 碘 氙 铯 钡 镧 铈 镨 钕 钷 钐 铕 钆 铽 镝 钬 铒 铥 镱 镥 铪 钽 钨 铼 锇 铱 铂 金 汞 铊 铅 铋 钋 砹 氡 钫 镭 锕 钍 镤 铀 镎 钚 镅 锔 锫 锎 锿 镄 钔 锘 铹 𬬻 𬭊 𬭳 𬭛 𬭶 鿏 𫟼 𬬭 鿔 鿭 𫓧 镆 𫟷 鿬 鿫'.split(' ');
const periods = [[1,18],[1,2,13,14,15,16,17,18],[1,2,13,14,15,16,17,18],Array.from({length:18},(_,i)=>i+1),Array.from({length:18},(_,i)=>i+1)];
export const elements=syms.map((sym,i)=>{
  const z=i+1;
  const counts=[2,10,18,36,54,86,118];
  const period=counts.findIndex(n=>z<=n)+1;
  const start=period===1?0:counts[period-2];
  const offset=z-start-1;
  if(period<=5)return {z,sym,cn:names[i],row:period,col:periods[period-1][offset]};
  const isInner=offset>=2&&offset<=16;
  return {z,sym,cn:names[i],row:isInner?period+2:period,col:isInner?offset+1:offset<2?offset+1:offset-13};
});
export const geochemistry = {
  O:'常与 Si、Al 等形成硅酸盐及氧化物。', Si:'石英及硅酸盐的主要组成之一。',
  Fe:'在不同氧化还原及硫活度下可进入金属、氧化物、硫化物等相。',
  Ni:'在地球分异语境常称亲铁元素，也可富集在硫化物与镁铁质硅酸盐中。',
  Cu:'常与硫化物矿床相关。分类应说明体系与条件。', He:'地球化学可用于示踪，氦是惰性气体。',
  U:'可用于同位素地质年代学，常受氧化条件控制。',
};
