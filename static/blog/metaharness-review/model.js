// Token ranges are zero-based and half-open. Math expressions are indivisible.
export const tasks = ['discourse', 'paragraph', 'shorthand', 'passive', 'hedge', 'defensive'];
export const allowed = {
  discourse: ['meta', 'object'], paragraph: ['intuition', 'example'],
  shorthand: ['shorthand'], passive: ['passive'], hedge: ['hedge'], defensive: ['defensive']
};
export const fresh = () => ({status:'draft', spans:[]});
export const answered = a => Boolean(a && a.status !== 'draft');
export const compare = (a,b) => a[0]-b[0] || a[1]-b[1] || a[2].localeCompare(b[2]);
export function range(item,p) {
  const start = item.tokens.findIndex(t=>t.p===p);
  const end = item.tokens.findIndex(t=>t.p>p);
  return [start, end<0 ? item.tokens.length : end];
}
export function toggleParagraph(item,spans,p,label) {
  const [a,b] = range(item,p);
  const keep = spans.filter(s=>s[0]!==a || s[2]!==label);
  if (keep.length===spans.length) keep.push([a,b,label]);
  return keep.sort(compare);
}
export function mark(spans,first,last,label) {
  // Remove a highlight by selecting it again. Joining two requires a new range.
  const lo = Math.min(first,last), hi = Math.max(first,last)+1;
  if (spans.some(([a,b])=>a===lo && b===hi)) return spans.filter(([a,b])=>a!==lo || b!==hi);
  const keep = spans.filter(([a,b])=>b<=lo || a>=hi);
  if (keep.length!==spans.length) throw Error('Remove the overlapping mark first.');
  return [...keep,[lo,hi,label]].sort(compare);
}
export function complete(item,task,spans) {
  if (task!=='discourse') return {status:'done',spans};
  const all = [];
  let pos=0;
  for (const [a,b,label] of spans) {
    if (label!=='meta') continue;
    if (a>pos) all.push([pos,a,'object']);
    all.push([a,b,'meta']);
    pos=b;
  }
  if (pos<item.tokens.length) all.push([pos,item.tokens.length,'object']);
  return {status:'done',spans:all};
}
export function ordered(study,reader) {
  // Every reader receives the same passages, with a fixed shuffle per reader.
  function rank(id) {
    let h=2166136261;
    for (const c of reader+'/'+id) h=Math.imul(h^c.charCodeAt(0),16777619);
    return h>>>0;
  }
  return [...study.items].sort((a,b)=>rank(a.id)-rank(b.id));
}
function record(obj) {return obj && typeof obj==='object' && !Array.isArray(obj);}
function exact(obj,keys) {return record(obj) && Object.keys(obj).sort().join('|')===keys;}
export function validate(study,input) {
  const legacy=['mh-spans-1','mh-assisted-1'].includes(study.version);
  const fields=legacy?['discourse','paragraph','nominal','passive','hedge']:tasks;
  const fail = () => {throw Error('This answer file is incomplete or belongs to a different study.');};
  if (!exact(input,'answers|manifest|reader|updated|version') || input.version!==study.version ||
      input.manifest!==study.manifest || typeof input.reader!=='string' || !Object.hasOwn(study.readers,input.reader) ||
      !record(input.answers) || typeof input.updated!=='string' || !Number.isFinite(Date.parse(input.updated))) fail();
  for (const [id,tasksForItem] of Object.entries(input.answers)) {
    const item=study.items.find(i=>i.id===id);
    if (!item || !record(tasksForItem)) fail();
    for (const [task,v] of Object.entries(tasksForItem)) {
      if (!fields.includes(task) || !exact(v,'spans|status') ||
          !['draft','done','flag','unclear'].includes(v.status) || !Array.isArray(v.spans)) fail();
      let cursor=0;
      const seen=new Set();
      for (const s of v.spans) {
        if (!Array.isArray(s) || s.length!==3) fail();
        const [a,b,label]=s;
        if (!Number.isInteger(a)||!Number.isInteger(b)||a<0||a>=b||b>item.tokens.length||!(task==='nominal'?['nominal']:allowed[task]).includes(label)) fail();
        if (task==='paragraph') {
          const [lo,hi]=range(item,item.tokens[a].p);
          if (a!==lo||b!==hi||seen.has(a+label)) fail();
          seen.add(a+label);
        } else if (a<cursor) fail();
        if (task==='discourse' && v.status==='done' && a!==cursor) fail();
        cursor=b;
      }
      if (task==='discourse' && v.status==='done' && cursor!==item.tokens.length) fail();
    }
  }
  return input;
}

// Version 3 changes only defensive writing. Version 1 also predates shorthand and revised hedges.
export function carryForward(study,old,suggestions={}) {
  const keep=['discourse','paragraph','passive'];
  if(old.version==='mh-spans-2'||old.version==='mh-assisted-2')keep.push('shorthand','hedge');
  const answers=structuredClone(suggestions);
  for(const [id,row] of Object.entries(old.answers)){
    for(const t of keep){
      if(row[t]) (answers[id]??={})[t]=row[t];
    }
  }
  return validate(study,{...old,version:study.version,answers});
}
