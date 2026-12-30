'use strict';

// Only the fragment of the full reading link contains the key. Do not persist
// the key or decrypted files in storage, or put them in a request URL.
async function openCollection(token){
  const raw=atob(token.replace(/-/g,'+').replace(/_/g,'/')+'=');
  const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  async function unpack(id){
    const response=await fetch('collection/'+id+'.bin',{credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('Download failed');
    const file=await response.arrayBuffer();
    const algorithm={name:'AES-GCM',iv:file.slice(0,12),additionalData:new TextEncoder().encode(id)};
    return crypto.subtle.decrypt(algorithm,key,file.slice(12));
  }
  const essays=JSON.parse(new TextDecoder().decode(await unpack('text')));
  if(!Object.keys(official).every(id=>typeof essays[id]==='string'&&essays[id].length>0))throw Error('Incomplete collection');
  return {
    prefix:'v1.'+token+'/',
    essays,
    async scan(id){
      if(!Object.hasOwn(official,id))throw Error('Unknown essay');
      return new Blob([await unpack(id)],{type:'image/jpeg'});
    }
  };
}

async function startReading(){
  const get=sel=>document.querySelector(sel);
  const initial=location.hash;
  function showError(message){
    get('#openStatus').textContent=message;
    get('#openOptions').hidden=false;
    get('#retry').onclick=()=>location.reload();
    window.addEventListener('hashchange',()=>location.reload(),{once:true});
  }
  const match=/^#v1\.([a-zA-Z0-9_-]{43})(?:\/\d{3}-a\d{1,2})?$/.exec(initial);
  if(!match)return showError('這個網址缺少完整的閱讀連結。請回到收到的訊息，開啟包含 # 後面所有字元的完整網址。');
  if(!window.crypto?.subtle)return showError('這個瀏覽器無法開啟閱讀版。請用最新版 Safari、Chrome 或 Edge 開啟完整的 HTTPS 網址。');
  try{
    const collection=await openCollection(match[1]);
    if(location.hash!==initial)return location.reload();
    window.readingCollection=collection;
    window.localTexts=collection.essays;
    const base='#'+collection.prefix;
    if(!initial.startsWith(base))history.replaceState(null,'',base+'115-a1');
    get('.brand').href=base+'115-a1';
    get('.skip').onclick=event=>{
      event.preventDefault();
      get('#reading').focus();
      get('#reading').scrollIntoView();
    };
    get('#copyLink').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(location.href);
        notify('已複製完整連結，請勿公開轉貼');
      }catch{
        window.prompt('請複製本篇完整閱讀連結',location.href);
      }
    };
    const script=document.createElement('script');
    script.src='app.js?v=prompts1';
    script.onerror=()=>showError('網頁載入中斷。請確認網路後重新載入。');
    script.onload=()=>{
      if(!get('#typedView p'))return showError('佳作未能開啟，請重新載入。');
      get('#reader').hidden=false;
      get('#opening').remove();
    };
    document.head.append(script);
  }catch{
    showError('無法開啟佳作。請確認網路連線與網址是否完整，再重新載入。');
  }
}

startReading();
