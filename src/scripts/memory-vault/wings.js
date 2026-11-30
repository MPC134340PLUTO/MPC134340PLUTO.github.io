export const wings = [
  { id:'galaxy', name:'遥远星系馆', art:'scout', motif:'舰队 · 弧光 · 晶体', description:'观察舰船、弧光刃与能量晶体，浏览星系作品年表。', sky:0 },
  { id:'lab', name:'机械记忆馆', art:'fixture', motif:'装配 · 钩索 · 解码', description:'组装机械零件，在测距台练习钩索并检索失落的数据。', sky:1 },
  { id:'rift', name:'异次元奇物馆', art:'gate', motif:'折跃 · 频段 · 容器', description:'校准折跃信号、跟踪异常坐标，观察瓶装样品。', sky:5 },
  { id:'arcade', name:'游戏文化馆', art:'arcade', motif:'街机 · 积分 · 挑战', description:'挑战星尘打捞与晶体记忆，查看街机和游玩记录。', sky:2 },
  { id:'media', name:'影视音乐与摄影馆', art:'camera', motif:'胶卷 · 唱片 · 录像', description:'查看摄影与影音器材，整理个人文化收藏。', sky:4 },
  { id:'garden', name:'私人记忆花园', art:'garden-tree', motif:'相册 · 胶囊 · 回顾', description:'翻阅自己存下的真实照片、记忆时间线和胶囊。', sky:3 }
];

export const displays = {
  galaxy:['SW01','SW04','GM01','SW02','EX02'],
  lab:['RB01','SA02','SA03','SA04','RM03','SW02'],
  rift:['RM01','RM03','RM04','SA03'],
  arcade:['EX01','GM02','AR01','AR02','AR03','AR04'],
  media:['AV01','AV02','AV03','AV04','AV05','AV06','EX04','AV07'],
  garden:['EX05','EX06','GR01'],
  secret:['EX03']
};

export const positionsByRoom = {
  galaxy:[[24,76],[69,60],[52,84],[86,88],[11,94]],
  lab:[[18,71],[50,64],[77,73],[25,95],[51,92],[84,96]],
  rift:[[47,66],[20,79],[80,80],[47,94]],
  arcade:[[17,74],[47,68],[76,73],[14,98],[50,96],[85,98]],
  media:[[20,65],[49,60],[79,66],[15,91],[39,93],[65,91],[88,91],[89,44]],
  garden:[[24,79],[77,91],[54,70]],
  secret:[[50,76]]
};

export const culture = [
  ['1977','电影','Star Wars: A New Hope','https://www.starwars.com/films/star-wars-episode-iv-a-new-hope'],
  ['1980','电影','The Empire Strikes Back','https://www.starwars.com/films/star-wars-episode-v-the-empire-strikes-back'],
  ['1991','小说','Heir to the Empire','https://www.penguinrandomhouse.com/books/195530/heir-to-the-empire-star-wars-legends-the-thrawn-trilogy-by-timothy-zahn/'],
  ['2005','电影','Revenge of the Sith','https://www.starwars.com/films/star-wars-episode-iii-revenge-of-the-sith'],
  ['2008','剧集','The Clone Wars','https://www.starwars.com/series/star-wars-the-clone-wars'],
  ['2015','漫画','Star Wars (2015)','https://www.marvel.com/comics/series/19242/star_wars_2015_2019'],
  ['2019','剧集','The Mandalorian','https://www.starwars.com/series/the-mandalorian'],
  ['2021','剧集','Star Wars: Visions','https://www.starwars.com/series/star-wars-visions'],
  ['2023','游戏','Star Wars Jedi: Survivor','https://www.ea.com/games/starwars/jedi/jedi-survivor']
];

export const robotParts = [
  ['head','头部',0,-11],
  ['torso','躯干',0,0],
  ['arms','侧臂',-10,0],
  ['gear','附件',10,-1],
  ['legs','底盘',0,10]
];
export const crystalColors=[['深蓝','blue'],['琥珀','gold'],['紫晶','violet'],['暗能','night']];
export const bottleColors=[['深蓝','blue'],['荧绿','green'],['金珀','gold'],['星青','pink']];

function element(tag,label,cls){
  const result=document.createElement(tag);
  if(label)result.textContent=label;
  if(cls)result.className=cls;
  return result;
}
function button(label,handler,cls){
  const node=element('button',label,cls);
  node.type='button';
  node.addEventListener('click',handler);
  return node;
}

export function robotChassis(assets,selection){
  const stage=element('div',null,'mv3-chassis');
  for(const [part,,x,y] of robotParts){
    const img=element('img');img.alt='';img.src=assets+'robot-'+part+'-'+(selection[part]||0)+'.png';
    img.style.setProperty('--rx',x+'px');img.style.setProperty('--ry',y+'px');stage.append(img);
  }
  return stage;
}
export function openRobot({assets,selection,save,showDialog}){
  let draft={...selection};
  const scene=element('div',null,'mv3-assemble');
  const preview=element('div');
  const choices=element('div');
  const render=()=>preview.replaceChildren(robotChassis(assets,draft));
  for(const [part,name] of robotParts){
    const label=element('label',name), select=element('select');
    for (let value=0;value<3;value++){
      const option=element('option',['红色机件','蓝色机件','金色机件'][value]);
      option.value=String(value);select.append(option);
    }
    select.value=String(draft[part]||0);
    select.addEventListener('change',()=>{draft[part]=Number(select.value);render();});label.append(select);choices.append(label);
  }
  render();
  choices.append(button('保存机器人',()=>save(draft)));
  scene.append(preview,choices);showDialog('机械装配台',scene);
}

