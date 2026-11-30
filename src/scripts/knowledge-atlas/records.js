import { subjects } from '../../data/knowledge-atlas/catalog.js';
import { hp, control, anchor, field, includesAll, press, download } from './ui.js';
import { fileLimit, paper, project, mergePapers } from './storage.js';
import { parseBib, toBib, toPaperCSV, lookupDOI } from './bib.js';

const choose=Object.entries(subjects);
const paperFields=[
  ['title','标题'],['authors','作者顺序（每行一人或用分号分隔）','textarea'],
  ['journal','期刊或来源'],['year','年份'],['doi','DOI'],['url','原文链接','url'],
  ['subject','学科','select',choose],['keywords','关键词'],['progress','阅读进度','select',['待读','阅读中','读完'].map(s=>[s,s])],
  ['shelf','专题文献架'],['rating','个人评价','textarea'],['note','阅读笔记','textarea'],
  ['question','为什么研究','textarea'],['method','如何研究','textarea'],['result','主要结果','textarea'],
  ['meaning','科学意义','textarea'],['limits','局限与争议','textarea'],['figures','关键图表编号及解读','textarea'],
  ['unknown','尚未理解的问题','textarea'],['terms','关联术语','textarea']
];
const projectFields=[
  ['title','项目名称'],['question','研究问题','textarea'],['goals','研究目标','textarea'],
  ['tasks','任务清单（每行一项）','textarea'],['methods','研究方法','textarea'],['evidence','关键证据','textarea'],
  ['experiments','实验记录','textarea'],['data','数据记录','textarea'],['next','下一步计划','textarea'],
  ['draft','创意草稿','textarea'],['code','代码与技术笔记','textarea'],['milestone','版本或成果','textarea'],['progress','进度百分比','number']
];
export function mountRecords(context){
  const {root,q,store,notify,show,close,refresh}=context;
  const bind=(selector,event,fn)=>q(selector).addEventListener(event,fn);
  const submit=(form,label)=>{const button=hp('button',label);button.type='submit';form.append(button);return button;};
  const ask=(title,text,fn)=>{
    const body=hp('div');body.append(hp('p',text),control('确认',fn),control('取消',close));show(title,body);
  };
  function apply(change,message){
    try{store.commit(change);refresh();if(message)notify(message);return true;}
    catch(error){notify(error.name==='QuotaExceededError'?'本地空间不足。请导出备份后再调整。':error.message);return false;}
  }
  function render(){
    const text=q('[data-paper-q]').value,subject=q('[data-paper-subject]').value,progress=q('[data-paper-progress]').value,favorite=q('[data-paper-fav]').checked;
    const shelfFilter=q('[data-paper-shelf]').value;
    const papers=store.get().papers.filter(p=>includesAll(shelfFilter,p.shelf)&&(!subject||subject===p.subject)&&(!progress||progress===p.progress)&&(!favorite||p.favorite)&&includesAll(text,p.title,p.authors,p.doi,p.journal,p.keywords,p.shelf))
                  .sort((a,b)=>b.updated-a.updated);
    const drawer=q('[data-papers]');drawer.replaceChildren();
    if(!papers.length)drawer.append(hp('p','暂无符合条件的论文。可新建、查询 DOI 或导入馆藏。','ka-empty'));
    for(const p of papers){
      const card=hp('article'),actions=hp('div',null,'ka-actions');
      card.append(hp('small',[p.progress,subjects[p.subject]||p.subject,p.year,p.shelf].filter(Boolean).join(' · ')),hp('h3',p.title),hp('p',[p.authors.join('，'),p.journal].filter(Boolean).join(' · ')));
      if(p.doi)card.append(anchor(p.doi,'https://doi.org/'+p.doi));
      else if(p.url)card.append(anchor('原文页面 ↗',p.url));
      if(p.question||p.result||p.note)card.append(hp('p',(p.question||p.result||p.note).slice(0,125)));
      const keep=control(p.favorite?'已收藏':'收藏',()=>apply(data=>{
        const row=data.papers.find(x=>x.id===p.id);if(row)row.favorite=!row.favorite;
      }));
      press(keep,p.favorite);
      actions.append(control('编辑与精读',()=>editPaper(p)),keep,control('删除',()=>ask('删除文献','删除「'+p.title+'」，项目与图谱会移除其引用。',()=>{
        if(apply(data=>{
          data.papers=data.papers.filter(row=>row.id!==p.id);
          data.projects.forEach(row=>row.papers=row.papers.filter(id=>id!==p.id));
          data.links=data.links.filter(l=>l.from!=='p:'+p.id&&l.to!=='p:'+p.id);
        },'已删除文献。'))close();
      })));
      card.append(actions);drawer.append(card);
    }
    const projects=q('[data-projects]');projects.replaceChildren();
    const visible=store.get().projects.filter(x=>!x.archived||q('[data-project-archived]').checked);
    if(!visible.length)projects.append(hp('p','此浏览器暂无待显示科研项目。','ka-empty'));
    for(const p of visible){
      const card=hp('article');card.append(hp('small',(p.archived?'已归档 · ':'')+p.progress+'%'),hp('h3',p.title));
      if(p.question)card.append(hp('p',p.question.slice(0,160)));
      if(p.next)card.append(hp('p','下一步 · '+p.next.slice(0,160)));
      if(p.papers.length){
        const titles=p.papers.map(id=>store.get().papers.find(row=>row.id===id)?.title).filter(Boolean);
        card.append(hp('p','关联文献 · '+titles.join('、')));
      }
      const actions=hp('div',null,'ka-actions');
      actions.append(control('编辑',()=>editProject(p)),control(p.archived?'取消归档':'归档',()=>apply(data=>{
        const row=data.projects.find(item=>item.id===p.id);if(row)row.archived=!row.archived;
      },'项目状态已更新。')),control('删除',()=>ask('删除项目','删除「'+p.title+'」及其项目记录？',()=>{
        if(apply(data=>data.projects=data.projects.filter(x=>x.id!==p.id),'已删除项目。'))close();
      })));
      card.append(actions);projects.append(card);
    }
  }
  function editPaper(existing){
    const form=hp('form'),ref={};
    for(const [key,label,kind='text',choices] of paperFields){
      const current=key==='authors'?existing?.authors.join('\n'):existing?.[key] || (key==='subject'?'research':'');
      const selections=key==='subject'&&existing?.subject&&!subjects[existing.subject]?[...choices,[existing.subject,existing.subject+'（旧分类）']]:choices;
      const {row,node}=field(key,label,current,kind,selections);
      if(key==='title'){node.required=true;node.maxLength=500;}
      if(key==='year'){node.inputMode='numeric';node.maxLength=4;}
      if(key==='progress'&&!existing)node.value='待读';
      form.append(row);ref[key]=node;
    }
    const error=hp('p',null,'ka-wide');error.setAttribute('role','alert');
    const lookup=control('查询 DOI',async()=>{
      lookup.disabled=true;error.textContent='正在请求 Crossref 题录…';
      try{
        const result=await lookupDOI(ref.doi.value);
        for(const id of ['title','authors','journal','year','url','doi']){
          if(!result[id]||(id!=='doi'&&ref[id].value.trim()))continue;
          ref[id].value=Array.isArray(result[id])?result[id].join('\n'):result[id];
        }
        error.textContent='已填入空白字段。原有手动内容仍在。';
      }catch(ex){error.textContent=ex.message;}
      finally{lookup.disabled=false;}
    });
    ref.doi.parentElement.append(lookup);
    const favorite=field('favorite','收藏这篇文献','','checkbox');
    favorite.node.checked=!!existing?.favorite;favorite.row.className='ka-check';form.append(favorite.row,error);
    submit(form,'保存文献');form.append(control('取消',close));
    form.addEventListener('submit',e=>{
      e.preventDefault();error.textContent='';
      try{
        const value=paper({...Object.fromEntries(new FormData(form)),id:existing?.id,favorite:favorite.node.checked,updated:Date.now()});
        store.commit(data=>{
          if(value.doi&&data.papers.some(p=>p.doi===value.doi&&p.id!==value.id))throw new Error('该 DOI 已经存在。请使用已有记录。');
          const index=data.papers.findIndex(p=>p.id===value.id);
          if(index<0)data.papers.unshift(value);else data.papers[index]=value;
        });
        close();refresh();notify('文献已保存。');
      }catch(ex){error.textContent=ex.name==='QuotaExceededError'?'浏览器存储空间不足。':ex.message;}
    });
    show(existing?'编辑文献与精读':'新增文献',form);
  }
  function editProject(existing){
    const form=hp('form');
    for(const [key,label,kind='text'] of projectFields){
      const {row,node}=field(key,label,existing?.[key]??(key==='progress'?0:''),kind);
      if(key==='title')node.required=true;
      if(key==='progress'){node.min=0;node.max=100;node.step=1;}
      form.append(row);
    }
    const association=field('papers','关联文献（按 Ctrl 或 Command 多选）','','select',store.get().papers.map(p=>[p.id,p.title]));
    association.node.multiple=true;association.row.className='ka-wide';
    for(const o of association.node.options)o.selected=existing?.papers.includes(o.value);
    const error=hp('p',null,'ka-wide');error.setAttribute('role','alert');
    form.append(association.row,error);submit(form,'保存项目');form.append(control('取消',close));
    form.addEventListener('submit',e=>{
      e.preventDefault();
      try{
        const data=new FormData(form);
        const value=project({...Object.fromEntries(data),papers:data.getAll('papers'),id:existing?.id,archived:existing?.archived,updated:Date.now()});
        store.commit(current=>{
          const i=current.projects.findIndex(p=>p.id===value.id);
          if(i<0)current.projects.unshift(value);else current.projects[i]=value;
        });
        close();refresh();notify('项目已保存。');
      }catch(ex){error.textContent=ex.message;}
    });
    show(existing?'编辑科研项目':'新建科研项目',form);
  }
  for(const selector of ['[data-paper-q]','[data-paper-shelf]','[data-paper-subject]','[data-paper-progress]','[data-paper-fav]','[data-project-archived]'])bind(selector,'input',render);
  bind('[data-action=new-paper]','click',()=>editPaper());
  bind('[data-action=new-project]','click',()=>editProject());
  bind('[data-action=bib-export]','click',()=>download('knowledge-atlas.bib',toBib(store.get().papers),'text/plain;charset=utf-8'));
  bind('[data-action=paper-csv]','click',()=>download('knowledge-atlas-papers.csv',toPaperCSV(store.get().papers),'text/csv;charset=utf-8'));
  bind('[data-action=paper-json]','click',()=>download('knowledge-atlas-papers.json',JSON.stringify({format:'mpc-knowledge-papers',version:1,papers:store.get().papers},null,2)));
  bind('[data-action=projects-export]','click',()=>download('knowledge-atlas-projects.json',JSON.stringify({format:'mpc-knowledge-projects',version:1,projects:store.get().projects},null,2)));
  // File import intentionally disabled in public build.
  bind('[data-action=backup-export]','click',()=>{
    const text=JSON.stringify(store.exportAll(),null,2);
    if(new Blob([text]).size>fileLimit){notify('备份超过 4 MB。请归整资料后导出。');return;}
    download('knowledge-atlas-backup.json',text);
  });
  // File import intentionally disabled in public build.
  return {render};
}
