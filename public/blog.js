const greeting=$('#greeting')
const defaultText='홈페이지에 온 걸 환영합니다..'
function greet(text){greeting.textContent=text||defaultText}
greet()
try{greet(localStorage.getItem('eunho-welcome'))}catch{}
$('#edit').onclick=()=>{
panel('<h3>인사말 수정</h3><input maxlength="60" aria-label="인사말"><p>시안용으로 이 브라우저에만 저장됩니다.</p><button id="save">저장</button>')
const field=$('article input');field.value=greeting.textContent;field.select()
$('#save').onclick=()=>{greet(field.value.trim());try{localStorage.setItem('eunho-welcome',greeting.textContent)}catch{alert('저장할 수 없어 이 화면에서만 변경됩니다.')}modal.close()}
field.onkeydown=e=>{if(e.key==='Enter')$('#save').click()}
}
const credits=[
['감독 · 1인 제작','나연의 앨범 〈NA-sty〉 수록곡을 위한 애니메이션 트랙 비디오입니다.'],
['감독 · 1인 제작','아지카진 매직월드의 〈Memory Overdrive〉 수록곡을 애니메이션 뮤직비디오로 만들었습니다.'],
['1인 제작','홀로라이브 토도로키 하지메의 곡에 맞춰 만든 리릭 비디오입니다.'],
['2D 애니메이션','아지카진 매직월드와 함께 만든 코르티스 1주년 기념 영상에서 2D 애니메이션을 담당했습니다.'],
['캐릭터 디자인 · 2D 애니메이션','SOUSOU와 아윤채의 홍보 영상에 등장하는 캐릭터를 디자인하고 움직임을 그렸습니다.'],
['장면 아트 · 애니메이팅','〈도플갱어〉 편에서 멀티버스 장면의 그림과 움직임을 맡았습니다.']]
function details(index){
const [id,date,name,title,key]=works[index]
const [role,description]=credits[id]
const link=$('#cards').children[index].href
panel(`<div class="detail"><small>PORTFOLIO　/　${date}</small><h3>${name}　〈${title}〉</h3><div class="role">담당　<strong>${role}</strong></div><p>${description}</p><a class="watch" href="${link}" target="_blank" rel="noopener"><img src="assets/p${id}.png" alt="${title}"><b>▶</b><span>${id<3?'YouTube':'Instagram'}에서 영상 보기 ↗</span></a></div>`)
}
$('#cards').addEventListener('click',e=>{
const a=e.target.closest('a')
if(!a)return
e.preventDefault()
details([...$('#cards').children].indexOf(a))})
$('.entry[href="#works"]').onclick=e=>{e.preventDefault();details(0)}
if(location.hash==='#preview')details(0)
const icon='<img class="tool-icon" src="assets/easyani.png" alt="">'
$('.ad svg').outerHTML=icon
pages.tool=pages.tool.replace('<h3>','<h3>'+icon)
