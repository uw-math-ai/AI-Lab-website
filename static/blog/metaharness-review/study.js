import {openArchive} from './archive.js?v=spans1';
import {tasks, fresh, answered, ordered, range, mark, toggleParagraph, complete, validate, carryForward} from './model.js?v=3';

const $=id=>document.getElementById(id);
const icon=path=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg>`;
const down=icon('m6 9 6 6 6-6'), right=icon('m9 6 6 6-6 6'), tick=icon('m4 12 5 5L20 6');
const row=(action,label,v='',extra='',style='')=>`<button type="button" class="row ${style}" data-act="${action}" data-value="${v}">${label}${extra}</button>`;
// Only fixed rubric text goes into the help sheet. Passage and reader data stay separate.
const guide=(intro,topics)=>`<p>${intro}</p><div class="rubricGuide">${topics.map(([heading,body])=>
  `<details><summary>${heading}</summary><p>${body}</p></details>`).join('')}</div>`;
const labels={
  discourse:{
    name:'Discourse level',short:'Metalevel',title:'Where does the author guide the reader?',
    hint:'Mark the cue introducing a result, or the full comment explaining the approach. The rest counts as object level.',
    none:'All object level',yes:'Confirm',
    help:guide('A sentence can contain both levels. Mark the part that guides the reader.', [
      ['Introducing a claim', 'In “We show that …”, mark “We show”. Include the author, attribution or location. Stop before “that”, “how” or the mathematics. In “We proceed by applying the inversion formula”, stop after “by”.'],
      ['Pointers and transitions', 'Include pointers to statements, equations or parts of a formula. Mark cues for an example, a special case, imprecision or the next step. In a preview of background material, include the topics promised.'],
      ['Explaining the approach', 'Mark the full roadmap, motivation, informal picture, admission of a limitation or comparison of proofs. Include who uses which method and the conclusion of the comparison.'],
      ['Where an explanation ends', 'Include the promised notion and reference, the picture and the conclusion that answers the original question. Leave out the technical steps between them. For an analogy, start where the interpretation begins.'],
      ['What stays object level', 'Skip headings, notation, displays, logical connectives, citations used as evidence and numbered results used as premises. A lemma’s guarantee, a mathematical obstacle, a bound and the details of a proof stay object level, even in a preview.'],
      ['Stating an expectation', 'Include a general judgment that a result should carry over. Stop before the precise claim. A paragraph can give intuition even when most of its words are object level.']
    ])
  },
  paragraph:{
    name:'Paragraph function',title:'Intuition, example, both or neither?',
    hint:'Does the paragraph explain why an idea works? Does it illustrate a point with a specific case? Select each label that applies.',
    none:'Neither',yes:'Next',
    help:guide('Judge the two questions separately for each paragraph. Select both if both apply. Leave both off for neither.', [
      ['What gives intuition?', 'A way to see why a result is plausible or how the ideas fit. Include a comparison of approaches, an obstacle and the strategy for overcoming it, an informed prediction or an explanation of how a result improves earlier work.'],
      ['What falls short of intuition?', 'A list of steps or justifications, a method with references, or a passing analogy after a list of prior results.'],
      ['What counts as an example?', 'An identifiable case or construction illustrating a general point. A worked case, an illustration from another paper, a specific suggestion or a single displayed calculation showing a rule in action can count.'],
      ['What falls short of an example?', 'The main object of study by itself, a general application, a specialization that only restates a formula, or a proof check that names an operation without showing it.']
    ])
  },
  shorthand:{
    name:'Nonstandard shorthand',short:'Shorthand',title:'Which technical phrases would you unpack?',
    hint:'Mark the whole phrase if it hides a relation or a step. Check short names too. Skip established terms used in their usual sense and central definitions introduced earlier.',
    none:'None',yes:'Next',
    help:guide('What does the reader have to supply? Mark each phrase that leaves that relation or step implicit.', [
      ['Stacked modifiers', 'Would “of”, “in”, “for” or a verb show how the parts fit? “Prime order subgroups” reads more naturally as “subgroups of prime order”. A local name alone does not make a definition central.'],
      ['A short name used several ways', 'Look back to the first use. If “thin collar” becomes “collar width” and then “collar width estimate”, check all three. Skip a later use if dropping a modifier makes the meaning clear.'],
      ['An omitted step', 'Can you tell what was done and to what? A single word can hide a calculation. In “Cancellation proves the symmetry”, check both “Cancellation” and “the symmetry”. Skip an identity simply cited in the calculation.'],
      ['Several names in a proof', 'Read a summary or a list of requirements one phrase at a time. Check what the proof needs, which results it uses and which conditions must hold together. Skip notation and ordinary names for familiar tools.'],
      ['Where to start and stop', 'Keep the noun and the words that identify it. In “the stability of our signed vertex counts”, mark “signed vertex counts”. Keep a qualifier such as “on the quotient” if it tells you which maps. Leave out the surrounding claim, citation or formula.'],
      ['What to leave unmarked', 'Unfamiliar terminology alone is insufficient. Skip literal descriptions of symbols, sizes and positions. If you need more context, check the printed page or choose “Can’t tell”.']
    ])
  },
  passive:{
    name:'Passive voice',title:'Which verb phrases are passive?',
    hint:'Mark the whole verb phrase through the participle. Look for a form of “be” or “get”.',
    none:'None',yes:'Next',
    help:guide('Does the participle describe an action done to the subject? Include the auxiliary and the participle.', [
      ['Where to start and stop', 'Include modals, negatives and intervening adverbs. In “the result may not be immediately recognized”, mark “may not be immediately recognized”.'],
      ['No auxiliary', 'In “the maps defined above”, skip “defined”. In “the maps were defined above”, mark “were defined”.'],
      ['Action or state?', 'Skip adjectives and descriptions of a state. Count “has been known” when reporting earlier knowledge. Skip “is known” in a statement about how much is known now.']
    ])
  },
  hedge:{
    name:'Hedges and stance',title:'Where does the author qualify a claim or express a judgment?',
    hint:'Mark words that signal uncertainty, precision, tentative advice or an appraisal of the argument.',
    none:'None',yes:'Next',
    help:guide('Mark the smallest cue that carries the judgment. An author can soften a claim or emphasize it.', [
      ['Uncertainty and advice', 'Include the subject in “we suspect” and the relative marker in “that I know of”. Mark “appear to agree” together. Include a verb attributing a conjecture to others. For advice, stop at the modal and softener. Mark “may” alone when it signals uncertainty.'],
      ['Changing the precision', 'Mark an informal qualification or a cue replacing an earlier claim with a sharper one. Leave out the preceding conjunction. A promise to give details later only guides the reader.'],
      ['Surprise, failure and emphasis', 'Mark a full admission of failure. Include “that” in a cue of surprise or a call for attention. Include emphatic confirmation of a prediction, a self-critical noun phrase or the phrase introducing an informal picture.'],
      ['Contrasting approaches', 'Mark the evaluative phrase through the noun, as in “this is a fundamentally different method”. Also mark the word introducing the opposing side. Leave out possessives and citations.'],
      ['What to skip', 'Skip factual comparisons, ordinary transitions, general comments about the literature, difficulty or usefulness, neutral preferences, hypotheses, mathematical conditions and numerical approximations. Skip “may” for permission, ability or an invitation to compare.']
    ])
  },
  defensive:{
    name:'Defensive writing',title:'Does a detail get disproportionate emphasis?',
    hint:'Mark excessive reassurance about an anticipated objection. Even a useful or necessary detail can count.',
    none:'None',yes:'Next passage',
    help:guide('What objection is the author anticipating? A brief clarification alone is insufficient.', [
      ['Which words to mark', 'Mark the clauses that directly address the worry. Look for a conspicuous restriction on where a result is used, an explicit denial or a guarantee that several requirements hold together. Mark repeated assurances separately.'],
      ['A single sentence', 'A sentence can count if its only purpose is to reassure the reader about something immediately visible from a formula or definition.'],
      ['A qualification in a construction', 'If a sentence describes a construction or its consequences and then rules out a worry, mark just the negative qualification.'],
      ['A whole remark about scope', 'If repeated exclusions and extra justification give a limitation excessive emphasis, mark the full contrast from the affirmative predicate through the denials. Leave out a following example unless it also belabors the point.'],
      ['What to skip', 'Skip routine checks, explanations of calculations, actual hypotheses, proof comparisons and negative results alone. A direct consequence of a bound or a report of available data is usually just a fact.']
    ])
  }
};
const statusLabels={done:'Done',flag:'Flagged',unclear:'Can’t tell',draft:'In progress'};
let archive,study,state,items=[],pos=0,taskIndex=0,pending=null,drag=null,undo=[],storageOK=true,changed=false,conflict=false;
let noticeTimer,pageURL,pageRequest=0,incoming=null,reviewed=false,atEnd=false;
const privateLink=new URLSearchParams(location.search).get('review')==='Michael_Z';
const priorReviews=new Map();
let assisted=null, saving=false, revision=0;
if(privateLink){
  document.title='Michael Z. · AI-assisted review';
  document.querySelector('#gate .kicker').textContent='MetaHarness · Michael Z.';
  document.querySelector('#gate h1').textContent='AI-assisted review';
  document.querySelector('#gate p').textContent='Check the suggested marks for 20 passages. Your edits stay separate from the blind study.';
  $('open').textContent='Open draft →';
  statusLabels.draft='Awaiting review';
}
const item=()=>items[pos], task=()=>tasks[taskIndex];
const oldKey=(reader,n)=>`mh/${n===1?"":"v2/"}${study.manifest}/${reader}`;
const key=reader=>assisted?.storageKey??`mh/v3/${study.manifest}/${reader}`;
const answer=(it=item(),name=task())=>state.answers[it.id]?.[name];
const selected=()=> (answer()?.spans || []).filter(s=>s[2]!=='object');
const count=(it,s=state)=>tasks.filter(name=>answered(s.answers[it.id]?.[name])).length;
const total=()=>items.reduce((n,it)=>n+count(it),0);
function show(screen) {
  for (const id of ['gate','choose','review','finish']) $(id).hidden=id!==screen;
  $('brand').hidden=screen==='review';
  $('sheet').close();
  window.scrollTo(0,0);
}
function toast(s) {
  clearTimeout(noticeTimer);
  $('notice').textContent=s;
  $('notice').hidden=false;
  noticeTimer=setTimeout(()=>$('notice').hidden=true,2900);
}
function sheet(title,html,large=false) {
  $('sheetTitle').textContent=title;
  $('sheetContent').innerHTML=html;
  $('sheet').classList.toggle('large',large);
  if (!$('sheet').open) $('sheet').showModal();
  $('sheet').scrollTop=0;
}
function releasePage() {
  pageRequest++;
  if (pageURL) URL.revokeObjectURL(pageURL);
  pageURL=null;
}
$('sheet').addEventListener('close',()=>{if(!$('sheet').open)releasePage()});
$('sheet').addEventListener('click',ev=>{
  if(ev.target!==$('sheet'))return;
  const r=ev.target.getBoundingClientRect();
  if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)$('sheet').close();
});
$('unlock').onsubmit=async ev=>{
  ev.preventDefault();
  if($('open').disabled)return;
  $('open').disabled=true;
  $('open').textContent='Opening…';
  $('error').textContent='';
  try{
    const pack=await openArchive($('password').value,new URL('./passages/',import.meta.url));
    const data=JSON.parse(await (await pack.file(pack.manifest.entry)).text());
    if(data.version!=='mh-spans-1'||!window.katex)throw Error('The study could not load. Refresh the page and try again.');
    archive=pack;
    if(privateLink){
      const {openReview}=await import('./assisted.js?v=3');
      const response=await fetch(new URL('assisted-v3.bin',import.meta.url),{cache:'no-store'});
      if(!response.ok)throw Error('Could not load draft');
      try{
        assisted=await openReview(data,$('password').value,location.hash.slice(1),new Uint8Array(await response.arrayBuffer()));
      }catch{
        $('error').textContent='Open the complete private link for Michael Z. to access this draft.';
        return;
      }
      study=assisted.study;
      let raw;
      try{raw=localStorage.getItem(assisted.storageKey)}catch{storageOK=false}
      let saved;
      if(raw)try{saved=await assisted.read(raw)}catch{
        $('error').textContent='Couldn’t open the saved draft. Your edits are unchanged.';
        return;
      }
      // Preserve both earlier exports. Only the latest available version supplies answers.
      priorReviews.clear();
      for(const n of [2,1]){
        let prior;
        try{prior=localStorage.getItem(`mh-assisted-v${n}/${study.manifest}/Michael_Z`)}catch{storageOK=false}
        if(!prior)continue;
        try{
          const url=new URL(n===2?'assisted-v2.bin':'assisted.bin',import.meta.url);
          const previous=await fetch(url);
          if(!previous.ok)throw Error();
          const old=await openReview(data,$('password').value,location.hash.slice(1),new Uint8Array(await previous.arrayBuffer()),n);
          const review=await old.read(prior);
          priorReviews.set(n,old.packet(review));
          if(!saved)saved=carryForward(study,review,assisted.suggestions);
        }catch{
          if(!saved){
            $('error').textContent='Couldn’t load your previous review. Your edits are unchanged. Try again.';
            return;
          }
          toast('Couldn’t load the earlier export. Its saved copy is unchanged.');
        }
      }
      $('draftbar').hidden=false;
      replaceState(assisted.reader,saved);
    }else{
      // The release version refers to the questions. The manifest identifies the passages.
      study={...data,version:'mh-spans-3',readers:{Ting:data.readers.Ting,Michael_T:data.readers.Michael_T}};
      choose();
    }
    $('password').value='';
  }catch(e){
    $('error').textContent=e.message.includes('password')?e.message:'Couldn’t load the study. Check your connection and try again.';
    $('password').select();
  }finally{
    $('open').disabled=false;$('open').textContent=privateLink?'Open draft →':'Open study →';
  }
};

function read(reader) {
  let raw;
  try {raw=localStorage.getItem(key(reader))}
  catch {storageOK=false}
  if(raw){
    const saved=validate(study,JSON.parse(raw));
    if(saved.reader!==reader)throw Error('Wrong reader');
    return saved;
  }
  for(const n of [2,1]){
    let old;
    try{old=localStorage.getItem(oldKey(reader,n))}catch{storageOK=false}
    if(old)return carryForward(study,readPrevious(reader,n,old));
  }
}
function readPrevious(reader,n,raw){
  const previous=validate({...study,version:`mh-spans-${n}`},JSON.parse(raw));
  if(previous.reader!==reader)throw Error('Wrong reader');
  return previous;
}
function choose() {
  $('nameError').textContent='';
  $('names').innerHTML=Object.keys(study.readers).map(reader=>{
    const name=study.readers[reader];
    let progress='';
    try{
      const old=read(reader);
      if(old)progress=`<small>${study.items.filter(it=>count(it,old)===tasks.length).length} of ${study.items.length} passages</small>`;
    }catch{progress='<small>Check saved file</small>'}
    return row('reader',name,reader,`<span class="barRight">${progress}${right}</span>`);
  }).join('');
  show('choose');
}
function replaceState(reader,data) {
  const first=!data;
  state=data||{reader,version:study.version,manifest:study.manifest,updated:new Date().toISOString(),answers:assisted?structuredClone(assisted.suggestions):{}};
  items=ordered(study,reader);
  storageOK=true;changed=false;conflict=false;reviewed=false;undo=[];
  $('menu').innerHTML=study.readers[reader]+' '+down;
  $('back').innerHTML=icon('M20 12H4m7-7-7 7 7 7');
  let resume=0;
  try{
    if(!first)resume=Number(localStorage.getItem(key(reader)+'/position'));
    if(!Number.isInteger(resume)||resume<0||resume>=items.length*tasks.length)resume=0;
    localStorage.setItem(key(reader)+'/position',String(resume));
  }catch {storageOK=false}
  if(total()===items.length*tasks.length){finish();return}
  const it=items[Math.floor(resume/tasks.length)],name=tasks[resume%tasks.length];
  if(answered(answer(it,name)))resume=firstOpen();
  go(resume);
  if(!storageOK)toast('Storage unavailable. Export your answers before leaving.');
}
async function save() {
  state.updated=new Date().toISOString();changed=true;
  if(!conflict){
    const current=++revision;
    try{
      const json=JSON.stringify(state);
      if(assisted){saving=true;savedText()}
      const value=assisted?await assisted.seal(json):json;
      // A later edit or another tab may have superseded this write.
      if(current!==revision||conflict)return;
      localStorage.setItem(key(state.reader),value);
      storageOK=true;
    }catch{if(current===revision)storageOK=false}
    finally{if(current===revision)saving=false}
  }
  savedText();
}
function savedText(){
  $('saved').classList.toggle('warning',!storageOK);
  const hasProgress=assisted?(changed||total()):Object.keys(state.answers).length;
  $('saved').textContent=!storageOK?'Export to save':saving?'Saving…':hasProgress?'Saved':'';
}
window.addEventListener('storage',ev=>{
  if(!state||ev.key!==key(state.reader)||ev.newValue===JSON.stringify(state))return;
  conflict=true;saving=false;storageOK=false;savedText();
  toast('Another tab changed your answers. Export this copy before closing.');
});
window.addEventListener('beforeunload',ev=>{
  if(changed&&(!storageOK||saving)){ev.preventDefault();ev.returnValue=''}
});
function write(value,remember=true) {
  if(remember)undo.push(answer()||fresh());
  (state.answers[item().id]??={})[task()]=value;
  pending=null;save();
  if(!atEnd)paint();
}
function draft(spans){write({status:'draft',spans})}
function exportFile(previous=0){
  if(!state)return;
  validate(study,state);
  let payload=assisted?assisted.packet(state):state;
  if(previous){
    payload=assisted?priorReviews.get(previous):readPrevious(state.reader,previous,localStorage.getItem(oldKey(state.reader,previous)));
    if(!payload)return;
  }
  const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`MetaHarness-${previous?"v"+previous+"-":""}${assisted?"AI-assisted-":""}${state.reader}-${state.updated.slice(0,19).replaceAll(':','-')}.json`;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  if(!previous)changed=false;
  $('sheet').close();
  toast('Export started. Keep your file private.');
}
$('file').onchange=async ev=>{
  const f=ev.target.files[0];ev.target.value='';
  if(!f)return;
  try{
    if(f.size>3e6)throw Error();
    const file=JSON.parse(await f.text());
    incoming=assisted?assisted.unpack(file):validate(study,file);
    if(state&&incoming.reader!==state.reader){
      incoming=null;
      sheet('Different reader','<p>Choose the name on the file before importing it.</p>');
      return;
    }
    let previous;
    try{previous=localStorage.getItem(key(incoming.reader))}catch{}
    const warn=previous||state?.reader===incoming.reader;
    sheet('Import answers',`<p>${study.readers[incoming.reader]} · ${study.items.filter(i=>count(i,incoming)===tasks.length).length} of ${study.items.length} passages complete</p>
      <p>Saved ${new Date(incoming.updated).toLocaleString()}.</p>
      ${warn?'<p>This replaces the answers saved for this reader on this device. Export the current copy first if you need both.</p>':''}
      <button class="primary" data-act="replace">${warn?'Replace saved answers':'Open answers'}</button>`);
  }catch{incoming=null;sheet('Couldn’t open file',assisted?'<p>Choose a JSON export from Michael Z.’s AI-assisted review.</p>':'<p>Choose a JSON file exported from this passage review. Your saved answers are unchanged.</p>')}
};

function firstOpen() {
  for(let i=0;i<items.length;i++)for(let j=0;j<tasks.length;j++)
    if(!answered(answer(items[i],tasks[j])))return i*tasks.length+j;
  return -1;
}
function index(){return pos*tasks.length+taskIndex}
function go(x) {
  const size=items.length*tasks.length;
  if(x<0)return;
  if(x>=size){const open=firstOpen();if(open<0){finish();return} x=open;toast('Back to the first open question.')}
  pos=Math.floor(x/tasks.length);taskIndex=x%tasks.length;
  pending=null;drag=null;undo=[];atEnd=false;
  if(!conflict)try{localStorage.setItem(key(state.reader)+'/position',String(x))}catch{}
  show('review');
  $('picker').innerHTML=`Passage ${pos+1} of ${items.length} ${down}`;
  const t=task(),info=labels[t],multi=t==='paragraph'&&item().paragraphs.length>1;
  $('topic').textContent=`${taskIndex+1} of ${tasks.length} · ${info.name}`;
  $('prompt').textContent=info.title;
  $('hint').textContent=multi?'For each paragraph, mark intuition if it explains how ideas fit and example if it illustrates a point with a case. Choose both or neither as needed.':info.hint;
  $('original').textContent=item().pages.length>1?'View printed pages':'View printed page';
  $('back').disabled=x===0;
  renderPassage();
  savedText();paint();
  $('prompt').focus({preventScroll:true});
}
function advance(){
  // Skip completed answers carried over from earlier reviews. Back and the picker still reach them.
  let next=index()+1;
  while(next<items.length*tasks.length && answered(answer(items[Math.floor(next/tasks.length)],tasks[next%tasks.length])))next++;
  go(next);
}
function finish() {
  atEnd=true;pending=null;undo=[];reviewed=true;
  const responses=Object.values(state.answers).flatMap(x=>Object.values(x));
  const flags=responses.filter(a=>a.status==='flag').length,uncertain=responses.filter(a=>a.status==='unclear').length;
  $('finish').innerHTML=`<div class="kicker">${study.readers[state.reader]} · All ${items.length} passages</div>
    <h1>${assisted?'AI-assisted review complete':'Review complete'}</h1>
    <p>${total()-flags-uncertain} answered · ${flags} flagged · ${uncertain} uncertain</p>
    <p style="margin-top:16px">${assisted?'Export your AI-assisted review. Keep it separate from independent human annotations.':'Export your answers and send the JSON file privately to the study coordinator. The website doesn’t submit them for you.'}</p>
    <button class="primary" data-act="export">${assisted?"Export review":"Export answers"}</button>
    <div class="stack">${row('picker','Review passages','',right)}${row('menu','More options','',right)}</div>`;
  show('finish');
}

// Always render from the original tokens. A highlight never changes their offsets.
let words=[],gaps=[],paragraphs=[],focusWord=0;
function renderPassage(){
  const paper=$('paper');
  $('quickLabels').replaceChildren();
  $('quickLabels').hidden=true;
  paper.replaceChildren();words=[];gaps=[];paragraphs=[];focusWord=0;
  for(let p=0;p<item().paragraphs.length;p++){
    const section=document.createElement('div');
    section.className='piece';
    const line=document.createElement('p');
    line.className='prose'+(task()==='paragraph'?' reading':'');
    section.append(line);paper.append(section);
    paragraphs.push(section);
    const [a,b]=range(item(),p);
    for(let j=a;j<b;j++){
      const token=item().tokens[j];
      if(token.space){
        const gap=document.createElement('span');
        gap.textContent=' ';gaps[j]=gap;line.append(gap);
      }
      const w=document.createElement('span');
      const display=token.t.startsWith('$$');
      w.className='token'+(token.math?' math':'')+(display?' display':'');
      w.dataset.token=j;
      if(task()!=='paragraph')w.tabIndex=j===0?0:-1;
      if(!token.math)w.textContent=token.t;
      else{
        const n=display?2:1;
        katex.render(token.t.slice(n,-n),w,{displayMode:display,throwOnError:false,trust:false,strict:'error'});
      }
      line.append(w);words.push(w);
    }
    if(task()==='paragraph'){
      const checks=document.createElement('div');checks.className='checks';
      for(const type of ['intuition','example']){
        const b=document.createElement('button');
        b.textContent=type==='intuition'?'Intuition':'Example';
        b.dataset.act='paragraph';b.dataset.value=type;b.dataset.p=p;
        b.setAttribute('aria-label',item().paragraphs.length===1?b.textContent:`${b.textContent}, paragraph ${p+1}`);
        checks.append(b);
      }
      if(item().paragraphs.length===1){
        $('quickLabels').append(checks);
        $('quickLabels').hidden=false;
      }else section.append(checks);
    }
  }
  resizeMath();
  document.fonts?.ready.then(resizeMath);
}
function resizeMath(){
  if($('review').hidden)return;
  for(const w of $('paper').querySelectorAll('.math')){
    const math=w.querySelector('.katex');
    if(!math)continue;
    w.classList.remove('wide');math.style.removeProperty('font-size');
    const width=w.parentElement.clientWidth;
    const tag=math.querySelector('.tag');
    const natural=math.querySelector('.katex-html')?.scrollWidth||w.scrollWidth;
    const base=math.querySelector('.katex-html');
    const parts=base?[...base.children].filter(b=>b.classList.contains('base')):[];
    const formula=parts.reduce((acc,b)=>acc+b.getBoundingClientRect().width,0);
    const actual=tag?formula+2*(tag.offsetWidth+8):Math.max(natural,formula);
    if(actual>width){
      math.style.fontSize=Math.max(.78,1.02*width/actual)+'em';
      if(actual*.78/1.04>width-3 || w.scrollWidth>width+2)w.classList.add('wide');
    }
  }
}
window.addEventListener('resize',resizeMath);
function paint(){
  const t=task(), info=labels[t], spans=selected(),status=answer()?.status;
  $('steps').innerHTML=tasks.map((k,j)=>{
    const mark=answer(item(),k)?.status||'';
    const title=labels[k].name+' · '+(statusLabels[mark]||'Open');
    return `<button class="${mark}" data-act="step" data-value="${j}" ${j===taskIndex?'aria-current="step"':''} aria-label="${title}" title="${title}"></button>`;
  }).join('');
  if(t==='paragraph'){
    paragraphs.forEach((p,j)=>{
      const [start]=range(item(),j);
      const chosen=spans.filter(s=>s[0]===start);
      p.classList.toggle('tagged',chosen.length>0);
      const controls=paragraphs.length===1?$('quickLabels'):p;
      for(const b of controls.querySelectorAll('button'))b.setAttribute('aria-pressed',chosen.some(s=>s[2]===b.dataset.value));
    });
  } else{
    words.forEach((w,i)=>{
      const hit=spans.find(([a,b])=>a<=i&&i<b);
      w.classList.toggle('hit',!!hit);
      if(gaps[i])gaps[i].classList.toggle('join',!!hit&&hit[0]!==i);
    });
    shade(pending,pending);
  }
  $('undo').disabled=!undo.length&&pending===null&&(!!assisted||!spans.length);
  if(assisted){
    const original=assisted.suggestions[item().id][t].spans;
    const same=JSON.stringify(spans)===JSON.stringify(original);
    $('restore').hidden=same;
    const summary=spans.length?spans.length+(spans.length===1?' mark':' marks'):
      t==='discourse'?'all object level':t==='paragraph'?'neither':'none';
    const source=status==='draft'?(same?'AI draft':'Edited draft'):'AI-assisted · '+statusLabels[status];
    $('origin').textContent=source+' · '+summary;
    $('progress').textContent=total()+' / '+items.length*tasks.length+' reviewed';
  }
  $('flag').textContent=status==='flag'?'Remove flag':'Flag question';
  $('flag').setAttribute('aria-pressed',status==='flag');
  $('unclear').setAttribute('aria-pressed',status==='unclear');
  const last=index()===items.length*tasks.length-1||reviewed;
  let label=spans.length?info.yes:info.none;
  if(t==='discourse'&&spans.reduce((n,s)=>n+s[1]-s[0],0)===words.length)label='All metalevel';
  if(last&&spans.length)label='Finish';
  if(t==='paragraph'&&!spans.length&&paragraphs.length>1)label='Neither applies';
  if(assisted&&spans.length)label=last?'Finish':'Confirm';
  $('next').disabled=pending!==null;
  $('next').innerHTML=label+' '+(last?tick:right);
  $('instruction').classList.toggle('active',pending!==null||status==='unclear'||status==='flag');
  const instruction=$('instruction');
  instruction.hidden=!$('quickLabels').hidden&&status!=='flag'&&status!=='unclear';
  const tip=pending!==null?'Tap the last word. For a single word, tap the same word again.':
    status==='flag'?'Flagged. Your marks won’t count toward agreement.':
    status==='unclear'?'Recorded as “Can’t tell”. You can still change your answer.':
    t==='paragraph'?'Select both labels if both apply.':
    spans.length?'Tap a highlight to remove it.':
    matchMedia('(pointer: coarse)').matches?'Tap the first and last words. Tap twice for one word.':'Drag across a phrase or click its first and last words. Click twice for one word.';
  const cue=document.createElement('strong');
  cue.textContent=(info.short||info.name)+' · ';
  instruction.replaceChildren(cue,tip);
}
function shade(a,b){
  words.forEach((w,i)=>w.classList.toggle('pending',a!==null&&i>=Math.min(a,b)&&i<=Math.max(a,b)));
}
function tokenAt(x,y){
  const word=document.elementFromPoint(x,y)?.closest('[data-token]');
  if(word)return Number(word.dataset.token);
  // Accept interword spaces and small touches just above or below the text.
  let best=13,at=null;
  for(const [i,w] of words.entries()){
    for(const r of w.getClientRects()){
      const d=Math.hypot(Math.max(0,r.left-x,x-r.right),Math.max(0,r.top-y,y-r.bottom));
      if(d<best){best=d;at=i}
    }
  }
  return at;
}
function assign(a,b){
  const t=task(),label=t==='discourse'?'meta':t;
  pending=null;
  if (t==='discourse'&&item().tokens.slice(Math.min(a,b),Math.max(a,b)+1).some(x=>x.t.startsWith('$$'))){
    toast('Displays count as object level. Mark the prose on each side separately.');paint();return;
  }
  try{draft(mark(selected(),a,b,label))}
  catch(err){toast(err.message);paint()}
}
function tap(i){
  if(pending!==null){assign(pending,i);return}
  const spans=selected();
  const hit=spans.find(([a,b])=>a<=i&&i<b);
  if(hit){draft(spans.filter(s=>s!==hit));return}
  if(task()==='discourse'&&item().tokens[i].t.startsWith('$$')){
    toast('Displayed formulas already count as object level.');return;
  }
  pending=i;paint();
}
const paper=$('paper');
paper.addEventListener('pointerdown',ev=>{
  if(task()==='paragraph'||!ev.isPrimary||ev.button!==0||!ev.target.closest('.prose'))return;
  const at=tokenAt(ev.clientX,ev.clientY);
  if(at===null)return;
  drag={id:ev.pointerId,start:at,end:at,x:ev.clientX,y:ev.clientY,touch:ev.pointerType==='touch'};
  if(!drag.touch){
    ev.preventDefault();paper.setPointerCapture(ev.pointerId);
    shade(pending??at,at);
  }
});
paper.addEventListener('pointermove',ev=>{
  if(!drag||drag.id!==ev.pointerId||drag.touch)return;
  const at=tokenAt(ev.clientX,ev.clientY);
  if(at===null||drag.end===at)return;
  drag.end=at;shade(pending??drag.start,at);
});
paper.addEventListener('pointercancel',()=>{drag=null;shade(pending,pending)});
paper.addEventListener('pointerup',ev=>{
  if(!drag||drag.id!==ev.pointerId)return;
  const d=drag;drag=null;
  if(d.touch&&Math.hypot(ev.clientX-d.x,ev.clientY-d.y)>12){shade(pending,pending);return}
  if(d.touch){tap(d.start);return}
  const end=tokenAt(ev.clientX,ev.clientY)??d.end;
  if(d.start!==end)assign(pending??d.start,end);
  else tap(d.start);
});
paper.addEventListener('keydown',ev=>{
  if(ev.target.dataset.token===undefined)return;
  const i=Number(ev.target.dataset.token);
  if(ev.key===' '||ev.key==='Enter'){ev.preventDefault();tap(i);return}
  if(['ArrowLeft','ArrowRight'].includes(ev.key)){
    ev.preventDefault();
    const j=i+(ev.key==='ArrowLeft'?-1:1);
    if(!words[j])return;
    words[focusWord].tabIndex=-1;focusWord=j;words[j].tabIndex=0;words[j].focus();
  }
});
function revert(){
  if(pending!==null){pending=null;paint();return}
  if(undo.length)write(undo.pop(),false);
  else if(!assisted&&selected().length)draft(selected().slice(0,-1));
}

function menu(){
  const older=[2,1].filter(n=>{
    if(assisted)return priorReviews.has(n);
    try{return !!localStorage.getItem(oldKey(state.reader,n))}catch{return false}
  });
  sheet(assisted?'Michael Z. · AI-assisted review':study.readers[state.reader],`<p class="bodyText">${total()} of ${items.length*tasks.length} questions reviewed. ${storageOK?'Saved in this browser. Export before you switch devices.':'Export your answers before leaving this page.'}</p>
    ${row('export',assisted?'Export review':'Export answers','',right)}
    ${row('import',assisted?'Import review':'Import answers','',right)}
    ${older.map(n=>row('previous',`Export previous review (v${n})`,n,right)).join('')}
    ${row('picker','Review passages','',right)}
    ${assisted?'':row('switch','Switch reader','',right)}
    ${row('lock','Lock study','',right)}`);
}
function picker(){
  sheet('Passages',`<p class="bodyText">${total()} of ${items.length*tasks.length} questions reviewed</p>
    ${firstOpen()>=0?'<button class="primary" data-act="resume">Next open question</button>':'<button class="primary" data-act="finish">Finish and export</button>'}
    ${items.map((it,i)=>{
      const n=count(it),flags=tasks.filter(k=>answer(it,k)?.status==='flag').length;
      const uncertain=tasks.filter(k=>answer(it,k)?.status==='unclear').length;
      const note=[flags?flags+' flagged':'',uncertain?uncertain+' uncertain':'',n===tasks.length?'Done':n+' / '+tasks.length].filter(Boolean).join(' · ');
      return row('pick','Passage '+(i+1),i,`<small>${note}</small>`,i===pos&&!atEnd?'current':'');
    }).join('')}`);
}
function pick(i){
  const it=items[i];
  sheet('Passage '+(i+1),tasks.map((name,j)=>{
    const s=answer(it,name)?.status;
    return row('goto',labels[name].name,i*tasks.length+j,`<small>${statusLabels[s]||'Open'}</small>`,s||'');
  }).join('')+row('picker','← All passages'));
}
async function viewPage(number){
  releasePage();
  const request=pageRequest;
  const pages=item().pages;
  const here=pages[number];
  sheet('Printed page '+here.page,`<div id="pageNav">${pages.length>1?pages.map((p,i)=>`<button data-act="page" data-value="${i}" aria-pressed="${i===number}">Page ${p.page}</button>`).join(''):''}</div>
    <p id="pageWait" class="bodyText">Loading page…</p>
    <img id="pageImage" hidden alt="Printed page ${here.page}">`,true);
  try{
    const blob=await archive.file(here.path);
    if(request!==pageRequest||!$('sheet').open)return;
    const image=$('pageImage');pageURL=URL.createObjectURL(blob);
    image.src=pageURL;await image.decode();
    if(request!==pageRequest)return;
    image.hidden=false;$('pageWait').hidden=true;
  }catch{
    if(request===pageRequest&&$('pageWait'))$('pageWait').textContent='Couldn’t load the page. Check your connection and try again.';
  }
}
function canLeave(){return storageOK||!changed||confirm('Leave without exporting your unsaved answers?')}
document.addEventListener('click',ev=>{
  const el=ev.target.closest('button[data-act]');
  if(!el||el.disabled)return;
  const v=el.dataset.value;
  switch(el.dataset.act){
    case 'close':$('sheet').close();break;
    case 'lock':
      if(saving){toast('Finishing your save. Try again in a moment.');break}
      if(canLeave()){
        changed=false;
        if(privateLink)location.replace(location.pathname);
        else window.location.reload();
      }
      break;
    case 'reader':if(privateLink||!Object.hasOwn(study.readers,v))return;try{replaceState(v,read(v))}catch{$('nameError').textContent='Couldn’t open your saved answers. Your file is unchanged.'}break;
    case 'switch':if(!privateLink&&canLeave()){state=null;changed=false;choose()}break;
    case 'menu':menu();break;
    case 'help':sheet(labels[task()].name,labels[task()].help+
      (task()!=='paragraph'?'<p>Drag across a phrase or tap its first and last words. Tap twice for a single word. Tap a highlight to remove it.</p>':'')+
      '<p class="bodyText">Choose “Can’t tell” if you need more context. Flag a question if it doesn’t make sense for this passage.</p>');break;
    case 'picker':picker();break;
    case 'pick':pick(+v);break;
    case 'resume':go(firstOpen());break;
    case 'finish':finish();break;
    case 'goto':go(+v);break;
    case 'step':go(pos*tasks.length+Number(v));break;
    case 'back':go(index()-1);break;
    case 'undo':revert();break;
    case 'restore':if(assisted)draft(structuredClone(assisted.suggestions[item().id][task()].spans));break;
    case 'page':viewPage(v===undefined?item().pages.length-1:+v);break;
    case 'paragraph':draft(toggleParagraph(item(),selected(),+el.dataset.p,v));break;
    case 'next':
      if(pending!==null)return;
      write(complete(item(),task(),selected()));advance();break;
    case 'unclear':write({status:'unclear',spans:selected()});advance();break;
    case 'flag':
      if(answer()?.status==='flag'){draft(selected());break}
      sheet('Flag this question?',`<p>Flag this question if it doesn’t make sense for this passage. Your marks for this question won’t count toward agreement.</p>
        <button class="primary" data-act="confirmFlag">Flag and continue</button>${row('close','Cancel')}`);break;
    case 'confirmFlag':write({status:'flag',spans:selected()});advance();break;
    case 'previous':exportFile(+v);break;
    case 'export':exportFile();break;
    case 'import':$('file').click();break;
    case 'replace':
      if(incoming){replaceState(incoming.reader,incoming);incoming=null;save();toast('Answers imported.')}break;
  }
});
document.addEventListener('keydown',ev=>{
  if(!state||$('review').hidden||$('sheet').open||ev.defaultPrevented||ev.repeat)return;
  if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();revert();return}
  if(ev.altKey||ev.ctrlKey||ev.metaKey)return;
  if(ev.key==='Escape'&&pending!==null){pending=null;paint();return}
  if(ev.key==='Enter'&&!ev.target.closest('button,input,select,[data-token]')){ev.preventDefault();$('next').click()}
});
