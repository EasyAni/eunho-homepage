;(()=>{
const books=[['버터, 플라이',3,7],['타임 전자렌지',10,4]]
let book=0,pg=0
const file=n=>'assets/read-'+String(n).padStart(2,'0')+'.png'
function select(n){
 book=(n+books.length)%books.length
 const [name,first]=books[book]
 $('#read img').src=file(first);$('#read img').alt=name;$('#read strong').textContent=name
}
function display(n){
 const [name,first,total]=books[book]
 pg=Math.max(0,Math.min(total-1,n))
 panel('<div class="bookView"><div class="reader"><button id="leftBook" aria-label="이전 만화">←</button>'+name+'<button id="rightBook" aria-label="다음 만화">→</button></div><img alt="'+name+' '+(pg+1)+'쪽" src="'+file(first+pg)+'"><div class="reader"><button id="leftPage">‹</button>'+(pg+1)+' / '+total+'<button id="rightPage">›</button><button id="zoomPage" aria-label="확대" aria-pressed="false">＋</button></div></div>')
 modal.scrollTop=0
 $('#leftPage').disabled=pg===0;$('#rightPage').disabled=pg===total-1
 $('#leftPage').onclick=()=>display(pg-1);$('#rightPage').onclick=()=>display(pg+1)
 $('#leftBook').onclick=()=>{select(book-1);display(0)}
 $('#rightBook').onclick=()=>{select(book+1);display(0)}
 $('#zoomPage').onclick=e=>e.target.setAttribute('aria-pressed',$('.bookView').classList.toggle('zoom'))
 $('.bookView').onclick=e=>{
  if(e.target.closest('.reader'))return
  const r=$('.bookView').getBoundingClientRect(),next=pg+(e.clientX<r.left+r.width/2?-1:1)
  if(next>=0&&next<total)display(next)
 }
}
document.addEventListener('keydown',e=>{if(!$('.bookView'))return
 if(e.key==='ArrowRight'&&pg<books[book][2]-1)display(pg+1)
 if(e.key==='ArrowLeft'&&pg)display(pg-1)})
$('#prevBook').onclick=()=>select(book-1);$('#nextBook').onclick=()=>select(book+1)
$('#read').onclick=()=>display(0)
$('#comicList').onclick=()=>{
 panel('<h3>은호호하하</h3>'+books.map(([name,,len])=>'<button class="entry">'+name+'<b>'+len+'쪽 →</b></button>').join(''))
 document.querySelectorAll('article .entry').forEach((b,i)=>b.onclick=()=>{select(i);display(0)})
}
select(0)
let entries=[]
if(!backend)try{entries=JSON.parse(localStorage.getItem('guest-v1')||'[]')}catch{}
const API='/rest/v1/guestbook',PAGE=30
let more=false
async function load(){
 const last=entries.at(-1)
 const rows=await backend.call(API+'?select=*&order=id.desc&limit='+PAGE+(last?'&id=lt.'+last.id:''))
 const fresh=rows.filter(r=>!entries.some(e=>e.id===r.id))
 entries.push(...fresh);more=rows.length===PAGE
 return fresh
}
function row(data){
 const el=document.createElement('div');el.className='guestRow'
 el.innerHTML='<strong></strong><p></p><time></time>'
 el.children[0].textContent=data.name;el.children[1].textContent=data.text;el.children[2].textContent=data.created_at?new Date(data.created_at).toLocaleString('ko-KR'):data.date
 if(data.img){const img=new Image();img.src=data.img;img.alt='방명록 첨부';el.prepend(img)}
 if(backend&&editing){
  const del=document.createElement('button')
  del.textContent='삭제'
  del.onclick=async()=>{
   if(!confirm('이 방명록을 삭제할까요?'))return
   try{await backend.call(API+'?id=eq.'+data.id,{method:'DELETE'});entries=entries.filter(e=>e!==data);el.remove();latest()}
   catch(e){console.warn(e);alert('삭제하지 못했습니다. 다시 시도해 주세요.')}
  }
  el.append(del)
 }
 return el
}
function latest(){$('#latest').replaceChildren(entries.length?row(entries[0]):'첫 인사를 남겨주세요.')}
latest()
function fill(list){
 if(!entries.length)list.insertAdjacentHTML('beforeend','<p>첫 인사를 남겨주세요.</p>')
 list.append(...entries.map(row))
 if(!more)return
 const b=document.createElement('button')
 b.textContent='더 보기 ＋'
 b.onclick=async()=>{b.disabled=true;try{b.before(...(await load()).map(row));if(!more)b.remove()}catch(e){console.warn(e)}b.disabled=false}
 list.append(b)
}
window.fillGuestbook=fill
if(backend)load().then(()=>{latest();if(location.hash==='#guest'&&!modal.open)window.dispatchEvent(new Event('hashchange'))}).catch(e=>{console.warn(e);$('#latest').textContent='방명록을 불러오지 못했어요.'})
function list(){
 panel('<h3>Guestbook</h3><button id="guestNew">＋ 입력</button><p>'+(backend?'모든 방문자에게 공개된 방명록입니다.':'현재 브라우저에 저장된 방명록입니다.')+'</p>')
 fill($('article'));$('#guestNew').onclick=write;modal.scrollTop=0
}
function write(){
 panel('<h3>방명록 쓰기</h3><form id="guestForm"><label>닉네임<input name="nick" required maxlength="25"></label><label>메시지<textarea name="msg" required maxlength="400" rows="4"></textarea></label><label>사진 한 장 (선택)<input name="photo" type="file" accept="image/png,image/jpeg,image/webp"></label><small>'+(backend?'모든 방문자에게 공개됩니다.':'이 브라우저에만 저장됩니다.')+'</small><button>등록하기</button><output></output></form>')
 const form=$('#guestForm')
 form.nick.value='Guest'+Math.floor(1000+Math.random()*9000)
 form.onsubmit=async e=>{
  e.preventDefault()
  const data={name:form.nick.value.trim(),text:form.msg.value.trim(),date:new Date().toLocaleString('ko-KR')}
  if(!data.name||!data.text)return
  form.querySelector('button').disabled=true
  try{
   const f=form.photo.files[0]
   if(f){
    const img=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,300/Math.max(img.width,img.height))
    c.width=Math.max(1,img.width*scale);c.height=Math.max(1,img.height*scale)
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();data.img=c.toDataURL('image/webp',.85)
   }
   let saved=data
   if(backend)[saved]=await backend.call(API,{method:'POST',headers:{Prefer:'return=representation'},body:{name:data.name,text:data.text,img:data.img}})
   else localStorage.setItem('guest-v1',JSON.stringify([data,...entries]))
   entries.unshift(saved);latest();list()
  }catch(e){console.warn(e);form.querySelector('output').textContent=e.status||e.name==='TypeError'||e.name==='TimeoutError'?'등록하지 못했어요. 잠시 후 다시 시도해 주세요.':'사진 형식이나 저장 공간을 확인해 주세요.';form.querySelector('button').disabled=false}
 }
}
$('#writeGuest').onclick=write;$('#listGuest').onclick=list
})()
