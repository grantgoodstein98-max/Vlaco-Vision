import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,existsSync,unlinkSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {init} from './data.mjs'
import {seed} from './seed.mjs'
import {render} from './public.mjs'
import {accounts,check} from './auth.mjs'
import {upload,stream} from './files.mjs'

if(existsSync('.env'))process.loadEnvFile()
const env=process.env, port=Number(env.PORT||3000), origin=env.ORIGIN||'http://127.0.0.1:'+port
const prod=env.NODE_ENV==='production'
check(new URL(origin).origin===origin&&(!prod||origin.startsWith('https://')),'Set ORIGIN to the exact site origin, HTTPS required in production')
const dir=resolve(env.DATA_DIR||'private'),uploads=join(dir,'uploads')
mkdirSync(uploads,{recursive:true})
const db=new DatabaseSync(join(dir,'studio.sqlite')),store=init(db,seed())
async function mail(to,subject,text){
 if(!env.RESEND_API_KEY||!env.MAIL_FROM)return
 try{
  const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.MAIL_FROM,to:[to],subject,text}),signal:AbortSignal.timeout(8000)})
  if(!r.ok)console.error('Mail rejected',r.status)
 }catch{console.error('Email provider unavailable')}
}
const auth=await accounts(db,origin,mail)
if(process.argv.includes('--reset')){
 check(auth.email(),'Create owner first')
 console.log(auth.resetLink());db.close();process.exit()
}
if(!auth.email())throw Error('Set ADMIN_EMAIL and ADMIN_PASSWORD for first launch')
const limits=new Map()
function limit(key,max){
 const now=Date.now()
 if(limits.size>5000)for(const [k,v] of limits)if(v.until<now)limits.delete(k)
 const item=limits.get(key)
 if(!item||item.until<now)limits.set(key,{n:1,until:now+600000})
 else check(++item.n<=max,'Too many requests. Try again in ten minutes.',429)
}
async function body(req,max){
 const chunks=[]
 let n=0
 for await(const chunk of req.iterator({destroyOnReturn:false})){
  n+=chunk.length;check(n<=max,'File or message too large',413);chunks.push(chunk)
 }
 return Buffer.concat(chunks)
}
async function handle(req,res){
 const {pathname:p,searchParams}=new URL(req.url,origin)
 const cookie=req.headers.cookie?.match(/(?:^|;\s*)studio=([a-f0-9]{64})\b/)?.[1]||''
 const ip=env.TRUST_PROXY==='1'&&req.headers['x-real-ip']||req.socket.remoteAddress
 const admin=()=>check(auth.valid(cookie),'Please sign in',401)
 function send(v,type='application/json',code=200){
  res.writeHead(code,{'Content-Type':type+'; charset=utf-8'})
  res.end(type==='application/json'?JSON.stringify(v):v)
 }
 const html=(v,c)=>send(v,'text/html',c)
 const state=()=>({...store.state(),email:auth.email()})
 const ok=()=>send({ok:true})
 if(req.method==='POST'){
  check(req.headers.origin===origin,'Origin mismatch',403)
  const route=p.slice(5)
  check(p.startsWith('/api/'),'Not found',404)
  const open=['login','reset','event','inquiries'].includes(route)
  if(!open)admin()
  else limit(ip+':'+route,route==='event'?350:route==='login'?12:6)
  if(route==='upload'){
   const bytes=await body(req,64*1024**2)
   admin()
   return send(upload(uploads,searchParams,req.headers['content-type'],bytes,store))
  }
  check(req.headers['content-type']?.split(';')[0]==='application/json','Expected JSON',415)
  const raw=await body(req,open?20000:2000000)
  let b
  try{b=JSON.parse(raw)}catch{check(false,'Invalid JSON')}
  check(b&&typeof b==='object'&&!Array.isArray(b))
  if(!open)admin()
  if(['login','reset','logout','account'].includes(route)){
   await auth.handle(route,b,cookie,res);return ok()
  }
  if(route==='event'){
   if(['page','project','video','contact','submission','referral'].includes(b.event))store.event(b.event,b.path)
   return ok()
  }
  if(route==='inquiries'){
   const s=store.publicState().site
   check(!s.offline,'Site unavailable',503)
   check(typeof b.projectType==='string'&&b.projectType.trim(),'Please specify your project type')
   const i=store.addInquiry(b)
   if(s.notify)void mail(auth.email(),'New project inquiry',i.name+' <'+i.email+'>\n'+i.description+'\n'+origin+'/admin')
   return ok()
  }
  if(route==='action'){
   const old=b.action==='deleteMedia'&&store.state().media.find(m=>m.id===b.id)
   const updated=store.action(b)
   if(old&&/^\/media\/[\w-]+\.(jpg|png|webp|mp4|webm)$/.test(old.url)){
    try{unlinkSync(join(uploads,old.url.slice(7)))}catch{console.error('Check orphan file',old.id)}
   }
   return send({...updated,email:auth.email()})
  }
  if(route==='preview'){
   const view=store.publicState()
   if(b.site)view.site=b.site
   if(b.project)view.projects=[b.project,...view.projects.filter(x=>x.id!==b.project.id)]
   view.media=store.state().media
   return html(render(b.path||'/',view,origin))
  }
  check(false,'Not found',404)
 }
 check(['GET','HEAD'].includes(req.method),'Method not allowed',405)
 if(p==='/admin'||p==='/admin/'){
  res.setHeader('X-Robots-Tag','noindex')
  return stream(req,res,auth.valid(cookie)&&!searchParams.has('token')?'admin.html':'login.html')
 }
 if(p.startsWith('/api/')){
  admin();check(p==='/api/state','Not found',404);return send(state())
 }
 if(p.startsWith('/assets/demo')){
  const {projects,site}=store.publicState()
  check(auth.valid(cookie)||JSON.stringify([projects,site]).includes('"'+p+'"'),'Not found',404)
 }
 if(/^\/assets\/[\w.-]+\.(?:js|css|jpg|webm|webp)$/.test(p))return stream(req,res,p.slice(1),true)
 if(/^\/media\/[\w-]+\.(?:jpg|png|mp4|webp|webm)$/.test(p)){
  check(auth.valid(cookie)||store.canReadMedia(p),'Not found',404)
  return stream(req,res,join(uploads,p.slice(7)))
 }
 if(p==='/robots.txt')return send('User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml','text/plain')
 const view=store.publicState()
 if(view.site.offline)return html('<title>Studio</title><h1>Back soon.</h1>',503)
 const paths=['/','/about','/work','/contact','/privacy',...view.projects.map(x=>'/work/'+x.slug)]
 if(p==='/sitemap.xml')return send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+paths.map(x=>'<url><loc>'+origin+x+'</loc></url>').join('')+'</urlset>','application/xml')
 if(paths.includes(p))return html(render(p,view,origin))
 const next=p.startsWith('/work/')&&store.redirect(p.slice(6))
 if(next){res.writeHead(301,{Location:'/work/'+next});return res.end()}
 html(render('/404',view,origin),404)
}
createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Frame-Options','SAMEORIGIN')
 res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: blob: data:; media-src 'self' https: blob:; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com https://iframe.videodelivery.net https://player.mux.com")
 if(prod)res.setHeader('Strict-Transport-Security','max-age=31536000')
 handle(req,res).catch(e=>{
  if(!e.status)console.error(e.stack)
  if(res.headersSent)return res.destroy()
  res.writeHead(e.status||500,{'Content-Type':'application/json'})
  res.end(JSON.stringify({error:e.status?e.message:'Request failed'}))
 })
}).listen(port,env.HOST||'127.0.0.1',()=>console.log('Framehouse '+origin))
