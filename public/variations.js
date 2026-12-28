;(()=>{
const body=document.body,archive=$('#archive')
const useWorks=$('nav a[href="#works"]')?.textContent==='Works'||!!$('#logoPick')
const title={works:useWorks?'Works':'Portfolio',note:'Journal',guest:'Guestbook',games:'Games',comic:'Comics',about:'About',doodles:'Doodle'}
const jump=id=>{location.hash=id}
$('.logo').href='#home'
let refreshingHome
$('.logo').addEventListener('click',e=>{
 if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return
 if(location.hash==='#home')window.scrollTo(0,0)
 if(!backend||refreshingHome)return
 // Keep the current document, local drafts, Doodle position and visit count.
 refreshingHome=Promise.allSettled([refreshJournalHome(),refreshGuestHome(),window.adminActivity?.refresh()])
  .then(results=>{for(const r of results)if(r.status==='rejected')console.warn(r.reason)})
  .finally(()=>{refreshingHome=null})
})
for(const [id,route] of Object.entries({more:'works',comicList:'comic',gamesList:'games',listGuest:'guest',list:'doodles'})){
 const button=$('#'+id)
 button.onclick=()=>jump(route)
}
function showTool(){
 panel('<div class="page-tool"></div>')
 releasePanel(modal.querySelector('.page-tool'))
}
document.querySelectorAll('#note [data-open=tool]').forEach(b=>b.onclick=showTool)
if(new URLSearchParams(location.search).get('layout')==='guest'){
 const row=element('div',null,'worksGuest'),guest=$('#guest'),desktop=matchMedia('(min-width:801px)')
 $('#works').before(row)
 row.append($('#works'))
 const place=()=>desktop.matches?row.append(guest):$('.rightSide').prepend(guest)
 place();desktop.addEventListener('change',place)
}
const homeNodes=[...document.querySelectorAll('body>main,body>#works,body>.worksGuest,body>.bottom,body>#addRight,body>.artLayer')]
const add=(html,method)=>{const b=document.createElement('button');b.innerHTML=html;b.onclick=method;$('#collection').append(b)}
if(editing&&window.doodlePublish){
 const addHome=action('추가 ＋',addDoodle)
 addHome.id='addHomeDoodle'
 addHome.setAttribute('aria-label','두들 추가')
 $('#rail').after(addHome)
}
function addDoodle(){
 panel(`<h3>두들 추가</h3><form id="guestForm" autocomplete="off">
 <label>제목<input name="heading" required maxlength="100" autocomplete="off"></label>
 <label>이미지 · GIF · MP4<input type="file" required accept="image/png,image/jpeg,image/webp,image/gif,video/mp4"></label>
 <small>자동 압축 후 20MB까지 올릴 수 있어요. 이 두들만 바로 공개됩니다.</small>
 <button type="submit">게시</button><button type="button" data-cancel>취소</button><output role="status"></output></form>`)
 const form=$('#guestForm'),status=form.querySelector('output'),input=form.elements.heading
 form.querySelector('[data-cancel]').onclick=()=>modal.close()
 const upload=form.querySelector('[type=file]'),preview=element('img',null,'toneSample')
 const box=element('div');upload.parentElement.after(box);box.append(preview);box.hidden=true
 const tone=tonePreview(preview,null,preview)
 let url
 upload.onchange=()=>{
  if(url)URL.revokeObjectURL(url)
  const f=upload.files[0]
  box.hidden=!f?.type.startsWith('image/')
  if(!box.hidden)preview.src=url=URL.createObjectURL(f)
 }
 modal.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url)},{once:true})
 input.focus()
 form.onsubmit=async e=>{
  e.preventDefault()
  const title=input.value.trim(),file=form.querySelector('[type=file]').files[0]
  if(!title){input.value='';input.reportValidity();return}
  if(!file||form.inert)return
  form.inert=true
  try{
   const translation=doodlePublish.prepareTitle(title)
   const blob=await prepareMedia(file,text=>status.textContent=text)
   status.textContent='제목 번역 중…'
   const titles=await translation
   if(!form.isConnected||!modal.open)return
   status.textContent='게시 중…'
   const row=await doodlePublish.add(title,blob,box.hidden?undefined:tone(),titles)
   registerDoodle(row)
   if(form.isConnected&&modal.open)modal.close()
   if(location.hash==='#doodles'&&!modal.open)route()
   if(titles.missing.length)alert('게시 완료 · 제목 번역 누락 ('+titles.missing.join(', ')+'). PC Chrome에서 다시 게시해 주세요.')
  }catch(err){
   status.textContent=err.versionConflict||!err.status?err.message:'게시하지 못했어요. 로그인과 저장 공간을 확인해 주세요.'
  }finally{form.inert=false}
 }
}
function compactVideoEditor(form,i){
 const [id,name,previous]=items[i]
 if(!window.doodlePublish||!/^doodle-[\da-f-]+\.mp4$/i.test(previous)||slotUrl('d'+i))return
 const box=element('details'),file=element('input'),info=element('small'),video=element('video')
 file.type='file';file.accept='video/mp4';file.setAttribute('aria-label','압축한 MP4 선택')
 video.controls=true;video.muted=true;video.playsInline=true;video.preload='metadata'
 video.style.cssText='width:100%;max-height:25vh'
 let src
 const send=action('이 영상만 교체',async()=>{
  const blob=file.files[0]
  if(!blob||send.disabled||!confirm('「'+name+'」 영상을 선택한 압축본으로 바로 교체할까요? 기존 게시 파일은 삭제됩니다.'))return
  form.inert=true;info.textContent='교체 중…'
  try{
   items[i][2]=await doodlePublish.replaceVideo(id,previous,blob)
   show(idx)
   if(form.isConnected){
    const y=scrollY
    route();window.scrollTo(0,y)
   }
  }catch(err){info.textContent='교체하지 못했어요. '+err.message}
  finally{form.inert=false}
 })
 video.hidden=send.hidden=true
 file.onchange=()=>{
  if(src)URL.revokeObjectURL(src)
  send.disabled=true
  const blob=file.files[0]
  video.hidden=send.hidden=!blob
  if(!blob)return
  info.textContent=blob.name+' · '+(blob.size/1048576).toFixed(2)+' MB'
  video.onerror=()=>{info.textContent='재생할 수 없는 동영상입니다.';send.disabled=true}
  video.onloadedmetadata=()=>{send.disabled=false}
  video.src=src=URL.createObjectURL(blob)
 }
 modal.addEventListener('close',()=>{if(src)URL.revokeObjectURL(src)},{once:true})
 box.append(element('summary','압축본으로 교체'),element('small','추가 압축 없이 이 MP4만 바로 게시합니다. 원본을 따로 보관해 주세요.'),file,video,info,send)
 form.append(box)
}
function route(){
 const tool=location.hash==='#tool'
 if(tool)history.replaceState(null,'','#home')
 const id=/^#note[/?]/.test(location.hash)?'note':location.hash.slice(1).split('/')[0],inside=Object.hasOwn(title,id)
 if(modal.open)modal.close()
 body.classList.toggle('inside',inside)
 homeNodes.forEach(n=>{if(n.id!=='addRight')n.hidden=inside})
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('here',a.hash==='#'+id))
 archive.hidden=!inside
 archive.replaceChildren()
 if(inside){
 archive.innerHTML='<a class="back" href="#home">← eunho</a><h1>'+title[id]+'</h1><div id="collection" class="page-'+id+'"></div>'
 const list=$('#collection')
 if(id==='works'){
 catalog.works(list)
 }else if(id==='comic'){
 catalog.comics(list)
 }else if(id==='doodles'){
 const trash=element('details',null,'drawingTrash'),bin=element('div',null,'page-doodles')
 if(editing){
  const help=document.createElement('small')
  help.className='drawingHelp'
  help.textContent='그림 교체는 하단 에딧에서 게시해 주세요. 삭제한 그림은 휴지통에서 복원할 수 있어요.'
  if(window.doodlePublish){
   const bar=element('div',null,'drawingPublish')
   bar.append(action('＋ 두들 추가',addDoodle))
   if(drawings().length>1)bar.append(orderButton('doodles','Doodle',()=>drawings().map(i=>{
    const wrap=element('div')
    wrap.innerHTML=media(i,true)
    return {id:items[i][0],name:items[i][1],thumb:wrap.firstElementChild}
   }),()=>{auto(false);show(drawings()[0]);route()}))
   help.prepend(bar)
  }
  if(window.doodlePublish?.pending()){
   const status=element('output','아직 이 기기에만 저장된 변경이 있어요.')
   const send=action('두들 변경 내역 게시',async()=>{
    send.disabled=true
    status.textContent='게시 중…'
    try{
     const missing=await doodlePublish.save()
     status.textContent=missing?.length?'게시 완료 · 제목 번역 누락 ('+missing.join(', ')+')':'게시 완료 · 다른 기기에서 새로고침하면 보입니다.'
     show(idx)
     for(const b of document.querySelectorAll('.drawing button[data-slot]')){
      const caption=b.parentElement.querySelector('span')
      if(caption)caption.textContent=items[+b.dataset.slot][1]
     }
     send.hidden=true
    }catch(err){status.textContent=err.message;send.disabled=false}
   })
   const bar=element('div',null,'drawingPublish')
   bar.append(send,status)
   help.prepend(bar)
  }
  trash.append(element('summary','휴지통 ('+removedDrawings.size+')'),bin)
  if(!removedDrawings.size)bin.append(element('small','휴지통이 비어 있어요.'))
  list.append(help)
 }
 for(const i of drawings(editing)){
  const tile=document.createElement('div'),preview=document.createElement('button')
  tile.className='drawing'
  const deleted=removedDrawings.has(i)
  preview.dataset.slot=i
  preview.innerHTML=media(i,true)
  const caption=element('span',items[i][1])
  preview.setAttribute('aria-label',items[i][1])
  if(!editing||deleted)preview.append(caption)
  preview.onclick=()=>expandDrawing(i)
  tile.append(preview)
  if(deleted)bin.append(tile)
  else list.append(tile)
  if(!editing)continue
  if(!deleted){
   const row=element('div',null,'doodleTitle')
   const pen=action('',()=>{
    panel('<form class="renameDoodle"><label>제목 수정<input autocomplete="off" required maxlength="100"></label><small></small><button>저장</button> <button type="button">취소</button></form>')
    const form=$('.renameDoodle'),input=form.querySelector('input')
    form.querySelector('small').textContent=draftNote
    form.querySelector('[type=button]').onclick=()=>modal.close()
    const sample=preview.querySelector('img')?.cloneNode(false)
    let tone
    if(sample){
     sample.className='toneSample';input.parentElement.after(sample)
     tone=tonePreview(sample,doodleTones[items[i][0]]||items[i][3],sample)
    }
    compactVideoEditor(form,i)
    input.value=items[i][1];input.select()
    form.onsubmit=e=>{
     e.preventDefault()
     const value=input.value.trim(),key=items[i][0]
     if(!value){input.value='';input.reportValidity();return}
     try{
      if(tone){
       const next=tone()
       draft.setItem('doodleTones',JSON.stringify({...doodleTones,[key]:next}))
       doodleTones[key]=next
      }
      draft.setItem('doodleTitles',JSON.stringify({...doodleTitles,[key]:value}))}
     catch{return alert('저장 공간을 확인해 주세요.')}
     doodleTitles[key]=items[i][1]=value
     const option=$('#targetPhoto option[value="d'+i+'"]')
     if(option)option.textContent='두들 · '+value
     show(idx)
     const y=scrollY
     route();window.scrollTo(0,y)
    }
   })
   pen.title='제목 수정';pen.setAttribute('aria-label','제목 수정')
   pen.innerHTML='<svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l1-4L14 3l3 3L7 16zM12 5l3 3"/></svg>'
   row.append(caption,pen);tile.append(row)
  }
  const actions=document.createElement('div')
  actions.className='manage'
  const replace=document.createElement('button')
  replace.textContent='교체'
  replace.onclick=()=>{$('#targetPhoto').value='d'+i;$('#newPhoto').click()}
  const toggle=document.createElement('button')
  toggle.textContent=deleted?'복원':'삭제'
  toggle.onclick=()=>{
   if(!deleted&&!confirm('「'+items[i][1]+'」을 낙서와 개인 작업 목록에서 삭제할까요? 원본은 보관됩니다.'))return
   const next=new Set(removedDrawings)
   if(deleted)next.delete(i);else next.add(i)
   try{draft.setItem('removedDrawings',JSON.stringify([...next]))}catch{return alert('저장 공간을 확인해 주세요.')}
   if(deleted)removedDrawings.delete(i);else removedDrawings.add(i)
   show(idx)
   const y=scrollY
   route()
   if(deleted&&next.size)archive.querySelector('.drawingTrash').open=true
   window.scrollTo(0,y)
  }
  if(!deleted)actions.append(replace)
  actions.append(toggle)
  tile.append(actions)
 }
 if(editing)list.append(trash)
 }else if(id==='note'){
 journal(list)

 }else if(id==='games'){
 catalog.games(list)
 }else if(id==='guest'){
 list.innerHTML='<p class="guestHint">들러주셔서 감사합니다. 공개된 공간이니 연락처 등 개인정보는 적지 말아 주세요.</p>'
 add('＋ 입력',()=>$('#writeGuest').click())
 fillGuestbook(list)
 }else if(id==='about'){
 list.innerHTML=pages.about
 list.prepend($('.portrait').cloneNode())
 const p=document.createElement('p');p.dataset.bio="";p.textContent=cfg.bio;list.querySelector('p').replaceWith(p)
 }
 if(window.profileText && (id==="works"||id==="about"))window.profileText(archive,id)
 }
 window.scrollTo(0,0)
 requestAnimationFrame(cuts)
 if(tool)showTool()
}
modal.addEventListener('close',()=>{if(location.hash==='#guest')route()})
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){
  const pad=$('.guestPad:not([hidden])')
  if(pad){pad.hidden=true;$('#drawGuest').focus();return}
  modal.close()
 }
})
window.addEventListener('hashchange',route)
function cuts(){
 const radius=+$('#notch').value
 const points=['main','#works','.bottom','footer'].map(s=>$(s)).filter(n=>!n.hidden).map(n=>n.getBoundingClientRect().top-body.getBoundingClientRect().top-26)
 const t=1- +$('#tip').value/100
 const w=body.offsetWidth,h=body.offsetHeight
 let path='M0 0H'+w+'V'+h+'H0Z'
 for(const y of points)for(const x of [0,w]){
 const d=x?-radius:radius,a=y-radius*1.35,b=y+radius*1.35
 path+='M'+x+' '+a+' Q'+(x+d*t)+' '+(y-radius*(1-t)*.65)+' '+(x+d)+' '+y+' Q'+(x+d*t)+' '+(y+radius*(1-t)*.65)+' '+x+' '+b+'Z'
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><path fill-rule="evenodd" d="'+path+'"/></svg>'
 body.style.maskImage=radius?'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")':'none'
}
function pattern(){
 const mode=$('#pattern').value
 let seed=137,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const star=['star','jitter'].includes(mode)
 for(const id of ['starSize','angle','point'])$('#'+id).disabled=!star
 const vertices=Array.from({length:10},(_,i)=>{
 const r=+$('#starSize').value/2*(i%2?1-$('#point').value/100:1),a=i*Math.PI/5
 return (r*Math.sin(a)).toFixed(2)+','+(-r*Math.cos(a)).toFixed(2)
 }).join(' ')
 let svg='',many=mode==='jitter',gap=many?48:32,side=gap*6
 for(let i=0;i<36;i++){
 const spread=many?+$('#scatter').value*.27:0
 const x=gap*(i%6+.5)+(rand()-.5)*spread,y=gap*(Math.floor(i/6)+.5)+(rand()-.5)*spread
 const color=many?['#ff7053','#527ebc','#93b59c','#f4b630','#d888ad'][Math.floor(rand()*5)]:mode==='snow'?'#8aa4bc':'#c68658'
 const shape=mode==='snow'?'<path d="M0 -6V6M-6 0H6M-4 -4L4 4M4 -4L-4 4" stroke="'+color+'" stroke-width="1.3"/>':'<polygon points="'+vertices+'" fill="'+color+'"/>'
 svg+='<g transform="translate('+x+' '+y+') rotate('+(star?(rand()*2-1)*$('#angle').value:0)+') scale('+(many?.55+rand()*.65:star?1:.72)+')" opacity="'+(many?.84:.55)+'">'+shape+'</g>'
 }
 const image='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+side+'" height="'+side+'">'+svg+'</svg>')+'")'
 root.setProperty('--outPattern',mode==='none'?'none':mode==='dots'?'radial-gradient(#6c5d4a30 .9px,transparent 1px)':image)
 root.setProperty('--outSize',mode==='dots'?'6px 6px':side+'px '+side+'px')
 $('#scatter').disabled=!many
}
function style(){
 const v=$('#design').value
 body.dataset.look=v
 $('#pattern').value={club:'snow',paper:'jitter',ticket:'star'}[v]
 $('#notch').value=v==='ticket'?18:0
 root.setProperty('--out',{club:'#e7eef3',paper:'#fff8e4',ticket:'#f4dfcc'}[v])
 $('#scatter').value=75;pattern();requestAnimationFrame(cuts)
}
$('#design').value=body.dataset.look
$('#design').onchange=$('#restore').onclick=style
$('#pattern').onchange=$('#scatter').oninput=pattern
$('#notch').oninput=$('#tip').oninput=cuts
for(const key of ['starSize','point','angle'])$('#'+key).oninput=pattern
const header=$('header')
let bannerUrl
function banner(){
 const [x,y,size,opacity]=[0,1,2,3].map(i=>$('#banner'+i).value)
 header.style.setProperty('--placement',x+'% '+y+'% / auto '+size+'%')
 header.style.setProperty('--alpha',opacity/100)
}
$('#eraseBanner').onclick=()=>{URL.revokeObjectURL(bannerUrl);header.style.removeProperty('--art');$('#bannerFile').value=''}
$('#bannerFile').onchange=e=>{
 const file=e.target.files[0];if(!file)return
 URL.revokeObjectURL(bannerUrl);bannerUrl=URL.createObjectURL(file)
 header.style.setProperty('--art','url("'+bannerUrl+'")');banner()
}
for(let i=0;i<4;i++)$('#banner'+i).oninput=banner
$('#restore').onclick=()=>{for(const el of document.querySelectorAll('#looks input[type=range]'))el.value=el.defaultValue;$('#eraseBanner').click();style()}
new ResizeObserver(cuts).observe(body)
style();window.outsidePattern=pattern;render();route()
})()
;(()=>{
 const pick=document.querySelector('#fruit')
 const mark=document.createElement('span')
 mark.id='citrus'
 mark.setAttribute('aria-hidden','true')
 mark.innerHTML='<svg viewBox="0 0 48 52" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><circle cx="24" cy="29" r="19"/><path fill="currentColor" d="M24 10Q28 0 40 3Q35 12 24 10Z"/><path class="pip" fill="currentColor" stroke-width="4" d="M24 17L27 25L36 25L29 31L32 39L24 34L16 39L19 31L12 25L21 25Z"/></svg>'
 document.body.append(mark)
 pick.onchange=()=>{document.body.dataset.fruit=pick.value}
 document.querySelector('#restore').addEventListener('click',()=>{pick.value='off';pick.onchange()})
})()

