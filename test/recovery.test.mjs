import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source=fs.readFileSync(new URL('../public/boot.js',import.meta.url),'utf8')
async function open(hash,valid=true){
 const calls=[],status={},message={},inputs=[{value:'test-one'},{value:'test-two',focus(){}}]
 const form={querySelector:s=>s==='output'?message:{},querySelectorAll:()=>inputs,reset(){},remove(){this.removed=true}}
 const root={style:{},querySelector:()=>status,insertBefore(){}}
 const location={hash,pathname:'/',protocol:'https:'}
 await vm.runInNewContext(source,{
  URLSearchParams,AbortSignal,location,window:{SUPABASE:{key:'test',url:'https://demo.invalid'}},
  history:{replaceState(){location.hash=''}},
  document:{body:{replaceChildren(){},style:{}},createElement:t=>t==='form'?form:root},
  fetch:async(url,opts)=>{
   calls.push(opts.method||'GET')
   assert.equal(location.hash,'')
   assert.equal(opts.headers.Authorization,'Bearer test')
   return Response.json({email:'example@example.org'},{status:valid?200:401})
  }
 })
 return {form,calls,inputs,status,message}
}
test('재설정 링크 오류나 인증 실패 시 비밀번호를 입력받지 않는다',async()=>{
 for(const hash of ['#error=access_denied&error_code=otp_expired','#type=recovery','#access_token=test&type=recovery']){
  const {form,status}=await open(hash,false)
  assert.match(status.textContent,/새 재설정 메일/)
  assert.equal(form.onsubmit,undefined)
 }
})
test('인증 후 비밀번호 두 개가 일치할 때에만 변경 요청을 보낸다',async()=>{
 const {form,calls,inputs}=await open('#access_token=test&refresh_token=test&type=recovery')
 const submit=()=>form.onsubmit({preventDefault(){}})
 await submit()
 assert.deepEqual(calls,['GET'])
 inputs[1].value=inputs[0].value
 await submit()
 assert.deepEqual(calls,['GET','PUT','POST'])
 assert.equal(form.removed,true)
})
