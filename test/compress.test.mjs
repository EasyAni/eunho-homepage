import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'

const script=fs.readFileSync(new URL('../public/compress.js',import.meta.url),'utf8')
function editor(){
 const window={},canvas={
  getContext:()=>({drawImage(){}}),
  toBlob:(cb,type,quality)=>{canvas.quality=quality;cb(new Blob(['small'],{type}))}
 }
 vm.runInNewContext(script,{window,Blob,console:{warn(){}},
  document:{createElement:()=>canvas},
  createImageBitmap:async()=>({width:4000,height:2000,close(){}})
 })
 return {prepare:window.prepareMedia,canvas}
}
test('resize proportionally, compare encoded sizes and only limit the final upload',async()=>{
 const {prepare,canvas}=editor()
 const large=new Blob([new Uint8Array(21*1024*1024)],{type:'image/jpeg'})
 const result=await prepare(large)
 assert.equal(result.type,'image/webp')
 assert.equal(canvas.quality,.83)
 assert.deepEqual([canvas.width,canvas.height],[1920,960])
 const tiny=new Blob(['jpg'],{type:'image/jpeg'})
 assert.equal(await prepare(tiny),tiny)
 await assert.rejects(prepare(large.slice(0,large.size,'video/mp4')),/20MB/)
})
test('compress small uploads too and preserve the original resolution of comics',async()=>{
 const {prepare,canvas}=editor()
 const source=new Blob(['small image'],{type:'image/jpeg'})
 assert.ok((await prepare(source,undefined,Infinity)).size<source.size)
 assert.deepEqual([canvas.width,canvas.height,canvas.quality],[4000,2000,.9])
 await prepare(source,undefined,800)
 assert.deepEqual([canvas.width,canvas.height,canvas.quality],[800,400,.8])
})
test('preserve animation when an encoder is unavailable',async()=>{
 const {prepare}=editor()
 for(const file of [
  new Blob(['GIF89a'],{type:'image/gif'}),
  new Blob(['123456789012VP8X0000',new Uint8Array([2])],{type:'image/webp'}),
  new Blob(['123456780000acTL'],{type:'image/png'}),
  new Blob(['sample mp4'],{type:'video/mp4'})
 ])assert.equal(await prepare(file),file)
})
