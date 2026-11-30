import { subjects, concepts } from '../../data/knowledge-atlas/catalog.js';
import { hp, svg, anchor, control, options, includesAll } from './ui.js';
import { uid } from './storage.js';

const kindName={subject:'学科',concept:'概念',article:'文章',paper:'文献'};
const typeName={hierarchy:'属于',citation:'资料收录',prereq:'知识前置',manual:'私人关联'};
const parents={network:'software',web:'software',ai:'software',python:'data',design:'product',english:'research',writing:'research'};
const prerequisites=[
 ['c:provenance','c:replication','复现记录需要追踪数据出处和处理步骤。'],
 ['c:route','c:version','部署流程与版本档案均应记录站点路由。']
];
export function mountGraph({q,store,articles,notify,refresh}){
  const plane=q('[data-plane]'),frame=q('[data-graph]'),form=q('[data-graph-form]');
  let selected='s:research',scale=1,dx=0,dy=0,drag=null,dragged=false,nodes=new Map(),edges=[];
  const applyTransform=()=>plane.setAttribute('transform','translate('+dx+' '+dy+') translate(360 190) scale('+scale+') translate(-360 -190)');
  function makeNodes(){
    const all=[];
    for(const [id,label] of Object.entries(subjects))all.push({key:'s:'+id,label,type:'subject',id});
    for(const [id,label,subject,note,url] of concepts)all.push({key:'c:'+id,label,note,url,subject,type:'concept'});
    for(const a of articles)all.push({key:'a:'+a.id,label:a.title,note:a.description,url:a.href,type:'article',subject:a.subjects});
    for(const p of store.get().papers)all.push({key:'p:'+p.id,label:p.title,note:[p.authors.join('、'),p.journal,p.year].filter(Boolean).join(' · '),url:p.url||(p.doi?'https://doi.org/'+p.doi:''),type:'paper',subject:p.subject});
    return new Map(all.map(n=>[n.key,n]));
  }
  function connections(){
    const graph=[];
    const add=(a,b,type,note,id)=>{if(nodes.has(a)&&nodes.has(b))graph.push({a,b,type,note,id});};
    for(const [to,from] of Object.entries(parents))add('s:'+to,'s:'+from,'hierarchy',subjects[to]+'归入本馆的'+subjects[from]+'导航。');
    for(const n of nodes.values()){
      if(n.type==='concept')add(n.key,'s:'+n.subject,'hierarchy','馆藏术语定义属于'+subjects[n.subject]+'。');
      if(n.type==='article')for(const s of n.subject)add(n.key,'s:'+s,'citation','站内文章按主题收录。');
      if(n.type==='paper')add(n.key,'s:'+n.subject,'citation','本地文献保存时选定的学科。');
    }
    add('c:index','a:binary-search','citation','这一概念直接链接站内二分专题。');
    for(const [a,b,note] of prerequisites)add(a,b,'prereq',note);
    for(const link of store.get().links)add(link.from,link.to,'manual',link.note,link.id);
    return graph;
  }
  function detail(){
    const target=q('[data-neighbors]');target.replaceChildren();
    const model=nodes.get(selected);
    if(!model){target.append(hp('p','选择节点查看邻接关系。'));return;}
    target.append(hp('p',kindName[model.type],'ka-code'),hp('h3',model.label));
    if(model.note)target.append(hp('p',model.note));
    if(model.url)target.append(anchor('打开原条目 ↗',model.url));
    const list=hp('ul');
    for(const edge of edges.filter(e=>[e.a,e.b].includes(selected))){
      const id=edge.a===selected?edge.b:edge.a;
      const li=hp('li');
      li.append(control(nodes.get(id).label,()=>pick(id)),hp('p',typeName[edge.type]+' · '+edge.note));
      if(edge.id)li.append(control('移除个人关联',()=>{
        try{store.commit(data=>data.links=data.links.filter(l=>l.id!==edge.id));refresh();}
        catch(error){notify(error.message);}
      }));
      list.append(li);
    }
    if(list.childNodes.length)target.append(list);else target.append(hp('p','当前无已登记的邻接关系。'));
  }
  function pick(id,focus=false){
    if(!nodes.has(id))return;
    selected=id;render(false);
    if(focus)Array.from(plane.querySelectorAll('[data-key]')).find(el=>el.dataset.key===id)?.focus();
  }
  const shorten=text=>Array.from(text).length>13?Array.from(text).slice(0,12).join('')+'…':text;
  function render(updates=true){
    if(updates){
      const from=form.elements.namedItem('from'),to=form.elements.namedItem('to');
      const lastFrom=from.value,lastTo=to.value;
      nodes=makeNodes();edges=connections();
      const items=[['','选择节点'],...[...nodes.values()].map(n=>[n.key,kindName[n.type]+' · '+n.label])];
      options(from,items);options(to,items);from.value=lastFrom;to.value=lastTo;
      if(!nodes.has(selected))selected='s:research';
    }
    const search=q('[data-graph-search]').value,kind=q('[data-graph-kind]').value;
    const candidates=[...nodes.values()].filter(n=>(!kind||kind===n.type)&&includesAll(search,n.label,n.note));
    const inFocus=new Set(edges.filter(e=>[e.a,e.b].includes(selected)).flatMap(e=>[e.a,e.b]));
    const neighbors=candidates.filter(n=>inFocus.has(n.key)&&n.key!==selected);
    const picked=nodes.get(selected);
    const others=candidates.filter(n=>!inFocus.has(n.key)&&n.key!==selected);
    const visible=search||kind?[...candidates.slice(0,44)]:[picked,...neighbors.slice(0,15),...others.slice(0,21)];
    const positions=new Map();
    visible.forEach((n,index)=>{
      if(n.key===selected){positions.set(n.key,[360,190]);return;}
      const ring=index<15,span=ring?15:Math.max(1,visible.length-15);
      const angle=(ring?index:index-15)*Math.PI*2/span-(Math.PI/2);
      positions.set(n.key,[360+Math.cos(angle)*(ring?180:287),190+Math.sin(angle)*(ring?101:154)]);
    });
    plane.replaceChildren();
    for(const {a,b,type} of edges){
      const start=positions.get(a),end=positions.get(b);
      if(start&&end)plane.append(svg('line',{x1:start[0],y1:start[1],x2:end[0],y2:end[1],class:'ka-'+type}));
    }
    for(const n of visible){
      const [x,y]=positions.get(n.key);
      const group=svg('g',{transform:'translate('+x+' '+y+')',role:'button',tabindex:0,'aria-label':kindName[n.type]+' '+n.label,'aria-pressed':n.key===selected,'data-node':n.type,'data-key':n.key});
      const title=svg('title');title.textContent=n.label;
      const label=svg('text',{y:21,'text-anchor':'middle'});label.textContent=shorten(n.label);
      group.append(title,svg('circle',{r:n.key===selected?11:7}),label);
      group.addEventListener('click',()=>{if(!dragged)pick(n.key,true);});
      group.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();pick(n.key,true);}});
      plane.append(group);
    }
    const matches=q('[data-graph-matches]');matches.replaceChildren();
    if(search||kind){
      matches.append(hp('p',candidates.length+(candidates.length>44?' 个结果，图中显示前 44 个。':' 个结果')));
      for(const n of candidates.slice(0,14))matches.append(control(n.label,()=>pick(n.key,true)));
    }
    detail();applyTransform();
  }
  q('[data-graph-search]').addEventListener('input',()=>render(false));
  q('[data-graph-kind]').addEventListener('change',()=>render(false));
  q('[data-section=graph]').querySelectorAll('[data-graph-command]').forEach(btn=>btn.addEventListener('click',()=>{
    const command=btn.dataset.graphCommand;
    if(command==='walk'){
      const edge=edges.find(e=>e.a===selected||e.b===selected);
      if(edge){const id=edge.a===selected?edge.b:edge.a;pick(id,true);q('[data-graph-path]').textContent='沿「'+typeName[edge.type]+'」到达 '+nodes.get(id).label;}
      return;
    }
    if(command==='path'){
      const from=form.elements.namedItem('from').value,to=form.elements.namedItem('to').value;
      if(!nodes.has(from)||!nodes.has(to)){q('[data-graph-path]').textContent='先在下方选择 A 和 B。';return;}
      const visited=new Map([[from,null]]),queue=[from];
      for(let i=0;i<queue.length&&!visited.has(to);i++){
        const u=queue[i];for(const e of edges){
          const target=e.a===u?e.b:e.b===u?e.a:'';
          if(target&&!visited.has(target)){visited.set(target,u);queue.push(target);}
        }
      }
      const chain=[];if(visited.has(to)){for(let id=to;id;id=visited.get(id))chain.unshift(nodes.get(id).label);}
      q('[data-graph-path]').textContent=chain.length?chain.join(' → '):'两节点之间暂未登记关联路径。';return;
    }
    if(command==='center'){scale=1;dx=dy=0;}
    else scale=Math.max(.65,Math.min(2.3,scale+(command==='plus'?.2:-.2)));
    applyTransform();
  }));
  frame.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('[data-node]'))return;
    dragged=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx,dy};
    frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const width=frame.querySelector('svg').clientWidth||720;
    dx=drag.dx+(e.clientX-drag.x)*720/width;dy=drag.dy+(e.clientY-drag.y)*720/width;
    dragged=true;applyTransform();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])frame.addEventListener(event,()=>{drag=null;setTimeout(()=>{dragged=false;},0);});
  frame.addEventListener('keydown',e=>{
    const movements={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]};
    if(!movements[e.key])return;
    e.preventDefault();const [x,y]=movements[e.key];dx+=x;dy+=y;applyTransform();
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const {from,to,note}=Object.fromEntries(new FormData(form));
    if(!nodes.has(from)||!nodes.has(to)||from===to||!note.trim()){notify('请选择不同的节点并填写关联依据。');return;}
    try{
      store.commit(data=>{
        if(data.links.some(e=>(e.from===from&&e.to===to||e.from===to&&e.to===from)&&e.note===note.trim()))throw new Error('同一关联已存在。');
        data.links.push({id:uid(),from,to,note});
      });
      form.reset();selected=from;refresh();notify('已保存个人知识关联。');
    }catch(error){notify(error.message);}
  });
  return {render,pick};
}
