(()=>{
const marks=[],add=html=>marks.push(html)
function font(name,size,spacing,weight=700,stroke=0){
add('<span style="font-family:'+name+';font-size:'+size+'px;letter-spacing:'+spacing+'px;font-weight:'+weight+';-webkit-text-stroke:'+stroke+'px">eunho</span>')
}
function custom({w=9,cap='butt',round=0,curve=0,tilt=0,gap=43,width=195,high=2}={}){
const e='M6 38 H35 C35 14 5 15 5 38 C5 57 26 59 34 48'
const u='M5 21 V40 C5 61 34 57 34 39 M34 21 V55'
const n='M5 55 V21 M5 37 C5 17 34 14 34 35 V55'
const h='M5 55 V'+high+' M5 37 C5 17 34 14 34 35 V55'
const o='M20 21 C40 21 40 55 20 55 C0 55 0 21 20 21Z'
const soft=['M6 40 Q22 39 34 35 C34 14 4 17 5 39 C6 58 26 59 34 47','M6 21 C6 33 0 55 16 55 C30 55 34 40 34 21 Q32 42 35 55','M5 55 Q7 36 5 21 M6 41 C9 15 35 13 34 37 L33 55','M5 55 Q8 25 6 '+high+' M6 41 C10 14 35 15 34 36 L33 55','M21 21 C44 23 36 58 17 55 C-3 53 3 19 21 21Z']
let paths=curve?soft:[e,u,n,h,o]
add('<svg aria-label="eunho" style="width:'+width+'px" viewBox="0 -5 '+(gap*4+40)+' 74"><g fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linejoin="'+(round?'round':'miter')+'" stroke-linecap="'+cap+'" transform="translate('+(-tilt*.55)+' 0) skewX('+tilt+')">'+paths.map((d,i)=>'<path transform="translate('+(i*gap)+' 0)" d="'+d+'"/>').join('')+'</g></svg>')
}
font('Arial',68,-5)
custom({w:9.5,round:1})
font('Segoe UI',67,-4,700,.65)
custom({w:8,round:1,cap:'round',gap:44,high:5})
custom({w:9,round:1,curve:1,gap:44})
custom({w:7,round:1,curve:1,cap:'round',tilt:-7,gap:44,width:202})
font('Trebuchet MS',68,-4,700,1)
font('Candara',76,-3,700,1)
font('Corbel',78,-4,700,1)
custom({w:11,round:1,gap:45,width:225,high:6})
font('Georgia',63,-2,700)
add('<span style="font:italic bold 70px Georgia;letter-spacing:-2px">eunho</span>')
function draw(w,gap,width,top,kind,tilt=0){
let e='M6 38H35C35 15 5 15 5 38S28 58 33 49'
let u='M5 22V41C5 60 34 60 34 41V22'
let n='M5 54V35C5 16 34 16 34 35V54'
let h='M5 '+top+'V54M5 36C5 17 34 16 34 36V54'
let o='M20 21C40 21 40 55 20 55S0 21 20 21Z'
if(kind.includes('stem')){u+='M34 38V54';n+='M5 22V39'}
if(kind.includes('circle')){o='M20 21a17 17 0 1 0 .01 0Z';e='M4 38H36C36 16 4 15 4 38C4 54 22 60 33 49'}
if(kind.includes('rise'))e='M6 41L35 35C32 14 2 19 5 41C7 57 25 59 33 48'
if(kind.includes('box')){o='M20 21Q5 21 5 34V42Q5 55 20 55T35 42V34Q35 21 20 21Z';e='M6 38H35V34C35 16 5 16 5 34V42Q5 55 20 55Q29 55 33 50';n='M5 54V34Q5 21 19 21T34 34V54';u='M5 22V42Q5 55 19 55T34 42V22'}
if(kind.includes('tail')){u+='M34 32Q33 53 38 54';h='M6 '+top+'Q7 27 5 54M6 38C7 17 34 15 34 36V54'}
if(kind.includes('loop'))e='M6 40Q36 42 34 31C32 15 4 18 5 39C6 56 25 60 34 48'
add('<svg aria-label="eunho" style="width:'+width+'px" viewBox="0 -5 '+(gap*4+40)+' 74"><g fill="none" stroke="currentColor" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round" transform="skewX('+tilt+')">'+[e,u,n,h,o].map((p,i)=>'<path transform="translate('+(i*gap)+' 0)" d="'+p+'"/>').join('')+'</g></svg>')
}
draw(8,42,194,5,'')
draw(8,45,206,6,'circle stem')
draw(6,43,193,3,'stem')
draw(9.5,44,202,7,'stem')
draw(8,42,198,9,'rise')
draw(7,44,195,4,'box')
draw(8,44,201,5,'loop tail')
draw(7,45,202,6,'rise stem',-7)
draw(8,45,216,11,'circle')
draw(9,46,191,3,'tail rise')
draw(10,45,217,8,'loop')
draw(8,45,198*220/208,9,'rise')

const logo=document.querySelector('header .logo'),picker=document.querySelector('#logoPick'),size=document.querySelector('#logoZoom')
const word=document.createElement('span')
word.className='wordmark'
logo.firstChild.replaceWith(word)
logo.setAttribute('aria-label','eunho')

try{picker.value=localStorage.getItem('eunho-face-f110')||'17';size.value=localStorage.getItem('eunho-scale-f110')||110}catch{}
if(!picker.value)picker.value='17'
function update(){
 if(picker.value==='0')word.textContent='eunho'
 else word.innerHTML=marks[picker.value]
 word.style.zoom=size.value/100
 document.querySelector('#logoPercent').value=size.value+'%'
 try{localStorage.setItem('eunho-face-f110',picker.value);localStorage.setItem('eunho-scale-f110',size.value)}catch{}
}
picker.onchange=size.oninput=update
update()
})()