// Journal 글: 방문자는 읽기, 편집 모드의 관리자는 쓰기·수정·삭제
window.journal=(()=>{
const API='/rest/v1/posts'
let posts=backend?.posts||[]
function entry(post){
 const b=document.createElement('button')
 b.className='entry post'
 b.innerHTML='<span></span><time></time>'
 b.firstChild.textContent=post.title
 b.lastChild.textContent=new Date(post.created_at).toLocaleDateString('ko-KR')
 b.onclick=()=>open(post)
 return b
}
function home(){
 document.querySelector('#note .post')?.remove()
 if(posts.length)$('#note .welcome').after(entry(posts[0]))
}
async function reload(){
 posts=await backend.call(API+'?select=*&order=id.desc&limit=100')
 home();modal.close()
 window.dispatchEvent(new Event('hashchange'))
}
function open(post){
 panel('<div class="post"><h3></h3><time></time><p></p></div>')
 const [title,time,body]=$('article .post').children
 title.textContent=post.title;body.textContent=post.body
 time.textContent=new Date(post.created_at).toLocaleDateString('ko-KR')
 if(!editing)return
 const tools=document.createElement('div')
 tools.innerHTML='<button>수정</button>　<button>삭제</button> <output role="alert"></output>'
 $('article').append(tools)
 const [edit,remove]=tools.querySelectorAll('button')
 edit.onclick=()=>write(post)
 remove.onclick=async()=>{
  if(!confirm('이 글을 삭제할까요?'))return
  try{await backend.call(API+'?id=eq.'+post.id,{method:'DELETE'});await reload()}
  catch(e){console.warn(e);tools.querySelector('output').textContent='삭제하지 못했습니다. 다시 시도해 주세요.'}
 }
}
function write(post){
 panel('<h3>Journal</h3><form id="guestForm"><label>제목<input name="heading" required maxlength="100"></label><label>본문<textarea name="body" required maxlength="20000" rows="12"></textarea></label><small>저장하면 바로 공개됩니다.</small><button>저장</button><output role="alert"></output></form>')
 const form=$('#guestForm'),button=form.querySelector('button')
 form.heading.value=post?.title||'';form.body.value=post?.body||''
 form.onsubmit=async e=>{
  e.preventDefault();button.disabled=true
  try{
   await backend.call(API+(post?'?id=eq.'+post.id:''),{method:post?'PATCH':'POST',body:{title:form.heading.value.trim(),body:form.body.value.trim()}})
   await reload()
  }catch(e){console.warn(e);form.querySelector('output').textContent='저장하지 못했습니다. 다시 시도해 주세요.';button.disabled=false}
 }
}
home()
return list=>{
 if(backend&&editing){const b=document.createElement('button');b.textContent='＋ 글쓰기';b.onclick=()=>write();list.append(b)}
 list.append(...posts.map(entry))
}
})()
