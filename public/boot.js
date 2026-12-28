(async()=>{
const {url,key}=window.SUPABASE
const wantsEdit=location.search==='?edit',SESSION='eunho-session',BASE='eunho-draft-base',DRAFT='eunho-draft:'
let session=null,refreshing,site={version:0,data:{}},problem=''
const change=location.search==='?password'&&!location.hash
if(change||location.hash&&/^#(?:.*&)?(?:type=recovery(?:&|$)|error(?:_code)?=)/.test(location.hash)){
 const params=new URLSearchParams(location.hash.slice(1))
 if(!change)history.replaceState(null,'',location.pathname)
 let token=params.get('type')==='recovery'&&!params.has('error')&&!params.has('error_code')?params.get('access_token'):null
 const root=document.createElement('main')
 root.style.cssText='display:block;max-width:380px;margin:10vh auto;padding:20px'
 root.innerHTML='<h2>비밀번호 재설정</h2><p role="status">계정을 확인하고 있어요.</p><a href="/">홈페이지로 돌아가기</a>'
 document.body.replaceChildren(root)
 document.body.style.visibility='visible'
 const status=root.querySelector('p')
 const expired='인증이 만료됐어요. 새 재설정 메일을 받아 주세요.'
 function retry(reason){
  status.textContent=reason
  const link=document.createElement('a')
  link.href='/?password'
  link.style.cssText='display:block;margin:20px 0;text-decoration:underline'
  link.textContent='로그인된 계정으로 변경 또는 새 메일 요청'
  root.insertBefore(link,root.lastChild)
 }
 if(location.protocol!=='https:'||!url){status.textContent='홈페이지의 HTTPS 주소에서 열어 주세요.';return}
 if(change){
  try{
   session=JSON.parse(localStorage.getItem(SESSION))
   if(session&&await call('/rest/v1/rpc/is_admin',{method:'POST',body:{},timeout:15000}))token=session.access_token
  }catch{}
  if(!token){
   status.textContent='관리자 로그인 상태를 확인할 수 없어요. 가입한 이메일로 재설정 링크를 요청하세요.'
   const request=document.createElement('form')
   request.id='guestForm'
   request.innerHTML='<label>이메일<input type="email" autocomplete="email" required></label><button>재설정 메일 받기</button><output role="status"></output>'
   root.insertBefore(request,root.lastChild)
   const button=request.querySelector('button'),result=request.querySelector('output')
   request.onsubmit=async e=>{
    e.preventDefault()
    if(button.disabled)return
    button.disabled=true
    try{
     const response=await fetch(url+'/auth/v1/recover',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email:request.querySelector('input').value.trim()}),redirect:'error',signal:AbortSignal.timeout(15000)})
     if(!response.ok){
      result.textContent=response.status===429?'요청이 많아요. 잠시 후 다시 시도하세요.':'메일 요청에 실패했어요.'
      button.disabled=false;return
     }
     result.textContent='등록된 주소라면 메일이 도착해요. 가장 최근 메일의 링크를 한 번만 열어 주세요.'
    }catch{button.disabled=false;result.textContent='연결을 확인해 주세요.'}
   }
   return
  }
 }
 if(!token){retry(params.get('error_code')==='otp_expired'?'이미 사용했거나 만료된 링크예요. 새 재설정 메일을 받아 주세요.':'링크의 인증 정보를 확인할 수 없어요. 새 재설정 메일을 받아 주세요.');return}
 const headers={apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'}
 const auth=async(path,options={})=>fetch(url+'/auth/v1/'+path,{...options,headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
 try{
  const res=await auth('user')
  if(!res.ok){retry(res.status===401||res.status===403?expired:'인증 서버 오류예요. 잠시 후 다시 시도해 주세요.');return}
  const user=await res.json()
  status.textContent=user.email+' 계정의 새 비밀번호를 입력하세요.'
  const form=document.createElement('form')
  form.id='guestForm'
  form.innerHTML='<label>새 비밀번호<input type="password" autocomplete="new-password" required minlength="8" placeholder="8자 이상"></label><label>새 비밀번호 확인<input type="password" autocomplete="new-password" required minlength="8"></label><button>비밀번호 변경</button><output role="alert"></output>'
  root.insertBefore(form,root.lastChild)
  const [first,second]=form.querySelectorAll('input'),button=form.querySelector('button'),message=form.querySelector('output')
  let nonce
  form.onsubmit=async e=>{
   e.preventDefault()
   if(button.disabled)return
   if(first.value!==second.value){message.textContent='비밀번호가 일치하지 않아요.';second.focus();return}
   button.disabled=true;message.textContent='변경 중…'
   try{
    const result=await auth('user',{method:'PUT',body:JSON.stringify({password:first.value,nonce:nonce?.value.trim()})})
    if(!result.ok){
     const error=await result.json().catch(()=>({}))
     if(error.code==='reauthentication_needed'||error.error_code==='reauthentication_needed'||nonce){
      if(!nonce){
       const label=document.createElement('label')
       label.innerHTML='메일 인증번호<input autocomplete="one-time-code" inputmode="numeric" required><button type="button">인증번호 받기</button>'
       form.insertBefore(label,button)
       nonce=label.querySelector('input')
       const sendCode=label.querySelector('button')
       sendCode.onclick=async()=>{
        sendCode.disabled=true
        const sent=await auth('reauthenticate').catch(()=>null)
        message.textContent=sent?.ok?'메일로 받은 인증번호를 입력하세요.':'잠시 후 다시 요청하세요.'
        sendCode.disabled=false
       }
      }
      message.textContent='메일 인증번호와 새 비밀번호를 확인해 주세요.'
      return
     }
     message.textContent=[401,403].includes(result.status)?expired:'이전과 다른 비밀번호로 다시 시도해 주세요.'
     return
    }
    form.reset();form.remove()
    try{localStorage.removeItem('eunho-session')}catch{}
    status.textContent='변경했어요. 홈페이지 하단에서 새 비밀번호로 로그인하세요.'
    await auth('logout?scope=local',{method:'POST'}).catch(()=>{})
   }catch{message.textContent='연결이 끊겼어요. 새 비밀번호로 로그인을 확인해 주세요.'}
   finally{button.disabled=false}
  }
 }catch{status.textContent='인증 서버에 연결할 수 없어요. 잠시 후 새 메일로 다시 시도해 주세요.'}
 return
}
const SITE='/rest/v1/site?id=eq.1',POSTS='/rest/v1/posts?select=*&order=id.desc&limit=10'

async function call(path,{method='GET',body,headers,timeout=60000}={}){
 const h={apikey:key,...headers}
 if(session){
  if(session.expires<Date.now()+60000)await (refreshing??=grant('refresh_token',{refresh_token:session.refresh_token}).finally(()=>refreshing=null))
  h.Authorization='Bearer '+session.access_token
 }
 return send(path,{method,headers:h,body,cache:'no-store',signal:AbortSignal.timeout(timeout)})
}
async function send(path,{body,...options}){
 if(body&&!(body instanceof Blob)){options.headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const r=await fetch(url+path,{...options,body}),text=await r.text()
 if(!r.ok)throw Object.assign(new Error(text),{status:r.status})
 const data=text?JSON.parse(text):null
 if(Array.isArray(data)&&options.headers.Prefer==='count=exact'){
  const count=r.headers.get('content-range')?.split('/')[1]
  if(count&&count!=='*')data.total=Number(count)
 }
 return data
}
async function grant(type,body){
 try{
  const s=await send('/auth/v1/token?grant_type='+type,{method:'POST',headers:{apikey:key},body,signal:AbortSignal.timeout(15000)})
  session={access_token:s.access_token,refresh_token:s.refresh_token,expires:Date.now()+s.expires_in*1000}
  localStorage.setItem(SESSION,JSON.stringify(session))
 }catch(e){if(type==='refresh_token'&&e.status>=400&&e.status<500)localStorage.removeItem(SESSION);throw e}
}

// 편집 초안의 이미지: 'DB이름/키' -> Blob
const stores={'eunho-media':'files','eunho-stickers':'images'}
const done=r=>new Promise((ok,no)=>{r.onsuccess=r.oncomplete=()=>ok(r.result);r.onerror=r.onabort=()=>no(r.error)})
async function openStore(name){
 const r=indexedDB.open(name,1)
 r.onupgradeneeded=()=>r.result.createObjectStore(stores[name])
 return done(r)
}
async function readFiles(){
 const files={}
 for(const name in stores){
  const db=await openStore(name),s=db.transaction(stores[name]).objectStore(stores[name])
  const [keys,blobs]=await Promise.all([done(s.getAllKeys()),done(s.getAll())])
  keys.forEach((k,i)=>files[name+'/'+k]=blobs[i]);db.close()
 }
 return files
}
const fileUrl=path=>url+'/storage/v1/object/public/media/'+path
async function loadPublished(){
 const files=await Promise.all(Object.entries(site.data.files||{}).map(async([k,path])=>{
  const r=await fetch(fileUrl(path));if(!r.ok)throw new Error('파일을 불러오지 못했습니다: '+path)
  return [k,await r.blob()]
 }))
 for(const name in stores){
  const db=await openStore(name),tx=db.transaction(stores[name],'readwrite'),s=tx.objectStore(stores[name])
  s.clear()
  for(const [k,blob] of files)if(k.startsWith(name+'/'))s.put(blob,k.slice(name.length+1))
  await done(tx);db.close()
 }
 draftKeys().forEach(k=>localStorage.removeItem(k))
 for(const [k,v] of Object.entries(site.data.settings||{}))localStorage.setItem(DRAFT+k,v)
}
const draftKeys=()=>Object.keys(localStorage).filter(k=>k.startsWith(DRAFT))
async function publish(){
 const snapshotSettings=()=>Object.fromEntries(draftKeys().map(k=>[k.slice(DRAFT.length),localStorage.getItem(k)]))
 const settings=snapshotSettings()
 const shared=(JSON.parse(settings['archive-v1']||'{}').personal||[]).filter(r=>r.shareDoodle).map(r=>r.name)
 const [{data:translations,missing},titles]=await Promise.all([authorText.prepareSite(settings),authorText.prepareDoodles(settings,site.data.doodles||[],shared)])
 if(JSON.stringify(settings)!==JSON.stringify(snapshotSettings()))throw Error('번역 중 초안이 바뀌었습니다. 다시 게시해 주세요.')
 const files={},old=site.data.files||{}
 const catalog=draft.getItem('archive-v1')||''
 for(const [k,blob] of Object.entries(await readFiles())){
  if(k.startsWith('eunho-media/entry-')&&!catalog.includes(k.slice('eunho-media/'.length)))continue
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))
  const path=Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')+'.'+blob.type.split('/')[1]
  if(!Object.values(old).includes(path)&&!Object.values(files).includes(path))await call('/storage/v1/object/media/'+path,{method:'POST',body:blob,headers:{'x-upsert':'true'}})
  files[k]=path
 }
 const doodles=[...(site.data.doodles||[])]
 const additions=[]
 for(const work of (JSON.parse(catalog||'{}').personal||[]).slice().reverse()){
  if(!work.shareDoodle||!work.cover||doodles.some(d=>d.id===work.cover))continue
  const path=files['eunho-media/'+work.cover]
  if(!path)throw Error('두들로 올릴 파일이 없어요. 개인 작업에서 파일을 다시 선택해 주세요.')
  const row={id:work.cover,title:work.name,path}
  doodles.push(row);additions.push(row)
 }
 const rows=await call(SITE+'&version=eq.'+site.version,{method:'PATCH',headers:{Prefer:'return=representation'},body:{version:site.version+1,data:{...site.data,settings,files,translations,doodles,doodleTranslations:titles.data}}})
 if(!rows.length)throw new Error('다른 곳에서 먼저 게시했습니다. 새로고침해 주세요.')
 site=rows[0];localStorage.setItem(BASE,site.version)
 authorText.update(translations)
 authorText.updateDoodles(titles.data)
 backend.doodles=doodles
 for(const row of additions)registerDoodle(row)
 const retained=new Set([...Object.values(files),...doodles.map(d=>d.path)])
 const unused=Object.values(old).filter(p=>!retained.has(p))
 if(unused.length)await call('/storage/v1/object/media',{method:'DELETE',body:{prefixes:unused}}).catch(console.warn)
 return [...new Set([...missing,...titles.missing])]
}

let admin=false,posts=[]
if(url){
 try{
  session=JSON.parse(localStorage.getItem(SESSION))
  if(session&&!(admin=await call('/rest/v1/rpc/is_admin',{method:'POST',body:{},timeout:15000})))problem='이 계정에는 관리자 권한이 없습니다.'
 }catch(e){console.warn(e);problem='로그인을 확인하지 못했습니다. 다시 시도해 주세요.'}
 if(!admin)session=null
 // 백엔드가 느리거나 멈춰 있어도 기본 화면은 떠야 한다
 const timeout=admin?15000:8000
 const [s,p]=await Promise.allSettled([call(SITE,{timeout}),call(POSTS,{timeout,headers:{Prefer:'count=exact'}})])
 if(p.status==='fulfilled')posts=p.value
 if(s.value?.[0])site=s.value[0]
 else if(admin){admin=false;session=null;problem='게시된 내용을 불러오지 못했습니다. 새로고침해 주세요.'}
 if(admin)try{
  const base=localStorage.getItem(BASE)
  if(base!==String(site.version)){
   const local=base!==null||Object.keys(await readFiles()).length
   if(site.version&&(!local||confirm('다른 곳에서 게시한 새 버전이 있습니다. 불러올까요?\n확인: 이 브라우저의 초안을 새 버전으로 바꿉니다.\n취소: 초안을 유지합니다.')))await loadPublished()
   localStorage.setItem(BASE,site.version)
  }
 }catch(e){console.warn(e);admin=false;session=null;problem='편집 초안을 준비하지 못했습니다. 새로고침해 주세요.'}
}
const published=site.data.settings||{}
window.canEdit=url?admin:wantsEdit
window.draft=!url?localStorage:admin?{getItem:k=>localStorage.getItem(DRAFT+k),setItem:(k,v)=>localStorage.setItem(DRAFT+k,v)}:{getItem:k=>published[k]??null,setItem(){}}
window.draftNote=url?'초안으로 저장됩니다. 게시해야 방문자에게 보입니다.':'이 브라우저에만 저장됩니다.'
window.backend=url?{call,posts,fileUrl,translations:site.data.translations,doodleTranslations:site.data.doodleTranslations,boards:site.data.journalBoards,doodles:site.data.doodles||[]}:null
const orders={...site.data.orders}
window.ordered=(type,rows,key)=>{
 const ids=orders[type]
 if(!ids?.length)return rows
 // Unranked additions are already newest first. Never renumber stored slots.
 const rank=new Map(ids.map((id,i)=>[id,i]))
 return rows.slice().sort((a,b)=>(rank.get(key(a))??-1)-(rank.get(key(b))??-1))
}
if(window.backend)window.backend.orders=orders
if(admin){
 async function savePartial(data){
  const rows=await call(SITE+'&version=eq.'+site.version,{method:'PATCH',headers:{Prefer:'return=representation'},body:{version:site.version+1,data}})
  if(!rows.length)throw Object.assign(Error('다른 곳에서 먼저 게시했습니다. 새로고침해 주세요.'),{versionConflict:true})
  site=rows[0]
  localStorage.setItem(BASE,site.version)
 }
 backend.saveOrder=async(type,ids)=>{
  await savePartial({...site.data,orders:{...orders,[type]:ids}})
  orders[type]=ids
 }
 backend.saveBoards=boards=>savePartial({...site.data,journalBoards:boards})
 // Copy the live archive, not archive-v1 from the editor's local draft.
 function liveArchive(){
  return JSON.parse(site.data.settings?.['archive-v1']||'{}')
 }
 backend.hasPublishedEntry=(type,match)=>!!liveArchive()[type]?.some(match)
 backend.saveCommentSetting=async(type,match,next)=>{
  const archive=liveArchive(),row=archive[type]?.find(match)
  if(!row)throw Error('게시된 작품을 찾을 수 없어요. 새로고침해 주세요.')
  if(row.comment_id)next.comment_id=row.comment_id
  if(Boolean(row.comments_enabled)===next.comments_enabled&&(!next.comments_enabled||row.comment_id))return
  row.comments_enabled=next.comments_enabled
  if(row.comments_enabled)row.comment_id=next.comment_id
  const settings={...site.data.settings,'archive-v1':JSON.stringify(archive)}
  await savePartial({...site.data,settings})
 }
 const keys=['doodleTitles','removedDrawings','doodleTones']
 const changes=()=>keys.filter(k=>draft.getItem(k)!==null&&draft.getItem(k)!==site.data.settings?.[k])
 window.doodlePublish={
  prepareTitle:title=>authorText.prepareDoodles(site.data.settings||{},site.data.doodles||[],[title]),
  async replaceVideo(id,previous,blob){
   const current=site.data.doodles?.find(d=>d.id===id)
   if(!current||current.path!==previous||!/^doodle-[\da-f-]+\.mp4$/i.test(previous))throw Error('현재 게시된 영상을 다시 확인해 주세요.')
   if(blob.type!=='video/mp4'||!blob.size||blob.size>20*1024*1024)throw Error('20MB 이하의 MP4를 선택해 주세요.')
   const path='doodle-'+crypto.randomUUID()+'.mp4'
   await call('/storage/v1/object/media/'+path,{method:'POST',body:blob})
   const discard=name=>call('/storage/v1/object/media',{method:'DELETE',body:{prefixes:[name]}})
   try{
    if(!site.data.doodles.includes(current))throw Error('게시된 영상이 바뀌었습니다.')
    const doodles=site.data.doodles.map(d=>d===current?{...d,path}:d)
    await savePartial({...site.data,doodles})
   }catch(error){
    if(error.versionConflict)await discard(path).catch(console.warn)
    throw error
   }
   backend.doodles=site.data.doodles
   if(!JSON.stringify(site.data).includes(previous))await discard(previous).catch(console.warn)
   return path
  },
  async add(title,blob,tone,titles){
   const id=crypto.randomUUID(),path='doodle-'+id+'.'+blob.type.split('/')[1]
   const row={id,title,path,tone}
   await call('/storage/v1/object/media/'+path,{method:'POST',body:blob})
   const doodles=[...(site.data.doodles||[]),row]
   try{
    await savePartial({...site.data,doodles,doodleTranslations:titles.data})
    authorText.updateDoodles(titles.data)
   }catch(error){
    // Only discard this upload if the server confirms the version conflict.
    if(error.versionConflict)await call('/storage/v1/object/media',{method:'DELETE',body:{prefixes:[path]}}).catch(console.warn)
    throw error
   }
   backend.doodles=doodles
   return row
  },
  pending:()=>changes().length>0,
  async save(){
   const changed=changes()
   if(!changed.length)return
   const settings={...site.data.settings}
   for(const key of changed)settings[key]=draft.getItem(key)
   const titles=await authorText.prepareDoodles(settings,site.data.doodles||[])
   await savePartial({...site.data,settings,doodleTranslations:titles.data})
   authorText.updateDoodles(titles.data)
   return titles.missing
  }
 }
}
if(url&&!admin){
 const pick=name=>Object.fromEntries(Object.entries(site.data.files||{}).filter(([k])=>k.startsWith(name+'/')).map(([k,p])=>[k.slice(name.length+1),fileUrl(p)]))
 window.snapshot={images:pick('eunho-media'),stickers:pick('eunho-stickers')}
}

const scriptVersions={studio:'rail6',atelier:'dots1',language:'replies1',activity:'replies1',catalog:'unread1',comments:'replies3',notes:'replies3',journal:'unread1',variations:'unread1'}
for(const name of ['studio','blog','orange','atelier',...(window.canEdit?['compress']:[]),'content',...(admin?['activity']:[]),'comments','catalog','notes','translation','language','profile-text',...(admin?['order']:[]),'journal','variations','banner','logo-picker','capture-copy'])await new Promise((ok,no)=>{
 const s=document.createElement('script')
 s.src=name+'.js?v='+(scriptVersions[name]||'comments1');s.onload=ok;s.onerror=no;document.body.append(s)
})
if(editing){
 $('#editUI').hidden=false
 $('#motifTool').hidden=false
 $('#palette').append($('#motifTool'))
}
const today=$('.today')
if(!url){today.hidden=true;return}

const day=new Date().toLocaleDateString('sv',{timeZone:'Asia/Seoul'})
let isNew=false
try{isNew=!admin&&localStorage.getItem('eunho-visit')!==day}catch{}
async function countVisits(){
 const n=await call('/rest/v1/rpc/visit',{method:'POST',body:{is_new:isNew}})
 $('.today b').textContent=n.toLocaleString('en-US')
 today.hidden=false
 if(isNew)try{localStorage.setItem('eunho-visit',day)}catch{}
 // Read the total after today's increment commits. Don't retry a visit on failure.
 const total=await call('/rest/v1/rpc/visit_total',{method:'POST',body:{}})
 if(Number.isSafeInteger(total)&&total>=n){
  $('#total b').textContent=total.toLocaleString('en-US')
  $('#total').hidden=false
 }
}
countVisits().catch(console.warn)

if(admin){
 const bar=document.createElement('div')
 bar.className='publish'
 bar.innerHTML='<button>게시하기</button><button>게시된 버전으로 되돌리기</button><output role="status"></output>'
 $('#palette .handle').after(bar)
 const out=$("#logout");out.hidden=false
 const password=document.createElement('a')
 password.href='/?password';password.textContent='비밀번호 변경';out.before(password)
 const [send,revert]=bar.querySelectorAll('button'),status=bar.querySelector('output')
 const run=(button,start,work)=>button.onclick=async()=>{
  button.disabled=true;status.textContent=start
  try{status.textContent=await work()||''}catch(e){console.warn(e);status.textContent='실패했습니다: '+e.message}
  button.disabled=false
 }
 run(send,'자동 번역 및 게시 중…',async()=>{
  if($('#newPhoto').disabled)throw Error('두들 압축이 끝난 뒤 게시해 주세요.')
  const missing=await publish()
  postComments.published()
  return missing.length?'게시 완료. 일부 번역 누락 ('+missing.join(', ')+'). PC Chrome에서 다시 게시해 주세요.':'게시했습니다. 모든 방문자에게 보입니다.'
 })
 run(revert,'',async()=>{if(confirm('게시하지 않은 수정 내용을 모두 버릴까요?')){await loadPublished();location.reload()}})
 run(out,'',async()=>{await call('/auth/v1/logout?scope=local',{method:'POST'}).catch(console.warn);localStorage.removeItem(SESSION);location.href=location.pathname})
}else{
 const login=$('#login')
 login.hidden=false
 login.onclick=()=>{
  if(location.protocol==='http:'&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1'){
   location.protocol='https:'
   return
  }
 panel('<h3>관리자 로그인</h3><form id="guestForm"><label>이메일<input name="email" type="email" autocomplete="username" required></label><label>비밀번호<input name="password" type="password" autocomplete="current-password" required></label><button>로그인</button><output role="alert"></output></form>')
 const form=$('#guestForm'),message=form.querySelector('output')
 message.textContent=problem
 form.onsubmit=async e=>{
  e.preventDefault()
  try{await grant('password',{email:form.email.value,password:form.password.value})
   if(!await call('/rest/v1/rpc/is_admin',{method:'POST',body:{}})){
    localStorage.removeItem(SESSION);session=null;message.textContent='관리자 계정으로 로그인해 주세요.';return
   }
   location.reload()}
  catch(e){message.textContent=e.status===400?'이메일 또는 비밀번호가 맞지 않습니다.':'로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.'}
 }
 }
}
})()
