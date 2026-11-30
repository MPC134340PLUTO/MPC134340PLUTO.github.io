import { hp, svg, press, download } from './ui.js';
import { cell } from './bib.js';

const modes={
 scatter:['散点图','每行 X,Y[,样品名]。数值单位沿用输入。','1,12,A\n2,16,B\n3,14,C\n4,24,D','X','Y'],
 line:['折线图','每行 X,Y[,样品名]。折线按 X 从小到大连接。','1,12,A\n2,16,B\n3,14,C\n4,24,D','X','Y'],
 bars:['柱状图','每行 类别,数值。零为基线，允许负数。','草稿,8\n初校,14\n已归档,6','阶段','数量'],
 stats:['基础统计','单列数据，每行一个数。标准差按总体定义。','12\n16\n14\n24','',''],
 unit:['单位换算','支持 mm/cm/m/km，mg/g/kg，ms/s/min/h，C/F/K。源与目标必须同类。','25','C','F'],
 text:['整理文本','去掉空行和行首尾空白，按原顺序保留唯一行。','线索一\n线索二\n线索一','',''],
};
const units={mm:['length',.001],cm:['length',.01],m:['length',1],km:['length',1000],mg:['mass',.001],g:['mass',1],kg:['mass',1000],ms:['time',.001],s:['time',1],min:['time',60],h:['time',3600],C:['temp',1,273.15],F:['temp',5/9,255.3722222222222],K:['temp',1,0]};
function numeric(input){
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(input??''))throw new Error('数据包含空值或非数字。');
  const value=Number(input);
  if(!Number.isFinite(value)||Math.abs(value)>1e15)throw new Error('数值超出允许范围。');
  return value;
}
const tidy=n=>Number(n.toPrecision(10));
function splitRow(row){
  const values=[];let current='',open=false,closed=false;
  for(let i=0;i<row.length;i++){
    const c=row[i];
    if(c==='"'&&open){
      if(row[i+1]==='"'){current+='"';i++;}else{open=false;closed=true;}
    }else if(c===','&&!open){values.push(current.trim());current='';closed=false;}
    else if(c==='"'&&!open&&!closed&&!current.trim()){current='';open=true;}
    else if(c==='"'||closed&&!/\s/.test(c))throw new Error('CSV 引号格式不正确。');
    else current+=c;
  }
  if(open)throw new Error('CSV 引号未闭合。');
  values.push(current.trim());return values;
}
export function calculate(mode,raw,xLabel,yLabel){
  const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(!lines.length||lines.length>300)throw new Error('请输入 1–300 行数据。');
  if(mode==='text')return {table:[['文本'],...[...new Set(lines)].map(v=>[v])]};
  if(mode==='unit'){
    const a=units[xLabel],b=units[yLabel];
    if(!a||!b||a[0]!==b[0])throw new Error('请填写可识别、同类别的单位。');
    return {table:[['输入',xLabel,'输出',yLabel],...lines.map(s=>{
      const n=numeric(s),base=n*a[1]+(a[2]||0);
      if(a[0]==='temp'&&base< -1e-9)throw new Error('换算后的绝对温度小于零。');
      return [n,xLabel,tidy((Math.max(a[0]==='temp'?0:-Infinity,base)-(b[2]||0))/b[1]),yLabel];
    })]};
  }
  if(mode==='stats'){
    const values=lines.map(numeric).sort((a,b)=>a-b),n=values.length;
    const mean=values.reduce((a,b)=>a+b,0)/n;
    const sd=Math.sqrt(values.reduce((acc,x)=>acc+(x-mean)**2,0)/n);
    return {table:[['数量','最小','最大','均值','中位数','总体标准差'],[n,values[0],values.at(-1),tidy(mean),tidy((values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2),tidy(sd)]]};
  }
  const group=mode==='bars';
  const data=lines.map((row,i)=>{
    const [x,y,name]=splitRow(row);
    if(group&&!x)throw new Error('柱状类别不能为空。');
    return {x:group?i:numeric(x),y:numeric(y),name:group?x:name||''};
  });
  if(mode==='line')data.sort((a,b)=>a.x-b.x);
  return {data,table:group?[[xLabel||'类别',yLabel||'数值'],...data.map(p=>[p.name,p.y])]:[[xLabel||'X',yLabel||'Y','标签'],...data.map(p=>[p.x,p.y,p.name])]};
}
const extent=(l,zero=false)=>{
  if(zero)l=[...l,0];
  const lo=Math.min(...l),hi=Math.max(...l);
  return lo===hi?[lo-1,hi+1]:[lo,hi];
};
function chart(mode,data,xTitle,yTitle){
  const group=mode==='bars',s=svg('svg',{viewBox:'0 0 590 340',role:'img','aria-label':modes[mode][0]});
  const [a,b]=group?[-.5,data.length-.5]:extent(data.map(p=>p.x));
  const [c,d]=extent(data.map(p=>p.y),group);
  const x=v=>62+(v-a)/(b-a)*494,y=v=>282-(v-c)/(d-c)*247;
  function label(value,xx,yy,align='start'){const z=svg('text',{x:xx,y:yy,'text-anchor':align});z.textContent=value;s.append(z);}
  for(let i=0;i<=5;i++){
    const n=c+(d-c)*i/5,yy=y(n);
    s.append(svg('line',{x1:62,x2:556,y1:yy,y2:yy}));
    label(tidy(n),57,yy+4,'end');
    if(!group){const v=a+(b-a)*i/5;label(tidy(v),x(v),301,'middle');}
  }
  label(yTitle,65,21);label(xTitle,310,334,'middle');
  if(mode==='line')s.append(svg('polyline',{points:data.map(p=>x(p.x)+','+y(p.y)).join(' ')}));
  for(const p of data){
    const width=Math.min(48,390/data.length),qy=y(p.y);
    const mark=group?svg('rect',{x:x(p.x)-width/2,y:Math.min(qy,y(0)),width,height:Math.max(1,Math.abs(y(0)-qy)),fill:'#d3a06c'}):svg('circle',{cx:x(p.x),cy:qy,r:5});
    const t=svg('title');t.textContent=[p.name,p.y].join(' ');mark.append(t);s.append(mark);
    if(group&&data.length<=12)label(p.name.slice(0,8),x(p.x),303,'middle');
  }
  return s;
}
export function mountCharts({q,notify}){
  const form=q('[data-chart-form]'),output=q('[data-chart-output]');
  const buttons=[...q('[data-section=charts]').querySelectorAll('[data-chart-mode]')];
  let mode='scatter',result;
  function execute(){
    result=undefined;output.replaceChildren();
    const data=form.elements.namedItem('data').value,x=form.elements.namedItem('x').value.trim(),y=form.elements.namedItem('y').value.trim();
    try{
      result=calculate(mode,data,x,y);
      const table=hp('table'),head=hp('thead'),header=hp('tr'),body=hp('tbody');
      result.table[0].forEach(v=>header.append(hp('th',v)));head.append(header);
      result.table.slice(1).forEach(row=>{const el=hp('tr');row.forEach(v=>el.append(hp('td',v)));body.append(el);});table.append(head,body);
      if(result.data)output.append(chart(mode,result.data,x,y));
      const section=hp('div',null,'ka-analysis-table');section.append(table);output.append(section);
    }catch(e){output.append(hp('p',e.message,'ka-empty'));}
  }
  function choose(value){
    mode=value;const [,guide,data,x,y]=modes[mode];
    q('[data-chart-guide]').textContent=guide;
    form.elements.namedItem('data').value=data;
    for(const [key,value] of [['x',x],['y',y]]){
      const n=form.elements.namedItem(key);n.value=value;n.closest('label').hidden=['stats','text'].includes(mode);
    }
    buttons.forEach(b=>press(b,b.dataset.chartMode===mode));execute();
  }
  buttons.forEach(b=>b.addEventListener('click',()=>choose(b.dataset.chartMode)));
  form.addEventListener('submit',e=>{e.preventDefault();execute();});
  // CSV file import intentionally disabled; text input remains.
  q('[data-action=chart-export]').addEventListener('click',()=>{
    if(!result){notify('请先取得有效结果。');return;}
    download('knowledge-atlas-'+mode+'.csv','\uFEFF'+result.table.map(r=>r.map(cell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
  });
  choose(mode);
}
