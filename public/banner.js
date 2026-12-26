;(()=>{
const layer=document.querySelector('#motifs')||document.createElement('div')
layer.id='motifs';layer.ariaHidden='true'
document.querySelector('header').prepend(layer)
function slice(small,count=8){
const wedges=Array.from({length:count},(_,i)=>'<path transform="rotate('+i*360/count+')" d="M-3 -14 Q0 -22 3 -14 L46 -119 Q49 -128 39 -131 Q0 -142 -39 -131 Q-49 -128 -46 -119Z"/>').join('')
if(small)return '<svg aria-hidden="true" viewBox="-160 -160 320 320"><circle r="157" fill="#fff7c1"/><g fill="#ff8627">'+wedges+'</g></svg>'
return '<svg viewBox="-160 -160 320 320"><defs><pattern id="pulp" width="4.6" height="4.6" patternUnits="userSpaceOnUse"><circle cx="2.3" cy="2.3" r="1.35" fill="#ffbd62"/></pattern></defs><circle r="151" fill="none" stroke="url(#pulp)" stroke-width="11"/><g fill="url(#pulp)">'+wedges+'</g></svg>'
}
const logoMark=document.querySelector('header .logo > span:not(.wordmark)')
layer.innerHTML=slice(false)+
'<svg viewBox="-56 -56 112 112" fill="#ffa039"><circle r="8"/>'+Array.from({length:5},(_,i)=>'<path transform="rotate('+(i*72+24)+')" d="M-6 -3 C-3 -16 -16 -23 -15 -37 C-14 -56 14 -56 15 -37 C16 -23 3 -16 6 -3Z"/>').join('')+'</svg>'+
'<svg viewBox="0 0 64 32" fill="#ffcb61"><circle cx="15" cy="19" r="12"/><circle cx="53" cy="8" r="4.6"/></svg>'
const tool=document.querySelector('#motifTool'),sel=tool.querySelector('#part'),inputs=[...tool.querySelectorAll('input:not([id])')]
const mode=tool.querySelector('#orangeMode'),width=tool.querySelector('#petalWidth')
try{mode.value=draft.getItem('orange-style')||'flesh';width.value=draft.getItem('petal-width')||90}catch{}
const alpha=tool.querySelector('#dotAlpha'),screenDots=tool.querySelector('#dotScreen'),dots=layer.children[2]
dots.insertAdjacentHTML('afterbegin','<defs><pattern id="citrusDots" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="#ffcb61"/></pattern></defs>')
try{alpha.value=draft.getItem('dotAlpha')??100;screenDots.checked=draft.getItem('dotScreen')==='true'}catch{}
function paintDots(){
 dots.style.opacity=alpha.value/100
 dots.setAttribute('fill',screenDots.checked?'url(#citrusDots)':'#ffcb61')
 try{draft.setItem('dotAlpha',alpha.value);draft.setItem('dotScreen',screenDots.checked)}catch{}
}
alpha.oninput=screenDots.onchange=paintDots
paintDots()
const controls=['gapP','sizeP','roundP','countP'].map(id=>tool.querySelector('#'+id))
controls.forEach(c=>{try{c.value=draft.getItem('logo-'+c.id)??c.value}catch{}c.oninput=decorate})
const corner=document.createElement('div')
corner.id='cornerFruit';corner.ariaHidden='true';document.body.prepend(corner)
const fields=[...tool.querySelectorAll('#footSettings select,#footSettings input')]
function positionCorner(){
 const [style,x,y,size,opacity]=fields.map(el=>el.value)
 corner.hidden=style==='none'
 if(corner.hidden)return
 corner.innerHTML=style==='dots'?slice(false).replaceAll('pulp','cornerPulp').replaceAll('#ffbd62','#ff8942'):slice(true,6)
 const svg=corner.firstChild
 if(style==='pulp')svg.querySelector('circle').remove()
 Object.assign(svg.style,{left:x+'%',bottom:y+'px',width:'min('+size+'px,45vw)',opacity:opacity/100})
}
for(const el of fields){
 try{el.value=draft.getItem(el.id)??el.value}catch{}
 el.oninput=()=>{positionCorner();try{draft.setItem(el.id,el.value)}catch{}}
}
positionCorner()
function extraFruit(id,title,baseX,baseY,baseSize,svg){
 const box=document.createElement('details')
 box.innerHTML='<summary>'+title+'</summary><label>표시<input type="checkbox"></label>'
 const art=document.createElement('div')
 art.className='extraFruit';art.ariaHidden='true';art.innerHTML=svg
 corner.after(art)
 const add=(name,min,max,value)=>box.insertAdjacentHTML('beforeend','<label>'+name+'<input type="range" min="'+min+'" max="'+max+'" value="'+value+'"></label>')
 add('가로',-10,110,baseX);add('아래에서',-100,450,baseY);add('크기',20,450,baseSize);add('불투명도',0,100,75)
 if(id==='dots')box.insertAdjacentHTML('beforeend','<label>망점화<input type="checkbox"></label>')
 tool.append(box)
 const all=[...box.querySelectorAll('input')]
 const [on,x,y,size,alpha,screen]=all
 const key='footer-extra-'+id
 try{const saved=JSON.parse(draft.getItem(key));if(saved)all.forEach((el,i)=>el[el.type==='checkbox'?'checked':'value']=saved[i])}catch{}
 function update(){
 art.hidden=!on.checked
 const shape=art.firstChild
 Object.assign(shape.style,{left:x.value+'%',bottom:y.value+'px',width:'min('+size.value+'px,45vw)',opacity:alpha.value/100})
 if(screen)shape.setAttribute('fill',screen.checked?'url(#footerDotPrint)':'#ffad39')
 }
 box.oninput=()=>{update();try{draft.setItem(key,JSON.stringify(all.map(el=>el.type==='checkbox'?el.checked:el.value)))}catch{}}
 update()
 return art
}
const lowerPulp=extraFruit('pulp','하단 과육',20,54,64,layer.children[1].outerHTML)
extraFruit('dots','하단 두 점',27,75,65,dots.outerHTML.replaceAll('citrusDots','footerDotPrint').replaceAll('#ffcb61','#ffad39'))
function decorate(){
const [gap,size,round,count]=controls.map(c=>+c.value)
tool.querySelector("#countValue").value=count
tool.querySelector('#pulpSettings').hidden=mode.value==='line'
try{controls.forEach(c=>draft.setItem('logo-'+c.id,c.value))}catch{}
 logoMark.innerHTML=slice(true,count)
 const circle=logoMark.querySelector('circle'),g=logoMark.querySelector('g')
 if(mode.value==='line'){
 circle.setAttribute('fill','none');circle.setAttribute('r',150);circle.setAttribute('stroke','#fff7c1');circle.setAttribute('stroke-width',17)
 g.innerHTML=Array.from({length:count},(_,i)=>'<path transform="rotate('+i*360/count+')" stroke="#fff7c1" stroke-width="13" d="M0 0V-150"/>').join('')
 }else{
 if(mode.value==='flesh')circle.remove()
 const radius=size*1.48,half=(360-gap*8)*Math.PI/(360*count),r=Math.min(round*.30,radius*Math.sin(half)*.85)
 const x=radius*Math.sin(half),y=-radius*Math.cos(half),k=1-r/radius
 const d='M'+(-x*k)+' '+y*k+' Q'+(-x)+' '+y+' '+(-x+r)+' '+(y-r*.22)+' Q0 '+(-2*radius-y)+' '+(x-r)+' '+(y-r*.22)+' Q'+x+' '+y+' '+x*k+' '+y*k+' L'+(x*.15)+' '+y*.15+' Q0 '+(-r*.52)+' '+(-x*.15)+' '+y*.15+'Z'
 g.querySelectorAll('path').forEach(p=>p.setAttribute('d',d))
}
 const factor=width.value/100,flower=layer.children[1]
 flower.querySelectorAll('path').forEach((p,i)=>p.setAttribute('transform','rotate('+(i*72+24)+') scale('+factor+' 1)'))
 flower.querySelector('circle').setAttribute('r',8*factor)
 lowerPulp.firstChild.innerHTML=flower.innerHTML
 tool.querySelector('#petalValue').value=width.value+'%'
 try{draft.setItem('orange-style',mode.value);draft.setItem('petal-width',width.value)}catch{}
}
mode.onchange=width.oninput=decorate
decorate()
if(matchMedia("(max-width:650px)").matches)tool.open=false
const init=[[2,132,100],[85.6,55,100],[96,77,100]]
let state=init.map(a=>a.slice())
try{state=JSON.parse(draft.getItem('club-motifs-1'))||state}catch{}
function paint(){
state.forEach(([x,y,z],i)=>{
 const w=[320,108,64][i]*z/100
 Object.assign(layer.children[i].style,{left:x+'%',top:y+'%',width:'min('+w+'px, calc('+w*.12+'px + '+w/7.1+'cqw))'})
})
try{draft.setItem('club-motifs-1',JSON.stringify(state))}catch{}
}
function sync(){inputs.forEach((el,i)=>el.value=state[sel.selectedIndex][i]);paint()}
sel.onchange=sync
inputs.forEach((el,i)=>el.oninput=()=>{state[sel.selectedIndex][i]=+el.value;paint()})
tool.querySelector('button:not(#saveCapture)').onclick=()=>{if(sel.selectedIndex===2){alpha.value=100;screenDots.checked=false;paintDots()}if(sel.selectedIndex===1){width.value=100;decorate()}state[sel.selectedIndex]=init[sel.selectedIndex].slice();sync()}
sync()
})()