export function openHook({assets,showDialog,score}){
  const board=element('div',null,'mv3-hook');
  const visual=element('div',null,'mv3-hook-stage');
  const tool=element('img');tool.alt='钩索';visual.append(tool);
  const report=element('p');report.setAttribute('role','status');
  const buttons=element('div',null,'mv2-actions');
  let aim=0,hits=0, target=0;
  const targetButton=element('span','靶');targetButton.setAttribute('aria-hidden','true');
  targetButton.style.backgroundImage='url("'+assets+'crosshair.png")';
  visual.append(targetButton);
  const direction=['正上','右上','向右','右下','正下','左下','向左','左上'];
  const pick=()=>{
    target=(target+1+Math.floor(Math.random()*7))%8;
    targetButton.style.setProperty('--target-x', (50 + Math.sin(target*Math.PI/4)*36)+'%');
    targetButton.style.setProperty('--target-y', (50 - Math.cos(target*Math.PI/4)*37)+'%');
    render('目标 '+direction[target]);
  };
  function render(text){
    tool.src=assets+'hook-'+aim+'.png';
    report.textContent=text+' · 瞄准 '+direction[aim]+' · 命中 '+hits+' 次';
  }
  const move=(step)=>{aim=(aim+step+8)%8;render('目标 '+direction[target]);};
  buttons.append(button('逆转 45°',()=>move(-1)),button('顺转 45°',()=>move(1)),button('发射钩索',()=>{
    if(aim!==target){render('偏离 · 目标 '+direction[target]);return;}
    hits++;score(hits);pick();
  }));
  board.append(visual,report,buttons);pick();showDialog('钩索命中测试',board);
}

export function openCulture({showDialog,collection,save}){
  const shell=element('div'), select=element('select'), list=element('ol',null,'mv3-culture');
  const label=element('label','作品类型 ');
  for(const value of ['全部','电影','剧集','小说','漫画','游戏'])select.append(element('option',value));
  label.append(select);shell.append(label,list);
  function render(){
    list.replaceChildren();
    for(const [year,type,name,url] of culture.filter(row=>select.value==='全部'||row[1]===select.value)){
      const line=element('li');
      const title=element('a',name);title.href=url;title.target='_blank';title.rel='noopener noreferrer';
      const toggle=button(collection.includes(name)?'已标记':'加入追踪',()=>{
        const index=collection.indexOf(name);
        if(index<0)collection.push(name);else collection.splice(index,1);
        save();render();list.querySelector('[data-title="'+name+'"]')?.focus();
      });
      toggle.dataset.title=name;
      toggle.setAttribute('aria-pressed',String(collection.includes(name)));
      line.append(element('time',year),element('small',type),title,toggle);list.append(line);
    }
  }
  select.addEventListener('change',render);render();showDialog('星系作品发行年表',shell);
}

export function openGemGame({showDialog,score,assets}){
  const dialog=element('div',null,'mv3-game');
  const status=element('p','记住亮起晶体的顺序，依次点击对应晶体。');status.setAttribute('role','status');
  const grid=element('div',null,'mv3-gem-buttons');
  let sequence=[], at=0, serial=0, active=false;
  const pads=crystalColors.map(([label,color],index)=>{
    const pad=button(label,()=>tap(index));
    const crystal=element('span',null,'mv3-strip');crystal.setAttribute('aria-hidden','true');
    crystal.style.backgroundImage='url("'+assets+'crystal-emblem-'+color+'.png")';
    pad.prepend(crystal);grid.append(pad);return pad;
  });
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function reveal(){
    const token=++serial;active=false;at=0;
    sequence.push(Math.floor(Math.random()*pads.length));
    status.textContent='观察顺序 · 第 '+sequence.length+' 轮';
    for(const index of sequence){
      if(token!==serial||!dialog.isConnected)return;
      const pad=pads[index];
      pad.dataset.lit='true';status.textContent='提示 '+crystalColors[index][0];
      await wait(460);pad.dataset.lit='false';await wait(190);
    }
    if(token!==serial||!dialog.isConnected)return;
    active=true;status.textContent='轮到你了 · '+sequence.length+' 步';
  }
  function tap(index){
    if(!active)return;
    if(index!==sequence[at]){
      active=false;status.textContent='顺序有误。本局完成 '+(sequence.length-1)+' 轮';return;
    }
    at++;
    if(at===sequence.length){
      score(sequence.length);status.textContent='第 '+sequence.length+' 轮通过';
      if(sequence.length<12)reveal();
      else active=false;
    }
  }
  const start=button('开始新局',()=>{sequence=[];reveal();});
  dialog.append(status,grid,start);showDialog('晶体记忆街机',dialog);
}
