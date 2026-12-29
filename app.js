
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
const label = ['一','二','三','四'];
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
const pages = library.flatMap(y=>[
  ...y.essays.map((e,i)=>({y,e,i,key:`${y.year}-${i+1}`})),
  ...Array.from({length:y.num},(_,i)=>{
    const id=y.year+'-'+String(i+1).padStart(2,'0');
    const record=official[id];
    return {y,i,id,key:`${y.year}-a${i+1}`,e:{...record,style:'佳作導讀 第 '+(i+1)+' 篇',p:record.mini,q:''}};
  })
]);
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
function renderTopic(y,guide) {
  $('#years').innerHTML=library.map(t=>`<button data-go="${t.year}-${guide?'a1':'1'}" title="${t.topic}" ${y===t?'aria-current="true"':''}><strong>${t.year} 學年度</strong><small>${t.year+1911}</small>${icon('next',16)}</button>`).join('');
  $('#year').value=y.year;
  const source=`https://www.ceec.edu.tw/xmdoc/cont?sid=${y.sid}&amp;xsmsid=0J071624926253508127`;
  const pdf=encodeURI('https://www.ceec.edu.tw/files/file_pool/1/'+y.pdf)+'#page='+(y.year>=111?12:8);
  $('#topic').innerHTML=`
    <div class="banner">
      <div class="eyebrow flex"><span>${y.year} 學年度</span><b></b>${y.type}</div>
      <h1 id="promptTitle">${y.topic}</h1>
      <div class="bannerBtns flex">
        <button data-act="prompt" aria-expanded="false" aria-controls="prompt">${icon('file',17)}題目說明 ${icon('down',16)}</button>
        <button class="switchMode" data-go="${y.year}-${guide?'1':'a1'}">${icon(guide?'book':'award',18)}${guide?'原創範文':'佳作導讀'} <span>${guide?y.essays.length:y.num} 篇</span>${icon('next',14)}</button>
      </div>
    </div>
    <div id="prompt" class="surface" hidden>
      <div class="flex spread"><h2>寫作任務</h2><a href="${pdf}" target="_blank" rel="noopener noreferrer">大考中心原題 ${icon('external',15)}</a></div>
      <div class="require">至少 120 個英文單字 · ${y.year===106?'段落不限':'分為兩段'} · 滿分 20 分</div>
      ${questionArt[y.year]?`<figure class="questionArt">
        <button data-act="figure" aria-haspopup="dialog" aria-label="放大 ${y.year} 學年度作文題圖">
          <img src="figures/${y.year}.jpg" alt="${questionArt[y.year]}" loading="lazy">
        </button>
        <figcaption class="flex spread"><a href="${pdf}" target="_blank" rel="noopener noreferrer">題圖出處 · 大考中心 ${y.year} 學測英文試卷</a>
          <button data-act="figure">${icon('search',15)}放大題圖</button>
        </figcaption>
      </figure>`:''}
      <p><b>${y.year===106?'情節':'第一段'}</b><span>${y.one}</span></p>
      <p><b>${y.year===106?'結局':'第二段'}</b><span>${y.two}</span></p>
      <a href="${source}" target="_blank" rel="noopener noreferrer">查看大考中心選出的 ${y.num} 篇考生佳作 ${icon('external',15)}</a>
    </div>`;
}
function renderReading() {
  const {y,e,i,key}=page;
  const paper=$('#reading');
  let n=0;
  const annotate=s=>s.replace(/\[([^\]]+)\]([.,!?]?)/g,(_,term,end)=>{
    const token=`<button class="term" data-term="${key}-${n++}" aria-haspopup="dialog">${term}</button>`;
    return end?`<span class="joined">${token}${end}</span>`:token;
  });
  paper.setAttribute('aria-label',page.id?'大考中心佳作導讀':'原創範文');
  paper.innerHTML=`<div class="tools flex spread">
    ${page.id?guideTabs(page):`<div class="tabs flex" role="group" aria-label="切換範文">${y.essays.map((o,j)=>`<button data-go="${y.year}-${j+1}" title="${o.title} · ${o.style}" aria-pressed="${j===i}">範文${label[j]}</button>`).join('')}</div>`}
    <div class="options flex">
      <button data-act="mark" role="switch" aria-checked="${marked}">生字標註<span class="toggle"></span></button>
      <span class="divider"></span>
      <button class="icon sizeBtn" title="調整字體大小" aria-label="調整字體大小" data-act="size" aria-expanded="false">Aa</button>
      <div class="sizes" hidden>${['小','中','大','特大'].map((t,j)=>`<button data-size="${j}" aria-pressed="${size===j}">${t}</button>`).join('')}</div>
    </div></div>
    ${page.id?guideArticle(page):`<article>
      <div class="heading flex spread"><h2 lang="en">${e.title}</h2><button class="icon star" data-act="favorite"></button></div>
      <div class="meta flex">
        <span>${icon('edit',16)}原創・${e.style}</span><b></b><span>${icon('file',16)}${count(e.p+' '+e.q)} words</span><b></b><span>${icon('book',16)}${e.words.length} 個重點詞彙</span>
      </div>
      <div class="essay" lang="en"><p>${annotate(e.p)}</p><p>${annotate(e.q)}</p></div>
      <div class="tip"><h3 class="flex">${icon('light',19)}仿寫提示</h3><p>${e.tip}</p></div>
    </article>`}`;
  if(page.id) initGuide(page);
  setFont();setMarked();setStar();
  $('#glossary').innerHTML=`<div class="flex sectionTitle"><h2 id="glossTitle" class="flex">${icon('book',23)}重點單字與片語</h2><small>${e.words.length} 個</small></div>`+e.words.map((w,j)=>wordRow(`${key}-${j}`)).join('');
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
  if(page.id) $('.essay').style.setProperty('--zoom',[0.85,1,1.3,1.65][size]);
  document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===size));
}
function setMarked() {
  $('[data-act=mark]').setAttribute('aria-checked',marked);
  $('.essay').classList.toggle('plain',!marked);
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
function wordRow(id,origin=false) {
  const {y,key,w}=terms.get(id);
  return `<div class="wordRow" id="${origin?'saved':'word'}-${id}"><div>
    <div class="wordLine flex"><strong lang="en">${w[0]}</strong><em>${w[1]}</em><span>${w[2]}</span></div>
    <p lang="en">${exampleLine(w)}</p>
    ${origin?`<button class="source" data-go="${key}" data-anchor="${id}">${y.year} 學年度 · ${terms.get(id).e.title}</button>`:''}
  </div>${wordStar(id)}</div>`;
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
  modal.querySelector('input')?.focus();
}
function explain(id) {
  const {w}=terms.get(id);
  openPanel('definition',w[0],`<div class="wordLine flex"><em>${w[1]}</em>${w[2]}</div>
    <div class="sample"><p lang="en">${exampleLine(w)}</p></div>
    <div class="flex spread">${wordStar(id,true)}<button class="source" data-act="lookup" data-id="${id}">查看文末詞彙</button></div>`);
}
function result(p) {
  return `<button class="result flex" data-go="${p.key}"><span><small>${p.y.year} 學年度 · ${p.y.topic} · ${p.e.style}</small><strong lang="en">${p.e.title}</strong></span>${icon('next',17)}</button>`;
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
  const items=pages.filter(({y,e,key})=>(mode!=='favorites'||favorites.has(key))&&match([y.year,y.year+1911,y.topic,y.type,e.title,e.style,e.p,e.q,e.tip,key.includes('-a')?'大考中心 官方佳作':'原創範文',e.words.flat().join(' ')]));
  const num=notes?ids.length:items.length;
  $('#hits').textContent=notes?`共 ${num} 則詞彙 · 儲存於此瀏覽器`:`共 ${num} 篇 · 原創範文 ${items.filter(p=>!p.id).length} 篇 · 佳作導讀 ${items.filter(p=>p.id).length} 篇`;
  const empty=q?'找不到符合的內容，試試其他關鍵字。':notes?'點選文中的藍色詞彙，再按「加入單字本」即可在此複習。':'按一下文章標題旁的書籤，就可以在這裡繼續閱讀。';
  $('#results').innerHTML=num?(notes?ids.map(id=>wordRow(id,true)).join(''):items.map(result).join('')):`<div class="empty">${icon(notes?'cards':'bookmark',38)}<p>${empty}</p></div>`;
}
function scrollToWord(id) {
  const el=document.getElementById('word-'+id);
  if(!el)return;
  el.scrollIntoView({block:'center'});
  el.classList.add('focusWord');
  setTimeout(()=>el.classList.remove('focusWord'),2200);
}
function navigate(key,anchor,addHistory=true,fromTabs=false) {
  const next=pages.find(p=>p.key===key) || pages[0];
  if(modal.open)modal.close();
  if(addHistory&&location.hash!=='#'+next.key)location.hash=next.key;
  if(!page || next.y!==page.y || !!next.id!==!!page.id)renderTopic(next.y,!!next.id);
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
  const key=location.hash.slice(1);
  if(key!=='reading'&&page.key!==key)navigate(key,null,false);
});
$('#year').onchange=ev=>navigate(ev.target.value+(page.id?'-a1':'-1'));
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
  if(term)return explain(term);
  if(pick!==undefined){size=+pick;save('size',size);setFont();sizeBox(false);$('.sizeBtn').focus();return}
  if(id) {
    toggleSet(saved,id,'words');
    const small=$('#word-'+id+' .wordBtn');
    if(small)small.outerHTML=wordStar(id);
    if(modal.open&&mode==='definition') {
      $('.addBtn').outerHTML=wordStar(id,true);
      $('.addBtn').focus();
    } else if(modal.open&&mode==='notebook') showResults();
    else if(small)$('#word-'+id+' .wordBtn').focus({preventScroll:true});
    return;
  }
  switch(act){
    case 'close': modal.close();break;
    case 'lookup': modal.close();scrollToWord(b.dataset.id);break;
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
navigate(location.hash.slice(1)||(personal?'115-a1':'115-1'),null,false);
