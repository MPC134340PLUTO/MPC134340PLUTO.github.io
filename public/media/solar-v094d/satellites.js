(()=>{'use strict';
const base='/media/solar-v094d/art/';
// Rounded mean radii, GM and densities from JPL SSD satellite physical parameters.
const records=[
 ['io','木卫一','Io','jupiter',1821.49,5959.91547,3.5276,'潮汐加热驱动活跃火山活动。'],
 ['europa','木卫二','Europa','jupiter',1560.80,3202.71210,3.0130,'冰壳下可能存在全球性液态海洋。'],
 ['ganymede','木卫三','Ganymede','jupiter',2631.20,9887.83275,1.9416,'太阳系最大的卫星，拥有内禀磁场。'],
 ['callisto','木卫四','Callisto','jupiter',2410.30,7179.28340,1.8340,'古老表面保存大量撞击构造。'],
 ['titan','土卫六','Titan','saturn',2574.76,8978.13710,1.8814,'浓厚含氮大气与甲烷循环。'],
 ['triton','海卫一','Triton','neptune',1352.60,1428.49546,2.0649,'逆行公转，存在氮冰地貌。']];
const root=()=>document.getElementById('sol94-moons');
function showSatellites(parent){const el=root();if(!el)return;const list=records.filter(r=>r[3]===parent);el.replaceChildren();el.hidden=!list.length;if(!list.length)return;
 const title=document.createElement('h3');title.textContent='所属卫星 / SATELLITE INDEX';const nav=document.createElement('div');nav.className='sol94-moon-list';const detail=document.createElement('div');detail.className='sol94-moon-detail';el.append(title,nav,detail);
 const select=r=>{for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.id===r[0]));detail.replaceChildren();const img=document.createElement('img');img.src=base+r[0]+'.png';img.alt=r[1]+'程序化艺术示意';const desc=document.createElement('div');const h=document.createElement('h4');h.textContent=r[1]+' / '+r[2];const p=document.createElement('p');p.textContent=r[7];const data=document.createElement('dl');for(const [k,v] of [['平均半径',r[4].toLocaleString('zh-CN')+' km'],['平均密度',r[6].toFixed(3)+' g/cm³'],['球形近似重力',(r[5]*1000/r[4]**2).toFixed(2)+' m/s²']]){const row=document.createElement('div');const dt=document.createElement('dt');const dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;row.append(dt,dd);data.append(row)}const a=document.createElement('a');a.href='https://ssd.jpl.nasa.gov/sats/phys_par/';a.target='_blank';a.rel='noopener';a.textContent='JPL 数据 · 艺术示意 ↗';desc.append(h,p,data,a);detail.append(img,desc)};
 for(const r of list){const b=document.createElement('button');b.type='button';b.dataset.id=r[0];const img=document.createElement('img');img.alt='';img.src=base+r[0]+'.png';const t=document.createElement('span');t.textContent=r[1];b.append(img,t);b.addEventListener('click',()=>select(r));nav.append(b)}select(list[0]);}
 window.PUSolar94={showSatellites};
})();
