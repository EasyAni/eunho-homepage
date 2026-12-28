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
 const data=JSON.parse(draft.getItem(key)||'null')||{
  official:works.map(([id,date,name,title,code])=>({name,title,date,role:credits[id][0],description:credits[id][1],cover:'p'+id,link:id<3?'https://www.youtube.com/watch?v='+code:'https://www.instagram.com/reel/'+code+'/'})),
  personal:['doodle','849a0f90','bc1032ec','81678005','e46b87f5','dcb2e73e','3833612f'].map(k=>({slot:items.findIndex(d=>d[0]===k)})),
  games:Array.from(document.querySelectorAll('#games a'),a=>({name:a.childNodes[1].textContent,link:a.href})),
  comics:[['버터, 플라이',3,7],['타임 전자렌지',10,4]].map(([name,n,count])=>({name,pages:Array.from({length:count},(_,i)=>'read-'+String(n+i).padStart(2,'0'))}))
 }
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
 let filter='All',pair=0,book=0,pg=0
 function commit(type,old,next){
  const rows=data[type].slice()
  if(old)rows.splice(rows.indexOf(old),1,...(next?[next]:[]))
  else rows.unshift(next)
  draft.setItem(key,JSON.stringify({...data,[type]:rows}))
  data[type]=rows
  if(type==='games'&&!next&&location.hash==='#games/'+gameId(old))history.replaceState(null,'','#games')
  if(!old){pagesByType[type]=0;filter='All';pair=book=0}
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
  if(['comics','official','games'].includes(type)){
   file=field(type==='comics'?'만화 전 페이지 · 선택 순서대로 전체 교체':'대표 이미지',element('input'))
   file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';file.multiple=type==='comics';file.required=!row&&type!=='games'
   if(type==='games')file.accept='image/png,image/jpeg,image/webp'
  }
  const submit=element('button','저장'),status=element('output')
  form.append(element('small',draftNote),submit,action('취소',()=>modal.close()),status)
  panel('<h3>'+labels[type]+(row?' 수정':' 추가')+'</h3>');$('article').append(form)
  form.onsubmit=async e=>{
   e.preventDefault()
   if(submit.disabled)return
   submit.disabled=true
   try{
    const next={...row,orderId:row?orderKey(type,row):crypto.randomUUID()}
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
    if(file?.files.length){
     const files=[...file.files]
     if(type==='personal'||type==='games'){
      files[0]=await prepareMedia(files[0],text=>status.textContent=text,type==='games'?800:undefined)
      if(!form.isConnected||!modal.open)return
     }
     const keys=await store(files,type==='personal')
     if(type==='comics')next.pages=keys
     else next.cover=keys[0]
    }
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
  a.append(element('b','•'),r.name,element('small','→'))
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
 function select(n){
  const books=data.comics
  $('#read').hidden=!books.length
  for(const id of ['#prevBook','#nextBook'])$(id).disabled=books.length<2
  if(!books.length)return
  book=(n+books.length)%books.length
  const r=books[book]
  $('#read img').replaceWith(image(r.pages[0]));$('#read strong').textContent=r.name
 }
 function display(n){
  const r=data.comics[book],total=r.pages.length
  pg=Math.max(0,Math.min(total-1,n))
  panel('<div class="bookView"><div class="reader"></div><div class="reader"></div></div>')
  const box=$('.bookView'),img=image(r.pages[pg])
  box.firstChild.append(action('←',()=>{select(book-1);display(0)}),r.name,action('→',()=>{select(book+1);display(0)}))
  const prev=action('‹',()=>display(pg-1)),next=action('›',()=>display(pg+1))
  prev.disabled=!pg;next.disabled=pg===total-1
  box.lastChild.append(prev,(pg+1)+' / '+total,next)
  img.alt=r.name+' '+(pg+1)+'쪽'
  img.onclick=e=>{const rect=img.getBoundingClientRect();(e.clientX<rect.left+rect.width/2?prev:next).click()}
  box.firstChild.after(img);modal.scrollTop=0
  if(total>1){
   const strip=element('div',null,'bookPages')
   r.pages.forEach((key,i)=>{
    const b=action('',()=>display(i))
    b.setAttribute('aria-label',(i+1)+'쪽')
    if(i===pg)b.setAttribute('aria-current','page')
    b.append(image(key));strip.append(b)
   })
   box.append(strip)
   const active=strip.children[pg]
   strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
  }
  manage($('article'),'comics',r)
 }
 document.addEventListener('keydown',e=>{
  if(!$('.bookView'))return
  if(e.key==='ArrowRight'&&pg+1<data.comics[book].pages.length)display(pg+1)
  if(e.key==='ArrowLeft'&&pg)display(pg-1)
 })
 $('#prevBook').onclick=()=>select(book-1);$('#nextBook').onclick=()=>select(book+1)
 $('#read').onclick=()=>display(0)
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
   a=action('',()=>{select(data.comics.indexOf(r));display(0)})
   a.append(image(r.pages[0]),element('span',r.name))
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
     thumb:type==='games'?null:type==='personal'?personalMedia(r,true):image(type==='comics'?r.pages[0]:r.cover)
    })),()=>{
     sortSection(type);pagesByType[type]=0
     if(type==='official')pair=0
     if(type==='comics')book=0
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
  games:gamePage,comics:list=>section(list,'comics',12),refresh
 }
 function refresh(){
  turn();select(book)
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
