// Journal 글: 방문자는 읽기, 편집 모드의 관리자는 쓰기·수정·삭제
window.journal=(()=>{
const API='/rest/v1/posts'
const PHOTOS=backend?.fileUrl('journal/')
const TAGS=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','H4','UL','OL','LI','BLOCKQUOTE','A','IMG','VIDEO'])
let posts=backend?.posts||[]
const sampleKey='journal-intro'
let intro=JSON.parse(draft.getItem(sampleKey)??'{"id":"intro","title":"EasyAni 작업실 구경하기","body":"<p>그림과 애니메이션을 만드는 도구 EasyAni를 소개합니다.</p>"}')
const visible=()=>ordered('journal',intro?[...posts.filter(p=>p.id!=='intro'),intro]:posts.filter(p=>p.id!=='intro'),p=>String(p.id))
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
// Board keys are the original tag strings, so a rename keeps URLs and posts intact.
let boards=backend?.boards??['작업기','다이어리','콘텐츠'].map(key=>({key,name:key}))
const boardName=key=>boards.find(b=>b.key===key)?.name||key
function sidebar(){
 const bar=element('div',null,'boardBar')
 bar.setAttribute('role','navigation');bar.setAttribute('aria-label','Journal')
 const items=[{key:'',name:'All'},...boards.filter(b=>!b.hidden)]
 if(filter&&!items.some(b=>b.key===filter))items.push({key:filter,name:boardName(filter)})
 for(const {key,name} of items){
  const a=element('a',name)
  a.href=listHash(0,key)
  if(filter===key)a.setAttribute('aria-current','page')
  bar.append(a)
 }
 if(backend&&editing)bar.append(action('게시판 관리',()=>{
  panel('<h3>게시판 관리</h3>')
  $('article').append(boardManager(()=>modal.close()))
 }))
 return bar
}
function boardManager(done){
 const box=element('div',null,'boardManager'),rows=element('div'),status=element('output')
 const records=boards.map(b=>({...b}))
 const field=element('input')
 field.placeholder='새 게시판 이름';field.maxLength=18
 const normalize=s=>s.trim().replace(/^#+/,'').trim()
 const add=action('추가',()=>{
  const name=normalize(field.value)
  if(!name)return field.focus()
  const old=records.find(b=>b.key===name||b.name===name)
  if(old&&!old.hidden){status.textContent='이미 있는 게시판이에요.';return}
  if(old){old.hidden=false;old.name=name}
  else records.push({key:name,name})
  field.value='';status.textContent='';draw()
 })
 const line=element('div',null,'boardLine')
 line.append(field,add)
 function draw(){
  rows.replaceChildren()
  const shown=records.filter(b=>!b.hidden)
  function move(b,to){
   const dest=records.indexOf(shown[to])
   records.splice(records.indexOf(b),1);records.splice(dest,0,b);draw()
  }
  shown.forEach((b,i)=>{
   const row=element('div',null,'boardLine'),input=element('input')
   input.value=b.name;input.maxLength=18;input.setAttribute('aria-label','게시판 이름')
   input.oninput=()=>b.name=input.value
   const up=action('↑',()=>move(b,i-1)),down=action('↓',()=>move(b,i+1))
   up.disabled=!i;down.disabled=i===shown.length-1
   row.append(input,up,down,action('빼기',()=>{
    b.name=boards.find(old=>old.key===b.key)?.name||b.key
    b.hidden=true;draw()
   }))
   rows.append(row)
  })
 }
 box.onkeydown=e=>{
  if(e.key==='Enter'&&e.target.localName==='input'){
   e.preventDefault()
   if(e.target===field)add.click()
  }
 }
 const save=action('게시판 저장',async()=>{
  if(normalize(field.value)){add.click();if(normalize(field.value))return}
  const next=records.filter(b=>!b.hidden||boards.some(o=>o.key===b.key)).map(b=>({...b,name:normalize(b.name)}))
  if(next.some(b=>!b.name||b.name.toLowerCase()==='all'||next.some(o=>o!==b&&(o.key===b.name||o.name===b.name)))){
   status.textContent='All과 겹치지 않는 서로 다른 이름을 입력해 주세요.';return
  }
  box.inert=true
  const form=box.closest('form')
  if(form)form.inert=true
  try{
   await backend.saveBoards(next)
   const added=next.find(b=>!b.hidden&&!boards.some(o=>!o.hidden&&o.key===b.key))
   boards=next
   for(const draft of drafts.values())draft.updateBoards()
   done(added?.key)
   home()
   if($('.page-writing'))$('.journalLayout .boardBar')?.replaceWith(sidebar())
   if($('.page-note')){
    if(filter&&boards.some(b=>b.key===filter&&b.hidden))history.replaceState(null,'',location.hash.split('?')[0])
    journal($('.page-note'))
   }
  }catch(e){console.warn(e);status.textContent='저장하지 못했어요. 다른 창에서 게시했다면 새로고침해 주세요.'}
  finally{box.inert=false;if(form)form.inert=false}
 })
 box.append(rows,line,element('small','게시판 저장 시 바로 반영돼요. 목록에서 빼도 글은 All에 남아요.'),save,status)
 draw()
 return box
}
function tagLine(post,clickable){
 const tags=element('div',null,'postTags')
 for(const tag of meta(post).tags)tags.append(clickable?action(boardName(tag),()=>goList(0,tag)):element('span',boardName(tag)))
 return tags
}
function saveIntro(value){
 draft.setItem(sampleKey,JSON.stringify(value))
 intro=value
 home();modal.close()
 refreshRoute(!value)
}
const photos=new Map(),drafts=new Map()
function clearDraft(id){
 drafts.delete(id)
 const used=new Set()
 for(const form of drafts.values())for(const el of form.querySelectorAll('.body img,.body video'))used.add(el.src)
 for(const url of photos.keys())if(!used.has(url)){
  URL.revokeObjectURL(url);photos.delete(url)
 }
}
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
    else{
     el.alt='첨부 사진'
     if(n.dataset.tone)setTone(el,n.dataset.tone)
     if(/^(?:[5-9]|[1-9]\d|100)%$/.test(n.style.width))el.style.width=n.style.width
    }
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
 window.adminActivity?.bind(b.firstChild,'journal:'+post.id)
 if(post!==intro&&meta(post).tags.length)b.prepend(tagLine(post,false))
 dateLabel(b.lastChild,post)
 b.onclick=()=>open(post)
 return b
}
function home(){
 document.querySelectorAll('#note .post').forEach(el=>el.remove())
 $('#note .welcome').after(...visible().slice(0,4).map(entry))
}
window.refreshJournalHome=async()=>{
 if(!backend)return
 if(initialOrder)await initialOrder
 const previous=posts,rows=await fetchRows(0,'')
 if(posts!==previous)return
 posts=rows
 remember(rows)
 home()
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
 if(editing&&location.hash.split('?')[0].endsWith('/edit'))return showEditor(list,post)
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
 postComments.mount(page,'journal',post)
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
  if(post===intro){clearDraft(post.id);saveIntro(null);return}
  try{const rows=await backend.call(API+'?id=eq.'+post.id,{method:'DELETE',headers:{Prefer:'return=representation'}});if(!rows?.length)throw Error('삭제 실패');clearDraft(post.id);await reload(true);await sweep(post.body).catch(console.warn)}
  catch(e){console.warn(e);tools.querySelector('output').textContent='삭제하지 못했습니다. 다시 시도해 주세요.'}
 }
}
function write(post){
 location.hash='#note/'+(post?post.id+'/edit':'new')+listHash(current,filter).slice(5)
}
function showEditor(list,post){
 list.className='page-writing'
 $('#archive h1').hidden=false
 $('#archive h1').textContent=post?'Journal · 수정':'Journal · 글쓰기'
 const back=$('#archive .back')
 back.href=post?'#note/'+post.id+listHash(current,filter).slice(5):listHash(current,filter)
 back.textContent='← Journal'
 const id=post?.id
 if(!drafts.has(id))drafts.set(id,editor(post))
 else if(!post&&!dirty(drafts.get(id)))drafts.get(id).updateBoards(filter)
 list.replaceChildren(drafts.get(id))
}
const dirty=form=>form.dataset.dirty==='true'
window.addEventListener('beforeunload',e=>{if([...drafts.values()].some(dirty))e.preventDefault()})
function photoTools(area,form){
 const toggle=action('◐',()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',!panel.hidden)})
 toggle.title='색조 보정';toggle.setAttribute('aria-label',toggle.title);toggle.disabled=true
 form.querySelector('[data-photo]').after(toggle)
 const {panel,loadTone,defaults}=tonePicker(value=>{
  if(!pic)return
  setTone(pic,value);form.dataset.dirty=true
  const clone=form.querySelectorAll('.chooseCover img')[[...area.querySelectorAll('img')].indexOf(pic)]
  if(clone)setTone(clone,value)
 })
 panel.hidden=true
 area.before(panel)
 const frame=element('div',null,'photoFrame'),mark=element('div',null,'photoMark')
 const wrap=element('div',null,'photoWrap')
 area.before(wrap);wrap.append(area,frame,mark)
 frame.hidden=mark.hidden=true
 let pic,drag,drop
 for(const corner of ['nw','ne','sw','se']){
  const handle=element('i',null,corner)
  handle.dataset.corner=corner
  frame.append(handle)
 }
 function place(){
  if(!pic||!area.contains(pic)){frame.hidden=true;return}
  const a=wrap.getBoundingClientRect(),b=pic.getBoundingClientRect()
  frame.hidden=false
  Object.assign(frame.style,{left:b.left-a.left+'px',top:b.top-a.top+'px',width:b.width+'px',height:b.height+'px'})
 }
 function select(img){
  pic?.classList.remove('pickedPhoto')
  observer.disconnect();pic=img
  pic?.classList.add('pickedPhoto')
  toggle.disabled=!pic
  if(pic)loadTone(pic.dataset.tone||defaults)
  else{panel.hidden=true;toggle.setAttribute('aria-expanded','false')}
  if(pic){observer.observe(pic);observer.observe(area)}
  place()
 }
 const observer=new ResizeObserver(place)
 area.addEventListener('scroll',place)
 area.ondragstart=e=>{if(e.target.tagName==='IMG')e.preventDefault()}
 wrap.onpointerdown=e=>{
  if(e.button!==0||drag)return
  const corner=e.target.dataset.corner
  if(!corner)select(e.target.tagName==='IMG'?e.target:null)
  if(!pic)return
  e.preventDefault()
  drag={corner,x:e.clientX,y:e.clientY,w:pic.width,h:pic.height,id:e.pointerId}
  wrap.setPointerCapture(e.pointerId)
 }
 function target(y){
  const a=area.getBoundingClientRect()
  if(y<a.top+28)area.scrollTop-=16
  if(y>a.bottom-28)area.scrollTop+=16
  const range=document.createRange()
  let best=Infinity
  drop=null
  function consider(rect,after){
   const edge=after?rect.bottom:rect.top
   if(!rect.height||Math.abs(y-edge)>=best)return
   best=Math.abs(y-edge)
   drop=range.cloneRange();drop.collapse(!after)
   mark.style.top=(edge-a.top)+'px'
  }
  const walker=document.createTreeWalker(area,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT)
  while(walker.nextNode()){
   const n=walker.currentNode
   if(n===pic)continue
   if(n.nodeType===3){
    range.selectNodeContents(n)
    const lines=range.getClientRects()
    if(!lines.length)continue
    const link=n.parentElement.closest('a')
    if(link)range.selectNode(link)
    consider(lines[0],false);consider(lines[lines.length-1],true)
    if(!link&&lines.length>1){
     for(let j=1;j<lines.length;j++){
      const edge=lines[j].top
      if(Math.abs(y-edge)>=best||edge===lines[j-1].top)continue
      let lo=0,hi=n.length
      while(lo<hi){
       const mid=(lo+hi)>>1
       range.setStart(n,mid);range.setEnd(n,mid+1)
       if(range.getBoundingClientRect().top<edge)lo=mid+1
       else hi=mid
      }
      range.setStart(n,lo);range.collapse(true);consider(lines[j],false)
     }
    }
   }else if(/^(IMG|BR|VIDEO)$/.test(n.tagName)){
    range.selectNode(n)
    const b=n.getBoundingClientRect()
    consider(b,false);consider(b,true)
   }
  }
  mark.hidden=!drop
 }
 wrap.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(drag.corner){
   const parent=pic.parentElement,style=getComputedStyle(parent)
   const width=parent.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)
   const change=Math.abs(dx)>=Math.abs(dy)?dx*(drag.corner.endsWith('w')?-1:1):dy*drag.w/drag.h*(drag.corner.startsWith('n')?-1:1)
   pic.style.width=Math.max(5,Math.min(100,Math.round((drag.w+change)/width*100)))+'%'
   form.dataset.dirty=true;place()
  }else if(Math.hypot(dx,dy)>5)target(e.clientY)
 }
 wrap.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(drop&&area.contains(drop.startContainer)){
   const old=pic.parentElement
   drop.insertNode(pic)
   if(old!==area&&old!==pic.parentElement&&old.matches('p,div')&&!old.textContent.trim()&&!old.querySelector('img,video'))old.remove()
   form.dataset.dirty=true
  }
  end()
 }
 function end(){drag=drop=null;mark.hidden=true;place()}
 wrap.onlostpointercapture=end
 area.addEventListener('input',()=>select(null))
}
function editor(post){
 const form=document.createElement('form')
 form.id='guestForm'
 form.innerHTML=`<label>제목<input name="heading" autocomplete="off" required maxlength="100"></label>
<div class="tagInputs"><label>게시판<select name="board"></select></label><label>추가 태그<input list="tagChoices" maxlength="18"></label><datalist id="tagChoices"></datalist></div>
<details class="boardOptions"><summary>게시판 관리</summary></details>
<div class="toolbar" role="toolbar" aria-label="글 서식"><button type="button" data-cmd="bold" aria-label="굵게"><b>B</b></button><button type="button" data-cmd="italic" aria-label="기울임"><em>I</em></button><button type="button" data-cmd="underline" aria-label="밑줄"><u>U</u></button><button type="button" data-block="h4">소제목</button><button type="button" data-block="blockquote">인용</button><button type="button" data-cmd="insertUnorderedList">목록</button><button type="button" data-link>링크</button><button type="button" data-photo>사진·영상</button><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/mp4" multiple hidden></div>
<div class="post body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문"></div>
<div class="chooseCover"></div><small>사진을 끌어 이동하고 모서리로 크기를 조절하세요. 사진·GIF·MP4는 자동 압축됩니다. 첨부당 최대 20MB까지 저장할 수 있어요. 저장하면 바로 공개됩니다.</small><button>저장</button><button type="button" data-cancel>취소</button><output role="alert"></output>`
 const area=form.querySelector('.body'),file=form.querySelector('[type=file]'),status=form.querySelector('output'),save=form.querySelector('button:not([type])')
 if(post&&post===intro)form.querySelector('small').textContent='예시 글은 하단 에딧에서 게시하면 반영됩니다.'
 form.querySelector('small').append(' 원문을 먼저 저장하고 이 탭에서 자동 번역을 이어갑니다.')
 form.heading.value=post?.title||''
 form.querySelector('.chooseCover').after(postComments.setting(post))
 if(post)area.replaceChildren(...clean(post.body).childNodes)
 photoTools(area,form)
 const initial=meta(post)
 const select=form.querySelector('[name=board]'),extra=form.querySelector('.tagInputs input')
 const inputs=[select,extra]
 const options=form.querySelector('.boardOptions')
 form.updateBoards=(key=select.value)=>{
  select.replaceChildren(new Option('선택 안 함',''))
  for(const b of boards)if(!b.hidden||key===b.key)select.add(new Option(b.name,b.key))
  if(key&&![...select.options].some(o=>o.value===key))select.add(new Option(key,key))
  select.value=key
 }
 form.updateBoards(post?initial.tags[0]||'':filter)
 extra.value=initial.tags[1]||''
 options.ontoggle=()=>{
  if(!options.open)return
  options.querySelector('.boardManager')?.remove()
  options.append(boardManager(key=>{
   if(key){form.updateBoards(key);form.dataset.dirty=true}
   options.open=false
  }))
 }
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
   if(pic){const clone=pic.cloneNode(false);clone.style.width='';b.append(clone)}
   covers.append(b)
  }
 }
 new MutationObserver(choose).observe(area,{childList:true,subtree:true})
 choose()
 form.oninput=e=>{if(!options.contains(e.target))form.dataset.dirty=true}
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
     if(!form.isConnected)return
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
  else if(!('link' in b.dataset))return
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
  clearDraft(post?.id);location.hash=$('#archive .back').hash
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(options.open){status.textContent='게시판 설정을 저장하거나 닫아 주세요.';return}
  if(!area.textContent.trim()&&!area.querySelector('img,video')){status.textContent='본문을 써 주세요.';area.focus();return}
  if(save.disabled)return
  save.disabled=true;status.textContent='저장하는 중…';area.contentEditable=false
  form.inert=true
  try{
   const title=form.heading.value.trim()
   const comments_enabled=form.elements.comments_enabled.checked
   const walker=document.createTreeWalker(clean(area.innerHTML),NodeFilter.SHOW_TEXT)
   const tags=[...new Set(inputs.map(el=>el.value.trim().replace(/^#+/,'').trim()).filter(Boolean))]
   const texts=[title,...tags.map(boardName)]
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
    if(form.isConnected)history.replaceState(null,'',$('#archive .back').hash)
    saveIntro({...post,title,body,comments_enabled})
    translation.then(result=>{
     if(!result||intro?.body!==body||intro.title!==title)return
     const next=authorText.pack(original,result.data)
     if(next.length<=20000){
      draft.setItem(sampleKey,JSON.stringify({...intro,body:next}))
      intro.body=next
     }
    }).catch(console.warn)
    clearDraft(post.id);return
   }
   const [saved]=await backend.call(API+(post?'?id=eq.'+post.id:''),{method:post?'PATCH':'POST',headers:{Prefer:'return=representation'},body:{title,body,comments_enabled}})
   if(!saved)throw Error('저장할 글을 찾지 못했습니다.')
   if(body.includes(marker))finishTranslation(saved,original,marker,translation).catch(console.warn)
   clearDraft(post?.id)
   if(form.isConnected)history.replaceState(null,'','#note/'+saved.id+listHash(current,filter).slice(5))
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
const byTag=tag=>tag?'&body=like.*:t'+hex(tag)+':*':''
async function journalIndex(tag='',titles=false){
 const rows=[]
 // Fetch only IDs for pagination. Article bodies and translations stay on their page.
 do{
  const page=await backend.call(API+'?select='+(titles?'id,title':'id')+'&order=id.desc&limit=500&offset='+rows.length+byTag(tag),{headers:{Prefer:'count=exact'}})
  rows.push(...page)
  if(!page.length||rows.length>=(page.total??rows.length))break
 }while(true)
 if(intro&&(!tag||meta(intro).tags.includes(tag)))rows.push(intro)
 return ordered('journal',rows,p=>String(p.id))
}
async function fetchRows(n,tag){
 if(!backend.orders.journal?.length)return backend.call(API+'?select=*&order=id.desc&limit='+SIZE+'&offset='+n*SIZE+byTag(tag),{headers:{Prefer:'count=exact'}})
 const index=await journalIndex(tag)
 const batch=index.slice(n*SIZE,(n+1)*SIZE)
 const ids=batch.filter(p=>p!==intro).map(p=>p.id)
 const page=ids.length?await backend.call(API+'?select=*&id=in.('+ids.join(',')+')'):[]
 const result=batch.map(p=>p===intro?p:page.find(row=>row.id===p.id)).filter(Boolean)
 result.total=index.length;result.sorted=true
 return result
}
async function sortJournal(){
 posts=await fetchRows(0,'')
 if(!location.hash.startsWith('#note')){home();return}
 home()
 history.replaceState(null,'',listHash(0,''))
 refreshRoute(false)
}
async function loadPage(n,tag,first=false,list=$('.page-note'),active=''){
 if(!list)return
 const ticket=++serial
 try{
  const rows=!backend?posts.filter(p=>!tag||meta(p).tags.includes(tag)):(!n&&!tag)?posts:await fetchRows(n,tag)
  if(ticket!==serial||!list.isConnected)return
  const count=rows.total??rows.length,extra=!rows.sorted&&intro&&(!tag||meta(intro).tags.includes(tag))
  const total=count+(extra?1:0)
  if(n&&n*SIZE>=total){
   const last=Math.max(0,Math.ceil(total/SIZE)-1)
   if(!active)history.replaceState(null,'',listHash(last,tag))
   return loadPage(last,tag,first,list,active)
  }
  remember(rows)
  current=n;filter=tag
  list.replaceChildren()
  if(backend&&editing){
   list.append(action('＋ 글쓰기',()=>write()))
   if(!active&&!filter&&total>1)list.append(orderButton('journal','Journal',async()=>(await journalIndex('',true)).map(p=>({id:String(p.id),name:p.title})),sortJournal))
  }
  if(!total)list.append(element('p','아직 글이 없어요.','emptyBoard'))
  const batch=[...rows]
  if(extra&&count>=n*SIZE&&count<(n+1)*SIZE)batch.push(intro)
  for(const post of batch){
   const card=element('div',null,'journalRow post'),content=element('div',null,'journalText')
   if(String(post.id)===active)card.setAttribute('aria-current','page')
   authorText.bind(card,post)
   const img=clean(post.body).querySelectorAll('img')[meta(post).cover]
   if(img){
    const thumb=action('',()=>open(post));thumb.className='journalThumb';img.style.width='';img.loading='lazy';thumb.append(img);card.append(thumb)
   }
   const title=action(post.title,()=>open(post));title.className='postTitle'
   window.adminActivity?.bind(title,'journal:'+post.id)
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
let initialOrder
if(backend?.orders.journal?.length&&posts.total!=null&&posts.total+(intro?1:0)<=SIZE){
 posts=visible()
 posts.total=posts.length;posts.sorted=true
}else if(backend?.orders.journal?.length){
 const original=posts
 initialOrder=fetchRows(0,'').then(rows=>{
  if(posts===original){posts=rows;home()}
 }).catch(console.warn)
}
return async list=>{
 if(initialOrder)await initialOrder
 if(!list.isConnected)return
 const [path,query]=location.hash.split('?'),params=new URLSearchParams(query)
 current=Math.min(100000,Math.max(0,(parseInt(params.get('page'),10)||1)-1))
 filter=(params.get('tag')||'').slice(0,18)
 const id=path.split('/')[1]
 if(!list.parentElement.classList.contains('journalLayout')){
  const layout=element('div',null,'journalLayout')
  list.before(layout);layout.append(list)
 }else list.previousElementSibling?.remove()
 list.before(sidebar())
 if(editing&&backend&&id==='new')return showEditor(list)
 return id?detail(list,id):loadPage(current,filter,true)
}
})()
