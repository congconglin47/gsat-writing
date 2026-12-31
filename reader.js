'use strict';

const personal=document.body.hasAttribute('data-personal');
const fileIndex=new Map(Object.entries(official).flatMap(([id,e])=>[
  [e.sha,{id,kind:'pdf'}],[e.imgSha,{id,kind:'jpg'}]
]));
const sessionScans=new Map();
let dbPromise, activeImage, pendingPDF, previewNumber=0, importing=false;

function guideTabs({y,key,i}) {
  const options=pages.filter(p=>p.y===y&&p.id).map(p=>
    `<option value="${p.key}" ${p.key===key?'selected':''}>第 ${p.i+1} 篇　${p.e.title}</option>`
  ).join('');
  return `<div class="tabs flex guideTabs" role="group" aria-label="切換佳作">
    <button class="prev" data-go="${y.year}-a${i}" ${i===0?'disabled':''} aria-label="上一篇佳作">${icon('next',18)}</button>
    <label class="guidePicker flex">
      <span>佳作 ${String(i+1).padStart(2,'0')} <small>/ ${y.num}</small></span>${icon('down',17)}
      <select id="guideSelect" aria-label="選擇佳作">${options}</select>
    </label>
    <button data-go="${y.year}-a${i+2}" ${i===y.num-1?'disabled':''} aria-label="下一篇佳作">${icon('next',18)}</button>
  </div>`;
}
function guideArticle({e,key,i,y}) {
  return `<article class="guide">
    <div class="heading flex spread"><h2>${e.title}</h2><button class="icon star" data-act="favorite"></button></div>
    <div class="meta flex">
      <span>${icon('award',17)}大考中心佳作 · 第 ${i+1} 篇</span><b></b>
      <a href="${e.pdf}" target="_blank" rel="noopener noreferrer">開啟原卷 PDF ${icon('external',14)}</a>
    </div>
    <div class="guideIntro"><strong>閱讀提示</strong>${e.tip}</div>
    <div class="formatLine flex spread">
      <div class="formatGroup flex" role="group" aria-label="閱讀版本">
        <button data-view="typed">${icon('type',16)}打字版</button>
        <button data-view="hand">${icon('file',16)}手寫原卷</button>
      </div>
      <button class="source" data-act="toReview">${icon('light',17)}AI 寫作檢查 ${icon('down',15)}</button>
    </div>
    <div class="essay">
      <div id="typedView" lang="en" hidden><div class="needFile" lang="zh-Hant">請在此瀏覽器載入「官方佳作打字稿.json」，即可閱讀完整打字版。<button class="smallBtn" data-load-text>載入打字稿</button></div></div>
      <div id="original" hidden></div>
      <div id="scanMissing" class="needFile" hidden>點選上方「開啟原卷 PDF」閱讀原卷。也可以匯入檔案，在這裡直接點選藍色標註。<button class="smallBtn" data-load-scan>載入手寫原卷</button></div>
    </div>
    <div class="guideLinks flex spread">
      <a href="#glossary" data-gloss>${icon('book',17)}查看文末詞彙解析 ${icon('down',15)}</a>
      <button data-act="readingTop">回到篇首 ${icon('down',15)}</button>
    </div>
    <details id="scanTools" ${personal?'hidden':''}>
      <summary>管理本機原卷與打字稿</summary>
      <p class="muted" id="scanStatus" role="status">選取大考中心原始 PDF、本機閱讀版 JPG 或配套打字稿。只需匯入一次，換裝置或清除瀏覽器資料後需重新載入。</p>
      <div class="fileRow flex"><button id="import" class="smallBtn" ${importing?'disabled':''}>${icon('plus',17)}匯入原卷</button>
        <small id="fileCount"></small><button class="source" id="forget" hidden>清除原卷</button></div>
      <div class="fileRow flex"><button class="smallBtn" data-load-text>${icon('plus',17)}匯入打字稿</button>
        <small id="textStatus"></small><button class="source" id="forgetText" hidden>清除打字稿</button></div>
    </details>
    <a class="credits" href="https://www.ceec.edu.tw/xmdoc/cont?sid=${y.sid}&amp;xsmsid=0J071624926253508127" target="_blank" rel="noopener noreferrer">大考中心 ${y.year} 學年度佳作與評語 ${icon('external',14)}</a>
  </article>`;
}
function scanDB() {
  return dbPromise ||= new Promise((resolve,reject)=>{
    const req=indexedDB.open('inkread.papers',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('scans');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
}
async function storageCall(method,...args) {
  const db=await scanDB();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('scans',method==='get'||method==='getAllKeys'?'readonly':'readwrite');
    const req=tx.objectStore('scans')[method](...args);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(tx.error);
  });
}
function clearPreview(){
  previewNumber++;
  if(activeImage)URL.revokeObjectURL(activeImage);
  activeImage=null;
  pendingPDF?.destroy().catch(()=>{});
  pendingPDF=null;
}
async function pdfCanvas(file,e,num){
  // The public reader loads PDF.js only when displaying a recognized local PDF.
  const base='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  const pdfjs=await import(base+'pdf.min.mjs');
  if(num!==previewNumber)return;
  pdfjs.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs';
  const data=new Uint8Array(await file.arrayBuffer());
  if(num!==previewNumber)return;
  const task=pendingPDF=pdfjs.getDocument({data,isEvalSupported:false});
  try{
    const doc=await task.promise;
    const sheet=await doc.getPage(1);
    const scale=1500/(sheet.getViewport({scale:1}).width*e.width);
    const viewport=sheet.getViewport({scale});
    const canvas=document.createElement('canvas');
    canvas.width=1500;
    canvas.height=Math.ceil(viewport.height);
    await sheet.render({
      canvasContext:canvas.getContext('2d'),viewport,
      transform:[1,0,0,1,-e.left*viewport.width,0]
    }).promise;
    return canvas;
  }finally{
    if(pendingPDF===task){pendingPDF=null;await task.destroy()}
  }
}
async function previewScan(p){
  if(window.readingCollection && $('#original').hasChildNodes())return;
  clearPreview();
  const num=previewNumber;
  const {id,key,e,y,i}=p;
  const holder=$('#original');
  const record=personal?null:sessionScans.get(id)||await storageCall('get',id).catch(()=>null);
  if(num!==previewNumber)return;
  if(!record&&!personal){holder.hidden=true;holder.replaceChildren();$('#scanMissing').hidden=!$('#typedView').hidden;return}
  $('#scanMissing').hidden=true;
  holder.hidden=!$('#typedView').hidden;
  holder.innerHTML='<p class="scanNotice" role="status">正在開啟手寫原卷…</p>';
  try {
    let sheet;
    if(personal||record.kind==='jpg'){
      sheet=new Image();
      if(window.readingCollection){
        const scan=await window.readingCollection.scan(id);
        if(num!==previewNumber)return;
        sheet.src=activeImage=URL.createObjectURL(scan);
      }else sheet.src=personal?`原卷/${id}.jpg`:(activeImage=URL.createObjectURL(record.file));
      await sheet.decode();
    }else sheet=await pdfCanvas(record.file,e,num);
    if(num!==previewNumber)return;
    const alt=`大考中心 ${y.year} 學年度學測英文作文佳作第 ${i+1} 篇手寫原卷`;
    sheet.setAttribute('role','img');
    sheet.setAttribute('aria-label',alt);
    const areas=e.boxes.map(([x,r,cy,h],j)=>
      `<button class="term region" ${marked?'':'disabled'} aria-label="查詢 ${e.words[j][0]}" title="${e.words[j][0]}" aria-haspopup="dialog" data-term="${key}-${j}" style="left:${x/5}%;width:${(r-x)/5}%;top:${(cy-h/2)*100/e.height}%;height:${h*100/e.height}%"></button>`
    ).join('');
    holder.innerHTML=`<div class="originalHead flex spread">
      ${vocabButton(e)}
      <button class="source" id="zoomScan" aria-pressed="false">${icon('search',16)}放大原卷</button></div>
      <div class="paperView" tabindex="0" aria-label="手寫原卷，可捲動查看"><div class="facsimile">${areas}</div></div>`;
    holder.querySelector('.facsimile').prepend(sheet);
    $('#zoomScan').onclick=ev=>{
      const enlarged=holder.classList.toggle('enlarged');
      ev.currentTarget.setAttribute('aria-pressed',enlarged);
      ev.currentTarget.innerHTML=icon('search',16)+(enlarged?'縮回原卷':'放大原卷');
    };
  }catch{
    if(num!==previewNumber)return;
    if(window.readingCollection){
      holder.innerHTML='<p class="scanNotice" role="alert">無法載入原卷。請檢查網路，或點選上方「開啟原卷 PDF」。</p><button class="smallBtn">重新載入原卷</button>';
      holder.querySelector('button').onclick=()=>{holder.replaceChildren();previewScan(p)};
      return;
    }
    holder.innerHTML='<p class="scanNotice">無法顯示原卷。請確認連線或本機檔案，也可點選上方「開啟原卷 PDF」。</p>';
  }
}
async function countScans(){
  const count=$('#fileCount'),forget=$('#forget');
  const keys=await storageCall('getAllKeys').catch(()=>[]);
  const n=new Set([...keys,...sessionScans.keys()]).size;
  count.textContent=`已匯入 ${n} / 108 篇 · `+(sessionScans.size?'部分檔案只保留至關閉本頁':'原卷只儲存在這個瀏覽器');
  forget.hidden=!n||importing;
}
async function identify(file){
  if(!file.size||file.size>12*1024*1024)return;
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
  return fileIndex.get(Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join(''));
}
async function importScans(files){
  if(importing||!files.length)return;
  importing=true;
  const added=new Set();
  let skipped=0;
  if($('#import'))$('#import').disabled=true;
  if($('#forget'))$('#forget').hidden=true;
  for(const [i,file] of files.entries()){
    if($('#scanStatus'))$('#scanStatus').textContent=`正在比對第 ${i+1} / ${files.length} 份原卷…`;
    const hit=await identify(file).catch(()=>null);
    if(!hit){skipped++;continue}
    const {kind,id}=hit,record={kind,file};
    try{await storageCall('put',record,id);sessionScans.delete(id)}
    catch{sessionScans.set(id,record)}
    added.add(id);
  }
  importing=false;
  const status=`已辨識 ${added.size} 篇佳作。`+(skipped?`${skipped} 份不符，請選擇大考中心原始 PDF 或本機閱讀版的 JPG。`:'');
  save('viewMode','hand');
  if(added.size&&!added.has(page.id)){
    const first=pages.find(p=>added.has(p.id));
    navigate(first.key,null,true,true);
  }else if(added.size){
    readingMode(page,'hand');
    previewScan(page);
    $('#reading').scrollIntoView({block:'start'});
  }
  $('#import').disabled=false;
  $('#scanStatus').textContent=status;
  countScans();
}
function initGuide(p){
  $('#guideSelect').onchange=ev=>navigate(ev.target.value,null,true,true);
  setupText(p);
  showReview(p);
  $('[data-gloss]').onclick=ev=>{ev.preventDefault();$('#glossary').scrollIntoView()};
  $('[data-act=toReview]').onclick=()=>$('#review').scrollIntoView();
  if(window.readingCollection){
    $('#scanTools').remove();
    return;
  }
  previewScan(p);
  if(personal)return;
  document.querySelectorAll('[data-load-text]').forEach(b=>b.onclick=()=>$('#pickText').click());
  $('[data-load-scan]').onclick=()=>$('#pickScans').click();
  countScans();
  $('#import').onclick=()=>$('#pickScans').click();
  $('#pickScans').onchange=ev=>{
    const files=Array.from(ev.target.files);
    ev.target.value='';
    importScans(files);
  };
  $('#forget').onclick=async()=>{
    if(!confirm('清除這個瀏覽器內所有已匯入的原卷？電腦上的檔案、單字本、收藏與草稿都會保留。'))return;
    let success=true;
    try{await storageCall('clear')}catch{success=false}
    sessionScans.clear();
    if(page.id){
      previewScan(page);
      $('#scanStatus').textContent=success?'已清除匯入的原卷。':'已移除暫存原卷，無法確認瀏覽器儲存空間。';
      countScans();
    }
  };
}

let transcripts;
function showReview(p){
  const review=$('#review');
  const note=p.e.review;
  review.hidden=!note;
  $('[data-act=toReview]').hidden=!note;
  if(!note){review.replaceChildren();return}
  const [tag,from,to,why]=note;
  review.innerHTML=`<div class="flex spread reviewHead">
      <h2 class="flex" id="reviewTitle">${icon('light',23)}AI 寫作檢查</h2>
      <span>${tag}</span>
    </div>
    <div class="checkLines">
      <div><b>原文片段</b><span lang="en">${from}</span></div>
      <div><b>建議寫法</b><span lang="en">${to}</span></div>
    </div>
    <p>${why}</p>
    <div class="flex spread reviewFoot">
      <small>AI 依本篇預先分析 · 非官方評語</small><button class="source" id="findPassage" hidden>回看原句 ${icon('book',16)}</button>
    </div>`;
  const row=Array.from(document.querySelectorAll('#typedView p')).find(n=>n.textContent.toLowerCase().includes(from.toLowerCase()));
  if(!row)return;
  $('#findPassage').hidden=false;
  $('#findPassage').onclick=()=>{
    readingMode(p,'typed');
    const walk=document.createTreeWalker(row,NodeFilter.SHOW_TEXT);
    let start=row.textContent.toLowerCase().indexOf(from.toLowerCase()),stop=start+from.length;
    const range=new Range();
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      if(start>=0&&start<n.length)range.setStart(n,start);
      if(stop<=n.length){range.setEnd(n,stop);break}
      start-=n.length;
      stop-=n.length;
    }
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    window.scrollBy(0,range.getBoundingClientRect().top-window.innerHeight*.35);
  };
}
function texts(){
  return transcripts??=(personal?window.localTexts:read('transcripts',{}))||{};
}
function vocabButton(e){
  return `<button class="openVocab" data-act="quickVocab" aria-haspopup="dialog">${icon('cards',17)}本篇查詞 · ${e.words.length}</button>`;
}
function termMatcher(e,j){
  const [word,,,,forms]=e.words[j];
  const escaped=(forms||[word]).map(form=>form.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    .replaceAll(' ','\\s+').replaceAll('-', '[-‑– ]')).join('|');
  const pattern=escaped.replace(/indispensable/i,'indispens[ai]ble')
    .replace(/^responsibility$/i,'responsibilit(?:y|ies)').replace(/^merchandise$/i,'merchandises?')
    .replace(/^irreplaceable$/i,'(?:ir|un)replaceable').replace(/^get(?=\\s)/i,'g[eo]t');
  return new RegExp('\\b(?:'+pattern+')\\b','gi');
}
function termMatches(e,line){
  // Earlier entries take priority over overlapping matches. The four original
  // IDs also identify saved words and the blue areas on the scanned page.
  const picked=[];
  e.words.forEach((w,j)=>{
    for(const m of line.matchAll(termMatcher(e,j))){
      const start=m.index,end=start+m[0].length;
      if(picked.some(t=>t.start<end && t.end>start))continue;
      picked.push({j,start,end,word:m[0]});
    }
  });
  return picked.sort((a,b)=>a.start-b.start);
}
function markTranscript(p,str){
  // Only insert text nodes from the private file. Buttons are created locally.
  const container=document.createDocumentFragment();
  for(const line of str.trim().split(/\r?\n+/)){
    const row=document.createElement('p');
    let pos=0;
    for(const m of termMatches(p.e,line)){
      row.append(line.slice(pos,m.start));
      const btn=document.createElement('button');
      btn.className='term';
      btn.dataset.term=p.key+'-'+m.j;
      btn.disabled=!marked;
      btn.setAttribute('aria-haspopup','dialog');
      btn.textContent=m.word;
      row.append(btn);
      pos=m.end;
    }
    row.append(line.slice(pos));
    container.append(row);
  }
  return container;
}
function readingMode(p,kind){
  const typed=kind==='typed';
  $('#typedView').hidden=!typed;
  $('#original').hidden=typed || !$('#original').childElementCount;
  $('#scanMissing').hidden=typed || !!$('#original').childElementCount;
  if(!typed && window.readingCollection)previewScan(p);
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===kind));
}
function setupText(p){
  const str=texts()[p.id];
  const view=$('#typedView');
  if(str){
    view.replaceChildren(markTranscript(p,str));
    const caption=document.createElement('div');
    caption.className='transcriptNote flex spread';
    caption.lang='zh-Hant';
    caption.innerHTML=`<span>手寫轉錄 · ${count(str)} words · 疑義請對照原卷</span>${vocabButton(p.e)}`;
    view.prepend(caption);
  }
  const btns=document.querySelectorAll('[data-view]');
  for(const b of btns)b.onclick=()=>{
    save('viewMode',b.dataset.view);
    readingMode(p,b.dataset.view);
  };
  readingMode(p,str?read('viewMode','typed'):'hand');
  if(personal)return;
  $('#textStatus').textContent=`打字稿 ${Object.keys(texts()).length} / 108 篇`;
  $('#forgetText').hidden=!Object.keys(texts()).length;
  $('#forgetText').onclick=()=>{
    if(!confirm('清除這個瀏覽器內匯入的打字稿？原卷、收藏與練習草稿會保留。'))return;
    transcripts={};
    save('transcripts',{});
    save('viewMode','hand');
    renderReading();
  };
  $('#pickText').onchange=async ev=>{
    const file=ev.target.files[0];
    if(!file)return;
    ev.target.value='';
    try{
      if(file.size>1400000)throw Error();
      const parsed=JSON.parse(await file.text());
      if(parsed.format!=='inkread-transcripts-v1'||!Object.keys(parsed.essays).length)throw Error();
      for(const [id,v] of Object.entries(parsed.essays)){
        if(!Object.hasOwn(official,id)||typeof v!=='string'||v.length>10000||count(v)<80)throw Error();
      }
      transcripts={...texts(),...parsed.essays};
      const stored=save('transcripts',transcripts);
      save('viewMode','typed');
      if(page.id)renderReading();
      notify(stored?`已載入 ${Object.keys(parsed.essays).length} 篇打字稿`:'打字稿暫存至關閉本頁');
    }catch{notify('無法辨識，請選擇「官方佳作打字稿.json」。')}
  };
}
