// Kleiner IndexedDB-Speicher: bleibt nur in diesem Browser (eigene Klänge, eigene Fotos)
let dbp=null;
const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('rp3d',2);
  r.onupgradeneeded=()=>{const d=r.result;for(const n of ['audio','photos'])if(!d.objectStoreNames.contains(n))d.createObjectStore(n)};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function op(st,mode,fn){const d=await(dbp||(dbp=open()));
  return new Promise((res,rej)=>{const t=d.transaction(st,mode),r=fn(t.objectStore(st));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error)})}
export const store={
  get:(st,k)=>op(st,'readonly',s=>s.get(k)),
  put:(st,k,v)=>op(st,'readwrite',s=>s.put(v,k)),
  del:(st,k)=>op(st,'readwrite',s=>s.delete(k))};
