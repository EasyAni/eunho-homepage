import {fileURLToPath} from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'

test('백업은 삭제를 따라가고, 갑자기 비워진 DB 로는 덮어쓰지 않는다',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'backup-')),out=path.join(tmp,'out')
 const photo=n=>({id:n,title:'t',body:`<img src="http://x/storage/v1/object/public/media/journal/${n}.webp">`})
 const db={site:[{id:1,version:2,data:{files:{'eunho-media/d0':'a.png'},doodles:[{path:'doodle-test.mp4'}]}}],posts:[1,2,3,4].map(photo),guestbook:[{id:1,name:'광고',text:'x'}],visits:[{day:'2026-01-01',count:1}]}
 const server=http.createServer((q,s)=>{
  const u=new URL(q.url,'http://x'),name=u.pathname.split('/').pop()
  if(u.pathname.startsWith('/storage'))return s.end('file '+name)
  s.end(JSON.stringify(db[name].slice(+u.searchParams.get('offset')).slice(0,2)))
 })
 await new Promise(ok=>server.listen(0,ok))
 t.after(()=>{server.close();fs.rmSync(tmp,{recursive:true})})
 const config=path.join(tmp,'config.js')
 fs.writeFileSync(config,`window.SUPABASE={url:'http://localhost:${server.address().port}',key:'k'}`)
 const run=(...args)=>promisify(execFile)(process.execPath,[fileURLToPath(new URL('../scripts/backup.mjs',import.meta.url)),out,...args],{env:{...process.env,CONFIG:config}})
 const read=n=>JSON.parse(fs.readFileSync(path.join(out,n+'.json'),'utf8'))

 await run()
 assert.equal(read('posts').length,4)
 assert.deepEqual(fs.readdirSync(path.join(out,'media')).sort(),['a.png','doodle-test.mp4','journal'])

 db.guestbook=[];db.posts.pop()
 await run()
 assert.deepEqual(read('guestbook'),[])
 assert.ok(!fs.existsSync(path.join(out,'media/journal/4.webp')))

 db.posts=[]
 await assert.rejects(run(),/갑자기 줄었습니다/)
 assert.equal(read('posts').length,3)
 await run('--force')
 assert.equal(read('posts').length,0)
})
