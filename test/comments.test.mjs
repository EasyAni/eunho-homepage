import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createHash,webcrypto} from 'node:crypto'

const source=fs.readFileSync(new URL('../public/comments.js',import.meta.url),'utf8')
function node(tag,textContent,cls){
 return {tag,textContent,cls,children:[],append(...nodes){
  for(const n of nodes)if(typeof n==='object')n.parentNode=this
  this.children.push(...nodes)
 },replaceChildren(...nodes){for(const n of this.children)if(typeof n==='object')n.parentNode=null;this.children=[];this.append(...nodes)},setAttribute(){},remove(){},
 get childElementCount(){return this.children.length}}
}
function create(editing=false,storage=new Map()){
 const calls=[],window={},page=node('section')
 const backend={async call(path,{body}){
  calls.push({path,body})
  if(path.endsWith('add_named_comment'))return 2
  if(path.endsWith('delete_own_comment'))return true
  if(path.endsWith('read_comments'))return {total:1,items:body.p_count_only?[]:[
   {id:2,name:'Guest1234',created_at:new Date().toISOString(),body:'<img src=x>'}
  ]}
 }}
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
 vm.runInNewContext(source,{window,backend,editing,element:node,localStorage,crypto:webcrypto,confirmDelete:()=>true,
  document:{documentElement:{lang:'ko'},querySelectorAll:()=>page.children},action:(text,onclick)=>({...node('button',text),onclick})})
 return {page,calls,backend,storage,window,entryKeys:window.entryKeys,...window.postComments}
}
test('only verified authors get the shared admin label, regardless of nickname or viewer',async()=>{
 const {window}=create()
 const label=window.entryName('다른 이름',true)
 assert.equal(label.textContent,'다른 이름')
 assert.equal(label.children.at(-1).textContent,'admin')
 window.adminActivity={}
 for(const flag of [false,undefined,null,'true']){
  assert.equal(window.entryName('은호호',flag).children.length,0)
 }
})
test('editing follows the writing browser for guest content and the admin session for verified content',()=>{
 const {window}=create()
 function canEdit(is_owner,stored,admin){
  window.adminActivity=admin?{}:null
  const parent=node('div')
  const controls=window.entryEditor(parent,{is_owner},{key:()=>stored})
  return controls.children.some(el=>el.className==='entryEdit'&&el.textContent==='수정')
 }
 assert.equal(canEdit(false,'key',false),true)
 assert.equal(canEdit(undefined,'key',false),true)
 assert.equal(canEdit(false,null,false),false)
 assert.equal(canEdit(false,null,true),false)
 assert.equal(canEdit(true,'key',false),false)
 assert.equal(canEdit(true,null,true),true)
})
test('admin acknowledges the newest ID only after the requested article is displayed',async()=>{
 const {page,calls,mount,window}=create(true)
 const seen=[]
 window.adminActivity={read:(...args)=>seen.push(args)}
 const open=mount(page,'journal',{id:5,comments_enabled:true})
 assert.equal(open.children[0].children[1].children[0].children[0].children[0].value,'은호호')
 open.isConnected=true
 mount(page,'journal',{id:6,comments_enabled:true}).isConnected=false
 await new Promise(ok=>setImmediate(ok))
 assert.equal(calls[0].body.p_count_only,false)
 assert.deepEqual(seen,[['journal:5',2]])
})
test('guestbook and comment ownership stay separate even for matching IDs',async()=>{
 const {entryKeys,storage}=create()
 const guest=entryKeys('guest'),comment=entryKeys('comment')
 const a=await guest.generate(),b=await comment.generate()
 assert.notEqual(a.key,b.key)
 assert.equal(guest.keepKey(1,a.key),true)
 assert.equal(comment.keepKey(1,b.key),true)
 assert.equal(guest.readKey(1),a.key)
 assert.equal(comment.readKey(1),b.key)
 guest.forgetKey(1)
 assert.ok(!guest.readKey(1))
 assert.equal(comment.readKey(1),b.key)
 storage.clear()
 assert.ok(!comment.readKey(1))
})
test('new posts allow comments by default and edits preserve existing settings',()=>{
 const {setting}=create(true)
 assert.equal(setting().children[0].checked,true)
 assert.equal(setting({}).children[0].checked,false)
 assert.equal(setting({comments_enabled:false}).children[0].checked,false)
 assert.equal(setting({comments_enabled:true}).children[0].checked,true)
})
test('closed posts make no requests and opening a thread loads text only on demand',async()=>{
 const {page,calls,mount}=create()
 mount(page,'journal',{id:1})
 assert.equal(calls.length,0)
 const [thread]=mount(page,'journal',{id:2,comments_enabled:true}).children
 assert.equal(calls[0].body.p_thread,'journal:2')
 assert.equal(calls[0].body.p_count_only,true)
 thread.open=true;thread.ontoggle()
 await new Promise(ok=>setImmediate(ok))
 const row=thread.children.find(el=>el.cls==='commentList').children[0]
 assert.equal(row.children.at(-1).textContent,'<img src=x>')
 assert.equal(row.children.some(el=>el.tag==='button'),false)
})
test('game and comic comments stay separate and a blank nickname uses the displayed guest name',async()=>{
 const {page,calls,mount}=create()
 const row={comments_enabled:true,comment_id:'stable'}
 mount(page,'comics',row)
 const [thread]=mount(page,'games',row).children
 assert.equal(calls[0].body.p_thread,'comics:stable')
 assert.equal(calls[1].body.p_thread,'games:stable')
 const form=thread.children[1],nick=form.children[0].children[0].children[0],input=form.children[1].children[0]
 const guest=nick.value
 assert.match(guest,/^Guest[1-9]\d{3}$/)
 assert.equal(nick.maxLength,25)
 nick.value='  '
 input.value=' hello '
 await form.onsubmit({preventDefault(){}})
 assert.equal(calls[2].path,'/rest/v1/rpc/add_named_comment')
 const {p_delete_hash,...body}=calls[2].body
 assert.match(p_delete_hash,/^[0-9a-f]{64}$/)
 assert.deepEqual(body,{p_thread:'games:stable',p_text:'hello',p_name:guest})
 assert.equal(input.value,'')
})
test('only the posting browser keeps the secret and sends it on confirmed deletion',async()=>{
 const writer=create(),article={id:1,comments_enabled:true}
 const [thread]=writer.mount(writer.page,'journal',article).children
 const form=thread.children[1]
 form.children[1].children[0].value='Hello'
 await form.onsubmit({preventDefault(){}})
 const key=writer.storage.get('eunho-comment-key:2')
 assert.match(key,/^[0-9a-f]{64}$/)
 assert.equal(JSON.stringify(writer.calls).includes(key),false)
 assert.equal(writer.calls[1].body.p_delete_hash,createHash('sha256').update(Buffer.from(key,'hex')).digest('hex'))
 async function ownButtons(visitor){
  const [panel]=visitor.mount(visitor.page,'journal',article).children
  panel.open=true;panel.ontoggle()
  await new Promise(ok=>setImmediate(ok))
  const row=panel.children.find(el=>el.cls==='commentList').children[0]
  return row.children.find(el=>el.cls==='entryActions')?.children
 }
 assert.equal(await ownButtons(create()),undefined)
 const reloaded=create(false,writer.storage)
 const buttons=await ownButtons(reloaded)
 assert.deepEqual(buttons.map(b=>b.textContent),['수정','삭제'])
 await buttons[1].onclick()
 const del=reloaded.calls.find(r=>r.path.endsWith('delete_own_comment'))
 assert.deepEqual({...del.body},{p_thread:'journal:1',p_id:2,p_token:key})
 assert.equal(writer.storage.size,0)
})
test('comments allow a custom nickname and reject links in names',async()=>{
 const {page,calls,mount}=create()
 const [thread]=mount(page,'journal',{id:1,comments_enabled:true}).children
 const form=thread.children[1],nick=form.children[0].children[0].children[0],input=form.children[1].children[0]
 nick.focus=()=>{}
 input.value='안녕'
 nick.value='https://example.org'
 await form.onsubmit({preventDefault(){}})
 assert.equal(calls.length,1)
 nick.value='  귤 한쪽  '
 await form.onsubmit({preventDefault(){}})
 assert.equal(calls[1].body.p_name,'귤 한쪽')
 assert.equal(calls[1].body.p_text,'안녕')
})
test('draft notice becomes a live thread after publication',async()=>{
 const {page,backend,mount,published}=create(true)
 let live=false
 backend.call=async()=>live?{total:0,items:[]}:null
 const slot=mount(page,'comics',{comment_id:'comic',comments_enabled:true})
 await new Promise(ok=>setImmediate(ok))
 assert.match(slot.children[0].textContent,/에딧 → 게시하기/)
 live=true
 published()
 await new Promise(ok=>setImmediate(ok))
 assert.equal(slot.children[0].tag,'details')
 assert.equal(slot.children[0].children[0].children[1].textContent,0)
})
