import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const script=name=>fs.readFileSync(new URL('../public/'+name+'.js',import.meta.url),'utf8')
const context={document:{createElement:()=>({
 children:[],append(...nodes){this.children.push(...nodes)},setAttribute(name,value){this[name]=value}
})}}
vm.runInNewContext(script('catalog').split('window.catalog=')[0],context)
test('pagination hides a single page and advances from a full first page',()=>{
 for(const size of [6,8,10,12,20]){
  const host=context.element('div')
  context.pager(host,size,size,0,()=>{})
  assert.equal(host.children.length,0)
  let selected
  context.pager(host,size+1,size,0,n=>selected=n)
  const buttons=host.children[0].children
  assert.equal(buttons.length,4)
  assert.equal(buttons[0].disabled,true)
  assert.equal(buttons[1]['aria-current'],'page')
  buttons.at(-1).onclick()
  assert.equal(selected,1)
 }
})
test('journal tags preserve Unicode and old posts use the first image',()=>{
 const code=script('journal')
 const ctx={TextEncoder,TextDecoder,intro:{}}
 vm.runInNewContext(code.slice(code.indexOf('const hex='),code.indexOf('const known='))+';this.encode=hex',ctx)
 const tags=['작업기','été ✳']
 const body='<!--journal:2:'+tags.map(t=>'t'+ctx.encode(t)+':').join('')+'--><p>Text</p>'
 assert.deepEqual([...ctx.meta({body}).tags],tags)
 assert.equal(ctx.meta({body}).cover,2)
 assert.equal(ctx.meta({body:'<p>Text</p>'}).cover,0)
 assert.equal(ctx.meta({body:'<!--journal:-1:-->'}).cover,-1)
})