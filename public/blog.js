const greeting=$('#greeting')
const defaultText='홈페이지에 온 걸 환영합니다..'
function greet(text){greeting.textContent=text||defaultText}
greet()
try{greet(draft.getItem('eunho-welcome'))}catch{}
$('#edit').onclick=()=>{
panel('<h3>인사말 수정</h3><input maxlength="60" aria-label="인사말"><p>'+draftNote+'</p><button id="save">저장</button>')
const field=$('article input');field.value=draft.getItem('eunho-welcome')||defaultText;field.select()
$('#save').onclick=()=>{greet(field.value.trim());try{draft.setItem('eunho-welcome',greeting.textContent)}catch{alert('저장할 수 없어 이 화면에서만 변경됩니다.')}modal.close()}
field.onkeydown=e=>{if(e.key==='Enter')$('#save').click()}
}
const credits=[
['감독 · 1인 제작','나연의 앨범 〈NA-sty〉 수록곡을 위한 애니메이션 트랙 비디오입니다.'],
['감독 · 1인 제작','아지카진 매직월드의 〈Memory Overdrive〉 수록곡을 애니메이션 뮤직비디오로 만들었습니다.'],
['1인 제작','홀로라이브 토도로키 하지메의 곡에 맞춰 만든 리릭 비디오입니다.'],
['2D 애니메이션','아지카진 매직월드와 함께 만든 코르티스 1주년 기념 영상에서 2D 애니메이션을 담당했습니다.'],
['캐릭터 디자인 · 2D 애니메이션','SOUSOU와 아윤채의 홍보 영상에 등장하는 캐릭터를 디자인하고 움직임을 그렸습니다.'],
['장면 아트 · 애니메이팅','〈도플갱어〉 편에서 멀티버스 장면의 그림과 움직임을 맡았습니다.']]
const voteKey='easyani-release-v1'
let requested=false,voting=false
async function releasePanel(list){
 list.innerHTML=pages.tool
 const button=list.querySelector('#release'),votes=list.querySelector('#votes')
 try{requested=requested||localStorage.getItem(voteKey)==='1'}catch{}
 function renderVote(){
  button.disabled=requested||voting
  button.textContent=requested?'출시해 ✓':'출시해'
 }
 renderVote()
 const shared=!!backend
 async function count(add){
  if(!shared)return Number(add||requested)
  return backend.call('/rest/v1/rpc/easyani_requests',{method:'POST',body:{add_vote:add},timeout:8000})
 }
 const show=n=>votes.textContent=n.toLocaleString()
 button.onclick=async()=>{
  try{if(localStorage.getItem(voteKey)==='1')requested=true}catch{}
  if(requested||voting){renderVote();return}
  voting=true;renderVote()
  try{
   const n=await count(true)
   requested=true
   try{localStorage.setItem(voteKey,'1')}catch{}
   show(n)
  }catch{votes.textContent='잠시 후 다시 눌러 주세요.'}
  finally{
   voting=false;renderVote()
   if(!list.isConnected&&$('.page-tool'))releasePanel($('.page-tool'))
  }
 }
 try{const n=await count(false);if(votes.textContent==='…')show(n)}
 catch{if(votes.textContent==='…')votes.textContent='–'}
}
