const $=s=>document.querySelector(s),theme=document.body.className
const items=[['849a0f90','논 위에 구름 한 점'],['3a9ab9b1','분홍색 선으로'],['dd226339','헤드폰과 기타'],['bc1032ec','파란 목도리'],['e46b87f5','커튼 틈'],['c804f733','HEAD LOCK'],['d85681e6','색연필 낙서'],['doodle','움직임 연습'],['81678005','Blue Bird'],['539215f7','달력'],['65e1cb58','파란 밤'],['6438882d','붉은 여우'],['dcb2e73e','산책'],['3833612f','Book']]
const works=[
[0,'2026.11','나연 (TWICE)','SHiVER','FoJ-CYXPuZ0'],
[1,'2026.04','아지카진 매직월드','Soyongdori','3XcLGvRGudg'],
[2,'2025.09','토도로키 하지메','CHACHAMONYA','erTbmrY9nUs'],
[3,'2026.08','코르티스 (CORTIS)','1주년 기념 영상','DcZpmBrhVLf'],
[4,'2025.11','SOUSOU × 아윤채','홍보 영상','DReqK66km1k'],
[5,'2026.02','소피의 마법일기','도플갱어 편','DVRMyJ_jyiK']].sort((a,b)=>b[1].localeCompare(a[1]))
let expanded=false
function gallery(){
$('#cards').innerHTML=works.slice(0,expanded?works.length:(document.body.dataset.limit||4)).map(([id,date,name,title,key])=>'<a target="_blank" rel="noopener" href="'+(id<3?'https://www.youtube.com/watch?v='+key:'https://www.instagram.com/reel/'+key+'/')+'"><img src="assets/p'+id+'.png" alt="'+title+'"><small>'+date+'　↗</small><strong>'+name+'</strong><span>'+title+'</span></a>').join('')
$('#more').textContent=expanded?'접기 −':'전체 6편 ＋'}
gallery();$('#more').onclick=()=>{expanded=!expanded;gallery()}
let idx={desk:0,garden:1,pop:2,line:0,free:2,round:1}[theme],timer
function media(n,thumb=false){let [src,alt]=items[n];return src==='doodle'?'<video muted loop playsinline '+(thumb?'preload="metadata"':'autoplay')+' src="assets/doodle.mp4" aria-label="'+alt+'"></video>':'<img '+(thumb?'loading="lazy" ':'')+'alt="'+alt+'" src="assets/'+src+'.png">'}
function tiles(arr){return arr.map(n=>'<button aria-label="'+items[n][1]+'" data-n="'+n+'" class="'+(n===idx?'active':'')+'">'+media(n,true)+'</button>').join('')}
// Keep original media slot numbers stable when a drawing is removed.
const removedDrawings=new Set(JSON.parse(draft.getItem('removedDrawings')||'[]'))
const drawings=()=>items.map((_,i)=>i).filter(i=>!removedDrawings.has(i))
function show(n){
 const ids=drawings(),count=ids.length
 idx=ids.includes(n)?n:ids[0]
 const pos=ids.indexOf(idx)
 $('#big').innerHTML=count?media(idx):'등록된 낙서가 없습니다.'
 $('#big').disabled=!count
 $('#caption').textContent=count?items[idx][1]:''
 $('#num').textContent=String(pos+1).padStart(2,'0')+' / '+count
 const start=Math.max(0,Math.min(count-8,pos-5))
 $('#rail').innerHTML=tiles(ids.slice(start,start+8))
 for(const key of ['prev','next','auto'])$('#'+key).disabled=count<2
 if(count<2&&timer)auto(false)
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
 panel(media(i))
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
  screen.setAttribute('aria-label',items[i][1]+' '+label)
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
$('#big').onclick=()=>expandDrawing(idx)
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
function read(n){panel('<div class="reader"><button id="before">←</button> 은호호하하　'+(n+1)+' / 4 <button id="after">→</button></div><img src="assets/page-0'+[1,3,4,5][n]+'.png" alt="은호호하하 미리보기">');$('#before').onclick=()=>read((n+3)%4);$('#after').onclick=()=>read((n+1)%4)}
$('#read').onclick=()=>read(0)
const pages={tool:'<h3>EasyAni</h3><p>그림과 애니메이션을 만드는 툴을 개발하고 있어요.</p><img src="assets/7b59cc34.png" alt="이지애니 작업 화면">',games:'<h3>Games</h3>준비 중입니다.',about:'<h3>김은호 / eunho</h3><p>그림과 애니메이션을 만듭니다.</p><a href="mailto:keh99428@naver.com">keh99428@naver.com</a>'}
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>panel(pages[b.dataset.open]))


