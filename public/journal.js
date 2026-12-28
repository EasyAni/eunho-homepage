// Journal 글: 방문자는 읽기, 편집 모드의 관리자는 쓰기·수정·삭제
window.journal=(()=>{
const API='/rest/v1/posts'
const PHOTOS=backend?.fileUrl('journal/')
const TAGS=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','H4','UL','OL','LI','BLOCKQUOTE','A','IMG','VIDEO'])
let posts=backend?.posts||[]
const sampleKey='journal-intro'
let intro=JSON.parse(draft.getItem(sampleKey)??'{"id":"intro","title":"EasyAni 작업실 구경하기","body":"<p>그림과 애니메이션을 만드는 도구 EasyAni를 소개합니다.</p>"}')
const visible=()=>intro?[...posts,intro]:posts
const SIZE=10
let current=0,filter='',serial=0
// A non-rendered prefix preserves existing HTML posts without a database migration.
const hex=tag=>Array.from(new TextEncoder().encode(tag),b=>b.toString(16).padStart(2,'0')).join('')
const unhex=h=>new TextDecoder().decode(Uint8Array.from(h.match(/../g)||[],v=>parseInt(v,16)))
function meta(post){
 const m=post?.body?.match(/^<!--journal:(-?\d+):((?:t[a-f0-9]+:)*)-->/)
 return m?{cover:+m[1],tags:m[2].split(':').filter(Boolean).map(t=>unhex(t.slice(1)))}:{cover:0,tags:post&&post===intro?['DEVLOG']:[]}
}
const known=new Set(['작업기','다이어리','콘텐츠'])
function remember(rows){
 if(editing)for(const p of rows)for(const t of meta(p).tags)known.add(t)
}
remember(visible())
if(editing)try{for(const t of JSON.parse(localStorage.getItem('journal-tags')||'[]'))known.add(t)}catch{}
function tagLine(post,clickable){
 const tags=element('div',null,'postTags')
 for(const tag of meta(post).tags)tags.append(clickable?action(tag,()=>goList(0,tag)):element('span',tag))
 return tags
}
function saveIntro(value){
 draft.setItem(sampleKey,JSON.stringify(value))
 intro=value
 home();modal.close()
 refreshRoute(!value)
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
   if(tag==='IMG'||tag==='VIDEO'){
    const src=n.getAttribute('src')||''
    if(!src.startsWith(PHOTOS)&&!photos.has(src))continue
    el.src=src
    if(tag==='VIDEO'){el.controls=true;el.playsInline=true;el.preload='metadata'}
    else el.alt='첨부 사진'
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
// 어느 글에서도 쓰지 않게 된 사진을 지운다
async function sweep(body){
 const unused=[...clean(body).querySelectorAll('img,video')].map(i=>i.getAttribute('src')).filter(src=>!visible().some(p=>p.body.includes(src)))
 for(const src of [...unused]){
  const refs=await backend.call(API+'?select=id&limit=1&body=like.*'+encodeURIComponent(src)+'*')
  if(refs.length)unused.splice(unused.indexOf(src),1)
 }
 if(unused.length)await backend.call('/storage/v1/object/media',{method:'DELETE',body:{prefixes:unused.map(src=>'journal/'+src.slice(PHOTOS.length))}}).catch(console.warn)
}
function dateLabel(el,post){
 if(post===intro){el.textContent=meta(post).tags.join(' · ');return}
 el.dateTime=post.created_at
 el.textContent=new Date(post.created_at).toLocaleDateString('ko-KR')
}
function entry(post){
 const b=document.createElement('button')
 b.className='entry post'
 authorText.bind(b,post)
 b.innerHTML='<span></span><time></time>'
 b.firstChild.textContent=post.title
 if(post!==intro&&meta(post).tags.length)b.prepend(tagLine(post,false))
 dateLabel(b.lastChild,post)
 b.onclick=()=>open(post)
 return b
}
function home(){
 document.querySelectorAll('#note .post').forEach(el=>el.remove())
 $('#note .welcome').after(...visible().slice(0,4).map(entry))
}
async function reload(deleted=false){
 posts=await fetchRows(0,'')
 remember(posts)
 try{localStorage.setItem('journal-tags',JSON.stringify([...known]))}catch{}
 home();modal.close()
 refreshRoute(deleted)
}
function listHash(n,tag){
 const q=new URLSearchParams()
 if(n)q.set('page',n+1)
 if(tag)q.set('tag',tag)
 return '#note'+(q.size?'?'+q:'')
}
function goList(n,tag){location.hash=listHash(n,tag)}
function refreshRoute(deleted){
 if(deleted&&location.hash.startsWith('#note/'))history.replaceState(null,'',listHash(current,filter))
 window.dispatchEvent(new Event('hashchange'))
}
function open(post){
 const suffix=location.hash.startsWith('#note')?listHash(current,filter).slice(5):''
 location.hash='#note/'+post.id+suffix
}
async function detail(list,id){
 const ticket=++serial
 const back=$('#archive .back')
 back.href=listHash(current,filter);back.textContent='← Journal'
 $('#archive h1').hidden=true
 list.textContent='…'
 let post=visible().find(p=>String(p.id)===id)
 try{
  if(!post&&backend&&/^\d+$/.test(id))post=(await backend.call(API+'?id=eq.'+id+'&limit=1'))[0]
 }catch{
  if(list.isConnected&&ticket===serial)list.textContent='글을 불러오지 못했어요.'
  return
 }
 if(!list.isConnected||ticket!==serial)return
 if(!post){list.textContent='글을 찾을 수 없어요.';return}
 const page=element('section',null,'post journalDetail')
 const title=element('h1'),time=element('time'),body=element('div',null,'body')
 page.append(title,time,body)
 authorText.bind(page,post)
 list.replaceChildren(page)
 title.textContent=post.title;body.replaceChildren(...clean(post.body).childNodes)
 dateLabel(time,post)
 if(post!==intro)time.before(tagLine(post,true))
 if(post===intro){
  const link=document.createElement('a')
  link.href='#tool';link.textContent='EasyAni →'
  body.append(link)
 }
 if(editing)controls(post,page)
 const bottom=element('section',null,'journalBelow'),heading=element('h2','목록'),rows=element('div')
 heading.append(element('i'));bottom.append(heading,rows);list.append(bottom)
 return loadPage(current,filter,true,rows,id)
}
function controls(post,parent){
 const tools=document.createElement('div')
 tools.className='manage'
 tools.innerHTML='<button>수정</button><button>삭제</button> <output role="alert"></output>'
 parent.append(tools)
 const [edit,remove]=tools.querySelectorAll('button')
 edit.onclick=()=>write(post)
 remove.onclick=async()=>{
  if(!confirmDelete(post.title))return
  if(post===intro){drafts.delete(post.id);saveIntro(null);return}
  try{const rows=await backend.call(API+'?id=eq.'+post.id,{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows?.length)throw Error('삭제 실패');drafts.delete(post.id);await reload(true);await sweep(post.body).catch(console.warn)}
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
<div class="tagInputs"><label>태그 1<input list="tagChoices" maxlength="18" placeholder="선택 또는 직접 입력"></label><label>태그 2<input list="tagChoices" maxlength="18"></label><datalist id="tagChoices"></datalist></div>
<div class="toolbar" role="toolbar" aria-label="글 서식"><button type="button" data-cmd="bold" aria-label="굵게"><b>B</b></button><button type="button" data-cmd="italic" aria-label="기울임"><em>I</em></button><button type="button" data-cmd="underline" aria-label="밑줄"><u>U</u></button><button type="button" data-block="h4">소제목</button><button type="button" data-block="blockquote">인용</button><button type="button" data-cmd="insertUnorderedList">목록</button><button type="button" data-link>링크</button><button type="button" data-photo>사진·영상</button><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4" multiple hidden></div>
<div class="post body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문"></div>
<div class="chooseCover"></div><small>사진·GIF·MP4는 자동 압축됩니다. 첨부당 최대 20MB까지 저장할 수 있어요. 저장하면 바로 공개됩니다.</small><button>저장</button><button type="button" data-cancel>취소</button><output role="alert"></output>`
 const area=form.querySelector('.body'),file=form.querySelector('[type=file]'),status=form.querySelector('output'),save=form.querySelector('button:not([type])')
 if(post&&post===intro)form.querySelector('small').textContent='예시 글은 하단 에딧에서 게시하면 반영됩니다.'
 form.querySelector('small').append(' 원문을 먼저 저장하고 이 탭에서 자동 번역을 이어갑니다.')
 form.heading.value=post?.title||''
 if(post)area.replaceChildren(...clean(post.body).childNodes)
 const initial=meta(post)
 const inputs=[...form.querySelectorAll('.tagInputs input')]
 inputs.forEach((input,i)=>input.value=initial.tags[i]||'')
 for(const tag of known)form.querySelector('datalist').append(new Option(tag,tag))
 const covers=form.querySelector('.chooseCover')
 const imagesInPost=()=>[...area.querySelectorAll('img')].filter(img=>photos.has(img.src)||img.src.startsWith(PHOTOS))
 let selected=initial.cover<0?null:imagesInPost()[initial.cover]
 function choose(){
  const pics=imagesInPost()
  if(selected!==null&&!pics.includes(selected))selected=pics[0]
  covers.replaceChildren()
  covers.hidden=!pics.length
  if(!pics.length)return
  covers.append(element('small','대표 이미지'))
  for(const pic of [...pics,null]){
   const b=action(pic?'':'표시 안 함',()=>{selected=pic;form.dataset.dirty=true;choose()})
   b.setAttribute('aria-pressed',pic===selected)
   if(pic)b.append(pic.cloneNode(false))
   covers.append(b)
  }
 }
 new MutationObserver(choose).observe(area,{childList:true,subtree:true})
 choose()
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
  if(save.disabled||!files.length)return
  save.disabled=file.disabled=true
  const results=[]
  try{
   for(const f of files){
    try{
     let summary=''
     const blob=await prepareMedia(f,text=>{summary=status.textContent=text})
     if(!form.isConnected||!modal.open)return
     const src=URL.createObjectURL(blob)
     photos.set(src,blob)
     const media=blob.type==='video/mp4'?'<video controls playsinline preload="metadata" src="'+src+'"></video>':'<img src="'+src+'" alt="첨부 사진">'
     run('insertHTML',media+'<p><br></p>')
     results.push(summary)
    }catch(e){results.push(e.message)}
   }
  }finally{save.disabled=file.disabled=false;status.textContent=results.join(' · ')}
 }
 const images=data=>[...data.files].filter(f=>f.type.startsWith('image/')||f.type==='video/mp4')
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
  if(!area.textContent.trim()&&!area.querySelector('img,video')){status.textContent='본문을 써 주세요.';area.focus();return}
  if(save.disabled)return
  save.disabled=true;status.textContent='저장하는 중…';area.contentEditable=false
  form.inert=true
  try{
   const title=form.heading.value.trim()
   const walker=document.createTreeWalker(clean(area.innerHTML),NodeFilter.SHOW_TEXT)
   const texts=[title,...inputs.map(el=>el.value.trim().replace(/^#+/,''))]
   while(walker.nextNode())texts.push(walker.currentNode.data)
   const previous=authorText.unpack(post?.body)
   const translation=authorText.prepare(texts,previous).catch(()=>null)
   for(const img of area.querySelectorAll('img,video')){
    const src=img.getAttribute('src'),blob=photos.get(src)
    if(!blob)continue
    const name=crypto.randomUUID()+'.'+blob.type.split('/')[1]
    await backend.call('/storage/v1/object/media/journal/'+name,{method:'POST',body:blob})
    for(const same of area.querySelectorAll('img,video'))if(same.getAttribute('src')===src)same.src=PHOTOS+name
   }
   const tags=[...new Set(inputs.map(el=>el.value.trim().replace(/^#+/,'')).filter(Boolean))]
   const cover=selected===null?-1:Math.max(0,imagesInPost().indexOf(selected))
   const prefix=!tags.length&&!cover&&post!==intro?'':'<!--journal:'+cover+':'+tags.map(t=>'t'+hex(t)+':').join('')+'-->'
   let body=prefix+clean(area.innerHTML).innerHTML
   if(body.length>20000){status.textContent='글이 너무 깁니다. 둘로 나눠 주세요.';return}
   const original=body
   const marker='<!--revision:'+crypto.randomUUID()+'-->'
   if(body.length+marker.length<=20000)body+=marker
   const reusable=Object.fromEntries(texts.map(t=>t.trim()).filter(t=>Object.hasOwn(previous,t)).map(t=>[t,previous[t]]))
   const cached=authorText.pack(body,reusable)
   if(cached.length<=20000)body=cached
   if(post&&post===intro){
    saveIntro({...post,title,body})
    translation.then(result=>{
     if(!result||intro?.body!==body||intro.title!==title)return
     const next=authorText.pack(original,result.data)
     if(next.length<=20000){
      draft.setItem(sampleKey,JSON.stringify({...intro,body:next}))
      intro.body=next
     }
    }).catch(console.warn)
    drafts.delete(post.id);return
   }
   const [saved]=await backend.call(API+(post?'?id=eq.'+post.id:''),{method:post?'PATCH':'POST',headers:{Prefer:'return=representation'},body:{title,body}})
   if(!saved)throw Error('저장할 글을 찾지 못했습니다.')
   if(body.includes(marker))finishTranslation(saved,original,marker,translation).catch(console.warn)
   drafts.delete(post?.id)
   modal.close()
   try{await reload()}catch{alert('저장은 완료됐지만 목록을 다시 불러오지 못했습니다. 새로고침해 주세요.')}
   if(post)await sweep(post.body).catch(console.warn)
  }catch(e){console.warn(e);status.textContent='저장하지 못했습니다. 다시 시도해 주세요.'}
  finally{form.inert=false;save.disabled=false;area.contentEditable=true}
 }
 return form
}
async function finishTranslation(saved,original,marker,translation){
 const result=await translation
 if(!result)return
 const body=authorText.pack(original,result.data)
 if(body.length>20000)return
 // Only update the exact revision that requested this translation.
 const path=API+'?id=eq.'+saved.id+'&body=like.*'+encodeURIComponent(marker)+'*'
 const rows=await backend.call(path,{method:'PATCH',headers:{Prefer:'return=representation'},body:{body}})
 if(!rows.length)return
 const item=posts.find(p=>p.id===saved.id&&p.body===saved.body)
 if(item)item.body=body
 if(!modal.open&&document.documentElement.lang!=='ko'){
  home()
  if(location.hash.split('?')[0]==='#note/'+saved.id)refreshRoute(false)
 }
}
function fetchRows(n,tag){
 return backend.call(API+'?select=*&order=id.desc&limit='+SIZE+'&offset='+n*SIZE+(tag?'&body=like.*:t'+hex(tag)+':*':''),{headers:{Prefer:'count=exact'}})
}
async function loadPage(n,tag,first=false,list=$('.page-note'),active=''){
 if(!list)return
 const ticket=++serial
 try{
  const rows=(!backend||(!n&&!tag))?posts:await fetchRows(n,tag)
  if(ticket!==serial||!list.isConnected)return
  const count=rows.total??rows.length,extra=intro&&(!tag||meta(intro).tags.includes(tag))
  const total=count+(extra?1:0)
  if(n&&n*SIZE>=total){
   const last=Math.max(0,Math.ceil(total/SIZE)-1)
   if(!active)history.replaceState(null,'',listHash(last,tag))
   return loadPage(last,tag,first,list,active)
  }
  remember(rows)
  current=n;filter=tag
  list.replaceChildren()
  if(backend&&editing)list.append(action('＋ 글쓰기',()=>write()))
  if(filter)list.append(action(filter+' ×',()=>goList(0,'')))
  const batch=[...rows]
  if(extra&&count>=n*SIZE&&count<(n+1)*SIZE)batch.push(intro)
  for(const post of batch){
   const card=element('div',null,'journalRow post'),content=element('div',null,'journalText')
   if(String(post.id)===active)card.setAttribute('aria-current','page')
   authorText.bind(card,post)
   const img=clean(post.body).querySelectorAll('img')[meta(post).cover]
   if(img){
    const thumb=action('',()=>open(post));thumb.className='journalThumb';img.loading='lazy';thumb.append(img);card.append(thumb)
   }
   const title=action(post.title,()=>open(post));title.className='postTitle'
   content.append(tagLine(post,true),title);card.append(content)
   if(post!==intro){const date=element('time');dateLabel(date,post);card.append(date)}
   list.append(card)
   if(backend&&editing)controls(post,card)
  }
  pager(list,total,SIZE,current,i=>goList(i,filter))
  if(!first)list.scrollIntoView({block:'start'})
 }catch(e){console.warn(e);alert('목록을 불러오지 못했어요.')}
}
home()
return list=>{
 const [path,query]=location.hash.split('?'),params=new URLSearchParams(query)
 current=Math.min(100000,Math.max(0,(parseInt(params.get('page'),10)||1)-1))
 filter=(params.get('tag')||'').slice(0,18)
 const id=path.split('/')[1]
 return id?detail(list,id):loadPage(current,filter,true)
}
})()
