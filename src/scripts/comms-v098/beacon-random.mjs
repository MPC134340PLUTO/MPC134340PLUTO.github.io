// Uniform random selection: no calendar/date seed and no persistent tracking ID.
export function randomIndex(length, cryptoSource=globalThis.crypto) {
  if (!Number.isSafeInteger(length) || length < 1 || length > 0x100000000) throw new RangeError('Invalid pool');
  if (!cryptoSource?.getRandomValues) throw new Error('Secure random source unavailable');
  const limit=0x100000000 - (0x100000000 % length), sample=new Uint32Array(1);
  do { cryptoSource.getRandomValues(sample); } while (sample[0]>=limit);
  return sample[0]%length;
}
export function pickRandom(pool) {
  return pool.length ? pool[randomIndex(pool.length)] : null;
}

// Serialize claims for tabs on the same origin. IndexedDB readwrite transactions
// provide a fallback when Web Locks are unavailable; never silently run unlocked.
function idbLock(task) {
  return new Promise((resolve,reject)=>{
    if (!globalThis.indexedDB) { reject(new Error('Cross-tab storage unavailable')); return; }
    const request=indexedDB.open('pu.oracle.claim-lock.v1',1);
    let settled=false;
    const fail=error=>{if(!settled){settled=true;reject(error);}};
    request.onupgradeneeded=()=>request.result.createObjectStore('mutex');
    request.onerror=()=>fail(request.error);
    request.onblocked=()=>fail(new Error('Cross-tab storage blocked'));
    request.onsuccess=()=>{
      const db=request.result;
      if(settled){db.close();return;}
      db.onversionchange=()=>db.close();
      let tx, value, taskError;
      try {
        tx=db.transaction('mutex','readwrite');
        const get=tx.objectStore('mutex').get('claim');
        get.onsuccess=()=>{try{value=task();}catch(error){taskError=error;tx.abort();}};
        tx.oncomplete=()=>{db.close();if(!settled){settled=true;resolve(value);}};
        tx.onabort=()=>{db.close();fail(taskError||tx.error||new Error('Claim transaction aborted'));};
        tx.onerror=()=>{};
      } catch(error){db.close();fail(error);}
    };
  });
}
export async function withClaimLock(name, task) {
  let entered=false;
  if(globalThis.navigator?.locks?.request){
    try{return await navigator.locks.request(name,()=>{entered=true;return task();});}
    catch(error){if(entered)throw error;}
  }
  return idbLock(task);
}
