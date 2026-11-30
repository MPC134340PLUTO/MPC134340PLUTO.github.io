/* Public website: no visitor file selection/import. This is not server authentication. */
(()=>{
 const selector='input[type="file"], [data-file-button], [data-pu-upload-closed]';
 function seal(root){
  for(const e of root.querySelectorAll?.(selector)||[]){
   if(e.matches('input[type="file"]')){e.disabled=true;e.hidden=true;const label=e.closest('label');if(label)label.hidden=true;}
   if(e.matches('[data-file-button]')){e.disabled=true;e.hidden=true;}
  }
 }
 function stop(e){if(e.target instanceof Element&&e.target.closest('input[type="file"],[data-file-button],[data-pu-upload-closed]')){e.preventDefault();e.stopImmediatePropagation();}}
 for(const type of ['click','change','input']) document.addEventListener(type,stop,true);
 const hasFiles=e=>Array.from(e.dataTransfer?.types||e.clipboardData?.types||[]).includes('Files')||!!(e.dataTransfer?.files?.length||e.clipboardData?.files?.length);
 for(const type of ['dragover','drop','paste'])document.addEventListener(type,e=>{if(hasFiles(e)){e.preventDefault();e.stopImmediatePropagation();}},true);
 document.addEventListener('submit',e=>{if(e.target instanceof HTMLFormElement && Array.from(e.target.querySelectorAll('input[type="file"]')).some(x=>x.files?.length&&!x.disabled)){e.preventDefault();e.stopImmediatePropagation();}},true);
 function init(){seal(document);new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node instanceof Element){if(node.matches(selector))seal(node.parentElement||document);else seal(node);}}).observe(document.body,{childList:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
