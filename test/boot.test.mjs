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
 assert.equal(loaded.length,15)
 for(const f of loaded)assert.ok(fs.existsSync(new URL('../public/'+f.split('?')[0],import.meta.url)),f)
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

test('오늘 방문을 기록한 다음 누적 합계를 표시한다',async()=>{
 const calls=[]
 const {elements}=await boot({url:'https://x.test',fetch:async u=>{
  const name=u.split('/').pop()
  calls.push(name)
  return new Response(JSON.stringify(({visit:7,visit_total:1024})[name]??[]))
 }})
 assert.deepEqual(calls.slice(-2),['visit','visit_total'])
 assert.equal(elements['.today b'].textContent,'7')
 assert.equal(elements['#total b'].textContent,'1,024')
})
test('누적 집계가 실패해도 오늘 방문을 다시 세지 않는다',async()=>{
 let visits=0
 const {elements}=await boot({url:'https://x.test',fetch:async u=>{
  if(u.endsWith('/visit_total'))return down()
  if(u.endsWith('/visit')){visits++;return new Response('3')}
  return new Response('[]')
 }})
 assert.equal(visits,1)
 assert.equal(elements['.today b'].textContent,'3')
 assert.equal(elements['#total b'],undefined)
})

test('saved order leaves new items first and keeps media slots stable',async()=>{
 const site=[{version:1,data:{orders:{doodles:['b','removed','a']}}}]
 const {window}=await boot({url:'https://x.test',fetch:async u=>new Response(JSON.stringify(u.includes('/site')?site:[]))})
 const rows=['new2','new1','a','b']
 assert.deepEqual(window.ordered('doodles',rows,x=>x),['new2','new1','b','a'])
 assert.deepEqual(window.ordered('games',rows,x=>x),['new2','new1','a','b'])
 assert.equal(rows[2],'a')
})
