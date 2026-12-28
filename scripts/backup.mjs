// Supabase 의 공개 데이터를 폴더 하나로 내려받는다: node scripts/backup.mjs <폴더> [--force]
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

const [dir,force]=process.argv.slice(2)
const window={}
vm.runInNewContext(fs.readFileSync(process.env.CONFIG||new URL('../public/config.js',import.meta.url),'utf8'),{window})
const {url,key}=window.SUPABASE

async function get(address){
 const r=await fetch(url+address,{headers:{apikey:key},signal:AbortSignal.timeout(60000)})
 if(!r.ok)throw Object.assign(new Error(address+' '+r.status),{status:r.status})
 return r
}
async function table(name,columns,order){
 const rows=[]
 for(;;){
  const page=await (await get(`/rest/v1/${name}?select=${columns}&order=${order}&limit=500&offset=${rows.length}`)).json()
  if(!page.length)return rows
  rows.push(...page)
 }
}
const file=name=>path.join(dir,name+'.json')
const previous=name=>fs.existsSync(file(name))?JSON.parse(fs.readFileSync(file(name),'utf8')):[]

const data={
 site:await table('site','*','id'),
 posts:await table('posts','*','id'),
 guestbook:await table('guestbook','id,name,text,created_at','id'),
 visits:await table('visits','*','day').catch(e=>{if(![401,403].includes(e.status))throw e;console.log('visits: 읽기 권한이 없어 건너뜀. schema.sql 을 다시 실행하세요.');return previous('visits')})
}
// 기록을 남기지 않는 백업이라, DB 가 초기화됐을 때 빈 내용으로 덮어쓰면 안 된다
const oldPosts=previous('posts').length,oldVersion=previous('site')[0]?.version??0
if(force!=='--force'&&(!data.site.length||data.site[0].version<oldVersion||oldPosts>1&&data.posts.length<oldPosts/2))
 throw new Error(`데이터가 갑자기 줄었습니다(글 ${oldPosts} -> ${data.posts.length}). 의도한 삭제라면 Actions 에서 force 를 켜고 실행하세요.`)

const media=new Set(Object.values(data.site[0]?.data.files||{}))
for(const d of data.site[0]?.data.doodles||[])media.add(d.path)
for(const post of data.posts)for(const [,name] of post.body.matchAll(/\/media\/(journal\/[\w-]+\.\w+)/g))media.add(name)
for(const name of media){
 if(!/^(journal\/)?[\w-]+\.\w+$/.test(name))throw new Error('잘못된 파일 이름: '+name)
 const target=path.join(dir,'media',name)
 if(fs.existsSync(target))continue
 const bytes=Buffer.from(await (await get('/storage/v1/object/public/media/'+name)).arrayBuffer())
 fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes)
}
const root=path.join(dir,'media')
if(fs.existsSync(root))for(const entry of fs.readdirSync(root,{recursive:true,withFileTypes:true})){
 const full=path.join(entry.parentPath,entry.name)
 if(entry.isFile()&&!media.has(path.relative(root,full).replaceAll('\\','/')))fs.rmSync(full)
}
fs.mkdirSync(dir,{recursive:true})
for(const [name,rows] of Object.entries(data))fs.writeFileSync(file(name),JSON.stringify(rows,null,1)+'\n')
console.log(`글 ${data.posts.length}, 방명록 ${data.guestbook.length}, 파일 ${media.size}`)
