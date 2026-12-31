
'use strict';
const $ = s => document.querySelector(s);
const drawings = {
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4m10-4v4M7 14h2m3 0h1m3 0h1M7 17h2m3 0h1"/>',
  book:'<path d="M12 6C9 4 5 4 2 5v14q6-1.6 10 1 4-2.6 10-1V5Q16 3 12 6v14"/>',
  bookmark:'<path d="M5.5 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16L12 16.6 5.5 21Z"/>',
  cards:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-13h5M3 8h3m-3 4h3m-3 4h3"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.6"/><path d="m16 16 5 5"/>',
  moon:'<path d="M20.8 14a9 9 0 1 1-11-11 8 8 0 0 0 11 11Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  next:'<path d="m9 6 6 6-6 6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  file:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6M8 13h8m-8 4h6"/>',
  external:'<path d="M10 5H5Q3 5 3 7v12q0 2 2 2h12q2 0 2-2v-5M14 3h7v7m0-7L10 14"/>',
  edit:'<path d="m14 6 4 4M4 16l-1 5 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0ZM13 21h8"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  light:'<path d="M9 18c0-5-4-4-4-9a7 7 0 0 1 14 0c0 5-4 4-4 9ZM10 22h4"/>',
  type:'<path d="M3 7V4h18v3M12 4v16M9 20h6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m21 15-5-4-9 9"/>',
  award:'<circle cx="12" cy="9" r="6.5"/><path d="M8 14 6 22l6-3 6 3-2-8"/>'
};
const icon = (name,size=20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`;
document.querySelectorAll('[data-ico]').forEach(e=>e.outerHTML=icon(e.dataset.ico));
const count = s => (s.match(/[a-z]+(?:['’-][a-z]+)*/gi)||[]).length;
const modal = $('#panel');
const toast = $('.toast');
let timeout;
function notify(text) {
  clearTimeout(timeout);
  toast.textContent = text;
  toast.classList.add('show');
  timeout = setTimeout(()=>toast.classList.remove('show'),2300);
}
const memory = {};
function read(k,fallback) {
  if (Object.hasOwn(memory,k)) return memory[k];
  try { return JSON.parse(localStorage.getItem('inkread.'+k)) ?? fallback; }
  catch { return fallback; }
}
function save(k,v) {
  memory[k]=v;
  try { localStorage.setItem('inkread.'+k,JSON.stringify(v)); return true; }
  catch { notify('無法寫入瀏覽器，目前變更僅保留到關閉本頁。'); return false; }
}
let dark=read('dark',false), marked=read('marked',true), size=read('size',1);
const favorites = new Set(read('favorites',[])), saved = new Set(read('words',[]));
const pages = library.flatMap(y=>Array.from({length:y.num},(_,i)=>{
  const id=y.year+'-'+String(i+1).padStart(2,'0');
  return {y,i,id,key:y.year+'-a'+(i+1),e:{...official[id],style:'大考中心佳作 第 '+(i+1)+' 篇'}};
}));
const terms = new Map(pages.flatMap(p=>p.e.words.map((w,i)=>[`${p.key}-${i}`,{...p,w,i}])));
let page, mode;
function applyTheme() {
  document.documentElement.dataset.theme=dark?'dark':'light';
  const b=$('[data-act=theme]');
  b.innerHTML=icon(dark?'sun':'moon',21);
  b.title=dark?'切換淺色模式':'切換深色模式';
  b.setAttribute('aria-label',b.title);
}
$('#year').innerHTML=library.map(y=>`<option value="${y.year}">${y.year} 學年度（${y.year+1911}）</option>`).join('');
const questionArt = {
  115:'公園裡有人抱狗、有人推著寵物或小孩，另兩張照片分別是父母照顧小孩和飼主餵狗。',
  114:'左圖是室內排隊人潮，右圖是汽機車駕駛在大雨中前進。',
  113:'三個困擾依序為初次失戀、在意他人看法與情緒起伏。',
  112:'四個表情依序是開心大笑、生氣、笑到流淚和愛心眼。',
  111:'公園 A 有滑梯及遊樂設施，公園 B 有草地、樹木與步道。',
  110:'告示歡迎賞花拍照並提醒勿進入踩踏，畫面中有多名遊客走進花田。',
  109:'週年慶新聞照片，左圖為開門後湧入的人潮，右圖為擁擠的購物現場。',
  106:'連環圖前三格畫一家人開車出發、途中塞車、抵達後看見大批人潮，第四格為問號。'
};
function renderTopic(y) {
  $('#years').innerHTML=library.map(t=>`<button data-go="${t.year}-a1" title="${t.topic}" ${y===t?'aria-current="true"':''}><strong>${t.year} 學年度</strong><small>${t.year+1911}</small>${icon('next',16)}</button>`).join('');
  $('#year').value=y.year;
  const source=`https://www.ceec.edu.tw/xmdoc/cont?sid=${y.sid}&amp;xsmsid=0J071624926253508127`;
  const pdf=encodeURI('https://www.ceec.edu.tw/files/file_pool/1/'+y.pdf)+'#page='+(y.year>=111?12:8);
  $('#topic').innerHTML=`
    <div class="banner">
      <div class="eyebrow flex"><span>${y.year} 學年度</span><b></b>${y.type}</div>
      <h1 id="promptTitle">${y.topic}</h1>
      <div class="bannerBtns flex">
        <button data-act="prompt" aria-expanded="false" aria-controls="prompt">${icon('file',17)}題目說明 ${icon('down',16)}</button>
        <button class="switchMode" data-act="contents">${icon('award',18)}佳作目錄 <span>${y.num} 篇</span>${icon('next',14)}</button>
      </div>
    </div>
    <div id="prompt" class="surface" hidden>
      <div class="flex spread examHeading"><h2>英文作文 <small>占 20 分</small></h2><a href="${pdf}" target="_blank" rel="noopener noreferrer">大考中心原題 ${icon('external',15)}</a></div>
      <div class="examInstructions">
        <strong>說明</strong>
        ${y.year>=111?'<span>依提示寫一篇英文作文，文長至少 120 個單詞（words）。</span>':
          '<ol><li>依提示在「答案卷」上寫一篇英文作文。</li><li>文長至少 120 個單詞（words）。</li></ol>'}
      </div>
      <p class="examPrompt"><strong>提示</strong><span>${y.prompt}</span></p>
      ${questionArt[y.year]?`<figure class="questionArt">
        <button data-act="figure" aria-haspopup="dialog" aria-label="放大 ${y.year} 學年度作文題圖">
          <img src="figures/${y.year}.jpg" alt="${questionArt[y.year]}" loading="lazy">
        </button>
        <figcaption class="flex spread"><a href="${pdf}" target="_blank" rel="noopener noreferrer">題圖出處 · 大考中心 ${y.year} 學測英文試卷</a>
          <button data-act="figure">${icon('search',15)}放大題圖</button>
        </figcaption>
      </figure>`:''}
      <h3 class="writingNotes">寫作重點 <small>墨讀整理</small></h3>
      <p><b>${y.year===106?'情節':'第一段'}</b><span>${y.one}</span></p>
      <p><b>${y.year===106?'結局':'第二段'}</b><span>${y.two}</span></p>
      <a href="${source}" target="_blank" rel="noopener noreferrer">查看大考中心選出的 ${y.num} 篇考生佳作 ${icon('external',15)}</a>
    </div>`;
}
function renderReading() {
  const {y,e,i,key}=page;
  const paper=$('#reading');
  paper.innerHTML=`<div class="tools flex spread">
    ${guideTabs(page)}
    <div class="options flex">
      <button data-act="mark" role="switch" aria-checked="${marked}">生字標註<span class="toggle"></span></button>
      <span class="divider"></span>
      <button class="icon sizeBtn" title="調整字體大小" aria-label="調整字體大小" data-act="size" aria-expanded="false">Aa</button>
      <div class="sizes" hidden>${['小','中','大','特大'].map((t,j)=>`<button data-size="${j}" aria-pressed="${size===j}">${t}</button>`).join('')}</div>
    </div></div>
    ${guideArticle(page)}`;
  initGuide(page);
  setFont();setMarked();setStar();
  $('#glossary').innerHTML=`<div class="flex sectionTitle"><h2 id="glossTitle" class="flex">${icon('book',23)}重點單字與片語</h2><small>${e.words.length} 組</small></div>`+vocabList();
  initVocabList($('#glossary'));
  renderPractice();
}
function setStar() {
  const b=$('.star'),active=favorites.has(page.key);
  b.setAttribute('aria-pressed',active);
  b.title=active?'取消收藏':'收藏文章';
  b.setAttribute('aria-label',b.title);
  b.innerHTML=icon('bookmark',23);
}
function setFont() {
  $('.essay').style.fontSize=[1.125,1.3125,1.5,1.6875][size]+'rem';
  $('.essay').style.setProperty('--zoom',[0.85,1,1.3,1.65][size]);
  document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===size));
}
function setMarked() {
  $('[data-act=mark]').setAttribute('aria-checked',marked);
  $('.essay').classList.toggle('plain',!marked);
  $('.guideLinks').hidden=!marked;
  document.querySelectorAll('.term').forEach(b=>b.disabled=!marked);
}
function wordStar(id,full=false) {
  const active=saved.has(id);
  const text=active?'已加入單字本':'加入單字本';
  const title=active?'從單字本移除':text;
  return `<button class="${full?'addBtn':'icon wordBtn'}" data-save="${id}" aria-label="${title} ${terms.get(id).w[0]}" aria-pressed="${active}" title="${title}">${icon(active?'check':'plus',19)}${full?text:''}</button>`;
}
function exampleLine([term,,,sentence]) {
  const i=sentence.toLowerCase().indexOf(term.toLowerCase());
  if(i<0)return sentence;
  return sentence.slice(0,i)+'<strong class="usage">'+sentence.slice(i,i+term.length)+'</strong>'+sentence.slice(i+term.length);
}
function wordForm([head,,,,forms]){
  const other=forms?.filter(form=>form.toLowerCase()!==head.toLowerCase());
  return other?.length?`<small class="inflection">文中用法 <span lang="en">${other.join('、')}</span></small>`:'';
}
function wordRow(id,origin=false,quick=false) {
  const {y,key,w}=terms.get(id);
  const back=typedTerm(id)?`<button class="source toText" data-act="toText" data-id="${id}" aria-label="回看 ${w[0]} 的原文">${icon('book',15)}回看原文</button>`:'';
  return `<div class="wordRow" data-word="${id}" id="${origin?'saved':quick?'quick':'word'}-${id}"><div>
    <div class="wordLine flex"><strong lang="en">${w[0]}</strong><em>${w[1]}</em><span>${w[2]}</span></div>
    ${wordForm(w)}
    <p lang="en">${exampleLine(w)}</p>
    ${origin?`<button class="source" data-go="${key}" data-anchor="${id}">${y.year} 學年度 · ${terms.get(id).e.title}</button>`:back}
  </div>${wordStar(id)}</div>`;
}
function vocabList(quick=false){
  const {e,key}=page;
  const ids=e.order.map(i=>key+'-'+i);
  return `<div class="vocabList">
    <div class="vocabTools">
      <label class="searchBox flex">${icon('search',18)}<input type="search" autocomplete="off" placeholder="搜尋本篇英文、變化形或中文" aria-label="搜尋本篇詞彙"></label>
      <div class="vocabTabs flex" role="group" aria-label="篩選詞彙">
        <button data-filter="all" aria-pressed="true">全部</button>
        <button data-filter="word" aria-pressed="false">單字</button>
        <button data-filter="phrase" aria-pressed="false">片語</button>
        <button data-filter="saved" aria-pressed="false">已收藏</button>
      </div>
    </div>
    <small class="matchCount" role="status"></small>
    ${ids.map(id=>wordRow(id,false,quick)).join('')}
    <p class="vocabEmpty" hidden></p>
  </div>`;
}
function searchKey(s){
  return s.toLowerCase().replace(/[’‘]/g,"'").replace(/[-‑–\s]+/g,' ').trim();
}
function initVocabList(root){
  const input=root.querySelector('.vocabTools input');
  input.oninput=()=>filterVocab(root);
  const filters=root.querySelectorAll('[data-filter]');
  filters.forEach(b=>b.onclick=()=>{
    filters.forEach(item=>item.setAttribute('aria-pressed',item===b));
    filterVocab(root);
  });
  filterVocab(root);
}
function filterVocab(root,reset=false){
  const input=root.querySelector('.vocabTools input');
  if(!input)return;
  if(reset){
    input.value='';
    root.querySelectorAll('[data-filter]').forEach(item=>item.setAttribute('aria-pressed',item.dataset.filter==='all'));
  }
  const q=searchKey(input.value);
  const group=root.querySelector('[data-filter][aria-pressed=true]').dataset.filter;
  const rows=root.querySelectorAll('.wordRow');
  let n=0;
  for(const row of rows){
    const id=row.dataset.word;
    const [term,,meaning,,forms=[]]=terms.get(id).w;
    const kind=term.includes(' ')?'phrase':'word';
    row.hidden=!(group==='all'||group===kind||(group==='saved'&&saved.has(id)))||
      ![term,meaning,...forms].some(s=>searchKey(s).includes(q));
    if(!row.hidden)n++;
  }
  root.querySelector('.matchCount').textContent=`依原文順序 · 顯示 ${n} / ${rows.length} 組`;
  const empty=root.querySelector('.vocabEmpty');
  empty.hidden=n!==0;
  empty.textContent=group==='saved'&&!q?'本篇還沒有收藏。點詞彙旁的 ＋ 加入單字本。':'找不到相符的詞彙，請換個關鍵字或篩選條件。';
}
function typedTerm(id){
  return document.querySelector(`#typedView [data-term="${id}"]`);
}
function returnToTerm(id){
  const term=typedTerm(id);
  if(!term)return;
  if(modal.open)modal.close();
  readingMode(page,'typed');
  if(marked)term.focus({preventScroll:true});
  term.scrollIntoView({block:'center'});
  term.classList.add('foundTerm');
  setTimeout(()=>term.classList.remove('foundTerm'),2500);
}
function renderPractice() {
  const k='draft.'+page.key;
  $('#practice').innerHTML=`<div class="flex spread"><h2 class="flex" id="practiceTitle">${icon('edit',22)}仿寫練習</h2><span id="progress"></span></div>
    <textarea lang="en" aria-label="仿寫英文作文" placeholder="Try writing your own version…" spellcheck="true"></textarea>
    <div class="flex spread"><small id="autosave">草稿只儲存在這個瀏覽器</small><button class="smallBtn" data-act="copy">複製草稿</button></div>`;
  const area=$('textarea');
  area.value=read(k,'');
  function update() {
    const c=count(area.value);
    $('#progress').textContent=c+' / 120 words';
    $('#progress').classList.toggle('enough',c>=120);
    $('[data-act=copy]').disabled=!area.value.trim();
  }
  update();
  area.oninput=()=>{
    update();
    $('#autosave').textContent=save(k,area.value)?'已自動儲存於此瀏覽器':'暫存中，請複製草稿備份';
  };
}

