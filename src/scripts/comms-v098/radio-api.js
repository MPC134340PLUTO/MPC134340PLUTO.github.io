import { fingerprint, query } from './common.js';

const positive = n => Number.isSafeInteger(n) && n>0;
export const legacyKey = m => JSON.stringify([m.name,m.message,m.created_at]);
export const signalKey = m => {
  if (m.id) return String(m.id);
  const value=legacyKey(m);
  return 'old-'+fingerprint(value).toString(36)+'-'+fingerprint(value,7082145).toString(36);
};
function messages(payload) {
  return Array.isArray(payload?.messages) ? payload.messages.flatMap(m =>
    typeof m?.name==='string' && typeof m.message==='string' && typeof m.created_at==='string' ?
      [{id:positive(m.id)?m.id:null,name:m.name,message:m.message,created_at:m.created_at,
        replies:Number.isSafeInteger(m.reply_count)?m.reply_count:null}] : []) : [];
}
export function radioApi(base) {
  const api=(base||'').replace(/\/$/,'');
  async function request(path, payload, signal) {
    if (!api) throw Error('电台服务未配置。');
    const res = await fetch(api+path,{signal,credentials:'omit',...(payload?{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
    }:{})});
    if (!res.ok) throw Object.assign(Error('电台服务暂时不可用。'),{status:res.status});
    return res.json();
  }
  return {
    health:()=>request('/health/replies'),
    async page(cursor, signal) {
      const result=await request('/messages'+(cursor?'?before='+cursor:''),null,signal);
      return {entries:messages(result), next:positive(result.next_cursor)?result.next_cursor:null};
    },
    async comments(id,order,signal) {
      const reply=await request('/messages/'+id+'/comments'+(order?'?after='+order:''),null,signal);
      if (!Array.isArray(reply.comments)) throw Error('回响接口未启用。');
      return {next:positive(reply.next_cursor)?reply.next_cursor:null, records:reply.comments.filter(item=>
        positive(item?.id)&&typeof item.name==='string'&&typeof item.message==='string'&&typeof item.created_at==='string')};
    },
    send:(payload)=>request('/messages',payload),
    echo:(id,payload)=>request('/messages/'+id+'/comments',payload),
  };
}

let script;
function turnstile() {
  if(window.turnstile) return Promise.resolve(window.turnstile);
  script ??= new Promise((resolve,reject)=>{
    const node=document.createElement('script');
    node.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    node.async=true;
    node.onload=()=>window.turnstile?resolve(window.turnstile):reject(Error('验证服务不可用。'));
    node.onerror=()=>reject(Error('验证服务不可用。请刷新后重试。'));
    document.head.append(node);
  });
  return script;
}
export function protectForm(form,sitekey,submit) {
  const q=query(form), button=form.querySelector('[type=submit]');
  let token='', widget=null, service, busy=false;
  const status=text=>{q('send-status').textContent=text;};
  const enable=()=>{button.disabled=busy||!token;};
  let starting=false;
  async function start() {
    if(widget!==null||starting) return;
    if (!sitekey){status('验证服务未配置。');return;}
    starting=true;
    try{
      service=await turnstile();
      widget=service.render(q('challenge'),{sitekey,
        callback:value=>{token=value;enable();status('验证完成，可以发送。');},
        'expired-callback':()=>{token='';enable();status('验证已过期。');},
        'error-callback':()=>{token='';enable();status('验证暂不可用。');},
      });
    }catch(error){status(error.message);}
    finally{starting=false;}
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!token||busy) return;
    const data=new FormData(form);
    const name=String(data.get('name')??'').trim(), message=String(data.get('message')??'').trim();
    if (!name||!message){status('请填写呼号与讯息。');return;}
    busy=true;enable();status('正在发送…');
    try {
      await submit({name,message,website:data.get('website'),token});
    } catch (error) {
      status(error.status===429?'发送过于频繁，请稍后再试。':error.status===404?'当前讯息已不可用，或回响接口尚未启用。':error.message);
    } finally {
      token='';busy=false;enable();
      if(widget!==null) { try{service.reset(widget);}catch{} }
    }
  });
  return {start,status,get busy(){return busy;}};
}
