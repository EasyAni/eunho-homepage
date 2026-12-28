// Use the same verified label for guestbook entries, replies and post comments.
window.entryName=(name,isOwner)=>{
 const label=element('strong',name)
 if(isOwner===true)label.append(' ',element('span','admin','replyAdmin'))
 return label
}
// Independent keys for each entry. Nothing here is part of the site's editor draft.
window.entryKeys=kind=>{
 const tabKeys=new Map()
 const keyName=id=>'eunho-'+kind+'-key:'+id
 const hex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
 async function generate(){
  const secret=crypto.getRandomValues(new Uint8Array(32))
  const digest=await crypto.subtle.digest('SHA-256',secret)
  return {key:hex(secret),hash:hex(new Uint8Array(digest))}
 }
 function readKey(id){
  if(tabKeys.has(id))return tabKeys.get(id)
  try{return localStorage.getItem(keyName(id))}catch{return null}
 }
 function keepKey(id,key){
  try{localStorage.setItem(keyName(id),key);return true}
  catch{tabKeys.set(id,key);return false}
 }
 function forgetKey(id){
  tabKeys.delete(id)
  try{localStorage.removeItem(keyName(id))}catch{}
 }
 return {generate,readKey,keepKey,forgetKey}
}
// Public entries keep their original author, timestamp, thread and ordering.
window.entryEditor=(parent,row,{kind,key,thread,entry,draw,refresh})=>{
 const mark=()=>element('small','수정됨','entryEdited')
 if(row.edited_at)parent.append(mark())
 const canEdit=row.is_owner?!!window.adminActivity:!!key()
 if(!canEdit)return parent
 const edit=action('수정',open)
 edit.className='entryEdit'
 const controls=element('span',null,'entryActions')
 controls.append(edit);parent.append(controls)
 return controls
 function open(){
  const comment=kind==='comment',reply=kind==='reply'
  const dialog=element('dialog',null,'entryEditor'),form=element('form')
  const heading=element('h3',comment?'댓글 수정':reply?'답글 수정':'방명록 수정')
  heading.id='entryEditTitle';dialog.setAttribute('aria-labelledby',heading.id)
  const close=action('×',()=>dialog.close())
  close.setAttribute('aria-label','닫기')
  const header=element('div',null,'editHeading')
  header.append(heading,close)
  const nick=element('input'),msg=element('textarea'),status=element('output')
  if(!reply){
   const label=element('label','닉네임')
   nick.value=row.name;nick.maxLength=25;nick.autocomplete='off'
   label.append(nick);form.append(label)
  }
  const field=element('label',comment?'댓글 내용':reply?'답글 내용':'메시지')
  const initial=kind==='guest'?(row.drawing&&row.text==='✎'?'':row.text):row.body
  msg.value=initial;msg.maxLength=comment?300:400;msg.rows=4
  field.append(msg);form.append(field)
  let drawing=row.drawing??null
  if(draw){
   const line=element('div',null,'editDrawing'),thumb=element('img')
   const pencil=action('',()=>draw(drawing,attach)),remove=action('첨부 삭제',()=>attach(null))
   thumb.alt='첨부한 그림'
   function attach(png){
    drawing=png
    thumb.hidden=remove.hidden=!png
    if(png)thumb.src='data:image/png;base64,'+png
    else thumb.removeAttribute('src')
    pencil.textContent=png?'그림 수정':'그리기'
    status.textContent=''
   }
   attach(drawing)
   line.append(thumb,pencil,remove);form.append(line)
  }
  const cancel=action('취소',()=>dialog.close()),save=element('button','저장')
  save.type='submit'
  const bar=element('div',null,'editButtons')
  bar.append(cancel,save)
  status.setAttribute('role','status')
  form.append(status,bar)
  const content=element('div')
  form.oninput=()=>{status.textContent=''}
  content.append(header,form);dialog.append(content)
  dialog.onclick=e=>{
   if(e.target!==dialog||save.disabled)return
   const b=dialog.getBoundingClientRect()
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
  }
  dialog.oncancel=e=>{if(save.disabled)e.preventDefault()}
  dialog.onclose=()=>dialog.remove()
  form.onsubmit=async e=>{
   e.preventDefault()
   if(save.disabled)return
   const text=msg.value.trim(),name=reply?null:nick.value.trim()
   if(!reply&&(!name||name.length>25||/[\u0000-\u001f\u007f]/.test(name)||(comment&&/https?:\/\/|www\./i.test(name)))){
    status.textContent=comment?'닉네임은 링크 없이 25자 이내로 입력해 주세요.':'닉네임을 입력해 주세요.';nick.focus();return
   }
   if(comment&&(!text||text.length>300||/https?:\/\/|www\./i.test(text))){
    status.textContent='링크 없이 1~300자로 작성해 주세요.';msg.focus();return
   }
   if(!text&&!drawing){status.textContent='글이나 그림을 남겨 주세요.';msg.focus();return}
   const sameDrawing=drawing===(row.drawing??null)
   if(text===initial&&(reply||name===row.name)&&sameDrawing){dialog.close();return}
   save.disabled=close.disabled=form.inert=true;status.textContent='…'
   try{
    const body={p_kind:kind,p_id:row.id,p_text:text,p_name:name,p_token:row.is_owner?null:key(),
     p_previous:row.edited_at??null,p_thread:thread,p_entry:entry,p_drawing:sameDrawing?null:drawing||''}
    const stamp=await backend.call('/rest/v1/rpc/edit_own_entry',{method:'POST',body,timeout:15000})
    if(!stamp)throw Error()
    if(!row.edited_at)controls.before(mark())
    row.edited_at=stamp
    if(!reply)row.name=name
    if(!comment)row.drawing=drawing
    if(kind==='guest')row.text=text||'✎'
    else row.body=text
   }catch(err){
    status.textContent=err.status===409?'다른 곳에서 수정된 글이에요. 새로고침 후 다시 확인해 주세요.':
     err.status===403?'수정 권한이 없거나 글을 찾을 수 없어요.':
     err.status===429?'같은 댓글이 있거나 글이 너무 많아요. 잠시 후 다시 시도해 주세요.':'수정하지 못했어요. 다시 시도해 주세요.'
    return
   }finally{save.disabled=close.disabled=form.inert=false}
   dialog.close();refresh()
  }
  document.body.append(dialog);dialog.showModal();msg.focus()
 }
}
// Only published threads are readable. Drafts keep their ID when comments are turned off.
window.postComments=(()=>{
 const pending=new WeakMap()
 const {generate,readKey,keepKey,forgetKey}=window.entryKeys('comment')
 function published(){
  for(const slot of document.querySelectorAll('.commentThread'))pending.get(slot)?.()
 }
 function setting(row){
  const label=element('label',null,'shareDoodle'),box=element('input')
  box.type='checkbox';box.name='comments_enabled';box.checked=row==null||row.comments_enabled===true
  label.append(box,'댓글 허용')
  return label
 }
 function mount(parent,type,row){
  if(!backend||!row.comments_enabled)return
  const p_thread=type+':'+(type==='journal'?row.id:row.comment_id)
  const rpc=(name,params)=>backend.call('/rest/v1/rpc/'+name,{method:'POST',body:{p_thread,...params},timeout:15000})
  const panel=element('details',null,'comments'),summary=element('summary'),count=element('span','…')
  summary.append(element('strong','댓글'),count)
  const form=element('form'),fields=element('div',null,'commentFields')
  const nickname=element('label','닉네임'),nick=element('input')
  const guest=window.adminActivity?'은호호':'Guest'+Math.floor(1000+Math.random()*9000)
  nick.name='nick';nick.maxLength=25;nick.autocomplete='off';nick.value=guest;nick.placeholder=guest
  nick.onfocus=()=>{if(nick.value===guest)nick.select()}
  nickname.append(nick);fields.append(nickname)
  const label=element('label','댓글 내용'),input=element('textarea')
  input.rows=2;input.required=true;input.maxLength=300;input.autocomplete='off'
  label.append(input)
  const actions=element('div'),chars=element('span','0 / 300'),send=element('button','등록하기')
  const status=element('output'),rows=element('div',null,'commentList')
  const more=action('댓글 더 보기',()=>load(true))
  const retry=action('다시 시도',()=>load())
  retry.hidden=more.hidden=true
  status.setAttribute('role','status')
  actions.append(element('small','작성한 브라우저에서 수정·삭제 가능합니다.'),chars,send)
  form.append(fields,label,actions)
  panel.append(summary,form,status,retry,rows,more)
  // Replace only the draft notice when a thread is published.
  const slot=element('div',null,'commentThread')
  slot.append(panel);parent.append(slot)
  const draft=editing&&(type!=='journal'||row.id==='intro')
  if(draft)pending.set(slot,()=>load(false,true))
  let revision=0,before,loaded=false,busy=false
  function lock(value){
   busy=value;form.inert=rows.inert=more.disabled=retry.disabled=value
  }
  function item(row){
   const box=element('div',null,'commentItem'),time=element('time')
   time.dateTime=row.created_at;time.textContent=new Date(row.created_at).toLocaleString(document.documentElement.lang)
   box.append(window.entryName(row.name,row.is_owner),time)
   const controls=window.entryEditor(box,row,{kind:'comment',thread:p_thread,key:()=>readKey(row.id),
    refresh:()=>box.replaceWith(item(row))})
   if(editing||readKey(row.id))controls.append(action('삭제',async()=>{
    if(busy||!confirmDelete('댓글'))return
    lock(true)
    try{
     const token=editing?null:readKey(row.id)
     const removed=editing?await rpc('delete_comment',{p_id:row.id}):
      token&&await rpc('delete_own_comment',{p_id:row.id,p_token:token})
     if(!removed){status.textContent='삭제하지 못했어요.';return}
     forgetKey(row.id)
     box.remove()
     await load()
    }catch{status.textContent='삭제하지 못했어요.'}
    finally{lock(false)}
   }))
   box.append(element('p',row.body))
   return box
  }
  async function load(append=false,onlyCount=false){
   const request=++revision
   if(!onlyCount){lock(true);retry.hidden=true;status.textContent='…'}
   try{
    // Admins need the newest ID from the same snapshot as the count.
    const data=await rpc('read_comments',{p_before:append?before:null,p_count_only:onlyCount&&!window.adminActivity})
    if(request!==revision)return
    if(!data){
     const message=draft?'하단 에딧 → 게시하기를 누르면 댓글이 열려요. 다른 초안도 함께 게시돼요.':'댓글이 닫혔어요.'
     slot.replaceChildren(element('small',message))
     return
    }
    if(panel.parentNode!==slot)slot.replaceChildren(panel)
    pending.delete(slot)
    count.textContent=data.total
    if(!append&&slot.isConnected)window.adminActivity?.read(p_thread,data.items[0]?.id)
    if(onlyCount)return
    if(!append)rows.replaceChildren()
    rows.append(...data.items.map(item))
    before=data.items.at(-1)?.id
    more.hidden=!before||data.items.length<10||rows.childElementCount>=data.total
    loaded=true;status.textContent=''
   }catch{
    if(request!==revision)return
    count.textContent='–'
    if(panel.parentNode!==slot)slot.replaceChildren(panel)
    if(!onlyCount){status.textContent='댓글을 불러오지 못했어요.';retry.hidden=false}
   }finally{if(request===revision&&!onlyCount)lock(false)}
  }
  input.oninput=()=>{chars.textContent=input.value.length+' / 300'}
  form.onsubmit=async e=>{
   e.preventDefault()
   if(busy)return
   const p_name=nick.value.trim()||guest,p_text=input.value.trim()
   if(p_name.length>25||/https?:\/\/|www\.|[\u0000-\u001f\u007f]/i.test(p_name)){
    status.textContent='닉네임은 링크 없이 25자 이내로 입력해 주세요.';nick.focus();return
   }
   if(!p_text||/https?:\/\/|www\./i.test(p_text)){
    status.textContent='링크 없이 1~300자로 작성해 주세요.';input.focus();return
   }
   lock(true)
   try{
    const {key,hash}=await generate()
    const id=await rpc('add_named_comment',{p_text,p_name,p_delete_hash:hash})
    const saved=keepKey(id,key)
    nick.value=p_name
    input.value='';input.oninput()
    await load()
    if(!saved)status.textContent='브라우저 저장 공간을 쓸 수 없어 이 탭을 닫거나 새로고침하면 수정·삭제할 수 없어요.'
   }catch(err){
    if(err.status===403){await load();return}
    status.textContent=err.status===429?'같은 댓글이 있거나 글이 너무 많아요. 잠시 후 다시 시도해 주세요.':'등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
   }finally{lock(false)}
  }
  panel.ontoggle=()=>{if(panel.open&&(!loaded||window.adminActivity)&&!busy&&form.parentNode)load()}
  load(false,true)
  return slot
 }
 return {setting,mount,published}
})()
