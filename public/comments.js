// Only published threads are readable. Drafts keep their ID when comments are turned off.
window.postComments=(()=>{
 const pending=new WeakMap()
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
  const form=element('form'),label=element('label','익명 댓글'),input=element('textarea')
  input.rows=2;input.required=true;input.maxLength=300;input.autocomplete='off'
  label.append(input)
  const actions=element('div'),chars=element('span','0 / 300'),send=element('button','등록하기')
  const status=element('output'),rows=element('div',null,'commentList')
  const more=action('댓글 더 보기',()=>load(true))
  const retry=action('다시 시도',()=>load())
  retry.hidden=more.hidden=true
  status.setAttribute('role','status')
  actions.append(element('small','공개되는 글이에요. 개인정보와 링크는 적지 말아 주세요.'),chars,send)
  form.append(label,actions)
  panel.append(summary,form,status,retry,rows,more)
  // Keep the comic reader's last-page visibility on a stable wrapper.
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
   box.append(element('strong',row.name),time)
   if(editing)box.append(action('삭제',async()=>{
    if(busy||!confirmDelete('댓글'))return
    lock(true)
    try{
     await rpc('delete_comment',{p_id:row.id})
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
    const data=await rpc('read_comments',{p_before:append?before:null,p_count_only:onlyCount})
    if(request!==revision)return
    if(!data){
     const message=draft?'하단 에딧 → 게시하기를 누르면 댓글이 열려요. 다른 초안도 함께 게시돼요.':'댓글이 닫혔어요.'
     slot.replaceChildren(element('small',message))
     return
    }
    if(panel.parentNode!==slot)slot.replaceChildren(panel)
    pending.delete(slot)
    count.textContent=data.total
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
   const p_text=input.value.trim()
   if(!p_text||/https?:\/\/|www\./i.test(p_text)){
    status.textContent='링크 없이 1~300자로 작성해 주세요.';input.focus();return
   }
   lock(true)
   try{
    await rpc('add_comment',{p_text})
    input.value='';input.oninput()
    await load()
   }catch(err){
    if(err.status===403){await load();return}
    status.textContent=err.status===429?'같은 댓글이 있거나 글이 너무 많아요. 잠시 후 다시 시도해 주세요.':'등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
   }finally{lock(false)}
  }
  panel.ontoggle=()=>{if(panel.open&&!loaded&&!busy&&form.parentNode)load()}
  load(false,true)
  return slot
 }
 return {setting,mount,published}
})()
