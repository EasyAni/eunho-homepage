;(()=>{
let entries=[]
if(!backend)try{entries=JSON.parse(localStorage.getItem('guest-v1')||'[]')}catch{}
const API='/rest/v1/guestbook',PAGE=20
const keys=window.entryKeys('guest')
let page=0,total=entries.length,latestRow=entries[0],generation=0,revealReply
async function load(n=0,limit=PAGE){
 const request=++generation
 const rows=await backend.call(API+'?select=*,guest_replies(count)&order=id.desc&limit='+limit+'&offset='+n*PAGE,{headers:{Prefer:'count=exact'}})
 if(request!==generation)return false
 total=rows.total??rows.length
 if(n&&!rows.length)return load(Math.max(0,Math.ceil(total/PAGE)-1))
 page=n;entries=rows
 if(!page){latestRow=rows[0];latest()}
 return true
}
function picture(png){
 const image=element('img');image.src='data:image/png;base64,'+png;image.alt='방명록 그림';image.loading='lazy'
 const preview=action('',()=>{
  const box=element('dialog',null,'guestPicture')
  const full=image.cloneNode();full.loading='eager'
  box.append(action('×',()=>box.close()),full)
  box.onclick=e=>{if(e.target===box)box.close()}
  box.onclose=()=>box.remove()
  document.body.append(box);box.showModal()
 })
 preview.className='guestThumb';preview.append(image)
 return preview
}
function drawingPad(done,initial){
 const frame=element('iframe',null,'guestPad')
 frame.title='방명록 그리기';frame.initialDrawing=initial;frame.src='drawing.html?v=edit1'
 frame.addEventListener('drawDone',e=>done(e.detail))
 return frame
}
function drawPicture(initial,attach){
 const dialog=element('dialog')
 const frame=drawingPad(png=>{
  if(png)attach(png)
  dialog.close()
 },initial)
 dialog.append(frame);document.body.append(dialog)
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
 dialog.onclose=()=>dialog.remove()
 dialog.showModal();frame.focus()
}
function replyName(entry,owner){
 return window.entryName(owner?'은호호':entry.name,owner)
}
function replies(parent,entry,compact){
 const owner=!!window.adminActivity,canReply=owner||!!keys.readKey(entry.id)
 const thread='guest:'+entry.id
 let total=entry.guest_replies?.[0]?.count||0
 if(!canReply&&!total)return
 const toggle=compact?action('',()=>{revealReply=entry.id;location.hash='#guest'}):element('summary')
 toggle.className='replyToggle'
 window.adminActivity?.bind(toggle,thread)
 const label=()=>{
  toggle.replaceChildren(element('span',total?'답글':'답글 쓰기'))
  if(total)toggle.append(element('b',String(total)))
  toggle.append(element('i'))
 }
 label()
 if(compact){parent.append(toggle);return}
 const box=element('details',null,'guestReplies'),threadBody=element('div',null,'replyThread')
 box.dataset.entry=entry.id
 const rows=element('div'),status=element('output'),more=action('이전 답글',()=>read(true))
 const retry=action('다시 시도',()=>read())
 status.setAttribute('role','status')
 retry.hidden=more.hidden=true
 threadBody.append(more,rows,status,retry)
 box.append(toggle,threadBody);parent.append(box)
 let before,busy=false
 function lock(value){
  busy=value;threadBody.inert=value
  threadBody.setAttribute('aria-busy',String(value))
 }
 function syncCount(count){
  total=count;label()
  entry.guest_replies=[{count}]
  if(latestRow?.id===entry.id){latestRow.guest_replies=entry.guest_replies;latest()}
 }
 const rpc=(name,params)=>backend.call('/rest/v1/rpc/'+name,{
  method:'POST',body:{p_entry:entry.id,p_token:owner?null:keys.readKey(entry.id),...params},timeout:15000
 })
 function reply(r){
  const el=element('div',null,'replyItem'),time=element('time',new Date(r.created_at).toLocaleString(document.documentElement.lang))
  time.dateTime=r.created_at
  el.append(replyName(entry,r.is_owner),time)
  const controls=window.entryEditor(el,r,{kind:'reply',entry:entry.id,key:()=>keys.readKey(entry.id),
   draw:drawPicture,refresh:()=>el.replaceWith(reply(r))})
  if(owner||canReply&&!r.is_owner){
   const remove=action('삭제',async()=>{
    if(busy||!confirmDelete('답글'))return
    lock(true)
    try{
     if(!await rpc('delete_guest_reply',{p_id:r.id}))throw Error()
     el.remove();syncCount(Math.max(total-1,0));status.textContent=''
     window.adminActivity?.refresh()
    }catch{status.textContent='삭제하지 못했어요.'}
    finally{lock(false)}
   })
   remove.className='removeGuest';controls.append(remove)
  }
  if(r.body)el.append(element('p',r.body))
  if(r.drawing)el.append(picture(r.drawing))
  return el
 }
 async function read(older=false){
  if(busy)return
  lock(true);status.textContent='…';retry.hidden=true
  try{
   const batch=await backend.call('/rest/v1/guest_replies?select=*&entry_id=eq.'+entry.id+
    '&order=id.desc&limit=10'+(older?'&id=lt.'+before:''),{headers:{Prefer:'count=exact'},timeout:15000})
   if(!box.isConnected)return
   if(!older){rows.replaceChildren();syncCount(batch.total??batch.length)}
   const newest=batch.find(r=>!r.is_owner)
   before=batch.at(-1)?.id
   rows.prepend(...batch.reverse().map(reply))
   more.hidden=!before||batch.length<10||batch.length===batch.total
   status.textContent=''
   if(box.open&&newest)window.adminActivity?.read(thread,newest.id)
   if(!canReply&&!total)box.remove()
  }catch{status.textContent='답글을 불러오지 못했어요.';retry.hidden=false}
  finally{lock(false)}
 }
 box.ontoggle=()=>{if(box.open)read()}
 if(!canReply)return
 const form=element('form',null,'replyForm'),field=element('label','답글 내용'),msg=element('textarea')
 msg.maxLength=400;msg.rows=2;msg.autocomplete='off'
 field.append(msg)
 const bar=element('div',null,'replyTools'),submit=element('button','등록하기')
 submit.type='submit'
 bar.append(replyName(entry,owner))
 let drawing=null
 const thumb=element('img'),remove=action('첨부 삭제',()=>attach(null))
 thumb.alt='첨부한 그림';thumb.hidden=remove.hidden=true
 function attach(png){
  drawing=png;thumb.hidden=remove.hidden=!png
  if(png)thumb.src='data:image/png;base64,'+png
  else thumb.removeAttribute('src')
  status.textContent=''
 }
 const draw=action('그리기',()=>drawPicture(drawing,attach))
 draw.className='replyDraw'
 bar.append(draw,thumb,remove,submit)
 form.append(field,bar);threadBody.append(form)
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  const text=msg.value.trim()
  if(!text&&!drawing){msg.focus();return}
  lock(true);status.textContent='…'
  try{
   await rpc('add_guest_reply',{p_text:text,p_drawing:drawing})
   msg.value='';attach(null);syncCount(total+1)
  }catch(error){
   status.textContent=error.status===429?'같은 답글이 있거나 글이 너무 많아요. 잠시 후 다시 시도해 주세요.':
    error.status===403?'원글을 작성한 브라우저에서만 답글을 쓸 수 있어요.':'등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
   return
  }finally{lock(false)}
  await read()
 }
}
function row(data,compact=false){
 const el=element('div',null,'guestRow'),message=element('p',data.text)
 const time=element('time',data.created_at?new Date(data.created_at).toLocaleString('ko-KR'):data.date)
 if(data.created_at)time.dateTime=data.created_at
 el.append(window.entryName(data.name,data.is_owner),message,time)
 if(data.drawing?.startsWith('iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQ')){
  el.prepend(picture(data.drawing))
  if(data.text==='✎')message.hidden=true
 }
 if(!backend||!data.id)return el
 const controls=window.entryEditor(el,data,{kind:'guest',key:()=>keys.readKey(data.id),draw:drawPicture,refresh:()=>{
  // Keep expanded replies and any unsent reply text when the parent changes.
  el.querySelector(':scope > strong').replaceWith(window.entryName(data.name,data.is_owner))
  message.textContent=data.text;message.hidden=!!data.drawing&&data.text==='✎'
  el.querySelector(':scope > .guestThumb')?.remove()
  if(data.drawing)el.prepend(picture(data.drawing))
  for(const label of el.querySelectorAll('.replyItem strong,.replyTools strong')){
   if(!label.querySelector('.replyAdmin'))label.textContent=data.name
  }
  const updated={text:data.text,name:data.name,drawing:data.drawing,edited_at:data.edited_at}
  for(const cached of entries)if(cached.id===data.id)Object.assign(cached,updated)
  if(!compact&&latestRow?.id===data.id){Object.assign(latestRow,updated);latest()}
 }})
 if(editing||keys.readKey(data.id)){
  const del=document.createElement('button')
  del.className='removeGuest';del.textContent='삭제'
  del.onclick=async()=>{
   if(del.disabled||!confirmDelete(data.name+' 님의 방명록과 달린 답글 전체'))return
   del.disabled=true
   try{
    if(editing){
     const rows=await backend.call(API+'?id=eq.'+data.id,{method:'DELETE',headers:{Prefer:'return=representation'}})
     if(!rows?.length)throw Error('삭제 실패')
    }else{
     const token=keys.readKey(data.id)
     if(!token||!await backend.call('/rest/v1/rpc/delete_own_guest',{method:'POST',body:{p_id:data.id,p_token:token}}))throw Error('삭제 실패')
    }
    keys.forgetKey(data.id)
    window.adminActivity?.refresh()
    el.remove()
    if(await load(data===latestRow?0:page)){
     for(const list of document.querySelectorAll('.page-guest,article:has(#guestNew)'))fill(list)
    }
   }
   catch(e){console.warn(e);alert('삭제하지 못했습니다. 다시 시도해 주세요.')}
   finally{del.disabled=false}
  }
  controls.append(del)
 }
 replies(el,data,compact)
 return el
}
function latest(){$('#latest').replaceChildren(latestRow?row(latestRow,true):'첫 인사를 남겨주세요.')}
latest()
let activeList
function deletionHint(el){
 if(backend&&el&&!el.querySelector('.deletionHint'))el.append(element('br'),element('span','작성한 브라우저에서 수정·삭제 가능합니다.','deletionHint'))
}
function fill(list){
 deletionHint(list.querySelector('.guestHint,#guestNew+p'))
 if((backend&&entries.length<Math.min(total,PAGE))||(activeList!==list&&(page||window.adminActivity))){activeList=list;go(0);return}
 activeList=list
 function paint(){
  list.querySelectorAll('.guestRow,.pagination,.emptyGuest').forEach(el=>el.remove())
  const rows=backend?entries:entries.slice(page*PAGE,(page+1)*PAGE)
  if(!rows.length)list.append(element('p','첫 인사를 남겨주세요.','emptyGuest'))
  list.append(...rows.map(data=>row(data)))
  if(revealReply&&list.isConnected){
   const box=list.querySelector('.guestReplies[data-entry="'+revealReply+'"]')
   revealReply=null
   if(box){box.open=true;requestAnimationFrame(()=>box.scrollIntoView({block:'center'}))}
  }
  pager(list,total,PAGE,page,go)
  if(!page&&list.isConnected)window.adminActivity?.read('guest',rows[0]?.id)
 }
 async function go(n){
  try{
   if(backend){if(!await load(n))return}else page=n
   paint();list.scrollIntoView({block:'start'})
  }catch{alert('방명록을 불러오지 못했어요.')}
 }
 paint()
}
window.fillGuestbook=fill
window.refreshGuestHome=()=>backend&&load(0,1)
if(backend)load(0,1).then(ok=>{if(ok&&location.hash==='#guest'&&!modal.open)window.dispatchEvent(new Event('hashchange'))}).catch(e=>{console.warn(e);$('#latest').textContent='방명록을 불러오지 못했어요.'})
function list(){
 panel('<h3>Guestbook</h3><button id="guestNew">＋ 입력</button><p>'+(backend?'모든 방문자에게 공개된 방명록입니다.':'현재 브라우저에 저장된 방명록입니다.')+'</p>')
 fill($('article'));$('#guestNew').onclick=write;modal.scrollTop=0
}
function write(){
 panel('<h3>방명록 쓰기</h3><form id="guestForm"><label>닉네임<input name="nick" required maxlength="25"></label><label>메시지<textarea name="msg" maxlength="400" rows="4"></textarea></label><small>'+(backend?'모든 방문자에게 공개됩니다.':'이 브라우저에만 저장됩니다.')+'</small><div class="attachLine"><button type="button" id="drawGuest"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M1 11 11 1 15 5 5 15H1Z"/></svg>그리기</button><img hidden alt="첨부한 그림"><button type="button" id="removeDrawing" hidden>첨부 삭제</button></div><button type="submit">등록하기</button><output role="status"></output></form>')
 const form=$('#guestForm')
 deletionHint(form.querySelector('small'))
 const draw=$('#drawGuest'),remove=$('#removeDrawing'),thumb=form.querySelector('.attachLine img'),submit=form.querySelector('[type=submit]')
 let drawing=null,frame
 function attach(png){
  drawing=png
  thumb.hidden=remove.hidden=!png
  if(png)thumb.src='data:image/png;base64,'+png
  else thumb.removeAttribute('src')
  form.querySelector('output').textContent=''
 }
 remove.onclick=()=>attach(null)
 draw.onclick=()=>{
  if(!frame){
   frame=drawingPad(png=>{
    if(png)attach(png)
    frame.hidden=true;draw.focus()
   })
   $('article').append(frame)
  }
  frame.hidden=false;modal.scrollTop=0;frame.focus()
 }
 const nick=window.adminActivity?'은호호':'Guest'+Math.floor(1000+Math.random()*9000)
 form.nick.value=nick
 form.nick.onfocus=()=>{if(form.nick.value===nick)form.nick.select()}
 form.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  const data={name:form.nick.value.trim(),text:form.msg.value.trim(),date:new Date().toLocaleString('ko-KR')}
  if(!data.name||(!data.text&&!drawing)){form.querySelector('output').textContent='닉네임과 메시지 또는 그림을 입력하세요.';return}
  if(drawing){data.drawing=drawing;data.text||='✎'}
  submit.disabled=true
  try{
   let saved=data,persistent=true
   if(backend){
    const {key,hash}=await keys.generate()
    const id=await backend.call('/rest/v1/rpc/add_guest_entry',{method:'POST',body:{p_name:data.name,p_text:data.text,p_drawing:data.drawing??null,p_delete_hash:hash}})
    persistent=keys.keepKey(id,key)
    saved={...data,id}
   }else localStorage.setItem('guest-v1',JSON.stringify([data,...entries]))
   if(backend){
    try{await load(0)}catch{entries=[saved];page=0;latestRow=saved;latest()}
   }
   else{entries.unshift(saved);total=entries.length;page=0;latestRow=saved;latest()}
   list()
   if(!persistent)$('#guestNew').after(element('small','브라우저 저장 공간을 쓸 수 없어 이 탭을 닫거나 새로고침하면 수정·삭제할 수 없어요.'))
  }catch(e){console.warn(e);form.querySelector('output').textContent=e.status===429?'댓글이 너무 많이 올라왔어요. 나중에 다시 남겨 주세요.':'등록하지 못했어요. 잠시 후 다시 시도해 주세요.';submit.disabled=false}
 }
}
$('#writeGuest').onclick=write;$('#listGuest').onclick=list
})()
