import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source=fs.readFileSync(new URL('../public/boot.js',import.meta.url),'utf8')

async function boot({url,search='',fetch}){
 const loaded=[],el=()=>({hidden:false,textContent:'',querySelector:el})
 const elements={}
 const window={SUPABASE:{url,key:'public'}}
 let panels=0

 const context={window,fetch,console:{warn(){}},AbortSignal,Blob,location:{search},editing:false,
  localStorage:{getItem:()=>null,setItem(){}},
  panel(){panels++},$:s=>elements[s]??=el(),
  document:{createElement:()=>({}),body:{append(s){loaded.push(s.src);queueMicrotask(s.onload)}}}}
 vm.runInNewContext(source,context)
 await new Promise(ok=>setImmediate(ok))
 return {window,loaded,elements,panels}
}
const down=async()=>{throw new TypeError('offline')}

test('백엔드가 멈춰도 화면 스크립트를 모두 불러온다',async()=>{
 const {loaded,window}=await boot({url:'https://x.test',fetch:down})
 assert.equal(loaded.length,13)
 for(const f of loaded)assert.ok(fs.existsSync(new URL('../public/'+f,import.meta.url)),f)
 assert.equal(window.draft.getItem('studio-theme2'),null)
})
test('로그인하지 않으면 ?edit 로 편집할 수 없다',async()=>{
 const {window,panels,elements}=await boot({url:'https://x.test',search:'?edit',fetch:down})
 assert.equal(window.canEdit,false)
 assert.equal(panels,0)
 assert.equal(typeof elements['#login'].onclick,'function')
})
test('방문자는 게시된 설정과 그림을 본다',async()=>{
 const site=[{version:1,data:{settings:{a:'1'},files:{'eunho-media/d0':'x.png'}}}]
 const {window}=await boot({url:'https://x.test',fetch:async u=>new Response(JSON.stringify(u.includes('/site')?site:[]))})
 assert.equal(window.draft.getItem('a'),'1')
 assert.equal(window.snapshot.images.d0,'https://x.test/storage/v1/object/public/media/x.png')
})
