import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const code=fs.readFileSync(new URL('../public/blog.js',import.meta.url),'utf8')
test('EasyAni reads the shared total and prevents repeat clicks across reloads',async()=>{
 const storage=new Map(),requests=[]
 async function open(){
  const button={},votes={textContent:'…'}
  const ctx={pages:{tool:''},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
   backend:{async call(path,{body}){
    assert.equal(path,'/rest/v1/rpc/easyani_requests')
    requests.push(body.add_vote)
    return 8+requests.filter(Boolean).length
   }}}
  vm.runInNewContext(code.slice(code.indexOf('const voteKey=')),ctx)
  await ctx.releasePanel({isConnected:true,querySelector:s=>s==='#release'?button:votes})
  return {button,votes}
 }
 const {button,votes}=await open()
 assert.equal(votes.textContent,'8')
 await Promise.all([button.onclick(),button.onclick()])
 assert.equal(votes.textContent,'9')
 assert.equal(button.disabled,true)
 assert.equal((await open()).button.disabled,true)
 assert.deepEqual(requests,[false,true,false])
})