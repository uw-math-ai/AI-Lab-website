import {openArchive} from './archive.js?v=spans1';
import {tasks, fresh, answered, ordered, range, mark, toggleParagraph, complete, validate} from './model.js?v=1';

const $=id=>document.getElementById(id);
const icon=path=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg>`;
const down=icon('m6 9 6 6 6-6'), right=icon('m9 6 6 6-6 6'), tick=icon('m4 12 5 5L20 6');
const row=(action,label,v='',extra='',style='')=>`<button type="button" class="row ${style}" data-act="${action}" data-value="${v}">${label}${extra}</button>`;
const labels={
  discourse:{
    name:'Discourse', short:'Metalevel', title:'Where do the authors guide the reader?',
    hint:'Mark the words that announce a step, point elsewhere, frame the argument or recall a result. The rest counts as object level.',
    none:'All object level',yes:'Rest is object level',
    help:'<p>Mark the part that talks about the argument itself. In “We will show that <i>f</i> is continuous,” mark <b>We will show</b>. This introduction is metalevel. The claim about <i>f</i> is object level.</p><p>“See Section 3,” “the main idea is” and “recall that” guide the reader. “Thus,” “hence” and “that is” carry the mathematical reasoning. Leave them unmarked.</p><p>If the entire passage guides the reader, mark it all. Displays count as object level.</p>'
  },
  paragraph:{
    name:'Paragraph',title:'Does this paragraph give intuition or an example?',
    hint:'You can choose both. If neither applies, tap “Neither”.',
    none:'Neither',yes:'Next',
    help:'<p><b>Intuition</b> explains why a step works or gives a way to think about it. <b>Example</b> illustrates a point with a particular case.</p><p>A paragraph that uses a special case to explain the general idea can have both labels. Choose both labels in that case.</p>'
  },
  nominal:{
    name:'Nominalizations',title:'Which nouns express an action or quality?',
    hint:'Look for nouns like “convergence” (to converge) and “smoothness” (smooth).',
    none:'None here',yes:'Next',
    help:'<p>Look for an action or quality expressed as a noun. “Convergence” names the action of converging. “Smoothness” names the quality of being smooth.</p><p>Judge the use in context. A word ending in “-tion” alone need not qualify.</p>'
  },
  passive:{
    name:'Passive voice',short:'Passive',title:'Which verb phrases are passive?',
    hint:'Include the auxiliary verb, as in “can be chosen.” Leave adjectives unmarked.',
    none:'None here',yes:'Next',
    help:'<p>In “The bound was proved by induction,” mark <b>was proved</b>. Include any words between the auxiliary and the participle, as in <b>is uniquely determined</b>.</p><p>Leave adjectives unmarked. In “The interval is closed,” closed describes a property of the interval.</p>'
  },
  hedge:{
    name:'Hedges',title:'Where do the authors soften a claim?',
    hint:'Mark each word or phrase that expresses uncertainty, such as “perhaps” or “we expect.”',
    none:'No hedges',yes:'Next passage',
    help:'<p>In “The estimate may hold more generally,” mark <b>may</b> if the authors are unsure. In “We may choose any point,” it gives permission.</p><p>Mark a phrase such as <b>we expect</b> as one span.</p>'
  }
};
const statusLabels={done:'Done',flag:'Flagged',unclear:'Can’t tell',draft:'In progress'};
let archive,study,state,items=[],pos=0,taskIndex=0,pending=null,drag=null,undo=[],storageOK=true,changed=false,conflict=false;
let noticeTimer,pageURL,pageRequest=0,incoming=null,reviewed=false,atEnd=false;
const item=()=>items[pos], task=()=>tasks[taskIndex], key=reader=>`mh/${study.manifest}/${reader}`;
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
    archive=pack;study=data;
    $('password').value='';
    choose();
  }catch(e){
    $('error').textContent=e.message.includes('password')?e.message:'Couldn’t load the study. Check your connection and try again.';
    $('password').select();
  }finally{
    $('open').disabled=false;$('open').textContent='Open study →';
  }
};

function read(reader) {
  let raw;
  try {raw=localStorage.getItem(key(reader))}
  catch {storageOK=false}
  return raw && validate(study,JSON.parse(raw));
}
function choose() {
  $('nameError').textContent='';
  $('names').innerHTML=['Ting','Michael_Z','Michael_T'].map(reader=>{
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
  state=data||{reader,version:study.version,manifest:study.manifest,updated:new Date().toISOString(),answers:{}};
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
function save() {
  state.updated=new Date().toISOString();changed=true;
  if(!conflict){
    try{localStorage.setItem(key(state.reader),JSON.stringify(state));storageOK=true}
    catch{storageOK=false}
  }
  savedText();
}
function savedText(){
  $('saved').classList.toggle('warning',!storageOK);
  $('saved').textContent=!storageOK?'Export to save':Object.keys(state.answers).length?'Saved':'';
}
window.addEventListener('storage',ev=>{
  if(!state||ev.key!==key(state.reader)||ev.newValue===JSON.stringify(state))return;
  conflict=true;storageOK=false;savedText();
  toast('Another tab changed your answers. Export this copy before closing.');
});
window.addEventListener('beforeunload',ev=>{
  if(changed&&!storageOK){ev.preventDefault();ev.returnValue=''}
});
function write(value,remember=true) {
  if(remember)undo.push(answer()||fresh());
  (state.answers[item().id]??={})[task()]=value;
  pending=null;save();
  if(!atEnd)paint();
}
function draft(spans){write({status:'draft',spans})}
function exportFile(){
  if(!state)return;
  validate(study,state);
  const blob=new Blob([JSON.stringify(state)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`MetaHarness-${state.reader}-${state.updated.slice(0,19).replaceAll(':','-')}.json`;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  changed=false;
  $('sheet').close();
  toast('Export started. Keep your file private.');
}
$('file').onchange=async ev=>{
  const f=ev.target.files[0];ev.target.value='';
  if(!f)return;
  try{
    if(f.size>3e6)throw Error();
    incoming=validate(study,JSON.parse(await f.text()));
    if(state&&incoming.reader!==state.reader){
      incoming=null;
      sheet('Different reader','<p>Choose the name on the file before importing it.</p>');
      return;
    }
    let previous;
    try{previous=localStorage.getItem(key(incoming.reader))}catch{}
    const warn=previous||state?.reader===incoming.reader;
    sheet('Import answers',`<p>${study.readers[incoming.reader]} · ${study.items.filter(i=>count(i,incoming)===5).length} of ${study.items.length} passages complete</p>
      <p>Saved ${new Date(incoming.updated).toLocaleString()}.</p>
      ${warn?'<p>This replaces the answers saved for this reader on this device. Export the current copy first if you need both.</p>':''}
      <button class="primary" data-act="replace">${warn?'Replace saved answers':'Open answers'}</button>`);
  }catch{incoming=null;sheet('Couldn’t open file','<p>Choose a JSON file exported from this passage review. Your saved answers are unchanged.</p>')}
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
  $('prompt').textContent=multi?'Which paragraphs give intuition or an example?':info.title;
  $('hint').textContent=multi?'Choose below each paragraph. Both labels can apply.':info.hint;
  $('original').textContent=item().pages.length>1?'View printed pages':'View printed page';
  $('back').disabled=x===0;
  renderPassage();
  savedText();paint();
  $('prompt').focus({preventScroll:true});
}
function advance(){
  if(reviewed && firstOpen()===-1){finish();return}
  go(index()+1);
}
function finish() {
  atEnd=true;pending=null;undo=[];reviewed=true;
  const responses=Object.values(state.answers).flatMap(x=>Object.values(x));
  const flags=responses.filter(a=>a.status==='flag').length,uncertain=responses.filter(a=>a.status==='unclear').length;
  $('finish').innerHTML=`<div class="kicker">${study.readers[state.reader]} · All ${items.length} passages</div>
    <h1>Review complete</h1>
    <p>${total()-flags-uncertain} answered · ${flags} flagged · ${uncertain} uncertain</p>
    <p style="margin-top:16px">Export your answers and send the JSON file privately to the study coordinator. The website doesn’t submit them for you.</p>
    <button class="primary" data-act="export">Export answers</button>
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
  $('undo').disabled=!undo.length&&pending===null&&!spans.length;
  $('flag').textContent=status==='flag'?'Remove flag':'Flag question';
  $('flag').setAttribute('aria-pressed',status==='flag');
  $('unclear').setAttribute('aria-pressed',status==='unclear');
  const last=index()===items.length*tasks.length-1||reviewed;
  let label=spans.length?info.yes:info.none;
  if(t==='discourse'&&spans.reduce((n,s)=>n+s[1]-s[0],0)===words.length)label='All metalevel';
  if(t==='hedge'&&last&&spans.length)label='Finish';
  if(t==='paragraph'&&!spans.length&&paragraphs.length>1)label='Neither applies';
  $('next').disabled=pending!==null;
  $('next').innerHTML=label+' '+(last?tick:right);
  $('instruction').classList.toggle('active',pending!==null||status==='unclear'||status==='flag');
  const instruction=$('instruction');
  instruction.hidden=!$('quickLabels').hidden&&status!=='flag'&&status!=='unclear';
  const tip=pending!==null?'Tap the last word, or tap the same word again.':
    status==='flag'?'Flagged for review. Your marks are saved separately.':
    status==='unclear'?'Recorded as “Can’t tell”. You can still change your answer.':
    t==='paragraph'?'Choose labels below each paragraph. Both can apply.':
    t==='nominal'?'Tap a noun to mark it. Tap again to remove it.':
    spans.length?'Tap a highlight to remove it. Mark another phrase the same way.':
    matchMedia('(pointer: coarse)').matches?'Tap the first and last words. Tap twice for one word.':'Drag or click the first and last words. Click twice for one word.';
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
  if(task()==='nominal'){assign(i,i);return}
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
    if(task()!=='nominal')shade(pending??at,at);
  }
});
paper.addEventListener('pointermove',ev=>{
  if(!drag||drag.id!==ev.pointerId||drag.touch||task()==='nominal')return;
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
  if(task()!=='nominal'&&d.start!==end)assign(pending??d.start,end);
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
  else if(selected().length)draft(selected().slice(0,-1));
}

function menu(){
  sheet(study.readers[state.reader],`<p class="bodyText">${total()} of ${items.length*tasks.length} questions reviewed. ${storageOK?'Saved in this browser. Export before you switch devices.':'Export your answers before leaving this page.'}</p>
    ${row('export','Export answers','',right)}
    ${row('import','Import answers','',right)}
    ${row('picker','Review passages','',right)}
    ${row('switch','Switch reader','',right)}
    ${row('lock','Lock study','',right)}`);
}
function picker(){
  sheet('Passages',`<p class="bodyText">${total()} of ${items.length*tasks.length} questions reviewed</p>
    ${firstOpen()>=0?'<button class="primary" data-act="resume">Next open question</button>':'<button class="primary" data-act="finish">Finish and export</button>'}
    ${items.map((it,i)=>{
      const n=count(it),flags=tasks.filter(k=>answer(it,k)?.status==='flag').length;
      const uncertain=tasks.filter(k=>answer(it,k)?.status==='unclear').length;
      const note=[flags?flags+' flagged':'',uncertain?uncertain+' uncertain':'',n===tasks.length?'Done':n+' / 5'].filter(Boolean).join(' · ');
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
    case 'lock':if(canLeave()){changed=false;window.location.reload()}break;
    case 'reader':try{replaceState(v,read(v))}catch{$('nameError').textContent='Couldn’t open your saved answers. Your file is unchanged.'}break;
    case 'switch':if(canLeave()){state=null;changed=false;choose()}break;
    case 'menu':menu();break;
    case 'help':sheet(labels[task()].name,labels[task()].help+
      (['discourse','passive','hedge'].includes(task())?'<p>Drag across a phrase, or tap its first and last word. Tap a single word twice to mark it. Tap any highlight to remove it.</p>':'')+
      '<p class="bodyText">Choose “Can’t tell” if you need more context. Flag a question if it doesn’t make sense for this passage.</p>');break;
    case 'picker':picker();break;
    case 'pick':pick(+v);break;
    case 'resume':go(firstOpen());break;
    case 'finish':finish();break;
    case 'goto':go(+v);break;
    case 'step':go(pos*tasks.length+Number(v));break;
    case 'back':go(index()-1);break;
    case 'undo':revert();break;
    case 'page':viewPage(v===undefined?item().pages.length-1:+v);break;
    case 'paragraph':draft(toggleParagraph(item(),selected(),+el.dataset.p,v));break;
    case 'next':
      if(pending!==null)return;
      write(complete(item(),task(),selected()));advance();break;
    case 'unclear':write({status:'unclear',spans:selected()});advance();break;
    case 'flag':
      if(answer()?.status==='flag'){draft(selected());break}
      sheet('Flag this question?',`<p>Use this if the question doesn’t make sense for this passage. The flag applies to this question alone. Your marks won’t count toward agreement.</p>
        <button class="primary" data-act="confirmFlag">Flag and continue</button>${row('close','Cancel')}`);break;
    case 'confirmFlag':write({status:'flag',spans:selected()});advance();break;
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
