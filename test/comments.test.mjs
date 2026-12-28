import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source=fs.readFileSync(new URL('../public/comments.js',import.meta.url),'utf8')
function node(tag,textContent,cls){
 return {tag,textContent,cls,children:[],append(...nodes){
  for(const n of nodes)if(typeof n==='object')n.parentNode=this
  this.children.push(...nodes)
 },replaceChildren(...nodes){for(const n of this.children)if(typeof n==='object')n.parentNode=null;this.children=[];this.append(...nodes)},setAttribute(){},
 get childElementCount(){return this.children.length}}
}
function create(editing=false){
 const calls=[],window={},page=node('section')
 const backend={async call(path,{body}){
  calls.push({path,body})
  if(path.endsWith('read_comments'))return {total:1,items:body.p_count_only?[]:[
   {id:2,name:'Guest1234',created_at:new Date().toISOString(),body:'<img src=x>'}
  ]}
 }}
 vm.runInNewContext(source,{window,backend,editing,element:node,
  document:{documentElement:{lang:'ko'},querySelectorAll:()=>page.children},action:(text,onclick)=>({...node('button',text),onclick})})
 return {page,calls,backend,...window.postComments}
}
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
test('game and comic comments stay separate and submit no visitor data',async()=>{
 const {page,calls,mount}=create()
 const row={comments_enabled:true,comment_id:'stable'}
 mount(page,'comics',row)
 const [thread]=mount(page,'games',row).children
 assert.equal(calls[0].body.p_thread,'comics:stable')
 assert.equal(calls[1].body.p_thread,'games:stable')
 const form=thread.children[1],input=form.children[0].children[0]
 input.value=' hello '
 await form.onsubmit({preventDefault(){}})
 assert.equal(calls[2].path,'/rest/v1/rpc/add_comment')
 assert.deepEqual({...calls[2].body},{p_thread:'games:stable',p_text:'hello'})
 assert.equal(input.value,'')
})
test('draft notice becomes a live thread after publication without changing comic visibility',async()=>{
 const {page,backend,mount,published}=create(true)
 let live=false
 backend.call=async()=>live?{total:0,items:[]}:null
 const slot=mount(page,'comics',{comment_id:'comic',comments_enabled:true})
 slot.hidden=true
 await new Promise(ok=>setImmediate(ok))
 assert.match(slot.children[0].textContent,/에딧 → 게시하기/)
 live=true
 published()
 await new Promise(ok=>setImmediate(ok))
 assert.equal(slot.children[0].tag,'details')
 assert.equal(slot.hidden,true)
 assert.equal(slot.children[0].children[0].children[1].textContent,0)
})
