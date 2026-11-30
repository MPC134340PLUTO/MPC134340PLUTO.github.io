type Action = { text: string; href: string; at?: [number, number]; tool?: string; room?: string };
type Room = { id: string; title: string; english: string; description: string; alt: string; accent: string; lights: [number, number][]; actions: Action[] };

export const interiors: Room[] = [
  {
    id:'K01', title:'中央知识殿堂', english:'ATRIUM', accent:'#87e7e0',
    description:'从索引台进入藏书、文献和研究空间。',
    alt:'双观景窗之间是青色主索引台。长椅靠舷窗，终端落在右侧甲板。',
    lights:[[28,25],[74,25]],
    actions:[
      {text:'前往私人藏书阁', href:'?room=K02', room:'K02', at:[27,72]},
      {text:'全文检索与文章目录', href:'#catalog', tool:'catalog', at:[42,76]},
      {text:'资料备份', href:'#storage', tool:'storage'},
    ],
  },
  {
    id:'K02', title:'私人藏书阁', english:'PRIVATE STACKS', accent:'#f2c895',
    description:'把原始资料、摘录和私人书架放在一起。',
    alt:'左右书柜围住中央观景窗，翻开的书和咖啡壶摆在靠窗阅读桌上。',
    lights:[[42,25],[56,25]],
    actions:[
      {text:'浏览资料', href:'/archive/library/#shelves', at:[17,65]},
      {text:'浏览书架和阅读记录', href:'/archive/library/#shelves', at:[55,78]},
    ],
  },
  {
    id:'K03', title:'文献档案馆', english:'DOCUMENT REPOSITORY', accent:'#bcd9ff',
    description:'从题录查论文，按专题分类并标记阅读进度。',
    alt:'高低两台档案柜左靠储藏柜，三格玻璃展柜放在右侧文献架下。',
    lights:[[23,24],[59,24],[84,24]],
    actions:[
      {text:'检索与管理文献', href:'#reading', tool:'reading', at:[45,63]},
      {text:'浏览站内文章', href:'#catalog', tool:'catalog', at:[68,52]},
    ],
  },
  {
    id:'K04', title:'私人笔记室', english:'EDITOR’S QUARTERS', accent:'#f5bd9f',
    description:'在书桌上整理阅读摘录，记录尚未写完的想法。',
    alt:'斜臂阅读灯照着左侧软座，窗下书桌有显示器、台灯和带抽屉的侧柜。',
    lights:[[34,26],[84,26]],
    actions:[
      {text:'写笔记或摘录', href:'/archive/library/?kind=writing#shelves', at:[56,70]},
      {text:'查看学术日志', href:'#journal', tool:'journal', at:[23,73]},
    ],
  },
  {
    id:'K05', title:'知识星图中枢', english:'KNOWLEDGE NETWORK', accent:'#a2cbff',
    description:'寻找文章、概念与文献的关系，也可以保存自己的连线。',
    alt:'中央星图终端用蓝光描出节点。两侧端桌分别放置辅助显示器与天球仪。',
    lights:[[15,24],[49,24],[84,24]],
    actions:[
      {text:'进入站内知识图谱', href:'#graph', tool:'graph', at:[49,39]},
      {text:'查看私人知识关联', href:'/archive/library/#knowledge-links', at:[71,72]},
    ],
  },
  {
    id:'K06', title:'创作研究工坊', english:'RESEARCH BENCH', accent:'#ffcc8a',
    description:'管理研究项目、任务和参考资料，使用数据实验台检查结果。',
    alt:'独立操作台、资料箱和研究书桌分区摆放，右侧检修门边留有通道。',
    lights:[[28,24],[61,24],[81,24]],
    actions:[
      {text:'继续研究项目', href:'#projects', tool:'projects', at:[62,73]},
      {text:'打开数据实验台', href:'#charts', tool:'charts', at:[31,72]},
      {text:'研究资料与附件', href:'/archive/library/#shelves'},
    ],
  },
  {
    id:'M04', title:'影音收藏室', english:'MEDIA LOUNGE', accent:'#f6a5c5',
    description:'整理看过的影片、音乐和游戏作品，记录想留下的片段。',
    alt:'墙面陈列唱片、磁带和复古播放器，低柜摆放音响，右侧是影音观看与休息区。',
    lights:[[24,25],[76,25]],
    actions:[
      {text:'浏览影音与文化收藏', href:'/memories/gallery/?view=all', at:[48,42]},
      {text:'打开私人展览', href:'/memories/gallery/?view=all#exhibitions', at:[75,68]},
    ],
  },
  {
    id:'M05', title:'私人记忆温室', english:'SEED CONSERVATORY', accent:'#a5ecc0',
    description:'在观景窗前布置盆栽，也可回看保存的私人记忆。',
    alt:'深空长窗前设置悬挂植物、分层栽培架、种植槽及休息桌，右侧有室内树。',
    lights:[[21,25],[49,25],[78,25]],
    actions:[
      {text:'查看私人记忆', href:'/memories/collection/', at:[14,73]},
      {text:'布置桌面花盆', href:'#deck-garden', at:[51,73]},
    ],
  },
  {
    id:'M06', title:'星海影廊', english:'PHOTOGRAPHIC GALLERY', accent:'#f1bea9',
    description:'将真实照片挂入展墙，或翻阅按主题整理的私人相册。',
    alt:'展墙留有不同尺寸的相框，摄影器材陈列于两侧展示柜；真实照片由私人相册管理。',
    lights:[[23,25],[46,25],[82,25]],
    actions:[
      {text:'打开照片墙', href:'/memories/gallery/', at:[36,43]},
      {text:'翻阅私人相册', href:'/memories/gallery/?view=album', at:[55,82]},
    ],
  },
];

export const artCredits = [
  {author:'Screaming Brain Studios',name:'Seamless Space Backgrounds',license:'CC0（历史记录，发布前复核）',href:'https://screamingbrainstudios.com/dl-seamless-space-backgrounds/'},
  {author:'taeden',name:'32 x 32 Sci-Fi Asset Pack',license:'CC0（历史索引，发布前复核）',href:'https://taeden.itch.io/32-x-32-sci-fi-asset-pack'},
  {author:'knekko',name:'Retro Items',license:'CC0（历史索引记录，发布前复核）',href:'https://opengameart.org/content/retro-items'},
  {author:'K. M. Alexander',name:'ScifiGameAssetSet',license:'CC BY 4.0',href:'https://github.com/KMAlexander/ScifiGameAssetSet'},
  {author:'Reactorcore',name:'Tech Base Modules',license:'CC0',href:'https://opengameart.org/content/tech-base-modules'},
  {author:'aimen23b / Foozle',name:'Sci-Fi Lab Tileset',license:'CC0',href:'https://foozlecc.itch.io/sci-fi-lab-tileset-decor-traps'},
  {author:'nnda',name:'Vintage Tilesets',license:'CC0',href:'https://nnda.itch.io/vintage-tilesets'},
  {author:'Foxel Games',name:'Pixel Books',license:'CC0',href:'https://foxeldev.itch.io/pixelbooks'},
  {author:'Boris Naftaliev',name:'Frames 1 Bit 32x32',license:'CC0',href:'https://borisnaftaliev.itch.io/frames-1-bit-32x32'},
];
