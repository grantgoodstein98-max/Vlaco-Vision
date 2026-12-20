import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'

const {chromium}=createRequire(import.meta.url)('playwright')
const socket=createServer().listen(0,'127.0.0.1')
await once(socket,'listening')
const PORT=socket.address().port
await new Promise(r=>socket.close(r))
const ORIGIN='http://127.0.0.1:'+PORT
const ADMIN_EMAIL='test@example.com', ADMIN_PASSWORD=crypto.randomUUID()
const DATA_DIR=mkdtempSync(join(tmpdir(),'framehouse-admin-'))
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,NODE_ENV:'test',PORT,HOST:'127.0.0.1',ORIGIN,ADMIN_EMAIL,ADMIN_PASSWORD,DATA_DIR,RESEND_API_KEY:''},stdio:['ignore','pipe','inherit']})
let browser
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server stopped')})])
 browser=await chromium.launch({channel:'chrome'})
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.log(e)})
 p.on('dialog',d=>d.accept())
 p.on('response',r=>{if(!r.ok()&&r.url().includes('/api/'))console.log(r.url(),r.status())})
 p.setDefaultTimeout(5000)
 await p.goto(ORIGIN+'/admin')
 const click=name=>p.getByText(name,{exact:true}).first().click()
 const state=()=>p.request.get(ORIGIN+'/api/state').then(r=>r.json())
 await p.getByLabel('Email').fill(ADMIN_EMAIL)
 await p.getByLabel('Password').fill(ADMIN_PASSWORD)
 await click('Continue →')
 await click('Media Library')
 await p.locator('[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:await p.screenshot()})
 await p.getByText('test.png').waitFor()
 await click('Dashboard')
 await click('+ New project')
 await p.getByLabel('Project title').fill('Test film')
 await p.getByLabel('Feature on homepage').check()
 await click('Browse library')
 await click('test.png')
 await p.getByLabel('Main video').fill('https://vimeo.com/12345')
 await click('Text')
 await click('Gallery')
 await p.getByText('↑ Up').last().click()
 await click('Mobile')
 await p.frameLocator('iframe').getByText('Test film',{exact:true}).first().waitFor()
 await click('Save draft')
 await p.locator('#indicator').getByText('Saved').waitFor()
 assert.equal((await fetch(ORIGIN+'/work/test-film')).status,404)
 await p.reload()
 await click('Projects')
 const film=p.locator('article').filter({hasText:'Test film'}).first()
 await film.getByText('Edit',{exact:true}).click()
 await click('Publish')
 await p.getByText('+ New project').waitFor()
 assert.equal((await fetch(ORIGIN+'/work/test-film')).status,200)
 assert.equal((await state()).projects.find(x=>x.slug==='test-film').blocks[0].type,'gallery')
 await click('Categories')
 await click('+ Add category')
 await p.getByLabel('Name',{exact:true}).first().fill('Wildlife')
 const published=p.waitForResponse(r=>r.url().endsWith('/api/action')&&r.request().postDataJSON().publish===true)
 await click('Publish site')
 await published
 assert((await state()).site.categories.some(x=>x.name==='Wildlife'))
 for(const width of [1280,390]){
 await p.setViewportSize({width,height:850})
 for(const name of await p.locator('aside [data-nav]').allTextContents()){
 await p.locator('aside').getByText(name,{exact:true}).click()
 await p.waitForTimeout(100)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow')
 }
 }
 await click('Log out')
 await p.getByText('Sign in').waitFor()
 assert.deepEqual(errors,[])
 console.log('Admin checks passed')
}finally{
 await browser?.close()
 if(server.exitCode===null){const stopped=once(server,'exit');server.kill();await stopped}
 rmSync(DATA_DIR,{recursive:true,force:true,maxRetries:3})
}
