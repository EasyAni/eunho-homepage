(()=>{
const initial={density:33,dots:false,face:'Arial',stroke:0,symbol:'•',width:80,x:10,y:15,ink:'#F75C40',tint:false,print:false,step:6}
let prefs={...initial}
try{Object.assign(prefs,JSON.parse(draft.getItem('eunho-atelier')))}catch{}
// Only migrate the previous default. Explicit choices in the editor take precedence.
if(prefs.symbol==='✳'&&!prefs.symbolChosen)prefs.symbol=initial.symbol
const layer=document.createElement('div');layer.className='artLayer';document.body.prepend(layer)
const slots=[$('#sticker'),document.createElement('canvas')]
const adds=[$('#addArt'),$('#addRight')]
const keys=['png','portfolio']
const originals=[null,null]
let current=0,db
let positions=[{width:prefs.width/3,x:4+prefs.x/3,y:61+prefs.y/4},{width:24,x:71,y:40}]
try{positions=JSON.parse(draft.getItem('art-positions'))||positions}catch{}
const mobile=matchMedia('(max-width:800px)'),guest=$('#guest'),comic=$('#comic')
slots.forEach((c,i)=>{layer.append(c);c.hidden=true;adds[i].hidden=!editing})
function place(){
 slots.forEach((c,i)=>{
 const p=positions[i]
 c.style.opacity=(p.opacity??100)/100
 // On phones the first decoration has its own space beside Guestbook.
 // Keep the author's desktop position untouched.
 if(i===0&&mobile.matches&&!c.hidden&&guest.offsetWidth&&comic.offsetWidth&&!layer.classList.contains('editing')){
  const frame=layer.getBoundingClientRect(),column=comic.getBoundingClientRect(),row=guest.getBoundingClientRect()
  const width=Math.min(p.width*frame.width/100,column.width,(row.height-12)*c.width/c.height)
  c.style.width=width+'px'
  c.style.left=column.left-frame.left+(column.width-width)/2+'px'
  c.style.top=row.top-frame.top+(row.height-width*c.height/c.width)/2+'px'
  return
 }
 c.style.width=p.width+'%'
 c.style.left=Math.min(100-p.width,Math.max(0,p.x))+'%'
 c.style.top=Math.max(0,Math.min(p.y,100-100*c.offsetHeight/layer.offsetHeight))+'%'
 })
 if(editing)try{draft.setItem('art-positions',JSON.stringify(positions))}catch{}
}
function draw(i=current){
 const canvas=slots[i],source=originals[i],prefs=positions[i]
 canvas.style.transform=prefs.flip?'scaleX(-1)':'none';canvas.style.filter='hue-rotate('+(prefs.hue||0)+'deg)'

 if(!source)return
 const w=canvas.width,h=canvas.height,c=canvas.getContext('2d',{willReadFrequently:true})
 c.clearRect(0,0,w,h);c.drawImage(source,0,0,w,h)
 if(prefs.print){
 const data=c.getImageData(0,0,w,h).data
 c.clearRect(0,0,w,h)
 const step=Math.max(2,Math.round(prefs.step*w/300))
 for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
 const k=(y*w+x)*4,a=data[k+3]/255
 if(!a)continue
 const [r,g,b]=data.subarray(k,k+3)
 c.fillStyle=prefs.tint?prefs.ink:'rgb('+r+','+g+','+b+')'
 c.globalAlpha=a;c.beginPath();c.arc(x,y,step*.58*Math.sqrt(1-(.21*r+.72*g+.07*b)/255),0,7);c.fill()
 }
 c.globalAlpha=1
 }else if(prefs.tint){c.globalCompositeOperation='source-in';c.fillStyle=prefs.ink;c.fillRect(0,0,w,h);c.globalCompositeOperation='source-over'}
}
function apply(){
 const css=document.body.style
 css.setProperty('--grain',prefs.dots?'radial-gradient(rgb(0 0 0 / '+prefs.density+'%) .8px,transparent 1px)':'none')
 css.setProperty('--face',prefs.face);css.setProperty('--weight',prefs.face==='Jua'?400:700)
 css.setProperty('--stroke',prefs.stroke+'px')
 css.setProperty('--symbol','"'+prefs.symbol+'"')
 if(editing)try{draft.setItem('eunho-atelier',JSON.stringify(prefs))}catch{}
 place()
}
const artDefaults={opacity:100,flip:false,hue:0,print:false,tint:false,ink:'#F75C40',step:6}
positions=positions.map((p,i)=>({...artDefaults,...(i?{}:{ink:prefs.ink,tint:prefs.tint,print:prefs.print,step:prefs.step}),...p}))
function loadArt(file,i){
 if(!file){originals[i]=null;slots[i].hidden=true;adds[i].hidden=!editing;return}
 const img=new Image(),url=URL.createObjectURL(file)
 img.onload=()=>{const c=slots[i];originals[i]=img;URL.revokeObjectURL(url);c.width=Math.min(img.width,1200);c.height=Math.max(1,Math.round(c.width*img.height/img.width));c.hidden=false;adds[i].hidden=true;draw(i);place()}
 img.src=url
}
if(window.snapshot){keys.forEach((key,i)=>{const src=snapshot.stickers[key];if(src)fetch(src).then(r=>r.ok?r.blob():Promise.reject(r.status)).then(b=>loadArt(b,i)).catch(console.warn)})}
else{const req=indexedDB.open('eunho-stickers',1)
req.onupgradeneeded=()=>req.result.createObjectStore('images')
req.onsuccess=()=>{db=req.result;keys.forEach((key,i)=>{const r=db.transaction('images').objectStore('images').get(key);r.onsuccess=()=>loadArt(r.result,i)})}}
apply()
const layoutObserver=new ResizeObserver(place)
for(const target of [layer,guest,comic])layoutObserver.observe(target)
mobile.addEventListener('change',place)
if(!editing)return
const form=palette
form.hidePopover();form.popover='manual'
form.insertAdjacentHTML('afterbegin','<div class="handle">⠿　시안 설정　·　드래그 이동<button aria-label="설정 닫기">×</button></div>')
$('.handle button').onclick=()=>form.hidePopover()
function drag(el,start,move){
 el.onpointerdown=e=>{
 if(e.target.closest('button'))return
 el.setPointerCapture(e.pointerId);const info=start()
 el.onpointermove=p=>move(info,p.clientX-e.clientX,p.clientY-e.clientY)
 el.onlostpointercapture=()=>el.onpointermove=null
 }}
function panelAt(x,y){form.style.inset=Math.max(0,Math.min(y,innerHeight-form.offsetHeight))+'px auto auto '+Math.max(0,Math.min(x,innerWidth-form.offsetWidth))+'px'}
drag($('.handle'),()=>form.getBoundingClientRect(),(r,x,y)=>panelAt(r.left+x,r.top+y))
form.ontoggle=()=>{if(form.matches(':popover-open'))panelAt(form.offsetLeft,form.offsetTop)}
window.addEventListener('resize',()=>{if(form.matches(':popover-open'))panelAt(form.offsetLeft,form.offsetTop)})
slots.forEach((canvas,i)=>drag(canvas,()=>[canvas.offsetLeft,canvas.offsetTop],([l,t],dx,dy)=>{
 const p=positions[i];p.x=(l+dx)*100/layer.offsetWidth;p.y=(t+dy)*100/layer.offsetHeight;place()
}))
const tools=document.createElement('div')
tools.className='tools'
tools.innerHTML=`<label>두들 망점<input type="checkbox" data-p="dots"></label>
<label>망점 농도<input type="range" min="0" max="100" data-p="density"></label>
<label>제목 기호<select data-p="symbol"><option>✳</option><option>•</option><option>✿</option><option>◇</option><option value="">없음</option></select></label>
<label>로고 글꼴<select data-p="face"><option>Arial</option><option value="Jua">주아 · 둥근</option><option>Georgia</option></select></label>
<label>로고 두께<input type="range" min="0" max="3" step=".1" data-p="stroke"></label>
<details><summary>PNG 배치 · 색상</summary><select id="slot"><option>만화 왼쪽</option><option>포트폴리오 오른쪽</option></select>
<input id="pngFile" type="file" accept="image/png">
<label>크기<input type="range" min="3" max="100" data-p="width"></label>
<label><span>불투명도 <output id="artAlpha"></output></span><input type="range" min="0" max="100" data-p="opacity" aria-label="PNG 불투명도"></label>
<label>좌우 반전<input type="checkbox" data-p="flip"></label><label>색상 회전<input type="range" min="-180" max="180" data-p="hue"></label><label>단색 입히기<input type="checkbox" data-p="tint"></label>
<label>잉크색<input type="color" data-p="ink"></label>
<label>망점화<input type="checkbox" data-p="print"></label>
<label>점 간격<input type="range" min="2" max="18" data-p="step"></label>
<button id="pick">스포이드</button><button id="clearArt">PNG 지우기</button>
<p>선택한 그림을 드래그하세요. 편집을 접으면 본문 뒤에 놓입니다. ${draftNote}</p></details>`
fields.before(tools)
function sync(){
 const merged={...prefs,...positions[current]}
 tools.querySelectorAll('[data-p]').forEach(el=>{const k=el.dataset.p;el[el.type==='checkbox'?'checked':'value']=merged[k]})
 $('#artAlpha').value=merged.opacity+'%'
}
sync()
tools.oninput=e=>{
 const el=e.target,k=el.dataset.p
 if(!k)return
 if(k==='symbol')prefs.symbolChosen=true
 const dest=el.closest("details")?positions[current]:prefs
 dest[k]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value
 if(k==='opacity'){$('#artAlpha').value=dest.opacity+'%';place();return}
 apply();draw()
}
function put(file){
 loadArt(file,current)
 if(!db)return
 const tx=db.transaction('images','readwrite'),store=tx.objectStore('images')
 if(file)store.put(file,keys[current]);else store.delete(keys[current])
 tx.onabort=()=>alert('브라우저 저장 공간을 확인해 주세요.')
}
$('#pngFile').onchange=e=>{const f=e.target.files[0];if(f&&f.type==='image/png'){put(f);tools.querySelector('details').open=true;slots[current].classList.add('selected')}}
const options=tools.querySelector('details')
function choose(i){current=i;$('#slot').selectedIndex=i;slots.forEach((c,j)=>c.classList.toggle('selected',i===j));sync()}
function toggle(){layer.classList.toggle('editing',options.open&&form.matches(':popover-open'));place()}
form.addEventListener('toggle',toggle);options.ontoggle=toggle
$('#slot').onchange=e=>choose(e.target.selectedIndex)
choose(0)
adds.forEach((add,i)=>add.onclick=()=>{form.showPopover();options.open=true;choose(i);$('#pngFile').click()})
$('#clearArt').onclick=()=>{put(null);$('#pngFile').value=''}
$('#pick').onclick=async()=>{
 if(!window.EyeDropper){$('[data-p=ink]').click();return}
 try{positions[current].ink=(await new EyeDropper().open()).sRGBHex;positions[current].tint=true;sync();apply();draw()}catch{}
}
$('#reset').addEventListener('click',()=>{prefs={...initial};apply();draw();sync()})

})()
