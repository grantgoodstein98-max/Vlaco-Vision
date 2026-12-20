import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
test('HTTPS configuration, password recovery, mail outage, sample cleanup',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'studio-prod-'))
 const origin='https://studio.example.org'
 const env={...process.env,ORIGIN:origin,NODE_ENV:'production',PORT:'39878',HOST:'127.0.0.1',ADMIN_EMAIL:'owner@example.org',ADMIN_PASSWORD:crypto.randomUUID(),DATA_DIR:dir,MAIL_FROM:'office@example.org',RESEND_API_KEY:'test-only'}
 const server=spawn(process.execPath,['--import','./test/mail-outage.mjs','server.mjs'],{env})
 let output=''
 server.stderr.on('data',d=>output+=d)
 t.after(async()=>{if(server.exitCode===null){const exit=once(server,'exit');server.kill();await exit}rmSync(dir,{recursive:true,force:true,maxRetries:3})})
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
 const base='http://127.0.0.1:39878'
 let cookie=''
 const post=(name,data)=>fetch(base+'/api/'+name,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)})
 const reset=execFileSync(process.execPath,['server.mjs','--reset'],{env,encoding:'utf8'}).trim()
 const token=new URL(reset).searchParams.get('token')
 const password=crypto.randomUUID()
 assert.equal((await post('reset',{token,password})).status,200)
 assert.equal((await post('reset',{token,password})).status,400)
 const r=await post('login',{email:env.ADMIN_EMAIL,password})
 assert.match(r.headers.get('set-cookie'),/Secure/)
 cookie=r.headers.get('set-cookie').split(';')[0]
 assert.ok(r.headers.has('strict-transport-security'))
 const action=async data=>(await post('action',data)).json()
 const {site}=await action({action:'clearDemo'})
 assert.equal((await fetch(base+'/assets/demo1.jpg')).status,404)
 site.notify=true
 await action({action:'site',site,publish:true})
 assert.ok((await post('inquiries',{name:'Visitor',email:'v@example.org',description:'Film',projectType:'Brand'})).ok)
 const state=await (await fetch(base+'/api/state',{headers:{cookie}})).json()
 assert.equal(state.inquiries.length,1)
 assert.match(output,/Email provider unavailable/)
})
