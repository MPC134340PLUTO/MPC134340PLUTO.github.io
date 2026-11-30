export const exhibits = [
  ['SW01','弧光刃','galaxy','blade-0','封存于古代星系的工程样件。展品以冷光实验为主题，颜色可以切换。'],
  ['SW02','维护机器人','galaxy','droid','馆内维护机器人。它能巡视展台、返回工位，还保留着一份失联设备的记录。'],
  ['SW04','全息船坞','galaxy','scout','三艘原创馆藏航船的辨识模型。可切换型号、角度与投影模式。'],
  ['RM01','折跃环','rift','gate','以独立空间实验为主题的通道。开启后可校准远方窗景。'],
  ['RM03','维度探测器','rift','console','沿着天线纹路寻找正在漂移的信号。连续校读可以定位异常。'],
  ['RM04','瓶中宇宙','rift','bottle-emblem-blue','一个可观察星尘和轨道的小型生态球。光谱校准会改变内部色彩。'],
  ['SA02','回收钩索','lab','hook-0','馆内搬运台拆下的回收钩索，演示抓取与绞盘回收。'],
  ['SA03','记忆数据匣','lab','cube','曾经安装在观测窗底部的数据匣。需要插入终端才能读取其中的记录。'],
  ['SA04','机械作品档案','lab','workshop','用个人文字整理作品感想、阅读进度及出处。'],
  ['EX01','星尘打捞街机','arcade','arcade','驾驶回收船收集数据碎片，避开陨石。45 秒内收集 12 枚即可领取徽章。'],
  ['EX02','光影展柜','galaxy','panel','切换展柜材质与舱内灯光，观察同一空间如何改变。'],
  ['EX03','探索图鉴','secret','cargo3','记录已见展品、隐秘馆藏和街机徽章。'],
  ['EX04','兴趣收藏架','media','cargo1','整理自己喜欢的游戏、影视、音乐与读物。'],
  ['EX05','记忆胶囊柜','garden','vault','用真实照片与文字记下你想保留的瞬间。'],
  ['EX06','策展工作台','garden','labpanel','移动展品位置、保存多套布局，以及备份私人档案。'],
  ['GM01','晶体光谱标本','galaxy','crystal-emblem-blue','不同晶体对应四套观测光谱。'],
  ['RB01','模块机器人','lab','droid','三款机械部件可独立装配。'],
  ['GM02','晶体记忆街机','arcade','crystal-emblem-night','模仿亮起的晶体顺序，逐轮挑战。'],
  ['AR01','弹珠设施','arcade','pinball','用斜面、弹簧与挡板改变球的路径。'],
  ['AR02','桌式足球','arcade','foosball','通过多人协作和旋杆控制球员。'],
  ['AR03','台球桌','arcade','pool','球体碰撞依赖击球角度和力度。'],
  ['AR04','打地鼠机','arcade','whack','机械与反馈音传统上用于强化击打时机。'],
  ['AV01','胶卷相机','media','camera','曝光后的胶片需要显影才能留下影像。'],
  ['AV02','唱片样本','media','vinyl','唱针沿沟槽移动，将机械振动转化为声音。'],
  ['AV03','录像机','media','vcr','用于播放录在磁带上的模拟影像。'],
  ['AV04','VHS 录像带','media','vhs','录像带把连续影像与声音归档到可更换的介质。'],
  ['AV05','便携收音机','media','radio','拨动调谐器选择广播频率。'],
  ['AV06','监听耳机','media','headphone','用耳机隔离室内噪声，以检查录音细节。'],
  ['AV07','银色摄影藏品','media','camera-silver','Billy Brown 摄影器材像素插画。可与胶卷相机一起观察取景和镜头结构。'],
  ['GR01','记忆树','garden','garden-tree','在照片墙浏览私人记忆，可以写入当天的一小段文字。']
].map(([id,name,zone,sprite,description])=>({id,name,zone,sprite,description}));
export const startingOrder = ['SW04','RM01','RM04','RM03','SA02','SW01','SW02','SA03','EX01','EX05','EX04','EX02','SA04','EX06','EX03', ...exhibits.filter(e=>!["SW01","SW02","SW04","RM01","RM03","RM04","SA02","SA03","SA04","EX01","EX02","EX03","EX04","EX05","EX06"].includes(e.id)).map(e=>e.id)];
export const scenes = [
  ['neon','暮紫异星','环轨 07 · 掩星区'],
  ['rain','工业雨夜','维修环 02 · 雨幕'],
  ['deep','深空航道','外环 31 · 星云带'],
  ['port','紫雾星云','转运站 12 · 远窗'],
  ['dunes','棱镜星带','光谱站 04 · 星云'],
  ['rift','折跃余辉','坐标 08–41 · 非常规'],
];
export const quest = [
  ['RM03','启动维度探测器。'],
  ['RM03','复扫波形，定位异常信号。'],
  ['SW02','唤醒维护机器人，读取工位记录。'],
  ['SA03','确认机器人标记的记忆数据匣。'],
  ['SA03','插入匣体并解码。'],
  ['SA03','读取解码记录里的异常坐标。'],
  ['RM01','校准舱门并打开折跃环。'],
  ['RM01','穿过折跃环，进入隐藏展馆。'],
  ['EX03','登记隐藏展品，完成失落信号。'],
];
export const references = [
  {name:'Star Wars',category:'影视',url:'https://www.starwars.com/',text:'太空歌剧、星际机械与光影叙事。'},
  {name:'SANABI',category:'游戏',url:'https://store.steampowered.com/app/1562700/SANABI/',text:'钩索动作、层叠工业城与机械叙事。'},
  {name:'Rick and Morty',category:'影视',url:'https://www.adultswim.com/videos/rick-and-morty',text:'跨维度旅行、荒诞科学与世界变体。'},
];
export const publicRecords = [];
export const memoryTypes = ['生活','旅行','成长','项目','其他'];
export const interestTypes = ['游戏','影视','音乐','读物','其他'];

