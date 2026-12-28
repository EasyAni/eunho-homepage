import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source=fs.readFileSync(new URL('../public/activity.js',import.meta.url),'utf8')
test('reading an article clears its own dot and leaves other unread articles and menus alone',async()=>{
 const elements=new Map(),calls=[],window={}
 const $=selector=>{
  if(!elements.has(selector)){
   const el={dataset:{},setAttribute(){},removeAttribute(){},addEventListener(){},
    classList:{toggle(cls,on){assert.equal(cls,'hasUnread');el.dot=on}}}
   elements.set(selector,el)
  }
  return elements.get(selector)
 }
 const document={documentElement:{lang:'ko'},addEventListener(){},
  querySelectorAll:()=>[...elements.values()].filter(el=>el.dataset.activity)}
 const all={'journal:1':10,'journal:2':11,'comics:x':7,guest:2}
 const backend={async call(path,{body}){
  assert.equal(path,'/rest/v1/rpc/admin_activity')
  calls.push(body)
  if(all[body.p_thread]<=body.p_through)delete all[body.p_thread]
  return {...all}
 }}
 vm.runInNewContext(source,{window,document,$,backend,setInterval(){},console})
 const a=window.adminActivity
 const journal=$('nav a[href="#note"]'),guest=$('nav a[href="#guest"]')
 a.bind($('title'),'journal:1')
 a.bind($('other'),'journal:2')
 await new Promise(ok=>setImmediate(ok))
 assert(journal.dot&&guest.dot&&$('#listGuest').dot)
 assert($('title').dot&&$('other').dot)
 await a.read('journal:1',10)
 assert.equal($('title').dot,false)
 assert(journal.dot&&$('other').dot)
 await a.read('journal:2',11)
 assert.equal(journal.dot,false)
 assert(guest.dot&&$('nav a[href="#comic"]').dot)
 await a.read('guest',2)
 assert(!guest.dot&&!$('#listGuest').dot)
 assert.equal(calls.length,4)
 all['journal:1']=12
 await a.refresh()
 assert(journal.dot&&$('title').dot)
 all['guest:3']=27
 a.bind($('reply'),'guest:3')
 await a.refresh()
 assert(guest.dot&&$('#listGuest').dot&&$('reply').dot)
 await a.read('guest',3)
 assert(guest.dot&&$('#listGuest').dot&&$('reply').dot)
 await a.read('guest:3',27)
 assert(!guest.dot&&!$('#listGuest').dot&&!$('reply').dot)
 assert(journal.dot)
})
