window.profileText=function(archive,id){
 const work=id==='works',key='eunho-text-'+id
 const initial=work?
 '현재 | 프리랜서\n뮤직비디오 등 애니메이션 외주 작업\n\n2022–2026 | 오븐게임즈 · 2D 애니메이터\n〈쿠키런: 오븐브레이크〉\n\n2019–2022 | SAMG · 3D 애니메이터\n〈캐치! 티니핑〉 시즌 1·2, 〈미라큘러스: 레이디버그〉':
 '애니메이션과 게임 회사에서 3D와 2D 애니메이션을 만들었습니다. 요즘은 프리랜서로 뮤직비디오 작업을 하고 있어요.'
 let value=initial
 try{value=localStorage.getItem(key)??initial}catch{}
 if(!work)value=value.replace(/(?:\n\s*)*가끔은 사진 한 장에서 애니메이션이 시작돼요\. 당근과 고구마를 입에 잔뜩 문 여우 사진을 보고 〈욕심쟁이 여우〉를 그렸습니다\. 상황은 단순하게 두고, 움직임으로 어떻게 웃음을 줄 수 있을지 생각했어요\./g,'')
 const block=document.createElement('section')
 block.className='longCopy'
 block.innerHTML='<h2>'+(work?'이력':'작업 이야기')+' <i></i></h2><div></div>'
 archive.append(block)
 const area=block.querySelector('div')
 function render(){
 area.replaceChildren()
 block.hidden=!editing&&!value.trim()
 for(const chunk of value.split(/\n\s*\n/)){
 const p=document.createElement('p'),lines=chunk.split('\n')
 if(work){
 const head=document.createElement('strong')
 head.textContent=lines.shift().replace(' | ','　')
 p.append(head)
 }
 p.append(document.createTextNode(lines.join('\n')))
 area.append(p)
 }
 }
 render()
 if(!editing)return
 const edit=document.createElement('button')
 edit.textContent=work?'이력 수정':'본문 수정'
 block.querySelector('h2').append(edit)
 edit.onclick=()=>{
 area.innerHTML='<textarea rows="13" aria-label="본문"></textarea><button>저장</button>　<button>취소</button><p>이 브라우저에만 저장됩니다. 빈 줄로 문단을 구분하세요.</p>'
 const input=area.firstChild
 input.value=value;input.focus()
 const [save,cancel]=area.querySelectorAll('button')
 save.onclick=()=>{try{localStorage.setItem(key,input.value)}catch{area.lastChild.textContent='저장 공간을 확인해 주세요.';return}value=input.value;render()}
 cancel.onclick=render
 }
}
