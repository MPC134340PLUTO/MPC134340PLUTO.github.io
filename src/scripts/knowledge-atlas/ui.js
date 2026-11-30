export const hp = (tag, value, css) => {
  const node=document.createElement(tag);
  if(value!==undefined && value!==null)node.textContent=value;
  if(css)node.className=css;
  return node;
};
export function control(label,onclick){
  const button=hp('button',label);
  button.type='button';button.addEventListener('click',onclick);
  return button;
}
export function anchor(label,url){
  const a=hp('a',label);a.href=url;
  if(/^https?:/.test(url)){a.target='_blank';a.rel='noopener noreferrer';}
  return a;
}
export function options(select,values){
  select.replaceChildren(...values.map(([value,label])=>new Option(label,value)));
}
export function svg(tag,attrs={}){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
  return node;
}
export const query=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().trim();
export const includesAll=(q,...fields)=>query(q).split(/\s+/).every(term=>query(fields.flat().join(' ')).includes(term));
export const press=(node,value)=>node?.setAttribute('aria-pressed',String(Boolean(value)));
export function download(name,material,type='application/json'){
  const content=new Blob([material],{type});
  const url=URL.createObjectURL(content);
  const a=hp('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function field(name,label,value='',kind='text',choices=[]) {
  const row=hp('label',label,kind==='textarea'?'ka-wide':'');
  const node=kind==='textarea'?hp('textarea'):kind==='select'?hp('select'):hp('input');
  node.name=name;
  if(kind==='select')options(node,choices);
  else if(kind==='textarea'){node.rows=3;node.maxLength=12000;}
  else{node.type=kind;if(kind!=='number')node.maxLength=1200;}
  node.value=value??'';
  row.append(node);
  return {row,node};
}
