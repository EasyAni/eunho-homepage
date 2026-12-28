;(()=>{
const originalMedia=media,overrides=new Map(),links=new Map()
const baked=window.snapshot||{}
function url(k){return links.get(k)||baked.images?.[k]}
media=function(n,thumb=false){
 const src=url('d'+n)
 if(!src)return originalMedia(n,thumb)
 return srcType(n)?'<video muted playsinline loop '+(thumb?'preload="metadata"':'autoplay')+' src="'+src+'"></video>':'<img '+(thumb?'loading="lazy" ':'')+'src="'+src+'" alt="'+attrTitle(items[n][1])+'">'
}
function srcType(n){return overrides.get('d'+n)?.type.startsWith('video/')||url('d'+n)?.endsWith('.mp4')}
const rawMedia=media
window.doodleTones=JSON.parse(draft.getItem('doodleTones')||'{}')
media=function(n,thumb=false){
 const html=rawMedia(n,thumb)
 const tone=doodleTones[items[n][0]]||items[n][3]
 if(!tone||!html.startsWith('<img'))return html
 const style=document.createElement('img')
 setTone(style,tone)
 return html.replace('<img ','<img style="filter:'+style.style.filter+'" ')
}
const portraits=$('.portrait').style
function redraw(){
 show(idx)
 if(location.hash==='#doodles')document.querySelectorAll('.drawing>button:first-child').forEach(b=>{b.firstElementChild.outerHTML=media(Number(b.dataset.slot),true)})
 window.catalog?.refresh()
 portraits.background=url('portrait')?'url("'+url('portrait')+'") center / cover':''
 for(const side of ['in','out'])root.setProperty('--'+side+'Image',url(side)?'url("'+url(side)+'")':'none')
}
window.slotUrl=url
if(baked.cfg){
 Object.assign(cfg,baked.cfg);render();greet(baked.greeting)
 Object.entries(baked.theme).forEach(([k,v])=>document.body.style.setProperty(k,v))
 baked.art.forEach(a=>{const im=new Image();im.src=a.url;im.style.cssText=a.style;$('.artLayer').append(im)})
}
redraw()
if(window.snapshot)return
const opening=indexedDB.open('eunho-media',1)
opening.onupgradeneeded=()=>opening.result.createObjectStore('files')
function set(k,f){
 if(links.has(k))URL.revokeObjectURL(links.get(k))
 links.delete(k);overrides.delete(k)
 if(f){links.set(k,URL.createObjectURL(f));overrides.set(k,f)}
}
opening.onsuccess=()=>{
 const cursor=opening.result.transaction('files').objectStore('files').openCursor()
 cursor.onsuccess=()=>{const c=cursor.result;if(c){set(c.key,c.value);c.continue()}else redraw()}
}
if(!editing)return
const box=document.createElement('details')
box.innerHTML='<summary>그림 교체</summary><div id="photoEditor"><select id="targetPhoto"></select><input id="newPhoto" type="file" accept="image/*,video/mp4"><button id="undoPhoto">선택한 그림 원본 복원</button><small id="notice">'+draftNote+'</small></div>'
palette.querySelector('.handle').after(box)
const select=$('#targetPhoto')
items.forEach((d,n)=>select.add(new Option('두들 · '+d[1],'d'+n)))
works.forEach(([id,date,name])=>select.add(new Option('포트폴리오 · '+name,'p'+id)))
for(const [k,v] of Object.entries({portrait:'프로필',in:'내부 배경',out:'외부 배경'}))select.add(new Option(v,k))
function storeFile(k,f,summary='',done=()=>{}){
 if(f&&!(/^image\/(png|jpeg|webp|gif)$/.test(f.type)||(/^d\d/.test(k)&&f.type==='video/mp4'))){$('#notice').textContent='PNG, JPG, WebP, GIF 또는 두들용 MP4를 선택해 주세요.';return}
 const tx=opening.result.transaction('files','readwrite'),st=tx.objectStore('files')
 if(f)st.put(f,k);else st.delete(k)
 tx.oncomplete=()=>{set(k,f);if(/^d\d/.test(k))idx=+k.slice(1);redraw();$('#notice').textContent='저장했습니다. '+summary;done(true)}
 tx.onabort=()=>{$('#notice').textContent='저장 공간이 부족합니다.';done(false)}
}
window.savePortrait=file=>new Promise((resolve,reject)=>{
 storeFile('portrait',file,'',ok=>ok?resolve():reject(Error('사진을 저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.')))
})
$('#newPhoto').onchange=async e=>{
 const k=select.value,file=e.target.files[0],input=e.target,notice=$('#notice')
 input.value=''
 if(!file)return
 if(!/^d\d/.test(k))return storeFile(k,file)
 input.disabled=select.disabled=$('#undoPhoto').disabled=true
 box.open=true
 if(!palette.matches(':popover-open'))palette.showPopover()
 try{
  const blob=await prepareMedia(file,text=>notice.textContent=text)
  storeFile(k,blob,notice.textContent)
 }catch(err){notice.textContent=err.message}
 finally{input.disabled=select.disabled=$('#undoPhoto').disabled=false}
}
$('#undoPhoto').onclick=()=>storeFile(select.value,null)
for(const k of ['portrait','in','out'])$('#'+k+'File').onchange=e=>{if(e.target.files[0])storeFile(k,e.target.files[0])}
$('#fields small').textContent=draftNote
})();
