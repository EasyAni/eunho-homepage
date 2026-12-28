const ranges=[...document.querySelectorAll('#palette input')]
let settings=[];function paint(){
const [h,s,b,col,white]=settings
function rgb(sat,val){
return [5,3,1].map(n=>{const k=(n+h/60)%6;return Math.round(255*val/100*(1-sat/100*Math.max(0,Math.min(k,4-k,1))))})}
const [r,g,blue]=rgb(s,b)
const hex='#'+[r,g,blue].map(v=>v.toString(16).padStart(2,'0')).join('')
const css=document.body.style
css.setProperty('--accent',hex)
css.setProperty('--soft','rgb('+rgb(s,Math.min(b,63))+')')
css.setProperty('--contrast',r*.299+g*.587+blue*.114>145?'black':'white')
css.setProperty('--matte',white?'white':'#909090')
$('.ad').classList.toggle('color',col)
$('#hex').textContent=hex.toUpperCase()
ranges.forEach((r,i)=>{r.value=settings[i];r.nextElementSibling.textContent=settings[i]+(i?'%':'°')})
ranges[0].style.background='linear-gradient(to right,red,yellow,lime,cyan,blue,magenta,red)'
ranges[1].style.background='linear-gradient(to right,white,rgb('+rgb(100,100)+'))'
ranges[2].style.background='linear-gradient(to right,black,rgb('+rgb(s,100)+'))'
}
const editing=canEdit,rose=location.search==='?rose'
const root=document.documentElement.style
const init={accent:rose?'#FF5959':'#F75C40',size:rose?46:72,curve:0,in:'#fffdf8',out:'#e7eef3',matte:'#909090',inPattern:'none',outPattern:'snow',col:false,bio:$('#copy').textContent}
let cfg={...init}
try{if(!rose)Object.assign(cfg,JSON.parse(draft.getItem('studio-theme2')))}catch{}
function save(){if(editing)try{draft.setItem('studio-theme2',JSON.stringify(cfg))}catch{}}
function useHex(hex){
const [r,g,b]=hex.slice(1).match(/../g).map(t=>parseInt(t,16)/255)
const max=Math.max(r,g,b),d=max-Math.min(r,g,b)
const h=!d?0:max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d
settings=[(h*60+360)%360,max?100*d/max:0,max*100,cfg.col,false]
}
const palette=$('#palette')
$('#bg').parentElement.remove()
palette.insertAdjacentHTML('beforeend','<div class="opts"><button class="preset" style="--c:#F75C40">#F75C40</button> <button class="preset" style="--c:#FF5959">#FF5959</button></div><div class="opts" id="fields"></div>')
const fields=$('#fields')
for(const [key,name] of Object.entries({accent:'포인트',matte:'두들 배경',size:'로고 크기',curve:'모서리',in:'내부색',inPattern:'내부 패턴',out:'외부색',outPattern:'외부 패턴'})){
const ctrl=key.endsWith('Pattern')?'<select><option value="none">없음</option><option value="dots">망점</option><option value="grid">격자</option><option value="stripe">사선</option>'+(key==='outPattern'?'<option value="snow">눈꽃</option>':'')+'</select>':key==='size'?'<input type="range" min="36" max="100">':key==='curve'?'<input type="range" min="0" max="36">':'<input type="color">'
fields.insertAdjacentHTML('beforeend','<label>'+name+ctrl.replace('>',' data-key="'+key+'">')+'<output></output></label>')}
for(const [id,name] of [['in','내부 이미지'],['out','외부 이미지'],['portrait','프로필']]){
fields.insertAdjacentHTML('beforeend','<label>'+name+'<input type="file" accept="image/*" id="'+id+'File"></label>')
$('#'+id+'File').onchange=e=>{const f=e.target.files[0];if(!f)return
const value='url("'+URL.createObjectURL(f)+'")'
if(id==='portrait')$('.portrait').style.background=value+' center / cover'
else root.setProperty('--'+id+'Image',value)}}
fields.insertAdjacentHTML('beforeend','<small>이미지는 현재 탭에서만 미리 봅니다.</small>')
function render(){
useHex(cfg.accent);paint()
settings.slice(0,3).forEach((v,i)=>ranges[i].nextElementSibling.textContent=Math.round(v)+(i?'%':'°'))
document.body.style.setProperty('--matte',cfg.matte)
for(const id of ['in','out']){
root.setProperty('--'+id,cfg[id])
let pattern=cfg[id+'Pattern']
if(pattern==='snow'){window.outsidePattern?.();continue}
root.setProperty('--'+id+'Pattern',({dots:'radial-gradient(#5e47301f .8px,transparent 1px)',grid:'repeating-conic-gradient(#59482e15 0 25%,transparent 0 50%)',stripe:'repeating-linear-gradient(45deg,#5551 0 1px,transparent 1px 7px)'})[pattern]||'none')
root.setProperty('--'+id+'Size',pattern==='dots'?'6px 6px':pattern==='grid'?'24px 24px':'auto')}
for(const k of ['size','curve'])root.setProperty('--'+k,cfg[k]+'px')
document.querySelectorAll('[data-key]').forEach(el=>{el.value=cfg[el.dataset.key];if(el.type==='range')el.nextElementSibling.textContent=el.value})
const portrait=$('#bio .portrait')
setTone(portrait,cfg.photoTone||'0,0,100,100')
if(!portrait.style.filter)portrait.style.filter='none'
$('#copy').textContent=cfg.bio
save()}
fields.oninput=e=>{let k=e.target.dataset.key;if(k){cfg[k]=e.target.value;render()}}
ranges.forEach((r,i)=>r.oninput=()=>{settings[i]=+r.value;paint();cfg.accent=$('#hex').textContent;render()})
document.querySelectorAll('.preset').forEach(b=>b.onclick=()=>{cfg.accent=b.textContent;render()})
$('#mode').onclick=()=>{cfg.col=!cfg.col;render()}
$('#reset').onclick=()=>{cfg={...init};for(const k of ['in','out'])root.removeProperty('--'+k+'Image');$('.portrait').style.background='';fields.querySelectorAll('input[type=file]').forEach(f=>f.value='');render()}
$('#write').hidden=$('#edit').hidden=!editing
$('#write').onclick=()=>{
 panel(`<h3>프로필 수정</h3><form id="guestForm" class="profileEditor">
 <div class="profilePhoto"><div></div><button type="button" data-pick>사진 교체</button>
 <input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif"><output role="status"></output></div>
 <select aria-label="언어"></select><textarea aria-label="소개글" rows="5" maxlength="600"></textarea>
 <small>프로필 너비로 미리 보기</small><p id="bioPreview"></p><small></small>
 <div><button type="submit">저장</button> <button type="button" data-cancel>취소</button></div></form>`)
 const form=$('#guestForm'),area=form.querySelector('textarea'),pick=form.querySelector('select'),preview=$('#bioPreview')
 const photo=$('#bio .portrait').cloneNode(false),file=form.querySelector('[type=file]'),status=form.querySelector('output')
 const submit=form.querySelector('[type=submit]'),choose=form.querySelector('[data-pick]')
 form.querySelector('.profilePhoto>div').replaceWith(photo)
 const photoTone=tonePreview(photo,cfg.photoTone||'0,0,100,100',form.querySelector('.profilePhoto'))
 let pending,src,closed=false
 modal.addEventListener('close',()=>{closed=true;if(src)URL.revokeObjectURL(src)},{once:true})
 form.querySelector('[data-cancel]').onclick=()=>modal.close()
 choose.onclick=()=>file.click()
 file.onchange=async()=>{
  const original=file.files[0]
  if(!original)return
  file.value=''
  if(!/^image\/(png|jpeg|webp|gif)$/.test(original.type)){status.textContent='PNG, JPG, WebP, GIF 사진을 선택해 주세요.';return}
  choose.disabled=submit.disabled=true
  let next
  try{
   const blob=await prepareMedia(original,text=>status.textContent=text)
   next=URL.createObjectURL(blob)
   const check=new Image();check.src=next;await check.decode()
   if(closed)return
   if(src)URL.revokeObjectURL(src)
   src=next;next=null;pending=blob
   photo.style.background='url("'+src+'") center / cover'
  }catch(err){status.textContent=err.message||'사진을 읽지 못했습니다.'}
  finally{if(next)URL.revokeObjectURL(next);choose.disabled=submit.disabled=false}
 }
 const values={ko:cfg.bio,...cfg.translatedBio}
 const style=getComputedStyle($('#copy'))
 Object.assign(preview.style,{width:style.width,font:style.font,lineHeight:style.lineHeight,whiteSpace:'pre-line',wordBreak:style.wordBreak,overflowWrap:'anywhere',margin:'0'})
 for(const [code,label] of Object.entries({ko:'한국어',en:'English',ja:'日本語',fr:'Français'}))pick.add(new Option(label,code))
 pick.value=document.documentElement.lang||'ko'
 function load(){area.value=values[pick.value]??window.bioText(pick.value,values.ko,{});preview.textContent=area.value}
 pick.onchange=load;load()
 area.oninput=()=>{
  if(pick.value==='ko'&&values.ko!==area.value)for(const code of ['en','ja','fr'])delete values[code]
  values[pick.value]=area.value;preview.textContent=area.value
 }
 form.querySelector('small:last-of-type').textContent=draftNote
 form.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  submit.disabled=true
  try{
   if(pending)await savePortrait(pending)
   const {ko,...translations}=values
   cfg.photoTone=photoTone();cfg.bio=ko;cfg.translatedBio=translations;render();modal.close()
  }catch(err){status.textContent=err.message;submit.disabled=false}
 }
}
items.unshift(...items.splice(7,1));render();show(drawings()[0])
