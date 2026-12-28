const $=s=>document.querySelector(s),theme=document.body.className
const items=[['849a0f90','논 위에 구름 한 점'],['3a9ab9b1','분홍색 선으로'],['dd226339','헤드폰과 기타'],['bc1032ec','파란 목도리'],['e46b87f5','커튼 틈'],['c804f733','HEAD LOCK'],['d85681e6','색연필 낙서'],['doodle','움직임 연습'],['81678005','Blue Bird'],['539215f7','달력'],['65e1cb58','파란 밤'],['6438882d','붉은 여우'],['dcb2e73e','산책'],['3833612f','Book']]
function setTone(img,raw){
 if(!/^-?\d{1,3},\d{1,3},\d{1,3},\d{1,3}$/.test(raw))return
 const [h,s,b,c]=raw.split(',').map(Number)
 if(Math.abs(h)>180||Math.max(s,b,c)>200)return
 if(raw==='0,100,100,100'){delete img.dataset.tone;img.style.filter='';return}
 img.dataset.tone=raw
 img.style.filter='hue-rotate('+h+'deg) saturate('+s+'%) brightness('+b+'%) contrast('+c+'%)'
}
function tonePicker(onChange){
 const panel=element('div',null,'toneControls')
 const defaults='0,100,100,100'
 function loadTone(value){
  value.split(',').forEach((v,i)=>{sliders[i].value=v;sliders[i].nextSibling.textContent=v+(i?'%':'°')})
 }
 function adjust(){
  const value=sliders.map(s=>s.value).join(',')
  loadTone(value);onChange(value)
 }
 const sliders=['색조','채도','밝기','대비'].map((name,i)=>{
  const row=element('label',name),input=element('input')
  input.type='range';input.min=i?0:-180;input.max=i?200:180
  input.oninput=adjust;row.append(input,element('span'));panel.append(row)
  return input
 })
 panel.append(action('초기화',()=>{loadTone(defaults);adjust()}))
 loadTone(defaults)
 return {panel,loadTone,defaults}
}
function tonePreview(target,initial,anchor){
 const {panel,loadTone,defaults}=tonePicker(change)
 let value=initial||defaults
 function change(v){
  value=v;setTone(target,v)
  if(!target.style.filter)target.style.filter='none'
 }
 const toggle=action('◐ 색조 보정',()=>panel.hidden=!panel.hidden)
 toggle.className='toneButton'
 panel.hidden=true
 anchor.after(toggle,panel)
 loadTone(value);change(value)
 return ()=>value
}
const builtInCount=items.length
for(const d of backend?.doodles||[])items.push([d.id,d.title,d.path,d.tone])
const doodleTitles=JSON.parse(draft.getItem('doodleTitles')||'{}')
for(const item of items)if(doodleTitles[item[0]])item[1]=doodleTitles[item[0]]
const attrTitle=text=>text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const works=[
[0,'2026.11','나연 (TWICE)','SHiVER','FoJ-CYXPuZ0'],
[1,'2026.04','아지카진 매직월드','Soyongdori','3XcLGvRGudg'],
[2,'2025.09','토도로키 하지메','CHACHAMONYA','erTbmrY9nUs'],
[3,'2026.08','코르티스 (CORTIS)','1주년 기념 영상','DcZpmBrhVLf'],
[4,'2025.11','SOUSOU × 아윤채','홍보 영상','DReqK66km1k'],
[5,'2026.02','소피의 마법일기','도플갱어 편','DVRMyJ_jyiK']].sort((a,b)=>b[1].localeCompare(a[1]))
let idx={desk:0,garden:1,pop:2,line:0,free:2,round:1}[theme],timer
function media(n,thumb=false){let [src,alt,path]=items[n];alt=attrTitle(alt)
 if(path){
  const url=attrTitle(backend.fileUrl(path))
  return path.endsWith('.mp4')?'<video muted loop playsinline '+(thumb?'preload="metadata"':'autoplay')+' src="'+url+'" aria-label="'+alt+'"></video>':'<img '+(thumb?'loading="lazy" ':'')+'alt="'+alt+'" src="'+url+'">'
 }
 return src==='doodle'?'<video muted loop playsinline '+(thumb?'preload="metadata"':'autoplay')+' src="assets/doodle.mp4?v=compact2" aria-label="'+alt+'"></video>':'<img '+(thumb?'loading="lazy" ':'')+'alt="'+alt+'" src="assets/'+src+'.webp">'}
