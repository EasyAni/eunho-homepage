;(()=>{
const btn=document.querySelector('#saveCapture')
btn.onclick=async()=>{
 btn.disabled=true
 try{
 const root=document.documentElement.cloneNode(true)
 const find=s=>root.querySelectorAll(s)
 const canvases=document.querySelectorAll('canvas')
 find('canvas').forEach((clone,i)=>{
  if(clone.hidden||!clone.width){clone.remove();return}
  const img=document.createElement('img')
  img.src=canvases[i].toDataURL('image/png')
  img.style.cssText=clone.style.cssText
  img.style.position='absolute'
  clone.replaceWith(img)
 })
 find('script,#login,#logout,#editUI,#motifTool,#palette,#looks,#tune,#swatch,#edit,#write,#addRight,#addArt,#addHomeDoodle,dialog,#langs,[hidden],input,textarea').forEach(n=>n.remove())
 find('.artLayer').forEach(n=>n.classList.remove('editing'))
 find('link[href],img[src],video[src],source[src]').forEach(n=>{
  const k=n.hasAttribute('href')?'href':'src'
  n.setAttribute(k,new URL(n.getAttribute(k),location.href).href)
 })
 find('video').forEach(n=>{n.setAttribute('muted','');n.removeAttribute('autoplay')})
 const videos=[...document.querySelectorAll('video')]
 for(const v of find('video')){
  const source=videos.find(n=>n.src===v.src&&n.readyState>=2)
  if(!source)continue
  try{
   const c=document.createElement('canvas')
   c.width=source.videoWidth;c.height=source.videoHeight
   c.getContext('2d').drawImage(source,0,0)
   v.poster=c.toDataURL()
  }catch{v.setAttribute('autoplay','')}
 }
 let html=root.outerHTML
 for(const url of new Set(html.match(/blob:[^\s"'()<>;&]+/g)||[])){
  const file=await (await fetch(url)).blob()
  const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)})
  html=html.replaceAll(url,data)
 }
 const a=document.createElement('a')
 a.download='eunho-capture.html'
 a.href=URL.createObjectURL(new Blob(['<!doctype html>',html],{type:'text/html;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }catch{alert('캡처용 파일 저장에 실패했어요. 그림이 모두 보이는지 확인해 주세요.')}
 finally{btn.disabled=false}
}
})()
