import { cleanDOI, paper, safeURL } from './storage.js';
const known=new Set(['author','editor','title','journal','journaltitle','booktitle','publisher','year','date','doi','url','keywords','note']);
const escaped=(value,index)=>{let n=0;for(let i=index-1;value[i]==='\\';i--)n++;return n%2!==0;};
function splitAuthors(text){
  let depth=0,last=0;const authors=[];
  for(let i=0;i<text.length;i++){
    if(escaped(text,i))continue;
    if(text[i]==='{')depth++;
    else if(text[i]==='}')depth--;
    else if(depth===0&&/\s/.test(text[i])){
      const separator=text.slice(i).match(/^\s+and\s+/i);
      if(separator){authors.push(text.slice(last,i));i+=separator[0].length-1;last=i+1;}
    }
  }
  authors.push(text.slice(last));
  return authors.map(a=>a.trim()).filter(Boolean);
}
export function parseBib(input){
  let i=0;const items=[],warnings=[];
  const skip=()=>{while(i<input.length){if(/\s/.test(input[i]))i++;else if(input[i]==='%'){while(i<input.length&&input[i]!=='\n')i++;}else break;}};
  const bad=msg=>{throw new Error(msg+'（字符 '+(i+1)+'）。');};
  const word=()=>{const match=input.slice(i).match(/^[a-z][a-z0-9_-]*/i);if(!match)bad('预期字段名');i+=match[0].length;return match[0].toLowerCase();};
  function block(opener){
    const closer=opener==='{'?'}':opener==='('?')':'"';
    const start=++i;let depth=0;
    while(i<input.length){
      const c=input[i];
      if(escaped(input,i)){i++;continue;}
      if(c===closer&&depth===0)return input.slice(start,i++);
      if(c==='{')depth++;
      else if(c==='}')depth--;
      i++;
    }
    bad('未闭合字段');
  }
  function value(){
    skip();const c=input[i];
    if(c==='{'||c==='"')return block(c).replace(/\s+/g,' ').trim();
    const m=input.slice(i).match(/^\d+/);
    if(m){i+=m[0].length;return m[0];}
    bad('当前导入不解析 BibTeX 字符串宏，请先展开宏');
  }
  skip();
  while(i<input.length){
    if(input[i++]!=='@')bad('预期 BibTeX 条目');
    const type=word();
    skip();
    const opener=input[i],end=opener==='{'?'}':')';
    if(opener!=='{'&&opener!=='(')bad('条目缺少括号');
    if(['comment','preamble'].includes(type)){block(opener);warnings.push('跳过 '+type+' 块。');skip();continue;}
    if(type==='string')bad('检测到 @string，请先展开字符串宏');
    i++;
    const keyStart=i;
    while(i<input.length&&input[i]!==','&&input[i]!==end)i++;
    if(input[i]!==',')bad('缺少文献键或字段');
    const citation=input.slice(keyStart,i++).trim();
    const fields={};
    for(;;){
      skip();
      if(input[i]===end){i++;break;}
      const field=word();
      skip();if(input[i++]!=='=')bad('字段应包含等号');
      const text=value();
      if(!known.has(field))warnings.push(citation+'：未导入 '+field+' 字段。');
      if(Object.hasOwn(fields,field))bad('重复字段 '+field);
      fields[field]=text;
      skip();
      if(input[i]===',')i++;
      else if(input[i]!==end)bad('字段应以逗号分隔，暂不支持 # 字段拼接');
    }
    if(!fields.author&&fields.editor)warnings.push(citation+'：编者未作为作者导入。');
    if(fields.date&&!fields.year&&!/^\d{4}/.test(fields.date))warnings.push(citation+'：未识别日期。');
    items.push(paper({title:fields.title,authors:splitAuthors(fields.author||''),journal:fields.journal||fields.journaltitle||fields.booktitle||fields.publisher,year:fields.year||fields.date?.match(/^\d{4}/)?.[0],doi:fields.doi,url:fields.url,keywords:fields.keywords,note:fields.note}));
    if(items.length>1000)bad('最多导入 1000 条');
    skip();
  }
  if(!items.length)throw new Error('没有可导入的文献条目。');
  return {items,warnings};
}
function braceEscape(s){
  const text=String(s||'').replace(/\s+/g,' ');
  let depth=0;
  for(let i=0;i<text.length;i++){
    if(escaped(text,i))continue;
    if(text[i]==='{')depth++;
    if(text[i]==='}')depth--;
    if(depth<0)break;
  }
  return depth!==0?text.replace(/(?<!\\)[{}]/g,'\\$&'):text;
}
export function toBib(items){
  return items.map((p,index)=>{
    const fields={title:p.title,author:p.authors.join(' and '),journal:p.journal,year:p.year,doi:p.doi,url:p.url,keywords:p.keywords,note:p.note};
    return '@article{ka'+(index+1)+',\n'+Object.entries(fields).filter(([,v])=>v).map(([k,v])=>'  '+k+' = {'+braceEscape(v)+'}').join(',\n')+'\n}';
  }).join('\n\n');
}
export const cell=value=>{
  let s=String(value??'');
  if(typeof value!=='number'&&(/^\s*[=+@-]|^[\t\r]/.test(s)))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
};
export function toPaperCSV(items){
  return '\uFEFF'+[['title','authors','journal','year','doi','url','subject','keywords','progress','favorite'],...items.map(p=>[p.title,p.authors.join('; '),p.journal,p.year,p.doi,p.url,p.subject,p.keywords,p.progress,p.favorite])].map(row=>row.map(cell).join(',')).join('\r\n');
}
const cache=new Map();
let active,last=0;
export async function lookupDOI(input){
  const doi=cleanDOI(input);
  if(!doi)throw new Error('请填写有效 DOI。');
  if(cache.has(doi))return cache.get(doi);
  if(active||Date.now()-last<1200)throw new Error('查询正在进行，请稍候。');
  active=true;last=Date.now();
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8500);
  try{
    const response=await fetch('https://api.crossref.org/works/'+doi.split('/').map(encodeURIComponent).join('/'),{signal:abort.signal,credentials:'omit',headers:{accept:'application/json'}});
    if(response.status===429)throw new Error('Crossref 达到查询限额，请稍后重试或手动填写。');
    if(response.status===404)throw new Error('Crossref 未找到 DOI。可手动填写。');
    if(!response.ok)throw new Error('Crossref 返回 HTTP '+response.status+'。可手动填写。');
    const p=(await response.json()).message;
    if(!p?.title?.[0]||cleanDOI(p.DOI)!==doi)throw new Error('Crossref 没有返回可用题录。');
    const records=p.author??[];
    const year=p.published?.['date-parts']?.[0]?.[0]??p.issued?.['date-parts']?.[0]?.[0];
    const result=paper({title:p.title[0].replace(/<[^>]+>/g,''), authors:records.map(a=>a.name||[a.given,a.family].filter(Boolean).join(' ')),journal:p['container-title']?.[0],year,doi,url:safeURL(p.URL)||'https://doi.org/'+doi});
    if(cache.size>=40)cache.delete(cache.keys().next().value);
    cache.set(doi,result);return result;
  }catch(error){
    if(error.name==='AbortError'||error instanceof TypeError)throw new Error('DOI 查询超时或网络不可用，可继续手动填写。');
    throw error;
  }finally{clearTimeout(timer);active=false;}
}
