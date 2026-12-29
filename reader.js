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
  const passage=e.mini.replace(/\{(\d)\}/g,(_,n)=>
    `<button class="term" data-term="${key}-${n-1}" aria-haspopup="dialog">${e.words[n-1][0]}</button>`);
  return `<article class="guide">
    <div class="heading flex spread"><h2>${e.title}</h2><button class="icon star" data-act="favorite"></button></div>
    <div class="meta flex">
      <span>${icon('award',17)}大考中心佳作 · 第 ${i+1} 篇</span><b></b>
      <a href="${e.pdf}" target="_blank" rel="noopener noreferrer">開啟原卷 PDF ${icon('external',14)}</a>
    </div>
    <div class="guideIntro"><strong>閱讀提示</strong>${e.tip}</div>
    <div class="essay">
      <div id="original" hidden></div>
      <div class="sampleTitle flex"><span>詞彙仿寫</span>墨讀原創短文</div>
      <p lang="en">${passage}</p>
    </div>
    <div id="scanTools" ${personal?'hidden':''}>
      <div class="fileRow flex spread">
        <div><h3 class="flex">${icon('file',17)}對照手寫原卷</h3>
        <p id="scanStatus" role="status">從大考中心下載原卷後，可整批匯入並點選原卷上的藍色標註。</p></div>
        <button id="import" class="smallBtn" ${importing?'disabled':''}>${icon('plus',17)}匯入原卷</button>
      </div>
      <small class="storage flex"><span id="fileCount">檔案只留在這個瀏覽器</span><button class="source" id="forget" hidden>清除原卷</button></small>
    </div>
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
  clearPreview();
  const num=previewNumber;
  const {id,key,e,y,i}=p;
  const holder=$('#original');
  const record=personal?null:sessionScans.get(id)||await storageCall('get',id).catch(()=>null);
  if(num!==previewNumber)return;
  if(!record&&!personal){holder.hidden=true;holder.replaceChildren();return}
  holder.hidden=false;
  holder.innerHTML='<p class="scanNotice" role="status">正在開啟手寫原卷…</p>';
  try {
    let sheet;
    if(personal||record.kind==='jpg'){
      sheet=new Image();
      sheet.src=personal?`原卷/${id}.jpg`:(activeImage=URL.createObjectURL(record.file));
      await sheet.decode();
    }else sheet=await pdfCanvas(record.file,e,num);
    if(num!==previewNumber)return;
    const alt=`大考中心 ${y.year} 學年度學測英文作文佳作第 ${i+1} 篇手寫原卷`;
    sheet.setAttribute('role','img');
    sheet.setAttribute('aria-label',alt);
    const areas=e.boxes.map(([x,r,cy,h],j)=>
      `<button class="term region" ${marked?'':'disabled'} aria-label="查詢 ${e.words[j][0]}" title="${e.words[j][0]}" aria-haspopup="dialog" data-term="${key}-${j}" style="left:${x/5}%;width:${(r-x)/5}%;top:${(cy-h/2)*100/e.height}%;height:${h*100/e.height}%"></button>`
    ).join('');
    holder.innerHTML=`<div class="originalHead flex spread"><span>考生手寫原卷</span>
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
  if(!page.id)return notify(status);
  if(added.size&&!added.has(page.id)){
    const first=pages.find(p=>added.has(p.id));
    navigate(first.key,null,true,true);
  }else if(added.size){
    previewScan(page);
    $('#reading').scrollIntoView({block:'start'});
  }
  $('#import').disabled=false;
  $('#scanStatus').textContent=status;
  countScans();
}
function initGuide(p){
  $('#guideSelect').onchange=ev=>navigate(ev.target.value,null,true,true);
  previewScan(p);
  if(personal)return;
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
