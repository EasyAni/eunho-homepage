import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const code=fs.readFileSync(new URL('../public/translation.js',import.meta.url),'utf8')
function create(Translator){
 const window={Translator}
 vm.runInNewContext(code,{window,setTimeout,clearTimeout,AbortController})
 return window.authorText
}
test('journal revisions reuse unchanged text, drop removed lines and preserve formatting',async()=>{
 let count=0
 const t=create({create:async({targetLanguage})=>({translate:async text=>{count++;return targetLanguage+text}})})
 const old=await t.prepare(['이전','그대로','그대로'])
 assert.equal(count,6)
 const next=await t.prepare(['그대로','신규 --> <img>'],old.data)
 assert.equal(count,9)
 const body=t.pack('<p>그대로</p>',next.data)
 assert.ok(!body.includes('이전')&&!body.includes('<img>'))
 const post={closest:()=>post}
 t.bind(post,{body})
 assert.equal(t.read(post,' 그대로 ','fr'),' fr그대로 ')
 assert.equal(t.read(post,'신규 --> <img>','ja'),'ja신규 --> <img>')
 assert.equal(t.read(post,'그대로','ko'),'')
})
test('manual bio overrides are preserved and missing engines are reported',async()=>{
 const t=create()
 const result=await t.prepareSite({'studio-theme2':JSON.stringify({bio:'안녕',translatedBio:{en:'Hello'}})})
 assert.deepEqual([...result.missing],['일본어','프랑스어'])
 assert.equal(result.data['안녕'].en,'Hello')
 t.update(result.data)
 assert.equal(Object.keys((await t.prepareSite({})).data).length,0)
})
test('doodle titles reuse translations, include shared work and drop replaced titles',async()=>{
 const t=create({create:async({targetLanguage})=>({translate:async text=>targetLanguage+text})})
 const first=await t.prepareDoodles({},[{id:'one',title:'바람'},{id:'two',title:'새 작품'}])
 t.updateDoodles(first.data)
 assert.equal(t.doodle('바람','fr'),'Le vent')
 assert.equal(t.doodle('새 작품','ja'),'ja새 작품')
 const next=await t.prepareDoodles({doodleTitles:'{"two":"새 제목"}'},[{id:'two',title:'새 작품'}],['공유 작업'])
 t.updateDoodles(next.data)
 assert.equal(t.doodle('새 작품','en'),'')
 assert.equal(t.doodle('새 제목','fr'),'fr새 제목')
 assert.equal(t.doodle('공유 작업','en'),'en공유 작업')
})
