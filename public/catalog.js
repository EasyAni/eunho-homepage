// Shared archive controls. Page numbers are zero-based internally.
function element(tag,text,cls){
 const el=document.createElement(tag)
 if(text!=null)el.textContent=text
 if(cls)el.className=cls
 return el
}
function action(label,fn){
 const b=element('button',label)
 b.type='button';b.onclick=fn
 return b
}
function pager(parent,total,size,page,go){
 const count=Math.ceil(total/size)
 if(count<2)return
 const bar=element('div',null,'pagination')
 const start=Math.max(0,Math.min(count-5,page-2))
 function button(label,index){
  const b=action(label,()=>go(index))
  if(index===page)b.setAttribute('aria-current','page')
  b.disabled=index<0||index>=count||index===page
  bar.append(b)
 }
 button('←',page-1)
 for(let i=start;i<Math.min(count,start+5);i++)button(i+1,i)
 button('→',page+1)
 parent.append(bar)
}
function confirmDelete(name){
 return confirm('「'+name+'」을 삭제할까요?\n삭제하려면 확인을 눌러 주세요.')
}
window.catalog=(()=>{
 const key='archive-v1'
 const uploads=JSON.parse(draft.getItem(key)||'null')||{
  official:works.map(([id,date,name,title,code])=>({name,title,date,role:credits[id][0],description:credits[id][1],cover:'p'+id,link:id<3?'https://www.youtube.com/watch?v='+code:'https://www.instagram.com/reel/'+code+'/'})),
  personal:['doodle','849a0f90','bc1032ec','81678005','e46b87f5','dcb2e73e','3833612f'].map(k=>({slot:items.findIndex(d=>d[0]===k)})),
  games:Array.from(document.querySelectorAll('#games a'),a=>({name:a.childNodes[1].textContent,link:a.href})),
  comics:[['버터, 플라이',3,7],['타임 전자렌지',10,4]].map(([name,n,count])=>({name,pages:Array.from({length:count},(_,i)=>'read-'+String(n+i).padStart(2,'0'))}))
 }
 // A custom archive order must not change the newest upload on the home page.
 const data={...uploads}
 const temp=new Map()
 const source=k=>temp.get(k)||slotUrl(k)||(/^p\d+$|^read-\d+$/.test(k)?'assets/'+k+'.png':'')
 function personalMedia(r,thumb){
  if(!r.cover){
   const wrapper=element('div')
   wrapper.innerHTML=media(r.slot,thumb)
   return wrapper.firstElementChild
  }
  if(!r.video)return image(r.cover)
  const video=element('video')
  video.src=source(r.cover);video.muted=true;video.loop=true;video.playsInline=true
  if(thumb)video.preload='metadata'
  else video.autoplay=true
  return video
 }
 function image(k){
  const img=element('img');img.alt='';img.loading='lazy'
  const src=source(k)
  if(src)img.src=src
  return img
 }
 function external(url){
  const a=element('a');a.rel='noopener';a.target='_blank'
  if(/^https?:\/\//i.test(url))a.href=url
  return a
 }
 const pagesByType={},labels={official:'공식 작업',personal:'개인 작업',games:'게임',comics:'만화'}
 const nameOf=r=>r.name||items[r.slot]?.[1]||''
 let filter='All',pair=0,pg=0
 function commit(type,old,next){
  const rows=uploads[type].slice()
  if(old)rows.splice(rows.indexOf(old),1,...(next?[next]:[]))
  else rows.unshift(next)
  draft.setItem(key,JSON.stringify({...uploads,[type]:rows}))
  uploads[type]=data[type]=rows
  sortSection(type)
  if(type==='comics'&&!next&&location.hash.split('?')[0]===comicHash(old))history.replaceState(null,'','#comic')
  if(type==='games'&&!next&&location.hash==='#games/'+gameId(old))history.replaceState(null,'','#games')
  if(!old){pagesByType[type]=0;filter='All';pair=0}
  if(modal.open)modal.close()
  refresh()
 }
 async function store(files,video){
  const keys=files.map(()=> 'entry-'+crypto.randomUUID())
  if(!files.length)return keys
  for(const file of files){
   const allowed=(video&&file.type==='video/mp4')||/^image\/(png|jpeg|webp|gif)$/.test(file.type)
   if(!allowed||file.size>20971520)throw Error('허용된 형식과 파일당 20MB 제한을 확인해 주세요.')
  }
  await new Promise((ok,no)=>{
   const req=indexedDB.open('eunho-media',1)
   req.onerror=no
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('files','readwrite')
    files.forEach((f,i)=>tx.objectStore('files').put(f,keys[i]))
    tx.oncomplete=()=>{db.close();ok()};tx.onabort=no
   }
  })
  keys.forEach((k,i)=>temp.set(k,URL.createObjectURL(files[i])))
  return keys
 }
 function coverEditor(form,file,row){
  const pick=element('select'),upload=element('input'),box=element('div',null,'comicCrop')
  upload.type='file';upload.accept=file.accept
  const title=element('label','썸네일 ');title.append(pick)
  const canvas=element('canvas'),tools=element('div')
  canvas.width=512;canvas.height=728
  const ctx=canvas.getContext('2d')
  box.append(canvas,tools)
  form.append(title,upload,box)
  const slider=(label,min,max,value)=>{
   const wrap=element('label',label),s=element('input')
   s.type='range';s.min=min;s.max=max;s.value=value;s.oninput=draw
   wrap.append(s);tools.append(wrap);return s
  }
  const zoom=slider('확대',100,400,100),x=slider('좌우',0,10000,5000),y=slider('상하',0,10000,0)
  let img,w,h,drag
  function draw(){
   if(!img?.naturalWidth)return
   const fit=pick.value==='original'?Math.min:Math.max
   const scale=fit(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight)*zoom.value/100
   w=img.naturalWidth*scale;h=img.naturalHeight*scale
   ctx.clearRect(0,0,512,728)
   ctx.drawImage(img,(512-w)*x.value/10000,(728-h)*y.value/10000,w,h)
   x.disabled=w<513;y.disabled=h<729
  }
  canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   drag=[e.clientX,e.clientY,+x.value,+y.value]
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.onpointermove=e=>{
   if(!drag||tools.hidden||!img?.naturalWidth)return
   const scale=512/canvas.clientWidth*10000
   if(w>=513)x.value=drag[2]-(e.clientX-drag[0])*scale/(w-512)
   if(h>=729)y.value=drag[3]-(e.clientY-drag[1])*scale/(h-728)
   draw()
  }
  function preview(){
   const k=pick.value,custom=k==='upload'
   upload.hidden=!custom;upload.required=custom
   const item=custom?upload.files[0]:file.files[+k]||row?.pages[k==='original'?0:+k]
   const url=k==='keep'?source(row.cover):typeof item==='string'?source(item):item&&URL.createObjectURL(item)
   ctx.clearRect(0,0,512,728)
   zoom.value=100;x.value=5000;y.value=k==='original'?5000:0
   tools.hidden=k==='keep'||k==='original'
   img=null
   if(!url)return
   const pic=img=new Image()
   if(/^https?:/.test(url))pic.crossOrigin='anonymous'
   pic.onload=pic.onerror=()=>{
    if(item instanceof File&&k!=='keep')URL.revokeObjectURL(url)
    if(pic===img)draw()
   }
   pic.src=url
  }
  function options(){
   pick.replaceChildren()
   if(row&&!row.cover&&!file.files.length)pick.add(new Option('현재 첫 장 유지','original'))
   if(row?.cover)pick.add(new Option('현재 썸네일 유지','keep'))
   const count=file.files.length||row?.pages.length||0
   for(let i=0;i<count;i++)pick.add(new Option((i+1)+'쪽에서 선택',i))
   if(!count)pick.add(new Option('원고 선택 후 미리보기',''))
   pick.add(new Option('별도 이미지 올리기','upload'))
   preview()
  }
  file.onchange=options;pick.onchange=upload.onchange=preview;options()
  return async()=>{
   if(pick.value==='keep'||pick.value==='original')return
   try{
    await img.decode()
    draw()
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.91))
    if(!blob)throw Error()
    return new File([blob],'cover.webp',{type:blob.type})
   }catch{throw Error('썸네일을 만들 수 없어요. 다른 이미지로 시도해 주세요.')}
  }
 }
 function edit(type,row){
  const form=element('form');form.id='guestForm'
  const field=(label,input)=>{
   const wrap=element('label',label);wrap.append(input);form.append(wrap);return input
  }
  if(type==='games')form.className='gameEditor'
  const fields={name:'제목',link:'링크',date:'날짜',title:'작품명',role:'담당',description:'설명'}
  const names={official:['name','title','date','role','description','link'],games:['name','link','description'],personal:['name'],comics:['name']}[type]
  let file,share
  for(const k of names){
   const input=field(type==='official'&&k==='name'?'아티스트 / 프로젝트':fields[k],element(k==='description'?'textarea':'input'))
   if(k==='name'||k==='title')input.autocomplete='off'
   input.name=k;input.value=row?.[k]||'';input.maxLength=k==='description'||k==='link'?1200:100
   if(k==='link'){input.type='url';input.pattern='https?://.+'}
   input.required=k==='link'||k==='name'
   if(type==='personal'&&row)input.value=nameOf(row)
  }
  if(type==='personal'){
   file=field('이미지·GIF·MP4 (자동 압축)',element('input'))
   file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif,video/mp4'
   file.required=!row
   if(backend){
    const label=element('label',null,'shareDoodle')
    share=element('input');share.type='checkbox'
    label.append(share,'두들로도 올리기');form.append(label)
    const linked=row?.slot!=null||backend.doodles.some(d=>d.id===row?.cover)
    share.checked=!!row?.shareDoodle
    if(linked){
     file.onchange=()=>{
      share.disabled=!file.files.length
      share.checked=share.disabled
     }
     file.onchange()
    }
   }
  }
  if(type==='comics'){
   const mode=field('읽기 방식',element('select'))
   mode.name='mode'
   mode.add(new Option('페이지 넘김','pages'))
   mode.add(new Option('세로 스크롤','scroll'))
   mode.value=row?.mode||'pages'
  }
  if(['comics','official','games'].includes(type)){
   file=field(type==='comics'?'만화 전 페이지 · 선택 순서대로 전체 교체':'대표 이미지',element('input'))
   file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';file.multiple=type==='comics';file.required=!row&&type!=='games'
   if(type==='games')file.accept='image/png,image/jpeg,image/webp'
  }
  const makeCover=type==='comics'&&coverEditor(form,file,row)
  const discussion=type==='games'||type==='comics'
  const match=entry=>orderKey(type,entry)===orderKey(type,row)
  const live=discussion&&row&&backend?.hasPublishedEntry(type,match)
  if(discussion)form.append(postComments.setting(row))
  const submit=element('button','저장'),status=element('output')
  const hint=live?'댓글 설정은 저장 즉시 반영돼요. 다른 수정은 초안으로 저장돼요.':draftNote
  form.append(element('small',hint),submit,action('취소',()=>modal.close()),status)
  panel('<h3>'+labels[type]+(row?' 수정':' 추가')+'</h3>');$('article').append(form)
  form.onsubmit=async e=>{
   e.preventDefault()
   if(submit.disabled)return
   submit.disabled=true
   try{
    const next={...row,orderId:row?orderKey(type,row):crypto.randomUUID()}
    if(form.elements.comments_enabled){
     next.comments_enabled=form.elements.comments_enabled.checked
     if(next.comments_enabled)next.comment_id??=crypto.randomUUID()
    }
    if(type==='comics')next.mode=form.elements.mode.value
    if(type==='games')next.id=row?gameId(row):crypto.randomUUID()
    for(const k of names)next[k]=form.elements.namedItem(k).value.trim()
    if(!next.name){status.textContent='제목을 입력해 주세요.';return}
    if(type==='personal'){
     if(file.files.length){
      delete next.slot
      next.video=file.files[0].type==='video/mp4'
     }
     if(share?.checked&&!share.disabled)next.shareDoodle=true
     else delete next.shareDoodle
    }
    const cover=makeCover&&await makeCover()
    if(file?.files.length){
     const files=[...file.files]
     // Long strips and small lettering need their original pixel dimensions.
     const max=type==='comics'?Infinity:type==='games'?800:undefined
     for(let n=0;n<files.length;n++){
      const prefix=files.length>1?(n+1)+' / '+files.length+' · ':''
      files[n]=await prepareMedia(files[n],text=>status.textContent=prefix+text,max)
      if(!form.isConnected||!modal.open)return
     }
     if(cover)files.push(cover)
     const keys=await store(files,type==='personal')
     if(type==='comics'){
      if(cover)next.cover=keys.pop()
      next.pages=keys
     }
     else next.cover=keys[0]
    }
    if(cover&&!file.files.length)[next.cover]=await store([cover])
    if(live)await backend.saveCommentSetting(type,match,next)
    commit(type,row,next)
   }catch(e){status.textContent=e.message||'저장 공간을 확인해 주세요.'}
   finally{submit.disabled=false}
  }
 }
 function manage(parent,type,r){
  if(!editing)return
  const tools=element('div',null,'manage')
  tools.append(action('수정',()=>edit(type,r)),action('삭제',()=>{
   if(!confirmDelete(nameOf(r)))return
   try{commit(type,r,null)}catch{alert('저장 공간을 확인해 주세요.')}
  }))
  parent.append(tools)
 }
 function details(r){
  panel('<div class="detail"></div>')
  const box=$('article .detail'),role=element('div','담당　','role'),a=external(r.link)
  role.append(element('strong',r.role))
  a.className='watch';a.append(image(r.cover),element('b','▶'),element('span',a.hostname.includes('youtu')?'YouTube에서 영상 보기 ↗':a.hostname.includes('instagram')?'Instagram에서 영상 보기 ↗':'영상 보기 ↗'))
  box.append(element('small','WORKS　/　'+r.date),element('h3',r.name+'　〈'+r.title+'〉'),role,element('p',r.description),a)
  manage(box,'official',r)
 }
 function official(r,home=false){
  const a=home?external(r.link):element('button')
  a.append(image(r.cover),element('small',r.date+'　↗'),element('strong',r.name),element('span',r.title))
  a.onclick=e=>{e.preventDefault();details(r)}
  return a
 }
 const originals=new Map(Array.from(document.querySelectorAll('#games a'),(a,i)=>[a.href,['snow','bapjwo','water'][i]]))
 const gameId=r=>r.id||originals.get(r.link)||encodeURIComponent(r.link)
 function orderKey(type,r){
  return r.orderId||(type==='games'?gameId(r):r.cover||r.pages?.[0]||'slot-'+r.slot)
 }
 function sortSection(type){
  data[type]=ordered(type,data[type],r=>orderKey(type,r))
 }
 for(const type of Object.keys(labels)){
  // Legacy entries may point at the same drawing twice.
  const seen=new Map()
  for(const row of data[type]){
   const key=orderKey(type,row),count=seen.get(key)||0
   if(count)row.orderId=key+'-'+count
   seen.set(key,count+1)
  }
  sortSection(type)
 }
 function game(r){
  const a=element('a',null,'play')
  a.href='#games/'+gameId(r)
  if(location.hash===a.hash)a.setAttribute('aria-current','page')
  const title=element('span',r.name)
  if(r.comment_id)window.adminActivity?.bind(title,'games:'+r.comment_id)
  a.append(element('b','•'),title,element('small','→'))
  return a
 }
 // Arrow keys in a cross-origin frame can scroll the parent without firing a key event here.
 function syncGameFocus(){
  const frame=$('.gameStage iframe')
  if(frame)frame.classList.toggle('playing',document.activeElement===frame)
 }
 window.addEventListener('blur',()=>setTimeout(syncGameFocus,0))
 window.addEventListener('focus',syncGameFocus)
 document.addEventListener('focusin',syncGameFocus)
 document.addEventListener('pointerdown',()=>$('.gameStage iframe')?.classList.remove('playing'),true)
 function gamePage(list){
  const r=data.games.find(row=>location.hash==='#games/'+gameId(row))
  const back=$('#archive .back')
  back.href=r?'#games':'#home';back.textContent=r?'← Games':'← eunho'
  $('#archive h1').hidden=!!r
  if(r){
   pagesByType.games=Math.floor(data.games.indexOf(r)/8)
   const page=element('section',null,'gameDetail'),stage=element('div',null,'gameStage')
   const tools=element('div',null,'gameTools'),link=external(r.link)
   link.textContent='새 탭에서 열기 ↗'
   page.append(element('h1',r.name))
   page.append(stage,tools)
   if(r.description)page.append(element('p',r.description,'gameDescription'))
   manage(page,'games',r);list.append(page)
   postComments.mount(page,'games',r)
   const builtin=originals.get(r.link)
   function preview(){
    const play=action('',start),src=(r.cover&&source(r.cover))||(builtin?'assets/game-'+builtin+'.jpg':'')
    if(src){
     const img=element('img');img.alt='';img.src=src
     if(!r.cover&&builtin==='water')img.className='waterPreview'
     play.append(img)
    }
    play.append(element('span','게임 시작'))
    stage.replaceChildren(play);tools.replaceChildren(link)
   }
   function start(){
    if(!link.href)return
    const frame=element('iframe')
    frame.title=r.name;frame.allowFullscreen=true
    frame.sandbox='allow-scripts allow-pointer-lock'+(builtin?' allow-same-origin':'')
    frame.src=link.href
    stage.replaceChildren(frame)
    const close=action('게임 닫기',()=>{preview();stage.firstChild.focus()})
    tools.replaceChildren(close,link)
    if(document.fullscreenEnabled)close.after(action('전체 화면',()=>frame.requestFullscreen().catch(console.warn)))
    frame.focus({preventScroll:true})
    stage.scrollIntoView({block:'center',behavior:'instant'})
   }
   preview()
  }
  section(list,'games',8,r?'목록':'')
 }
 function latestComic(){
  const r=uploads.comics[0],read=$('#read')
  read.hidden=!r
  read.onclick=r?()=>{location.hash=comicHash(r)}:null
  if(!r)return
  read.querySelector('img').replaceWith(image(r.cover||r.pages[0]))
  read.querySelector('strong').textContent=r.name
  window.adminActivity?.bind(read,r.comment_id?'comics:'+r.comment_id:'')
 }
 const comicHash=r=>'#comic/'+encodeURIComponent(orderKey('comics',r))
 function comicPage(list){
  const [path,query]=location.hash.split('?')
  const i=data.comics.findIndex(row=>comicHash(row)===path)
  const r=data.comics[i],back=$('#archive .back')
  back.href=r?'#comic':'#home';back.textContent=r?'← Comics':'← eunho'
  $('#archive h1').hidden=!!r
  if(r){
   pagesByType.comics=Math.floor(i/12)
   const page=element('section',null,'comicDetail')
   list.append(page)
   page.append(element('h1',r.name))
   const stage=element('div',null,'comicSheets')
   page.append(stage)
   const pageImage=n=>{
    const img=image(r.pages[n])
    img.alt=r.name+' '+(n+1)+'쪽'
    return img
   }
   if(r.mode==='scroll'){
    if(query)history.replaceState(null,'',path)
    stage.classList.add('continuous')
    r.pages.forEach((_,n)=>stage.append(pageImage(n)))
   }else{
    const count=r.pages.length
    const prev=action('‹',()=>turnPage(pg-1)),next=action('›',()=>turnPage(pg+1))
    prev.setAttribute('aria-label','이전 페이지');next.setAttribute('aria-label','다음 페이지')
    const counter=element('span'),controls=element('div',null,'comicPager')
    counter.setAttribute('aria-live','polite')
    controls.append(prev,counter,next)
    const strip=element('div',null,'bookPages')
    if(count>1){
     page.append(controls,strip)
     r.pages.forEach((key,n)=>{
      const b=action('',()=>turnPage(n))
      b.setAttribute('aria-label',(n+1)+'쪽');b.append(image(key));strip.append(b)
     })
     stage.onclick=e=>{
      const rect=stage.getBoundingClientRect()
      turnPage(pg+(e.clientX<rect.left+rect.width/2?-1:1))
     }
    }
    function turnPage(n){
     pg=Math.min(count-1,Math.max(0,n))
     const img=pageImage(pg)
     img.loading='eager';stage.replaceChildren(img)
     prev.disabled=pg===0;next.disabled=pg===count-1
     counter.textContent=(pg+1)+' / '+count
     strip.querySelector('[aria-current]')?.removeAttribute('aria-current')
     const active=strip.children[pg]
     if(active){
      active.setAttribute('aria-current','page')
      strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
     }
     history.replaceState(null,'',path+(pg?'?page='+(pg+1):''))
    }
    turnPage((parseInt(new URLSearchParams(query).get('page'),10)||1)-1)
   }
   manage(page,'comics',r)
   postComments.mount(page,'comics',r)
   const links=element('div',null,'comicNeighbors')
   for(const [index,label] of [[i-1,'← 이전 만화'],[i+1,'다음 만화 →']]){
    const other=data.comics[index]
    const link=element(other?'a':'span',label)
    if(other){link.href=comicHash(other);link.title=other.name}
    links.append(link)
   }
   if(data.comics.length>1)page.append(links)
  }
  section(list,'comics',12,r?'목록':'')
 }
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open],:popover-open')||e.target.closest('input,textarea,select,[contenteditable]'))return
  const dir=e.key==='ArrowLeft'?'first':e.key==='ArrowRight'?'last':null
  const btn=dir&&$('.comicPager button:'+dir+'-child')
  if(btn){e.preventDefault();btn.click()}
 })
 function turn(dir=0){
  const count=Math.max(1,Math.ceil(data.official.length/2))
  pair=(pair+dir+count)%count
  $('#cards').replaceChildren(...data.official.slice(pair*2,pair*2+2).map(r=>official(r,true)))
  $('#pair').textContent=(pair+1)+' / '+count
  for(const id of ['#backWork','#nextWork','#pair'])$(id).hidden=count<2
  $('#more').textContent='전체 보기 ＋'
 }
 $('#backWork').onclick=()=>turn(-1);$('#nextWork').onclick=()=>turn(1)
 const kind=r=>(r.cover?r.video:media(r.slot,true).includes('<video'))?'Video':'Art'
 function tile(type,r){
  const wrap=element('div',null,'archiveItem')
  let a
  if(type==='games')a=game(r)
  if(type==='official')a=official(r)
  if(type==='personal'){
   a=action('',()=>{if(r.cover)displayMedia(personalMedia(r,false),nameOf(r));else expandDrawing(r.slot);manage($('article'),type,r)})
   a.className='personal'+kind(r);a.append(personalMedia(r,true));a.append(element('span',nameOf(r)))
  }
  if(type==='comics'){
   a=action('',()=>{
    if(location.hash.split('?')[0]===comicHash(r))$('.comicDetail').scrollIntoView()
    else location.hash=comicHash(r)
   })
   if(location.hash.split('?')[0]===comicHash(r))a.setAttribute('aria-current','page')
   a.append(image(r.cover||r.pages[0]),element('span',r.name))
   if(r.comment_id)window.adminActivity?.bind(wrap,'comics:'+r.comment_id)
  }
  wrap.append(a);manage(wrap,type,r)
  return wrap
 }
 function section(list,type,size,title){
  const block=element('section',null,'shelf '+type)
  list.append(block)
  function draw(){
   block.replaceChildren()
   if(title){
    const h=element('h2',title);h.append(element('i'));block.append(h)
   }
   if(editing){
    const add=action('＋ '+labels[type]+' 추가',()=>edit(type))
    add.className='addEntry';block.append(add)
    const available=()=>data[type].filter(r=>type!=='personal'||!removedDrawings.has(r.slot))
    if(backend&&available().length>1)block.append(orderButton(type,title||labels[type],()=>available().map(r=>({
     id:orderKey(type,r),name:type==='official'?r.name+' · '+r.title:nameOf(r),
     thumb:type==='games'?null:type==='personal'?personalMedia(r,true):image(type==='comics'?(r.cover||r.pages[0]):r.cover)
    })),()=>{
     sortSection(type);pagesByType[type]=0
     if(type==='official')pair=0
     if(type==='personal')filter='All'
     refresh()
    }))
    block.append(element('small',draftNote,'publishHint'))
   }
   let rows=data[type]
   if(type==='personal'){
    const filters=element('div',null,'workFilters')
    for(const k of ['All','Video','Art']){
     const b=action(k,()=>{filter=k;pagesByType[type]=0;draw()})
     b.setAttribute('aria-pressed',filter===k);filters.append(b)
    }
    block.append(filters)
    rows=rows.filter(r=>!removedDrawings.has(r.slot)&&(filter==='All'||filter===kind(r)))
   }
   const page=pagesByType[type]=Math.max(0,Math.min(pagesByType[type]||0,Math.ceil(rows.length/size)-1))
   const grid=element('div',null,'shelfGrid')
   for(const r of rows.slice(page*size,(page+1)*size))grid.append(tile(type,r))
   block.append(grid)
   pager(block,rows.length,size,page,n=>{pagesByType[type]=n;draw();block.scrollIntoView({block:'start'})})
  }
  draw()
 }
 const api={
  works:list=>{section(list,'official',6,'Commissioned');section(list,'personal',12,'Personal')},
  games:gamePage,comics:comicPage,refresh
 }
 function refresh(){
  turn();latestComic()
  document.querySelectorAll('#games a').forEach(a=>a.remove())
  $('#games').append(...data.games.slice(0,3).map(game))
  const id=location.hash.slice(1).split('/')[0],list=$('#collection')
  if(list&&['games','works','comic'].includes(id)){
   list.replaceChildren();api[id==='comic'?'comics':id](list)
  }
 }
 refresh()
 if(location.hash==='#preview'&&data.official.length)details(data.official[0])
 return api
})()
