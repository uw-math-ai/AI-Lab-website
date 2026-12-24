import {tasks, validate} from './model.js?v=2';

const reader='Michael_Z';
const encoder=new TextEncoder();

const encode=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

async function openBox(key,aad,bytes){
  const raw=await crypto.subtle.decrypt({
    name:'AES-GCM',iv:bytes.slice(0,12),additionalData:aad
  },key,bytes.slice(12));
  return JSON.parse(new TextDecoder().decode(raw));
}

// The private link supplies a random secret in its fragment. Public names never grant access.
export async function openReview(original,password,fragment,bytes,legacy=false){
  const version=legacy?'mh-assisted-1':'mh-assisted-2';
  const fields=legacy?['discourse','paragraph','nominal','passive','hedge']:tasks;
  const label=(manifest,kind)=>encoder.encode(`${version}/${manifest}/${reader}/${kind}`);
  if(!/^[a-f0-9]{64}$/.test(fragment)||original.version!=='mh-spans-1')throw Error('Invalid link');
  const material=await crypto.subtle.importKey('raw',encoder.encode(fragment+'\n'+password),'PBKDF2',false,['deriveKey']);
  const manifest=original.manifest;
  const key=await crypto.subtle.deriveKey({
    name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:label(manifest,'key')
  },material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const suggestions=await openBox(key,label(manifest,'suggestions'),bytes);
  const study={...original,version,readers:{[reader]:original.readers[reader]}};
  function check(data){
    validate(study,data);
    if(data.reader!==reader||study.items.some(i=>fields.some(t=>!data.answers[i.id]?.[t])))throw Error('Incomplete draft');
    return data;
  }
  check({reader,version,manifest,updated:new Date().toISOString(),answers:suggestions});
  if(Object.values(suggestions).some(row=>Object.values(row).some(a=>a.status!=='draft')))throw Error('Expected drafts');
  const storageKey=`mh-assisted-v${legacy?1:2}/${manifest}/${reader}`;
  const aad=label(manifest,'save');
  return {
    study,reader,suggestions,storageKey,
    async seal(json){
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,encoder.encode(json));
      return encode(iv)+encode(new Uint8Array(encrypted));
    },
    async read(raw){
      return check(await openBox(key,aad,decode(raw)));
    },
    packet(review){
      return {origin:'AI-assisted review',independent:false,reviewer:reader,version,manifest,suggestions,review:check(review)};
    },
    unpack(file){
      if(file?.origin!=='AI-assisted review'||file.independent!==false||file.version!==version||
         file.reviewer!==reader||file.manifest!==manifest||
         JSON.stringify(file.suggestions)!==JSON.stringify(suggestions))throw Error('Different review');
      return check(file.review);
    }
  };
}