function tiles(arr){return arr.map(n=>'<button aria-label="'+attrTitle(items[n][1])+'" data-n="'+n+'" class="'+(n===idx?'active':'')+'">'+media(n,true)+'</button>').join('')}
// Keep original media slot numbers stable when a drawing is removed.
const removedDrawings=new Set(JSON.parse(draft.getItem('removedDrawings')||'[]'))
function drawings(includeTrash=false){
 const order=[]
 for(let i=items.length-1;i>=builtInCount;i--)order.push(i)
 for(let i=0;i<builtInCount;i++)order.push(i)
 const sorted=ordered('doodles',order,i=>items[i][0])
 return includeTrash?sorted:sorted.filter(i=>!removedDrawings.has(i))
}
const compactRail=matchMedia('(max-width:800px)')
function renderRail(ids,pos){
 const size=compactRail.matches?6:8
 // Keep the current drawing in view with two more to its right when possible.
 const start=Math.max(0,Math.min(ids.length-size,pos-(size-3)))
 const rail=$('#rail')
 rail.style.gridTemplateColumns='repeat('+size+',1fr)'
 rail.innerHTML=tiles(ids.slice(start,start+size))
}
compactRail.addEventListener('change',()=>{
 const ids=drawings()
 renderRail(ids,ids.indexOf(idx))
})
function show(n){
 const ids=drawings(),count=ids.length
 idx=ids.includes(n)?n:ids[0]
 const pos=ids.indexOf(idx)
 $('#big').innerHTML=count?media(idx):'등록된 낙서가 없습니다.'
 $('#big').disabled=!count
 $('#caption').textContent=count?items[idx][1]:''
 $('#num').textContent=String(pos+1).padStart(2,'0')+' / '+count
 renderRail(ids,pos)
 for(const key of ['prev','next','auto'])$('#'+key).disabled=count<2
 if(count<2&&timer)auto(false)
}
function registerDoodle(row){
 const slot=items.push([row.id,row.title,row.path,row.tone])-1
 $('#targetPhoto').add(new Option('두들 · '+row.title,'d'+slot),0)
 auto(false);show(slot)
}
function step(by){
 const ids=drawings()
 show(ids[(ids.indexOf(idx)+by+ids.length)%ids.length])
}
show(idx)
const modal=$('dialog')
function panel(html){$('article').innerHTML=html;if(!modal.open)modal.showModal()}
modal.onclose=()=>$('article').replaceChildren()
$('#list').onclick=()=>panel('<h3>Doodle Index</h3><div class="tiles">'+tiles(drawings())+'</div>')
document.addEventListener('click',e=>{let button=e.target.closest('[data-n]');if(button){show(+button.dataset.n);modal.close()}})
function expandDrawing(i){
 const wrap=document.createElement('div')
 wrap.innerHTML=media(i)
 displayMedia(wrap.firstElementChild,items[i][1])
}
function displayMedia(node,name){
 panel('')
 $('article').append(node)
 const video=$('article>video')
 if(!video)return
 const player=document.createElement('div')
 player.className='film'
 player.innerHTML='<button class="screen" tabindex="-1"></button><div class="transport"><button class="playPause"></button><input type="range" min="0" max="1000" value="0" aria-label="재생 위치" disabled></div>'
 video.replaceWith(player)
 const screen=player.querySelector('.screen'),button=player.querySelector('.playPause'),seek=player.querySelector('input')
 screen.append(video)
 const sync=()=>{
  const label=video.paused?'재생':'일시정지'
  button.setAttribute('aria-label',label)
  screen.setAttribute('aria-label',name+' '+label)
  player.classList.toggle('paused',video.paused)
 }
 const toggle=()=>{
  if(video.paused)video.play().catch(sync)
  else video.pause()
 }
 screen.onclick=button.onclick=toggle
 video.onplay=video.onpause=sync
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 function progress(){
  if(!Number.isFinite(video.duration)||!video.duration)return
  seek.disabled=false
  seek.value=Math.round(1000*video.currentTime/video.duration)
  seek.style.setProperty('--progress',seek.value/10+'%')
  seek.setAttribute('aria-valuetext',clock(video.currentTime)+' / '+clock(video.duration))
 }
 seek.oninput=()=>{
  video.currentTime=video.duration*seek.value/1000
  progress()
 }
 video.ontimeupdate=video.ondurationchange=progress
 player.onkeydown=e=>{
  if(e.code==='Space'&&e.target===seek){e.preventDefault();toggle()}
 }
 sync();progress()
}
$('#big').onclick=()=>{
 const caption=$('#caption')
 const fullTitle=caption.scrollWidth>caption.clientWidth?caption.textContent:''
 expandDrawing(idx)
 if(fullTitle)$('article').append(element('div',fullTitle,'doodleCaption'))
}
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1)
function auto(on){
 clearInterval(timer)
 timer=on?setInterval(()=>{if(!modal.open&&!document.hidden&&!document.body.classList.contains('inside'))step(1)},8000):null
 const button=$('#auto')
 button.textContent=on?'Ⅱ 멈춤':'▶ 자동'
 button.setAttribute('aria-pressed',String(on))
 button.title=on?'자동 넘김 멈추기':'8초마다 다음 그림 보기'
}
$('#auto').onclick=()=>auto(!timer)
const pages={tool:'<section class="releaseBox"><strong>EasyAni</strong><p>언젠가 공개할지도..?</p><button id="release" type="button">출시해</button><output id="votes" aria-label="출시 요청 수" aria-live="polite">…</output></section>',games:'<h3>Games</h3>준비 중입니다.',about:'<h3>김은호 / eunho</h3><p>그림과 애니메이션을 만듭니다.</p><a href="mailto:keh99428@naver.com">keh99428@naver.com</a>'}
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>panel(pages[b.dataset.open]))


