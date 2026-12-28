// Translation runs on the author's device. Persist only strings still in this revision.
window.authorText=(()=>{
 const languages={en:'영어',ja:'일본어',fr:'프랑스어'}
 const scoped=new WeakMap()
 let site=window.backend?.translations||{}
 let doodles=window.backend?.doodleTranslations||{}
 const titles={
  '바람':{en:'Wind',ja:'風',fr:'Le vent'},
  '베이스':{en:'Bass',ja:'ベース',fr:'Basse'},
  '교원리':{en:'Gyowon-ri',ja:'キョウォンリ',fr:'Gyowon-ri'},
  '코트':{en:'Coat',ja:'コート',fr:'Manteau'},
  '낙서':{en:'Doodle',ja:'落書き',fr:'Gribouillage'},
  '커튼':{en:'Curtain',ja:'カーテン',fr:'Rideau'},
  '집':{en:'Home',ja:'家',fr:'Maison'},
  '크로키':{en:'Gesture drawing',ja:'クロッキー',fr:'Croquis'}
 }
 const lookup=(dict,key,code)=>typeof dict?.[key]?.[code]==='string'?dict[key][code]:''
 function read(el,source,code){
  if(!code||code==='ko')return ''
  const text=source.trim()
  const dict=scoped.get(el.closest('.post'))||site
  const result=lookup(dict,text,code)
  return result?source.replace(text,()=>result):''
 }
 function prepare(inputs,old={},manual={}){
  const texts=[...new Set(inputs.map(s=>s?.trim()).filter(s=>s&&/[가-힣]/.test(s)))]
  const data=Object.create(null),missing=[]
  // Start every required download during the save click's user activation.
  const jobs=Object.entries(languages).map(async([code,label])=>{
   const todo=[]
   for(const text of texts){
    const cached=lookup(manual,text,code)||lookup(old,text,code)
    data[text]??={}
    if(cached)data[text][code]=cached
    else todo.push(text)
   }
   if(!todo.length)return
   let engine
   const stop=new AbortController()
   const timer=setTimeout(()=>stop.abort(),90000)
   try{
    engine=await window.Translator.create({sourceLanguage:'ko',targetLanguage:code,signal:stop.signal})
    for(const text of todo){
     const lines=text.split('\n')
     for(let i=0;i<lines.length;i++){
      if(!/[가-힣]/.test(lines[i]))continue
      const result=await engine.translate(lines[i],{signal:stop.signal})
      if(!result.trim())throw Error('empty translation')
      lines[i]=result.trim()
     }
     data[text][code]=lines.join('\n')
    }
   }catch{missing.push(label)}
   finally{clearTimeout(timer);engine?.destroy?.()}
  })
  return Promise.all(jobs).then(()=>({data,missing}))
 }
 function prepareSite(settings){
  const theme=JSON.parse(settings['studio-theme2']||'{}')
  const archive=JSON.parse(settings['archive-v1']||'{}')
  const works=[...(archive.official||[]),...(archive.games||[])]
  const texts=[theme.bio,settings['eunho-welcome'],...works.flatMap(r=>[r.description,r.role])]
  for(const key of ['about','works']){
   for(const chunk of (settings['eunho-text-'+key]||'').split(/\n\s*\n/)){
    const lines=chunk.split('\n')
    if(key==='works')texts.push(lines.shift().replace(' | ','　'))
    texts.push(lines.join('\n'))
   }
  }
  return prepare(texts,site,{[theme.bio?.trim()]:theme.translatedBio})
 }
 function prepareDoodles(settings,rows,shared=[]){
  const names=JSON.parse(settings.doodleTitles||'{}')
  return prepare([...Object.values(names),...rows.map(d=>names[d.id]||d.title),...shared],doodles,titles)
 }
 const doodle=(text,lang)=>lookup(titles,text,lang)||lookup(doodles,text,lang)
 // Journal translations travel with the post, including on update and delete.
 function unpack(body){
  const match=body?.match(/<!--translations:(.*?)-->$/)
  try{return match?JSON.parse(match[1]):{}}catch{return {}}
 }
 function pack(body,data){
  if(!Object.values(data).some(row=>Object.keys(row).length))return body
  const json=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('-','\\u002d')
  return body+'<!--translations:'+json+'-->'
 }
 return {prepare,prepareSite,prepareDoodles,doodle,read,pack,unpack,update:data=>{site=data},updateDoodles:data=>{doodles=data},bind:(el,post)=>scoped.set(el,unpack(post.body))}
})()
