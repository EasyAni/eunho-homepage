;(()=>{
let entries=[]
if(!backend)try{entries=JSON.parse(localStorage.getItem('guest-v1')||'[]')}catch{}
const API='/rest/v1/guestbook',PAGE=20
const keys=window.entryKeys('guest')
let page=0,total=entries.length,latestRow=entries[0],generation=0
async function load(n=0,limit=PAGE){
 const request=++generation
 const rows=await backend.call(API+'?select=*&order=id.desc&limit='+limit+'&offset='+n*PAGE,{headers:{Prefer:'count=exact'}})
 if(request!==generation)return false
 total=rows.total??rows.length
 if(n&&!rows.length)return load(Math.max(0,Math.ceil(total/PAGE)-1))
 page=n;entries=rows
 if(!page){latestRow=rows[0];latest()}
 return true
}
function row(data){
 const el=document.createElement('div');el.className='guestRow'
 el.innerHTML='<strong></strong><p></p><time></time>'
 if(data.created_at)el.children[2].dateTime=data.created_at
 el.children[0].textContent=data.name;el.children[1].textContent=data.text;el.children[2].textContent=data.created_at?new Date(data.created_at).toLocaleString('ko-KR'):data.date
 if(data.drawing?.startsWith('iVBORw0KGgoAAAANSUhEUgAAAZAAAAGQ')){
  const image=element('img');image.src='data:image/png;base64,'+data.drawing;image.alt='방명록 그림';image.loading='lazy'
  const preview=action('',()=>{
   const box=element('dialog',null,'guestPicture')
   const full=image.cloneNode();full.loading='eager'
   box.append(action('×',()=>box.close()),full)
   box.onclick=e=>{if(e.target===box)box.close()}
   box.onclose=()=>box.remove()
   document.body.append(box);box.showModal()
  })
  preview.className='guestThumb';preview.append(image);el.prepend(preview)
  if(data.text==='✎')el.querySelector('p').hidden=true
 }
 if(backend&&(editing||keys.readKey(data.id))){
  const del=document.createElement('button')
  del.className='removeGuest';del.textContent='삭제'
  del.onclick=async()=>{
   if(del.disabled||!confirmDelete(data.name+' 님의 방명록'))return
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
    el.remove()
    if(await load(data===latestRow?0:page)){
     for(const list of document.querySelectorAll('.page-guest,article:has(#guestNew)'))fill(list)
    }
   }
   catch(e){console.warn(e);alert('삭제하지 못했습니다. 다시 시도해 주세요.')}
   finally{del.disabled=false}
  }
  el.append(del)
 }
 return el
}
function latest(){$('#latest').replaceChildren(latestRow?row(latestRow):'첫 인사를 남겨주세요.')}
latest()
let activeList
function deletionHint(el){
 if(backend&&el&&!el.querySelector('.deletionHint'))el.append(element('br'),element('span','작성한 브라우저에서 삭제 가능합니다.','deletionHint'))
}
function fill(list){
 deletionHint(list.querySelector('.guestHint,#guestNew+p'))
 if((backend&&entries.length<Math.min(total,PAGE))||(activeList!==list&&(page||window.adminActivity))){activeList=list;go(0);return}
 activeList=list
 function paint(){
  list.querySelectorAll('.guestRow,.pagination,.emptyGuest').forEach(el=>el.remove())
  const rows=backend?entries:entries.slice(page*PAGE,(page+1)*PAGE)
  if(!rows.length)list.append(element('p','첫 인사를 남겨주세요.','emptyGuest'))
  list.append(...rows.map(row))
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
   frame=element('iframe',null,'guestPad')
   frame.title='방명록 그리기';frame.src='drawing.html?v=1'
   frame.addEventListener('drawDone',e=>{
    if(e.detail)attach(e.detail)
    frame.hidden=true;draw.focus()
   })
   $('article').append(frame)
  }
  frame.hidden=false;modal.scrollTop=0;frame.focus()
 }
 form.nick.value='Guest'+Math.floor(1000+Math.random()*9000)
 form.nick.onfocus=()=>{if(/^Guest\d{4}$/.test(form.nick.value))form.nick.select()}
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
   if(!persistent)$('#guestNew').after(element('small','브라우저 저장 공간을 쓸 수 없어 이 탭을 닫거나 새로고침하면 직접 삭제할 수 없어요.'))
  }catch(e){console.warn(e);form.querySelector('output').textContent=e.status===429?'댓글이 너무 많이 올라왔어요. 나중에 다시 남겨 주세요.':'등록하지 못했어요. 잠시 후 다시 시도해 주세요.';submit.disabled=false}
 }
}
$('#writeGuest').onclick=write;$('#listGuest').onclick=list
})()