function openPanel(kind,title,body) {
  mode=kind;
  $('#panelTitle').textContent=title;
  $('#panelBody').innerHTML=body;
  modal.className=kind;
  modal.showModal();
  modal.scrollTop=0;
  if(kind!=='quickVocab')modal.querySelector('input')?.focus();
}
function explain(id,origin) {
  const {w}=terms.get(id);
  const term=origin.closest('#typedView')?origin:typedTerm(id);
  openPanel('definition',w[0],`<div class="wordLine flex"><em>${w[1]}</em>${w[2]}</div>
    ${wordForm(w)}
    ${term?'<div class="inContext"><small>佳作原文</small><p lang="en"></p></div>':''}
    <div class="sample"><small>例句</small><p lang="en">${exampleLine(w)}</p></div>
    <div class="flex spread definitionActions">${wordStar(id,true)}<button class="source" data-act="lookup" data-id="${id}">查看文末詞彙</button></div>`);
  if(term)showContext(term,modal.querySelector('.inContext p'));
}
function showContext(term,dest){
  const row=term.closest('p');
  const str=row.textContent;
  const range=document.createRange();
  range.selectNodeContents(row);
  range.setEndBefore(term);
  const start=range.toString().length,end=start+term.textContent.length;
  let left=str.slice(0,start).split(/(?<=[.!?])\s+/).pop();
  let right=str.slice(end).split(/(?<=[.!?])\s+/)[0];
  if(left.length>116)left='… '+left.slice(-115).replace(/^\S*\s/,'');
  if(right.length>116)right=right.slice(0,115).replace(/\s\S*$/,'')+' …';
  const highlight=document.createElement('strong');
  highlight.className='usage';
  highlight.textContent=term.textContent;
  dest.append(left,highlight,right);
}
function result(p) {
  return `<button class="result flex" data-go="${p.key}"><span><small>${p.y.year} 學年度 · ${p.y.topic} · ${p.e.style}</small><strong>${p.e.title}</strong></span>${icon('next',17)}</button>`;
}
function listPanel(kind) {
  const notes=kind==='notebook';
  const title=notes?'單字本':kind==='favorites'?'我的收藏':'搜尋歷屆作文';
  openPanel(kind,title,`<label class="searchBox flex">${icon('search',19)}<input type="search" autocomplete="off" aria-label="輸入關鍵字" placeholder="${notes?'搜尋單字或中文意思':'搜尋年份、主題、文章或單字'}"></label>
    <div id="hits" class="muted" role="status"></div><div id="results"></div>`);
  modal.querySelector('input').oninput=showResults;
  showResults();
}
function showResults() {
  const q=modal.querySelector('input').value.trim().toLowerCase();
  const match=parts=>parts.join(' ').toLowerCase().replace(/[[\]]/g,'').includes(q);
  const notes=mode==='notebook';
  const ids=Array.from(saved).reverse().filter(id=>terms.has(id)&&match(terms.get(id).w));
  const items=pages.filter(({y,e,key,id})=>(mode!=='favorites'||favorites.has(key))&&match([y.year,y.year+1911,y.topic,y.type,e.title,e.style,texts()[id],e.tip,'大考中心 官方佳作',e.words.flat().join(' ')]));
  const num=notes?ids.length:items.length;
  $('#hits').textContent=notes?`共 ${num} 則詞彙 · 儲存於此瀏覽器`:`共 ${num} 篇考生佳作`;
  const empty=q?'找不到符合的內容，試試其他關鍵字。':notes?'點選文中的藍色詞彙，再按「加入單字本」即可在此複習。':'按一下文章標題旁的書籤，就可以在這裡繼續閱讀。';
  $('#results').innerHTML=num?(notes?ids.map(id=>wordRow(id,true)).join(''):items.map(result).join('')):`<div class="empty">${icon(notes?'cards':'bookmark',38)}<p>${empty}</p></div>`;
}
function scrollToWord(id) {
  const el=document.getElementById('word-'+id);
  if(!el)return;
  if(el.hidden)filterVocab($('#glossary'),true);
  el.scrollIntoView({block:'center'});
  el.classList.add('focusWord');
  setTimeout(()=>el.classList.remove('focusWord'),2200);
}
const routePrefix=window.readingCollection?.prefix || '';
function readingKey(){
  return location.hash.slice(1+routePrefix.length) || '115-a1';
}
function navigate(key,anchor,addHistory=true,fromTabs=false) {
  const next=pages.find(p=>p.key===key) || pages.find(p=>p.key===key.replace(/-\d+$/,'-a1')) || pages[0];
  if(modal.open)modal.close();
  if(addHistory&&location.hash!=='#'+routePrefix+next.key)location.hash=routePrefix+next.key;
  if(!page || next.y!==page.y)renderTopic(next.y);
  clearPreview();
  page=next;
  renderReading();
  document.title=`${page.y.year} 學年度｜${page.e.title} · 墨讀學測英文寫作`;
  if(anchor)scrollToWord(anchor);
  else if(fromTabs){
    $('.tabs [aria-pressed=true],#guideSelect').focus({preventScroll:true});
    if($('#reading').getBoundingClientRect().top<0)$('#reading').scrollIntoView();
  }else window.scrollTo(0,0);
}
window.addEventListener('hashchange',()=>{
  if(routePrefix && !location.hash.startsWith('#'+routePrefix))return location.reload();
  const key=readingKey();
  if(key!=='reading'&&page.key!==key)navigate(key,null,false);
});
$('#year').onchange=ev=>navigate(ev.target.value+'-a1');
function toggleSet(list,key,storageKey) {
  if(list.has(key))list.delete(key);else list.add(key);
  return save(storageKey,[...list]);
}
function sizeBox(open) {
  $('.sizes').hidden=!open;
  $('.sizeBtn').setAttribute('aria-expanded',open);
}
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('button');
  if(!ev.target.closest('.sizes,.sizeBtn'))sizeBox(false);
  if(ev.target===modal){
    const r=modal.getBoundingClientRect();
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)modal.close();
  }
  if(!b)return;
  const {act,term,go,size:pick,save:id,anchor}=b.dataset;
  if(go)return navigate(go,anchor,true,Boolean(b.closest('.tabs')));
  if(term)return explain(term,b);
  if(pick!==undefined){size=+pick;save('size',size);setFont();sizeBox(false);$('.sizeBtn').focus();return}
  if(id) {
    toggleSet(saved,id,'words');
    const fromQuick=modal.open&&mode==='quickVocab';
    const rowId=(fromQuick?'quick-':'word-')+id;
    for(const prefix of ['word-','quick-']){
      const btn=document.getElementById(prefix+id)?.querySelector('.wordBtn');
      if(btn)btn.outerHTML=wordStar(id);
    }
    filterVocab($('#glossary'));
    if(fromQuick)filterVocab(modal);
    if(modal.open&&mode==='definition') {
      $('.addBtn').outerHTML=wordStar(id,true);
      $('.addBtn').focus();
    } else if(modal.open&&mode==='notebook') showResults();
    else {
      const row=document.getElementById(rowId);
      (row?.hidden?row.closest('.vocabList').querySelector('[aria-pressed=true]'):row?.querySelector('.wordBtn'))?.focus({preventScroll:true});
    }
    return;
  }
  switch(act){
    case 'close': modal.close();break;
    case 'quickVocab':
      openPanel('quickVocab','本篇查詞',vocabList(true));
      initVocabList(modal);break;
    case 'toText': returnToTerm(b.dataset.id);break;
    case 'readingTop': $('#reading').scrollIntoView();break;
    case 'lookup': modal.close();scrollToWord(b.dataset.id);break;
    case 'contents':openPanel('contents',page.y.year+' 學年度佳作目錄',pages.filter(p=>p.y===page.y).map(result).join(''));break;
    case 'home': window.scrollTo(0,0);break;
    case 'figure':
      openPanel('figure',page.y.year+' 學年度作文題圖',
        `<div class="artViewport"><button data-act="zoomArt" aria-label="切換題圖大小" aria-pressed="false"><img src="figures/${page.y.year}.jpg" alt="${questionArt[page.y.year]}"></button></div>
        <small>點圖切換大小，放大後可捲動查看細節。</small>`);
      break;
    case 'zoomArt': b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');break;
    case 'search':case 'favorites':case 'notebook':listPanel(act);break;
    case 'theme': dark=!dark;save('dark',dark);applyTheme();break;
    case 'prompt': $('#prompt').hidden=!$('#prompt').hidden;b.setAttribute('aria-expanded',!$('#prompt').hidden);break;
    case 'size': sizeBox($('.sizes').hidden);break;
    case 'mark':marked=!marked;setMarked();save('marked',marked);break;
    case 'favorite':
      if(toggleSet(favorites,page.key,'favorites'))notify(favorites.has(page.key)?'已加入我的收藏':'已取消收藏');
      setStar();break;
    case 'copy':
      try{await navigator.clipboard.writeText($('textarea').value);notify('已複製草稿')}
      catch{$('textarea').select();notify('已選取草稿，請使用裝置的複製功能')}
  }
});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'&&!$('.sizes').hidden){sizeBox(false);$('.sizeBtn').focus()}
});
applyTheme();
navigate(readingKey(),null,false);
