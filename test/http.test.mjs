import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createServer} from 'node:net'

test('HTTP integration in isolated test directory',async t=>{
 const socket=createServer().listen(0,'127.0.0.1')
 await once(socket,'listening')
 const port=socket.address().port
 await new Promise(resolve=>socket.close(resolve))
 const base='http://127.0.0.1:'+port
 const credentials={email:'admin@example.com',password:randomUUID()+'#A1'}
 const root=mkdtempSync(join(tmpdir(),'framehouse-test-'))
 let processHandle,output='',cookie=''
 async function stop(){
  if(processHandle && processHandle.exitCode===null && !processHandle.signalCode){
   const wait=once(processHandle,'exit')
   processHandle.kill()
   await wait
  }
 }
 t.after(async()=>{await stop();rmSync(root,{recursive:true,force:true})})
 async function start(){
  processHandle=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{
   ...process.env,NODE_ENV:'test',PORT:String(port),DATA_DIR:root,HOST:'127.0.0.1',ORIGIN:base,
   ADMIN_EMAIL:credentials.email,ADMIN_PASSWORD:credentials.password,RESEND_API_KEY:''
  }})
  processHandle.stderr.on('data',v=>output+=v)
  for(let i=0;i<100;i++){
   if(processHandle.exitCode!==null)break
   try {await fetch(base);return}catch{await delay(60)}
  }
  assert.fail('Server failed to start '+output)
 }
 const get=(path,auth=false)=>fetch(base+path,{headers:auth?{cookie}:{},redirect:'manual'})
 const post=(path,data,auth=true,mime='application/json',origin=base)=>fetch(base+'/api/'+path,{
  method:'POST',headers:{origin,'content-type':mime,...(auth?{cookie}:{})},
  body:mime==='application/json'?JSON.stringify(data):data
 })
 async function ok(response){
  const r=await response
  if(!r.ok)assert.fail(r.status+' '+r.url+' '+(await r.text()).slice(0,200))
  return r
 }
 const action=async(action,data={})=>(await ok(post('action',{action,...data}))).json()
 const login=async()=>{
  const result=await ok(post('login',credentials,false))
  const value=result.headers.get('set-cookie')
  assert.match(value,/httponly/i);assert.match(value,/samesite/i)
  cookie=value.split(';')[0]
 }
 await start()
 for(const path of ['/','/work','/about','/contact','/privacy','/admin','/robots.txt','/sitemap.xml'])await ok(get(path))
 assert.equal((await get('/work/missing')).status,404)
 assert.equal((await get('/missing')).status,404)
 assert.ok((await get('/api/state')).status>=400)
 assert.ok((await post('action',{action:'clearDemo'},false)).status>=400)
 assert.ok((await post('login',{...credentials,password:'invalid'},false)).status>=400)
 await login()
 assert.ok((await post('action',{action:'clearDemo'},true,'application/json','https://example.org')).status>=400)
 assert.ok((await post('upload?name=x.png',Buffer.from('hello'),true,'image/png')).status>=400)
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64')
 const image=await (await ok(post('upload?name=x.png&width=1&height=1',bytes,true,'image/png'))).json()
 assert.ok(image.url.startsWith('/media/'))
 assert.ok((await get(image.url)).status>=400)
 await ok(get(image.url,true))
 const project={id:randomUUID(),title:'HTTP film',slug:'http-film',cover:image.url,video:'https://vimeo.com/12345',featured:true,
 blocks:[{type:'text',text:'One'},{type:'text',text:'Two'}]}
 const id=project.id,path='/work/http-film'
 await action('save',{project})
 assert.equal((await get(path)).status,404)
 assert.ok((await post('preview',{project,path},false)).status>=400)
 assert.match(await (await ok(post('preview',{project,path}))).text(),/HTTP film/)
 await action('publish',{id})
 await ok(get(image.url))
 assert.match(await (await ok(get(path))).text(),/One.*Two/s)
 assert.match(await (await ok(get('/'))).text(),/HTTP film/)
 project.blocks.reverse()
 project.title='Revision'
 await action('save',{project})
 assert.doesNotMatch(await (await ok(get(path))).text(),/Revision/)
 const state=await action('publish',{id})
 assert.match(await (await ok(get(path))).text(),/Two.*One/s)
 await action('order',{ids:[id,...state.projects.map(p=>p.id).filter(key=>key!==id)]})
 const work=await (await ok(get('/work'))).text()
 assert.ok(work.indexOf('Revision')<work.indexOf('Last Light'))
 await action('duplicate',{id})
 const duplicated=await (await ok(get('/api/state',true))).json()
 assert.ok(duplicated.projects.some(x=>x.title==='Revision copy'&&!x.live))
 state.site.about.title='Behind the lens'
 state.site.email='booking@example.org'
 state.site.logo=image.url
 state.site.analytics=true
 state.site.notify=true
 state.site.home.title='New beginning'
 await action('site',{site:state.site,publish:false})
 assert.doesNotMatch(await (await ok(get('/'))).text(),/New beginning/)
 await action('site',{site:state.site,publish:true})
 assert.match(await (await ok(get('/'))).text(),/New beginning/)
 assert.match(await (await ok(get('/about'))).text(),/Behind the lens/)
 assert.match(await (await ok(get('/contact'))).text(),/booking@example.org/)
 state.site.logo=''
 await action('site',{site:state.site,publish:true})
 await ok(post('event',{event:'page',path:'/work'},false))
 const report=await (await ok(get('/api/state',true))).json()
 assert.equal(report.analytics.find(r=>r.path==='/work').count,1)
 await action('unpublish',{id})
 assert.equal((await get(image.url)).status,404)
 await action('publish',{id})
 await action('archive',{id});assert.equal((await get(path)).status,404)
 await action('restore',{id});assert.equal((await get(path)).status,404)
 assert.ok((await post('inquiries',{email:'bad'},false)).status>=400)
 await ok(post('inquiries',{name:'Test',email:'test@example.org',description:'Film request',projectType:'Product',company:'Example'},false))
 const before=await (await ok(get('/api/state',true))).json()
 assert.equal(before.inquiries.length,1)
 await action('inquiry',{inquiry:{...before.inquiries[0],notes:'Called',status:'Contacted',read:true}})
 await ok(post('logout',{}))
 assert.ok((await get('/api/state',true)).status>=400)
 await stop();await start();await login()
 const after=await (await ok(get('/api/state',true))).json()
 const next=randomUUID()+'bB!42'
 const changed=await ok(post('account',{currentPassword:credentials.password,email:credentials.email,password:next}))
 assert.match(changed.headers.get('set-cookie'),/studio=/)
 assert.ok((await get('/api/state',true)).status>=400)
 credentials.password=next
 await login()
 await ok(get('/api/state',true))
 assert.equal(after.inquiries[0].notes,'Called')
 assert.equal(after.projects.find(p=>p.id===id).title,'Revision')
})

