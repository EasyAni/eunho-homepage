// Journal 글: 방문자는 읽기, 편집 모드의 관리자는 쓰기·수정·삭제
window.journal=(()=>{
const API='/rest/v1/posts'
const PHOTOS=backend?.fileUrl('journal/')
const TAGS=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','H4','UL','OL','LI','BLOCKQUOTE','A','IMG'])
let posts=backend?.posts||[]
const sampleKey='journal-intro'
let intro=JSON.parse(draft.getItem(sampleKey)??'{"id":"intro","title":"EasyAni 작업실 구경하기","body":"<p>그림과 애니메이션을 만드는 도구 EasyAni를 소개합니다.</p>"}')
const visible=()=>intro?[...posts,intro]:posts
function saveIntro(value){
 draft.setItem(sampleKey,JSON.stringify(value))
 intro=value
 home();modal.close()
 window.dispatchEvent(new Event('hashchange'))
}
const photos=new Map(),drafts=new Map()
// 허용한 태그와 주소만 새로 만들어 담는다. 붙여넣기, 저장, 표시가 모두 이 함수를 거친다
function clean(html){
 const copy=(from,to)=>{
  for(const n of from.childNodes){
   if(n.nodeType===3){to.append(n.data);continue}
   if(n.nodeType!==1||/^(script|style|title|template|svg|math|iframe|noscript)$/i.test(n.tagName))continue
   const tag=/^H[1-6]$/.test(n.tagName)?'H4':n.tagName
   if(!TAGS.has(tag)){copy(n,to);continue}
   const el=document.createElement(tag)
   if(tag==='IMG'){
    const src=n.getAttribute('src')||''
    if(!src.startsWith(PHOTOS)&&!photos.has(src))continue
    el.src=src;el.alt='첨부 사진'
   }
   if(tag==='A'){
    const href=n.getAttribute('href')||''
    if(!/^(https?:|mailto:)/i.test(href)){copy(n,to);continue}
    el.href=href;el.target='_blank';el.rel='noopener'
   }
   copy(n,el);to.append(el)
  }
 }
 const box=document.createElement('div')
 copy(new DOMParser().parseFromString(html,'text/html').body,box)
 return box
}
async function shrink(file){
 if(file.type==='image/gif')return file
 const img=await createImageBitmap(file),scale=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement('canvas')
 c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale))
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close()
 return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('encode')),'image/webp',.85))
}
// 어느 글에서도 쓰지 않게 된 사진을 지운다
async function sweep(body){
 const unused=[...clean(body).querySelectorAll('img')].map(i=>i.getAttribute('src')).filter(src=>!visible().some(p=>p.body.includes(src)))
 if(unused.length)await backend.call('/storage/v1/object/media',{method:'DELETE',body:{prefixes:unused.map(src=>'journal/'+src.slice(PHOTOS.length))}}).catch(console.warn)
}
function dateLabel(el,post){
 if(post===intro){el.textContent='DEVLOG';return}
 el.dateTime=post.created_at
 el.textContent=new Date(post.created_at).toLocaleDateString('ko-KR')
}
function entry(post){
 const b=document.createElement('button')
 b.className='entry post'
 b.innerHTML='<span></span><time></time>'
 b.firstChild.textContent=post.title
 dateLabel(b.lastChild,post)
 b.onclick=()=>open(post)
 return b
}
function home(){
 document.querySelectorAll('#note .post').forEach(el=>el.remove())
 $('#note .welcome').after(...visible().slice(0,3).map(entry))
}
async function reload(){
 posts=await backend.call(API+'?select=*&order=id.desc&limit=100')
 home();modal.close()
 window.dispatchEvent(new Event('hashchange'))
}
function open(post){
 panel('<div class="post"><h3></h3><time></time><div class="body"></div></div>')
 const [title,time,body]=$('article .post').children
 title.textContent=post.title;body.replaceChildren(...clean(post.body).childNodes)
 dateLabel(time,post)
 if(post===intro){
  const link=document.createElement('a')
  link.href='#tool';link.textContent='EasyAni →'
  body.append(link)
 }
 if(!editing)return
 controls(post,$('article'))
}
function controls(post,parent){
 const tools=document.createElement('div')
 tools.className='manage'
 tools.innerHTML='<button>수정</button>　<button>삭제</button> <output role="alert"></output>'
 parent.append(tools)
 const [edit,remove]=tools.querySelectorAll('button')
 edit.onclick=()=>write(post)
 remove.onclick=async()=>{
  if(!confirm(post===intro?'예시 글을 삭제할까요? 하단 에딧에서 게시하면 반영됩니다.':'이 글을 삭제할까요?'))return
  if(post===intro){drafts.delete(post.id);saveIntro(null);return}
  try{const rows=await backend.call(API+'?id=eq.'+post.id,{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows?.length)throw Error('삭제 실패');drafts.delete(post.id);await reload();await sweep(post.body)}
  catch(e){console.warn(e);tools.querySelector('output').textContent='삭제하지 못했습니다. 다시 시도해 주세요.'}
 }
}
function write(post){
 const id=post?.id
 if(!drafts.has(id))drafts.set(id,editor(post))
 panel('<h3>Journal</h3>')
 $('article').append(drafts.get(id))
}
const dirty=form=>form.dataset.dirty==='true'
window.addEventListener('beforeunload',e=>{if([...drafts.values()].some(dirty))e.preventDefault()})
function editor(post){
 const form=document.createElement('form')
 form.id='guestForm'
 form.innerHTML=`<label>제목<input name="heading" required maxlength="100"></label>
<div class="toolbar" role="toolbar" aria-label="글 서식"><button type="button" data-cmd="bold" aria-label="굵게"><b>B</b></button><button type="button" data-cmd="italic" aria-label="기울임"><em>I</em></button><button type="button" data-cmd="underline" aria-label="밑줄"><u>U</u></button><button type="button" data-block="h4">소제목</button><button type="button" data-block="blockquote">인용</button><button type="button" data-cmd="insertUnorderedList">목록</button><button type="button" data-link>링크</button><button type="button" data-photo>사진</button><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden></div>
<div class="post body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문"></div>
<small>사진은 붙여넣거나 끌어다 놓아도 됩니다. 저장하면 바로 공개됩니다.</small><button>저장</button><button type="button" data-cancel>취소</button><output role="alert"></output>`
 const area=form.querySelector('.body'),file=form.querySelector('[type=file]'),status=form.querySelector('output'),save=form.querySelector('button:not([type])')
 if(post&&post===intro)form.querySelector('small').textContent='예시 글은 하단 에딧에서 게시하면 반영됩니다.'
 form.heading.value=post?.title||''
 if(post)area.replaceChildren(...clean(post.body).childNodes)
 form.oninput=()=>form.dataset.dirty=true
 const run=(command,value)=>{
  area.focus()
  const selection=getSelection()
  if(!area.contains(selection.anchorNode)){selection.selectAllChildren(area);selection.collapseToEnd()}
  document.execCommand('defaultParagraphSeparator',false,'p')
  document.execCommand(command,false,value)
 }
 area.onfocus=()=>document.execCommand('defaultParagraphSeparator',false,'p')
 async function add(files){
  status.textContent=''
  for(const f of files)try{
   const blob=await shrink(f)
   if(blob.size>20971520)throw new Error('too large')
   const src=URL.createObjectURL(blob)
   photos.set(src,blob);run('insertHTML','<img src="'+src+'" alt="첨부 사진"><p><br></p>')
  }catch(e){console.warn(e);status.textContent='넣지 못한 사진이 있습니다. 20MB 이하의 JPG, PNG, WebP, GIF인지 확인해 주세요.'}
 }
 const images=data=>[...data.files].filter(f=>f.type.startsWith('image/'))
 const toolbar=form.querySelector('.toolbar')
 toolbar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()}
 toolbar.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.cmd)run(b.dataset.cmd)
  else if(b.dataset.block)run('formatBlock',document.queryCommandValue('formatBlock')===b.dataset.block?'p':b.dataset.block)
  else if('photo' in b.dataset)file.click()
  else{
   let href=prompt('링크 주소','https://')?.trim()
   if(!href||href==='https://')return
   if(!/^(https?:|mailto:)/i.test(href))href='https://'+href
   if(area.contains(getSelection().anchorNode)&&!getSelection().isCollapsed)run('createLink',href)
   else{const a=document.createElement('a');a.href=href;a.textContent=href;run('insertHTML',a.outerHTML)}
  }
 }
 file.onchange=()=>{const files=[...file.files];file.value='';add(files)}
 area.onpaste=e=>{
  e.preventDefault()
  const html=e.clipboardData.getData('text/html'),files=images(e.clipboardData),text=e.clipboardData.getData('text/plain')
  if(files.length&&!text)add(files)
  else if(html)run('insertHTML',clean(html).innerHTML)
  else run('insertText',text)
 }
 area.ondrop=e=>{const files=images(e.dataTransfer);if(files.length){e.preventDefault();add(files)}}
 form.querySelector('[data-cancel]').onclick=()=>{
  if(dirty(form)&&!confirm('작성 중인 내용을 버릴까요?'))return
  drafts.delete(post?.id);modal.close()
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!area.textContent.trim()&&!area.querySelector('img')){status.textContent='본문을 써 주세요.';area.focus();return}
  save.disabled=true;status.textContent='저장하는 중…';area.contentEditable=false
  try{
   for(const img of area.querySelectorAll('img')){
    const src=img.getAttribute('src'),blob=photos.get(src)
    if(!blob)continue
    const name=crypto.randomUUID()+'.'+blob.type.split('/')[1]
    await backend.call('/storage/v1/object/media/journal/'+name,{method:'POST',body:blob})
    for(const same of area.querySelectorAll('img'))if(same.getAttribute('src')===src)same.src=PHOTOS+name
   }
   const body=clean(area.innerHTML).innerHTML
   if(body.length>20000){status.textContent='글이 너무 깁니다. 둘로 나눠 주세요.';return}
   if(post&&post===intro){
    saveIntro({...post,title:form.heading.value.trim(),body})
    drafts.delete(post.id);return
   }
   await backend.call(API+(post?'?id=eq.'+post.id:''),{method:post?'PATCH':'POST',body:{title:form.heading.value.trim(),body}})
   drafts.delete(post?.id)
   await reload()
   if(post)await sweep(post.body)
  }catch(e){console.warn(e);status.textContent='저장하지 못했습니다. 다시 시도해 주세요.'}
  finally{save.disabled=false;area.contentEditable=true}
 }
 return form
}
home()
return list=>{
 if(backend&&editing){const b=document.createElement('button');b.textContent='＋ 글쓰기';b.onclick=()=>write();list.append(b)}
 for(const post of visible()){
  list.append(entry(post))
  if(backend&&editing)controls(post,list)
 }
}
})()
