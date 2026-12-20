import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'

const now=()=>new Date().toISOString()
const json=JSON.stringify
function check(ok,message='Invalid data'){
 if(!ok) throw Object.assign(new Error(message),{status:400})
}
const validId=id=>typeof id==='string' && /^[\w-]{1,100}$/.test(id)
const mediaURL=url=>typeof url==='string' && URL.canParse(url,'https://local') && /^(?:https:\/\/[^\s]+|\/(?:assets|media)\/[\w.-]+)$/.test(url)
function fields(obj,except=[]){
 check(obj && typeof obj==='object' && !Array.isArray(obj))
 for (const [k,v] of Object.entries(obj)){
  check(!['__proto__','constructor','prototype'].includes(k))
  if(!except.includes(k)) check(['string','number','boolean'].includes(typeof v),'Invalid field '+k)
 }
}
function validateSite(s){
 fields(s,['home','about','contact','categories','clients'])
 check(s.name?.trim() && (!s.accent || /^#[a-f0-9]{6}$/i.test(s.accent)),'Check studio name and color')
 for(const key of ['home','about','contact']){
  fields(s[key],['sections','featured'])
  for(const section of s[key].sections) fields(section)
 }
 for(const c of [...s.categories,...s.clients]) fields(c)
 check(Array.isArray(s.categories)&&Array.isArray(s.clients)&&Array.isArray(s.home.sections)&&Array.isArray(s.about.sections)&&Array.isArray(s.contact.sections))
 for(const [obj,keys] of [[s,['logo','favicon','socialImage']],[s.home,['video','cover','mobileVideo','mobileCover']],[s.about,['image']],[s.contact,['image']],...s.clients.map(c=>[c,['logo']])]){
  for(const key of keys)check(!obj[key]||mediaURL(obj[key]),'Choose library media or an HTTPS link for '+key)
 }
 const names=s.categories.map(c=>c.name.trim().toLowerCase())
 check(names.every(Boolean)&&new Set(names).size===names.length,'Choose unique category names')
 check((s.home.featured||[]).every(validId))
}
export function init(db,seed){
 db.exec(readFileSync(new URL('./migrations/001.sql',import.meta.url),'utf8'))
 const run=(q,...a)=>db.prepare(q).run(...a)
 const one=(q,...a)=>db.prepare(q).get(...a)
 const rows=(q,...a)=>db.prepare(q).all(...a)
 const list=(q,...a)=>rows(q,...a).map(r=>JSON.parse(r.data))
 if(!rows("PRAGMA table_info(categories)").some(c=>c.name==='live_name')){
  db.exec("ALTER TABLE categories ADD COLUMN live_name TEXT; UPDATE categories SET live_name=name")
 }
 const tx=fn=>{
  db.exec('BEGIN IMMEDIATE')
  try {const result=fn(); db.exec('COMMIT'); return result}
  catch(err){db.exec('ROLLBACK');throw err}
 }
 const log=text=>run('INSERT INTO activity VALUES(?,?)',text,now())
 const getSite=(scope='draft')=>list('SELECT data FROM settings WHERE scope=?',scope)[0]
 const writeSite=(s,scope='draft')=>run('INSERT OR REPLACE INTO settings VALUES(?,?,?)',scope,json(s),now())
 const row=id=>one('SELECT * FROM projects WHERE id=?',id)
 const revision=id=>list('SELECT data FROM revisions WHERE id=?',id)[0]
 function save(p){
  fields(p,['categories','blocks'])
  check(validId(p.id) && p.title?.trim(),'Enter a project title')
  check(typeof p.slug==='string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug) && p.slug.length<=180,'Use lowercase letters, numbers and hyphens in the URL')
  for(const k of ['changed','live','updated','scheduledAt','status']) delete p[k]
  p.categories??=[];p.blocks??=[]
  check(Array.isArray(p.blocks)&&Array.isArray(p.categories))
  for(const b of p.blocks){
   fields(b,['media'])
   b.media??=[]
   check(Array.isArray(b.media) && (b.media||[]).every(x=>!x||mediaURL(x)),'Check block media links')
  }
  for(const k of ['cover','mobileCover','preview','video','socialImage']) check(!p[k]||mediaURL(p[k]),'Use HTTPS media links')
  check(!one("SELECT projects.id FROM projects JOIN revisions r ON r.id=projects.draft WHERE projects.id<>? AND json_extract(r.data,'$.slug')=?",p.id,p.slug),'URL already in use')
  check(!one('SELECT slug FROM routes WHERE slug=? AND project<>?',p.slug,p.id),'URL previously published by another project')
  run('INSERT OR IGNORE INTO projects(id,position,updated) SELECT ?,coalesce(max(position)+1,0),? FROM projects',p.id,now())
  const id=run('INSERT INTO revisions(project,data,created) VALUES(?,?,?)',p.id,json(p),now()).lastInsertRowid
  run('UPDATE projects SET draft=?,updated=? WHERE id=?',id,now(),p.id)
  p.blocks.forEach((b,i)=>run('INSERT INTO blocks VALUES(?,?,?)',id,i,json(b)))
  for(const c of p.categories){
   check(one('SELECT name FROM categories WHERE name=?',c),'Unknown category '+c)
   run('INSERT OR IGNORE INTO assignments VALUES(?,?)',id,c)
  }
  run('DELETE FROM revisions WHERE project=? AND id NOT IN (SELECT id FROM revisions WHERE project=? ORDER BY id DESC LIMIT 25) AND id NOT IN (SELECT coalesce(live,0) FROM projects WHERE id=? UNION SELECT coalesce(scheduled,0) FROM projects WHERE id=?)',p.id,p.id,p.id,p.id)
 }
 function publish(id,rev,date){
  const p=revision(rev)
  check(!one('SELECT slug FROM routes WHERE slug=? AND project<>?',p.slug,id),'URL already reserved')
  run('INSERT OR IGNORE INTO routes VALUES(?,?)',p.slug,id)
  if(date && Date.parse(date)>Date.now()){
   run('UPDATE projects SET scheduled=?,due=?,archived=0,updated=? WHERE id=?',rev,new Date(date).toISOString(),now(),id)
  }else{
   run('UPDATE projects SET live=?,scheduled=NULL,due=NULL,archived=0,updated=? WHERE id=?',rev,now(),id)
  }
 }
 function tick(){
  if(one('SELECT id FROM projects WHERE due<=?',now())) tx(()=>{
   for(const p of rows('SELECT * FROM projects WHERE due<=?',now())){
    publish(p.id,p.scheduled); log('Published '+revision(p.scheduled).title)
   }
  })
 }
 function categories(s,renames={}){
  const names=s.categories.map(c=>c.name)
  const old=rows('SELECT name FROM categories').map(c=>c.name)
  const removed=old.filter(x=>!names.includes(x)),added=names.filter(x=>!old.includes(x))
  for(const x of removed){
   const y=Object.hasOwn(renames,x)?renames[x]:removed.length===1&&added.length===1?added[0]:null
   if(y && added.includes(y)){
    run('UPDATE categories SET name=? WHERE name=?',y,x)
    for(const r of rows('SELECT id,data FROM revisions JOIN assignments ON revision=id WHERE category=?',y)){
     const p=JSON.parse(r.data)
     p.categories=p.categories.map(z=>z===x?y:z)
     run('UPDATE revisions SET data=? WHERE id=?',json(p),r.id)
    }
   }else{
    check(!one('SELECT revision FROM assignments JOIN projects ON revision IN (draft,live,scheduled) WHERE category=?',x),'Remove '+x+' from active project versions first')
    run('DELETE FROM assignments WHERE category=?',x)
    run('DELETE FROM categories WHERE name=?',x)
   }
  }
  s.categories.forEach((c,i)=>run('INSERT INTO categories(name,position,hidden) VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET position=excluded.position,hidden=excluded.hidden',c.name,i,+!!c.hidden))
 }
 tx(()=>{
  if(!getSite()){
   categories(seed.site);run('UPDATE categories SET live_name=name');writeSite(seed.site);writeSite(seed.site,'live')
   for(const p of seed.projects){save({...p,demo:true});publish(p.id,row(p.id).draft)}
  }
 })
 function usage(){
  const refs=new Map()
  function add(name,obj){
   JSON.stringify(obj,(k,v)=>{
    if(typeof v==='string' && mediaURL(v)){
     if(!refs.has(v))refs.set(v,new Set())
     refs.get(v).add(name)
    }
    return v
   })
  }
  add('Site draft',getSite());add('Site live',getSite('live'))
  for(const p of list('SELECT DISTINCT data FROM revisions r JOIN projects p ON r.id IN (draft,live,scheduled)'))add(p.title,p)
  return refs
 }
 function publicState(){
  tick()
  const site=getSite('live')
  site.clients=site.clients.filter(c=>!c.hidden)
  site.categories=site.categories.filter(c=>!c.hidden)
  const names=new Map(rows('SELECT name,live_name FROM categories').map(c=>[c.name,c.live_name]))
  const projects=list('SELECT data FROM published ORDER BY position').map(p=>({...p,status:'published',blocks:p.blocks.filter(b=>!b.hidden),categories:p.categories.map(x=>names.get(x)).filter(x=>site.categories.some(c=>c.name===x))}))
  const links=new Set()
  json([site,projects],(k,v)=>{if(typeof v==='string'&&mediaURL(v))links.add(v);return v})
  const media=list('SELECT data FROM media').filter(m=>links.has(m.url)).map(({url,alt,width,height,type})=>({url,alt,width,height,type}))
  return {site,projects,media}
 }
 function state(){
  tick()
  const refs=usage()
  const projects=rows('SELECT p.*,r.data FROM projects p JOIN revisions r ON draft=r.id ORDER BY position').map(p=>({...JSON.parse(p.data),status:p.archived?'archived':p.scheduled?'scheduled':p.live?'published':'draft',updated:p.updated,live:!!p.live,changed:p.live!==p.draft,scheduledAt:p.due||''}))
  return {site:getSite(),projects,media:list('SELECT data FROM media ORDER BY rowid DESC').map(m=>({...m,usedBy:[...(refs.get(m.url)||[])]})),inquiries:list('SELECT data FROM inquiries ORDER BY created DESC'),activity:rows('SELECT * FROM activity ORDER BY rowid DESC LIMIT 40'),analytics:rows('SELECT * FROM analytics ORDER BY count DESC LIMIT 1000')}
 }
 function action(payload){
  tick()
  tx(()=>{
   const {action:a,id,project,site,inquiry,media,url}=payload
   const p=validId(id)?row(id):null
   if(['publish','unpublish','archive','restore','duplicate','delete'].includes(a))check(p,'Unknown project')
   switch(a){
    case 'save':save({...project});break
    case 'publish':
     check(!payload.scheduledAt||Number.isFinite(Date.parse(payload.scheduledAt)),'Invalid publication date')
     publish(id,p.draft,payload.scheduledAt);break
    case 'archive':case 'unpublish':case 'restore':
     run('UPDATE projects SET archived=?,live=NULL,scheduled=NULL,due=NULL,updated=? WHERE id=?',+(a==='archive'),now(),id);break
    case 'duplicate':{
     const src=revision(p.draft)
     save({...src,id:randomUUID(),title:src.title+' copy',slug:src.slug.slice(0,155).replace(/-$/,'')+'-copy-'+randomUUID().slice(0,8),featured:false})
     break
    }
    case 'delete':run('DELETE FROM projects WHERE id=?',id);break
    case 'order':
     check(Array.isArray(payload.ids)&&new Set(payload.ids).size===payload.ids.length && payload.ids.length===one('SELECT count(*) n FROM projects').n)
     payload.ids.forEach((key,i)=>check(run('UPDATE projects SET position=? WHERE id=?',i,key).changes))
     break
    case 'site':
     validateSite(site);categories(site,payload.renames);writeSite(site)
     if(payload.publish===true){writeSite(site,'live');run('UPDATE categories SET live_name=name')}
     break
    case 'media':{
     const {usedBy,...m}=media
     fields(m)
     m.id ||= randomUUID()
     check(validId(m.id)&&mediaURL(m.url),'Use a valid media link')
     const prior=one('SELECT url FROM media WHERE id=?',m.id)
     check(!prior||prior.url===m.url,'Use replacement instead')
     check(!one('SELECT id FROM media WHERE url=? AND id<>?',m.url,m.id),'Already in library')
     run('INSERT INTO media VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',m.id,json(m))
     break
    }
    case 'deleteMedia':case 'replaceMedia':{
     const old=one('SELECT url FROM media WHERE id=?',id)?.url
     check(old,'Unknown media')
     if(a==='deleteMedia'){
      check(!usage().has(old),'Media still in use')
      run('DELETE FROM media WHERE id=?',id)
     }else{
      check(one('SELECT id FROM media WHERE url=?',url),'Select replacement from library')
      const swap=obj=>JSON.parse(json(obj,(k,v)=>v===old?url:v))
      writeSite(swap(getSite()))
      for(const r of list('SELECT data FROM projects JOIN revisions ON draft=revisions.id'))if(json(r).includes(old))save(swap(r))
     }
     break
    }
    case 'inquiry':{
     const i=list('SELECT data FROM inquiries WHERE id=?',inquiry.id)[0]
     check(i && ['New','Contacted','Meeting Scheduled','Proposal Sent','Won','Lost','Archived'].includes(inquiry.status))
     check(typeof inquiry.notes==='string' && inquiry.notes.length<=50000)
     run('UPDATE inquiries SET data=? WHERE id=?',json({...i,notes:inquiry.notes,status:inquiry.status,read:!!inquiry.read}),i.id)
     break
    }
    case 'clearDemo':{
     const demos=rows("SELECT projects.id FROM projects JOIN revisions ON draft=revisions.id WHERE json_extract(data,'$.demo')=1")
     for(const d of demos)run('DELETE FROM projects WHERE id=?',d.id)
     for(const scope of ['draft','live']){
      const s=getSite(scope)
      s.home.featured=(s.home.featured||[]).filter(x=>!demos.some(d=>d.id===x))
      writeSite(JSON.parse(json(s,(k,v)=>typeof v==='string'&&v.startsWith('/assets/demo')?'':v)),scope)
     }
     break
    }
    default: check(false,'Unknown action')
   }
   log(a+' · '+(project?.title||(p&&a!=='delete'&&revision(p.draft)?.title)||media?.name||'Studio'))
  })
  return state()
 }
 function addInquiry(input){
  const i={id:randomUUID(),read:false,notes:'',status:'New',created:now()}
  for(const k of ['name','email','company','phone','projectType','budget','timeline','description','referral']){
   const value=input[k]??''
   check(typeof value==='string' && value.length<=(k==='description'?10000:254),'Check '+k+' length')
   i[k]=value.trim()
  }
  check(!input.website && i.name && i.description && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.email),'Provide your name, email and project description')
  run('INSERT INTO inquiries VALUES(?,?,?)',i.id,json(i),i.created)
  return i
 }
 function event(event,path){
  if(getSite('live').analytics && typeof event==='string' && event.length<=64 && typeof path==='string' && path.length<=256)
   run('INSERT INTO analytics VALUES(?,?,1) ON CONFLICT(event,path) DO UPDATE SET count=count+1',event,path)
 }
 function redirect(slug){
  tick()
  const current=one("SELECT json_extract(data,'$.slug') slug FROM routes JOIN published ON project=id WHERE routes.slug=?",slug)?.slug
  return current&&current!==slug?current:null
 }
 return {state,publicState,action,addInquiry,event,redirect,canReadMedia:url=>publicState().media.some(m=>m.url===url)}
}



