// Loaded only for a signed-in administrator.
function orderButton(type,title,load,after){
 const open=action('순서 편집',async()=>{
  open.disabled=true
  try{
   const rows=await load()
   if(!open.isConnected)return
   if(rows.length<2)return alert('두 개 이상일 때 순서를 바꿀 수 있어요.')
   showOrder(type,title,rows,after)
  }catch(e){console.warn(e);alert('목록을 불러오지 못했어요.')}
  finally{open.disabled=false}
 })
 open.className='sortOpen'
 return open
}
function showOrder(type,title,rows,after){
 const box=element('dialog',null,'sortDialog')
 const head=element('div',null,'sortHead'),grid=element('div',null,'sortGrid')
 const info=element('small'),status=element('output')
 const line=type==='games'||type==='journal'
 if(line)grid.classList.add('sortList')
 const cancel=action('취소',()=>box.close()),save=action('저장',commit)
 const earlier=action('←',()=>step(-1)),later=action('→',()=>step(1))
 earlier.title='앞으로 이동';later.title='뒤로 이동'
 if(line){earlier.textContent='↑';later.textContent='↓'}
 const label=element('strong',title)
 box.setAttribute('aria-label',title+' 순서 편집')
 info.textContent='끌어서 이동하거나 선택 후 화살표로 옮기세요. 저장하면 순서만 바로 반영돼요.'
 head.append(label,earlier,later,cancel,save,info,status)
 box.append(head,grid)
 let selected,drag,frame,saving=false
 function select(b){
  selected?.removeAttribute('aria-pressed');selected=b;b.setAttribute('aria-pressed','true')
  earlier.disabled=!b.previousElementSibling;later.disabled=!b.nextElementSibling
  status.textContent=([...grid.children].indexOf(b)+1)+' / '+rows.length
 }
 function move(b,target){
  if(!target||target===b)return
  if(b.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING)target.after(b)
  else target.before(b)
  select(b)
 }
 function step(dir){
  move(selected,dir<0?selected.previousElementSibling:selected.nextElementSibling)
  selected.scrollIntoView({block:'nearest'})
 }
 for(const {id,name,thumb} of rows){
  const b=action('',()=>select(b))
  b.dataset.key=id;b.title=name
  const grip=element('span','⠿','sortGrip')
  grip.setAttribute('aria-hidden','true')
  if(thumb){thumb.draggable=false;b.append(thumb)}
  b.append(grip,element('span',name,'sortName'))
  grid.append(b)
  b.onkeydown=e=>{
   const dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key]
   if(dir){e.preventDefault();select(b);step(dir);b.focus()}
  }
 }
 function track(){
  if(!drag?.active)return
  const {x,y,b,ghost}=drag,rect=grid.getBoundingClientRect()
  ghost.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
  const dy=y<rect.top+36?-10:y>rect.bottom-36?10:0
  if(dy)grid.scrollTop+=dy
  const hit=document.elementFromPoint(x,Math.min(rect.bottom-2,Math.max(rect.top+2,y)))?.closest('button')
  const target=hit?.parentElement===grid&&hit!==b?hit:null
  if(target!==drag.target){
   drag.target?.classList.remove('sortBefore','sortAfter')
   drag.target=target
   if(target)target.classList.add(b.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING?'sortAfter':'sortBefore')
  }
  frame=requestAnimationFrame(track)
 }
 function begin(){
  drag.active=true
  const b=drag.b
  b.classList.add('moving')
  const ghost=drag.ghost=element('div',b.title,'sortGhost')
  box.append(ghost);track()
 }
 grid.onpointerdown=e=>{
  const b=e.target.closest('button')
  if(!b||drag||e.button!==0||saving)return
  if(e.pointerType==='touch'&&!e.target.closest('.sortGrip')&&(line||e.target.closest('.sortName')))return
  select(b)
  drag={b,pointer:e.pointerId,x:e.clientX,y:e.clientY}
  b.setPointerCapture(e.pointerId)
  if(e.pointerType==='touch')drag.timer=setTimeout(begin,240)
 }
 grid.onpointermove=e=>{
  if(!drag||drag.pointer!==e.pointerId)return
  if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){
   clearTimeout(drag.timer);begin()
  }
  if(drag.active){drag.x=e.clientX;drag.y=e.clientY}
 }
 function end(e){
  if(!drag||e&&e.pointerId!==drag.pointer)return
  if(e?.type==='pointerup'&&drag.active){
   drag.x=e.clientX;drag.y=e.clientY
   cancelAnimationFrame(frame);track()
  }
  const d=drag;drag=null
  clearTimeout(d.timer);cancelAnimationFrame(frame)
  d.b.classList.remove('moving');d.ghost?.remove()
  d.target?.classList.remove('sortBefore','sortAfter')
  if(e?.type==='pointerup'&&d.active)move(d.b,d.target)
 }
 grid.onpointerup=grid.onpointercancel=grid.onlostpointercapture=end
 async function commit(){
  if(saving||drag)return
  saving=true;box.inert=true
  try{
   await backend.saveOrder(type,[...grid.children].map(b=>b.dataset.key))
  }catch(e){
   console.warn(e);info.textContent=e.versionConflict?e.message:'저장하지 못했어요. 다시 시도해 주세요.'
   saving=false;box.inert=false;return
  }
  box.close()
  try{await after()}catch(error){console.warn(error);alert('저장됐지만 목록을 갱신하지 못했어요. 새로고침해 주세요.')}
 }
 box.oncancel=e=>{if(saving)e.preventDefault()}
 box.onclick=e=>{
  const r=box.getBoundingClientRect()
  if(!saving&&e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))box.close()
 }
 const leave=()=>{if(!saving)box.close()}
 window.addEventListener('hashchange',leave)
 box.onclose=()=>{end();window.removeEventListener('hashchange',leave);box.remove()}
 document.body.append(box);select(grid.firstChild);box.showModal()
}
