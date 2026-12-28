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
  actions.append(element('small','작성한 브라우저에서 삭제 가능합니다.'),chars,send)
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
   if(editing||readKey(row.id))box.append(action('삭제',async()=>{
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
    if(!saved)status.textContent='브라우저 저장 공간을 쓸 수 없어 이 탭을 닫거나 새로고침하면 직접 삭제할 수 없어요.'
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
