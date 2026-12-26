;(()=>{
const body=document.body,archive=$('#archive')
const useWorks=$('nav a[href="#works"]')?.textContent==='Works'||!!$('#logoPick')
const title={works:useWorks?'Works':'Portfolio',note:'Journal',guest:'Guestbook',games:'Games',comic:'Comics',about:'About',tool:'EasyAni',doodles:'Daily Doodle'}
const jump=id=>{location.hash=id}
$('.logo').href='#home'
for(const [id,route] of Object.entries({more:'works',comicList:'comic',gamesList:'games',listGuest:'guest',list:'doodles'})){
 const button=$('#'+id)
 button.onclick=()=>jump(route)
}
document.querySelectorAll('#note [data-open=tool]').forEach(b=>b.onclick=()=>jump('tool'))
const homeNodes=[...document.querySelectorAll('body>main,body>#works,body>.bottom,body>#addRight,body>.artLayer')]
const add=(html,method)=>{const b=document.createElement('button');b.innerHTML=html;b.onclick=method;$('#collection').append(b)}
function renderWorks(list){
 const heading=name=>{
  const h=document.createElement('h2')
  h.innerHTML=name+' <i></i>'
  list.append(h)
 }
 heading('Commissioned')
 const official=Array.from($('#cards').children,(a,i)=>{
  const card=document.createElement('button')
  card.innerHTML=a.innerHTML
  card.onclick=()=>details(i)
  card.hidden=i>=6
  list.append(card)
  return card
 })
 if(official.length>6){
  const more=document.createElement('button')
  more.className='expandWorks'
  more.textContent='더 보기 ＋'
  more.setAttribute('aria-expanded','false')
  more.onclick=()=>{
   const expand=more.getAttribute('aria-expanded')==='false'
   official.slice(6).forEach(card=>card.hidden=!expand)
   more.setAttribute('aria-expanded',String(expand))
   more.textContent=expand?'접기 −':'더 보기 ＋'
   if(!expand)more.scrollIntoView({block:'nearest'})
  }
  list.append(more)
 }
 heading('Personal')
 const filters=document.createElement('div')
 filters.className='workFilters'
 filters.setAttribute('role','group')
 filters.setAttribute('aria-label','Personal')
 list.append(filters)
 const cards=[]
 for(const key of ['doodle','849a0f90','bc1032ec','81678005','e46b87f5','dcb2e73e','3833612f']){
  const i=items.findIndex(row=>row[0]===key)
  if(i<0||removedDrawings.has(i))continue
  const card=document.createElement('button')
  const thumb=media(i,true)
  card.dataset.type=thumb.includes('<video')?'Video':'Art'
  card.className='personal'+card.dataset.type
  card.innerHTML=thumb+'<span>'+items[i][1]+'</span>'
  card.onclick=()=>{show(i);$('#big').click()}
  list.append(card)
  cards.push(card)
 }
 for(const name of ['All','Video','Art']){
  const b=document.createElement('button')
  b.textContent=name
  b.setAttribute('aria-pressed',String(name==='All'))
  b.onclick=()=>{
   for(const btn of filters.children)btn.setAttribute('aria-pressed',String(btn===b))
   for(const card of cards)card.hidden=name!=='All'&&card.dataset.type!==name
  }
  filters.append(b)
 }
}
function route(){
 const id=location.hash.slice(1),inside=Object.hasOwn(title,id)
 if(modal.open)modal.close()
 body.classList.toggle('inside',inside)
 homeNodes.forEach(n=>{if(n.id!=='addRight')n.hidden=inside})
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('here',a.hash===location.hash))
 archive.hidden=!inside
 archive.replaceChildren()
 if(inside){
 archive.innerHTML='<a class="back" href="#home">← eunho</a><h1>'+title[id]+'</h1><div id="collection" class="page-'+id+'"></div>'
 const list=$('#collection')
 if(id==='works'){
 if(useWorks)renderWorks(list)
 else Array.from($('#cards').children).forEach((a,i)=>add(a.innerHTML,()=>details(i)))
 }else if(id==='comic'){
 for(const [n,name] of [[3,'버터, 플라이'],[10,'타임 전자렌지']]){
 add('<img src="assets/read-'+String(n).padStart(2,'0')+'.png" alt=""><span>'+name+'</span>',()=>{
 if(!$('#read img').src.endsWith('read-'+String(n).padStart(2,'0')+'.png'))$('#nextBook').click()
 $('#read').click()})
 }
 }else if(id==='doodles'){
 if(editing){
  const help=document.createElement('small')
  help.className='drawingHelp'
  help.textContent='변경 후 하단 에딧에서 게시해 주세요. 삭제한 그림은 여기서 복원할 수 있어요.'
  list.append(help)
 }
 for(const i of (editing?items.map((_,i)=>i):drawings())){
  const tile=document.createElement('div'),preview=document.createElement('button')
  tile.className='drawing'
  const deleted=removedDrawings.has(i)
  preview.innerHTML=media(i,true)+'<span>'+items[i][1]+'</span>'
  preview.onclick=()=>expandDrawing(i)
  tile.append(preview)
  list.append(tile)
  if(!editing)continue
  tile.classList.toggle('removed',deleted)
  const actions=document.createElement('div')
  actions.className='manage'
  const replace=document.createElement('button')
  replace.textContent='교체'
  replace.onclick=()=>{$('#targetPhoto').value='d'+i;$('#newPhoto').click()}
  const toggle=document.createElement('button')
  toggle.textContent=deleted?'복원':'삭제'
  toggle.onclick=()=>{
   if(!deleted&&!confirm('「'+items[i][1]+'」을 낙서와 개인 작업 목록에서 삭제할까요? 원본은 보관됩니다.'))return
   const next=new Set(removedDrawings)
   if(deleted)next.delete(i);else next.add(i)
   try{draft.setItem('removedDrawings',JSON.stringify([...next]))}catch{return alert('저장 공간을 확인해 주세요.')}
   if(deleted)removedDrawings.delete(i);else removedDrawings.add(i)
   show(idx)
   const y=scrollY
   route();window.scrollTo(0,y)
  }
  if(!deleted)actions.append(replace)
  actions.append(toggle)
  tile.append(actions)
 }
 }else if(id==='note'){
 journal(list)

 }else if(id==='games'){
 document.querySelectorAll('#games a').forEach(a=>list.append(a.cloneNode(true)))
 }else if(id==='guest'){
 list.innerHTML='<p class="guestHint">들러주셔서 고마워요. 공개된 공간이니 연락처 등 개인정보는 적지 말아 주세요.</p>'
 add('＋ 입력',()=>$('#writeGuest').click())
 fillGuestbook(list)
 }else if(id==='about'){
 list.innerHTML=pages.about
 list.prepend($('.portrait').cloneNode())
 const p=document.createElement('p');p.textContent=cfg.bio;list.querySelector('p').replaceWith(p)
 }else list.innerHTML=pages.tool
 if(window.profileText && (id==="works"||id==="about"))window.profileText(archive,id)
 }
 window.scrollTo(0,0)
 requestAnimationFrame(cuts)
}
modal.addEventListener('close',()=>{if(location.hash==='#guest')route()})
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})
window.addEventListener('hashchange',route)
function cuts(){
 const radius=+$('#notch').value
 const points=['main','#works','.bottom','footer'].map(s=>$(s)).filter(n=>!n.hidden).map(n=>n.getBoundingClientRect().top-body.getBoundingClientRect().top-26)
 const t=1- +$('#tip').value/100
 const w=body.offsetWidth,h=body.offsetHeight
 let path='M0 0H'+w+'V'+h+'H0Z'
 for(const y of points)for(const x of [0,w]){
 const d=x?-radius:radius,a=y-radius*1.35,b=y+radius*1.35
 path+='M'+x+' '+a+' Q'+(x+d*t)+' '+(y-radius*(1-t)*.65)+' '+(x+d)+' '+y+' Q'+(x+d*t)+' '+(y+radius*(1-t)*.65)+' '+x+' '+b+'Z'
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><path fill-rule="evenodd" d="'+path+'"/></svg>'
 body.style.maskImage=radius?'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")':'none'
}
function pattern(){
 const mode=$('#pattern').value
 let seed=137,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const star=['star','jitter'].includes(mode)
 for(const id of ['starSize','angle','point'])$('#'+id).disabled=!star
 const vertices=Array.from({length:10},(_,i)=>{
 const r=+$('#starSize').value/2*(i%2?1-$('#point').value/100:1),a=i*Math.PI/5
 return (r*Math.sin(a)).toFixed(2)+','+(-r*Math.cos(a)).toFixed(2)
 }).join(' ')
 let svg='',many=mode==='jitter',gap=many?48:32,side=gap*6
 for(let i=0;i<36;i++){
 const spread=many?+$('#scatter').value*.27:0
 const x=gap*(i%6+.5)+(rand()-.5)*spread,y=gap*(Math.floor(i/6)+.5)+(rand()-.5)*spread
 const color=many?['#ff7053','#527ebc','#93b59c','#f4b630','#d888ad'][Math.floor(rand()*5)]:mode==='snow'?'#8aa4bc':'#c68658'
 const shape=mode==='snow'?'<path d="M0 -6V6M-6 0H6M-4 -4L4 4M4 -4L-4 4" stroke="'+color+'" stroke-width="1.3"/>':'<polygon points="'+vertices+'" fill="'+color+'"/>'
 svg+='<g transform="translate('+x+' '+y+') rotate('+(star?(rand()*2-1)*$('#angle').value:0)+') scale('+(many?.55+rand()*.65:star?1:.72)+')" opacity="'+(many?.84:.55)+'">'+shape+'</g>'
 }
 const image='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+side+'" height="'+side+'">'+svg+'</svg>')+'")'
 root.setProperty('--outPattern',mode==='none'?'none':mode==='dots'?'radial-gradient(#6c5d4a30 .9px,transparent 1px)':image)
 root.setProperty('--outSize',mode==='dots'?'6px 6px':side+'px '+side+'px')
 $('#scatter').disabled=!many
}
function style(){
 const v=$('#design').value
 body.dataset.look=v
 $('#pattern').value={club:'snow',paper:'jitter',ticket:'star'}[v]
 $('#notch').value=v==='ticket'?18:0
 root.setProperty('--out',{club:'#e7eef3',paper:'#fff8e4',ticket:'#f4dfcc'}[v])
 $('#scatter').value=75;pattern();requestAnimationFrame(cuts)
}
$('#design').value=body.dataset.look
$('#design').onchange=$('#restore').onclick=style
$('#pattern').onchange=$('#scatter').oninput=pattern
$('#notch').oninput=$('#tip').oninput=cuts
for(const key of ['starSize','point','angle'])$('#'+key).oninput=pattern
const header=$('header')
let bannerUrl
function banner(){
 const [x,y,size,opacity]=[0,1,2,3].map(i=>$('#banner'+i).value)
 header.style.setProperty('--placement',x+'% '+y+'% / auto '+size+'%')
 header.style.setProperty('--alpha',opacity/100)
}
$('#eraseBanner').onclick=()=>{URL.revokeObjectURL(bannerUrl);header.style.removeProperty('--art');$('#bannerFile').value=''}
$('#bannerFile').onchange=e=>{
 const file=e.target.files[0];if(!file)return
 URL.revokeObjectURL(bannerUrl);bannerUrl=URL.createObjectURL(file)
 header.style.setProperty('--art','url("'+bannerUrl+'")');banner()
}
for(let i=0;i<4;i++)$('#banner'+i).oninput=banner
$('#restore').onclick=()=>{for(const el of document.querySelectorAll('#looks input[type=range]'))el.value=el.defaultValue;$('#eraseBanner').click();style()}
new ResizeObserver(cuts).observe(body)
style();window.outsidePattern=pattern;render();route()
})()
;(()=>{
 const pick=document.querySelector('#fruit')
 const mark=document.createElement('span')
 mark.id='citrus'
 mark.setAttribute('aria-hidden','true')
 mark.innerHTML='<svg viewBox="0 0 48 52" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><circle cx="24" cy="29" r="19"/><path fill="currentColor" d="M24 10Q28 0 40 3Q35 12 24 10Z"/><path class="pip" fill="currentColor" stroke-width="4" d="M24 17L27 25L36 25L29 31L32 39L24 34L16 39L19 31L12 25L21 25Z"/></svg>'
 document.body.append(mark)
 pick.onchange=()=>{document.body.dataset.fruit=pick.value}
 document.querySelector('#restore').addEventListener('click',()=>{pick.value='off';pick.onchange()})
})()

