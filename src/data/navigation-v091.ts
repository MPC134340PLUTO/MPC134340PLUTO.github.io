// V0.9.1: derive the shared destination registry from existing metadata, not a second full route list.
import galaxy from './galaxy-v02.json';
import { destinations, activities, normalizePath } from './navigation';
import installed from './navigation-v091-installed.json';
const art: Record<string,string> = {home:'station-icon.png',galaxy:'nav-galaxy.png',cabin:'lab-v06/mars.png',workbench:'terminal.png',memories:'lab-v06/earth.png',archive:'bookshelf.png',explore:'scope-display.png',solar:'nav-solar.png',observatory:'scope-optic-v43.png',collection:'nav-collection.png',hangar:'ship-icon.png','fleet-deck':'ship-icon.png',voyage:'nav-voyage.png',radio:'satellite-icon.png',oracle:'nav-oracle.png',friends:'nav-friends.png', 'obs-sky':'screen.png','obs-lab':'meter.png','obs-explore':'server.png','obs-research':'bookshelf.png','obs-credits':'terminal.png'};
const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const navArt = (id:string) => `${base}media/ui-v091/${art[id] || 'station-icon.png'}`;
const old = [...destinations, ...activities];
const valid = new Set(installed.routes.map(normalizePath));
export type NavTarget = {id:string; name:string; en:string; href:string; description:string; category:string; parentId:string|null; keywords:string[]; icon:string};
const existing:NavTarget[] = galaxy.nodes.filter(n=>valid.has(normalizePath(n.href))).map(n=>{
 const d=old.find(i=>normalizePath(i.href)===normalizePath(n.href));
 return {id:n.id,name:n.id==='oracle'?'星尘信标':(d?.name??n.name),en:n.id==='oracle'?'STARDUST BEACON':(d?.en??n.nameEn),href:n.href,description:n.id==='oracle'?'接收并收藏来自恒星的星光讯息':(d?.description??n.description),category:n.category,parentId:n.parentId,keywords:n.keywords,icon:navArt(n.id)};
});
const extras = [
 ['station','星际任务中心','MISSION CONTROL','/station/','星际任务、物品栏与领航员档案','任务 物品 收藏 成就 领航'], 
 ['fleet-deck','等距舰队甲板','FLEET DECK','/hangar/deck/','等距舰位、维修终端与舰队调度','舰船 甲板 船坞'], 
 ['obs-sky','真实天图','CELESTIAL ATLAS','/observatory/sky/','在线巡天及真实科学影像','星图 坐标 aladin CDS'],
 ['obs-lab','科学实验室','SCIENCE LAB','/observatory/lab/','五项可调参数的教学实验','凌星 光谱 透镜 双星 尺度'],
 ['obs-explore','开放式深空探索','DISCOVERY','/observatory/explore/','扫描、定位与未知信号识别','雷达 信号 知识网络'],
 ['obs-research','个人科研档案','RESEARCH FILE','/observatory/research/','汇总观测、实验及研究笔记','记录 笔记 导出'],
 ['obs-credits','观测站素材许可','CREDITS','/observatory/credits/','素材来源、署名与许可','版权 许可 来源']
];
export const registry:NavTarget[] = [...existing,...extras.filter(e=>valid.has(normalizePath(e[3]))).map(([id,name,en,href,description,words])=>({id,name,en,href,description,category:id==='station'?'hub':id==='fleet-deck'?'activity':'deep',parentId:id==='station'?'home':id==='fleet-deck'?'hangar':'observatory',keywords:words.split(' '),icon:navArt(id)}))];
export const findNav = (path:string) => [...registry].sort((a,b)=>b.href.length-a.href.length).find(n=>normalizePath(n.href)===normalizePath(path)||(n.href!=='/'&&normalizePath(path).startsWith(normalizePath(n.href)+'/')));
export const groups = [{id:'hub',name:'中央枢纽',en:'HUB'},{id:'personal',name:'个人星域',en:'PERSONAL'},{id:'knowledge',name:'知识星域',en:'KNOWLEDGE'},{id:'deep',name:'深空星域',en:'DEEP SPACE'},{id:'activity',name:'活动星域',en:'ACTIVITY'}];
