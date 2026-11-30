import { date } from './store.js';

export function fileType(file){
 const ext=file.name.split('.').pop().toLowerCase();
 return {pdf:'application/pdf',txt:'text/plain',md:'text/markdown',markdown:'text/markdown',jpg:'image/jpeg',
  jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif'}[ext]||'';
}
function pdfToken(token){
  if(token.startsWith('<')){
    const hex=token.slice(1,-1).replace(/\s/g,'');
    const pieces=(hex.length%2?hex+'0':hex).match(/../g)||[];
    const raw=Uint8Array.from(pieces,p=>parseInt(p,16));
    if(raw[0]===254&&raw[1]===255)return new TextDecoder('utf-16be').decode(raw.slice(2));
    return new TextDecoder('windows-1252').decode(raw);
  }
  return token.slice(1,-1).replace(/\\([0-7]{1,3}|\r\n|\n|.)/g,(_,x)=>{
    if(/^[0-7]/.test(x))return String.fromCharCode(parseInt(x,8));
    return {t:'\t',r:'\r',n:'\n',b:'\b',f:'\f','\n':'','\r\n':''}[x]??x;
  });
}
function pdfWords(value){
 const strings=/\((?:\\[\s\S]|[^()\\]|\([^()]*\))*\)|<[a-f0-9\s]+>/gi;
 const out=[];
 for(const m of value.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)){
   for(const z of m[1].matchAll(/(\[(?:[\s\S]*?)\]\s*TJ|\((?:\\[\s\S]|[^()\\]|\([^()]*\))*\)\s*(?:Tj|')|<[a-f0-9\s]+>\s*Tj)/gi)){
     out.push([...z[0].matchAll(strings)].map(s=>pdfToken(s[0])).join(''));
     if(out.length>5000)return out.join('\n');
   }
 }
 return out.join('\n');
}
async function inflateLimited(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 const reader=stream.getReader();const parts=[];let len=0;
 try{
  while(true){
    const {done,value}=await reader.read();if(done)break;
    len+=value.length;
    if(len>3*1024*1024)throw Error('页面流过大。');
    parts.push(value);
  }
 }finally{await reader.cancel().catch(()=>{});}
 return new TextDecoder('windows-1252').decode(await new Blob(parts).arrayBuffer());
}
export async function extractPDF(blob){
 const bytes=new Uint8Array(await blob.arrayBuffer());
 const doc=new TextDecoder('windows-1252').decode(bytes);
 if(/\/Encrypt\b/.test(doc))return '';
 const text=[];
 const frames=/\bstream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\r|\n)endstream\b/g;
 for(const match of doc.matchAll(frames)){
  const start=match.index+match[0].indexOf(match[1]);
  const header=doc.slice(Math.max(0,match.index-1900),match.index).split(/\bendobj\b/).at(-1);
  if(/\/Subtype\s*\/Image|\/Type\s*\/XRef/.test(header))continue;
  let value=match[1];
  if(/\/Filter\s*(?:\[\s*)?\/FlateDecode/.test(header)){
    try{value=await inflateLimited(bytes.slice(start,start+match[1].length));}catch{continue;}
  }else if(/\/Filter\b/.test(header))continue;
  const words=pdfWords(value);
  if(words)text.push(words);
  if(text.length>160)break;
 }
 return text.join('\n').replace(/[\x00-\x08\x0e-\x1f]/g,'').trim().slice(0,175000);
}
export async function exifDate(file){
 if(file.type!=='image/jpeg'&&file.type!=='image/webp')return '';
 const meta=new TextDecoder('windows-1252').decode(await file.slice(0,512*1024).arrayBuffer());
 const start=meta.indexOf('Exif\x00\x00');
 if(start<0)return '';
 const value=meta.slice(start,start+120000).match(/\b(19\d{2}|20\d{2}):(\d\d):(\d\d)\s+\d\d:\d\d:\d\d\b/);
 return value?date(value.slice(1).join('-')):'';
}
