const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const words=s=>s.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())
const pages=['Dashboard','Projects','Media Library','Homepage','Pages','Categories','Clients & Testimonials','Inquiries','Analytics','Settings','Account']
let state,site,page=0,p,lead,dirty=false,timer,toast,mode='list',path='/',size='100%',query='',filter='',since='',serial=0,events=[],names=[],pending=Promise.resolve()
const on=fn=>events.push(fn)-1
const btn=(title,fn,dark=false)=>'<button class="'+(dark?'dark':'')+'" data-go="'+on(fn)+'">'+esc(title)+'</button>'
const seq=(arr,fn,empty='Nothing here yet.')=>arr.map(fn).join('')||'<p>'+empty+'</p>'
const actions=(arr,fn)=>arr.map(k=>btn(words(k),()=>fn(k))).join('')
const row=s=>'<div class=row>'+s+'</div>'
const panel=(name,s,open=false)=>'<details '+(open?'open':'')+'><summary>'+esc(name)+'</summary>'+s+'</details>'
function tell(s){clearTimeout(toast);$('output').textContent=s;toast=setTimeout(()=>$('output').textContent='',5000)}
async function api(route,data){
 const r=await fetch('/api/'+route,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(!r.ok){if(r.status===401&&route!=='account')location.reload();throw Error((await r.json()).error||'Request failed')}
 return route==='preview'?r.text():r.json()
}
async function action(action,args={}){state=await api('action',{action,...args})}
window.onunhandledrejection=e=>{if(modal.open)modal.close();tell(e.reason.message)}
document.onclick=async e=>{
 const t=e.target.closest('button[data-go]')
 if(!t||t.disabled)return
 t.disabled=true
 try{await events[t.dataset.go](e)}finally{t.disabled=false}
}
document.oninput=e=>{const t=e.target;if(t.dataset.edit)events[t.dataset.edit](t.type==='checkbox'?t.checked:t.value,t)}
function field(obj,key,type='text',label=words(String(key)),fn=changed){
 const val=obj[key],id=on(v=>{obj[key]=v;fn(v)})
 let tag=Array.isArray(type)?'<select aria-label="'+esc(label)+'" data-edit="'+id+'">'+type.map(v=>'<option '+(v===val?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>':
 type==='long'?'<textarea data-edit="'+id+'">'+esc(val)+'</textarea>':
 '<input type="'+type+'" data-edit="'+id+'" '+(type==='checkbox'?(val?'checked':''):'value="'+esc(val)+'"')+'>'
 return '<label>'+esc(label)+' '+tag+'</label>'
}
const fields=(o,keys,type)=>keys.split(' ').map(k=>field(o,k,type)).join('')
const check=(o,k,l)=>field(o,k,'checkbox',l)
const picture=url=>/^https:\/\/|^\/(assets|media)\//.test(url||'')?'<img class=thumb loading=lazy alt="" src="'+esc(url)+'">':''
function media(o,k,l=words(String(k))){
 return field(o,k,'text',l)+row(btn('Browse library',()=>picker(v=>{o[k]=v;changeRender()}))+(o[k]?btn('Clear',()=>{o[k]='';changeRender()}):''))
}
function picker(cb){
 modal.innerHTML=btn('Close',()=>modal.close())+'<h2>Select media</h2><input type=search placeholder="Search media" aria-label="Search media"><div class=grid></div>'
 const show=()=>modal.querySelector('.grid').innerHTML=seq(state.media.filter(m=>(m.name+' '+m.tags).toLowerCase().includes(modal.querySelector('input').value.toLowerCase())),m=>'<article>'+(m.type?.startsWith('image')?picture(m.url):'▶ ')+btn(m.name,()=>{modal.close();cb(m.url)})+'</article>','Upload files in Media Library or paste a URL in the editor.')
 modal.querySelector('input').oninput=show;show();modal.showModal()
}
let drag
function mover(arr,i,callback=changeRender){
 function move(from,to){if(to<0||to>=arr.length||from===to)return;arr.splice(to,0,...arr.splice(from,1));callback()}
 return '<div class=row data-target="'+on(()=>{if(drag?.arr===arr)move(drag.i,i)})+'"><span draggable=true class=handle data-drag="'+on(()=>drag={arr,i})+'">⠿ Drag</span>'+btn('↑ Up',()=>move(i,i-1))+btn('↓ Down',()=>move(i,i+1))+'</div>'
}
document.ondragstart=e=>{if(e.target.dataset.drag){events[e.target.dataset.drag]();e.dataTransfer.setData('text/plain','move')}}
document.ondragend=()=>drag=null
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{
 e.preventDefault()
 const t=e.target.closest('article')?.querySelector('[data-target]')
 if(t&&drag)events[t.dataset.target]()
 drag=null
 if(page===2&&e.dataTransfer.files.length)upload(e.dataTransfer.files)
}
function changeRender(){changed();render()}
function mark(s){if($('#indicator'))$('#indicator').textContent=s}
function changed(){
 dirty=true;mark('Unsaved')
 clearTimeout(timer)
 if(p||page===3||page===4||page===9)timer=setTimeout(()=>save().catch(e=>{tell(e.message);mark('Save failed')}),1900)
 clearTimeout(changed.delay);changed.delay=setTimeout(preview,500)
}
function save(){
 clearTimeout(timer)
 pending=pending.catch(()=>{}).then(async()=>{
 if(!dirty)return
 const orig=p,local=site
 if(p&&!p.slug){p.slug=slug(p.title);if($('#slug input'))$('#slug input').value=p.slug}
 if(p&&(!p.title||!p.slug))throw Error('Enter a project title and URL slug')
 const args=p?{project:p}:lead?{inquiry:lead}:{site,publish:false,renames:Object.fromEntries(site.categories.flatMap(c=>names.get(c)&&names.get(c)!==c.name?[[names.get(c),c.name]]:[]))}
 dirty=false;mark('Saving…')
 try{
 await action(p?'save':lead?'inquiry':'site',args)
 if(orig===p&&local===site&&!dirty){mark('Saved');names=new Map(site.categories.map(c=>[c,c.name]))}
 }catch(err){dirty=true;throw err}
 })
 return pending
}
window.onbeforeunload=e=>{if(dirty||$('#indicator')?.textContent==='Saving…')e.preventDefault()}
async function go(i,item){
 try{await save()}catch(err){if(!confirm(err.message+'. Discard unsaved changes?'))return;dirty=false}
 if(!item&&[0,7,8].includes(i))state=await api('state')
 page=i;query=filter=since='';p=i===1?structuredClone(item):null;lead=i===7?structuredClone(item):null
 site=structuredClone(state.site);names=new Map(site.categories.map(c=>[c,c.name]))
 path=i===4?'/about':'/';render();window.scrollTo(0,0)
}
const slug=v=>(v||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
async function preview(){
 const frame=$('iframe'),n=++serial
 if(!frame)return
 const draft=p?{...p,title:p.title||'Untitled',slug:p.slug||slug(p.title)||'preview'}:null
 try{
 const html=await api('preview',draft?{project:draft,path:'/work/'+draft.slug}:{site,path})
 if(serial===n){$('#feedback').textContent='';frame.srcdoc=html}
 }catch(err){if(serial===n)$('#feedback').textContent=err.message}
}
function editor(content){
 return '<div class=split><div>'+content+'</div><div class=preview>'+row(['Desktop','Tablet','Mobile'].map((v,i)=>btn(v,()=>{size=['1280','768','390'][i];resize()})).join('')+btn('Refresh',preview))+'<small id=feedback></small><iframe sandbox="allow-same-origin" title="Draft preview"></iframe></div></div>'
}
function resize(){
 const f=$('iframe')
 if(!f)return
 const w=Number(size)||1280,scale=Math.min(1,(f.parentElement.clientWidth-16)/w)
 f.style.cssText='width:'+w+'px;max-width:none;zoom:'+scale+';height:'+Math.round(innerHeight*.67/scale)+'px'
}
window.onresize=resize
function bar(extra=''){
 return '<header><small id=indicator aria-live=polite>'+(dirty?'Unsaved':'Ready')+'</small>'+extra+btn(lead?'Save inquiry':'Save draft',async()=>{await save();tell('Saved')})+(lead?'':btn(p?'Publish':'Publish site',async()=>{
 if(p&&!state.projects.some(x=>x.id===p.id)&&!dirty)throw Error('Add a title before publishing')
 if(!p&&!confirm('Publish all saved page, category, client and setting changes?'))return
 await save()
 if(p)await action('publish',{id:p.id})
 else await action('site',{site,publish:true})
 tell('Published');go(page)
 },true))+'</header>'
}
async function projectAction(k,id){
 if(['delete','archive','unpublish'].includes(k)&&!confirm(words(k)+' this project?'))return
 await action(k,{id});go(1)
}
const addProject=()=>go(1,{id:crypto.randomUUID(),title:'',slug:'',categories:[],blocks:[],status:'draft'})
function blocks(){
 const arr=p.blocks
 return '<h2>Film layout</h2>'+seq(arr,(b,i)=>'<article><strong>'+esc(words(b.type))+'</strong>'+mover(arr,i)+
 (!['divider','space'].includes(b.type)?fields(b,'title'):'')+
 (['text','credits','split','heading'].includes(b.type)?field(b,'text','long'):'')+
 b.media.map((v,j)=>media(b.media,j,'Asset '+(j+1))+(['gallery','bts'].includes(b.type)?btn('Remove asset',()=>{b.media.splice(j,1);changeRender()}):'')).join('')+
 (['gallery','bts'].includes(b.type)?btn('Add asset',()=>{b.media.push('');changeRender()}):'')+
 check(b,'hidden','Hide block')+row(btn('Duplicate',()=>{arr.splice(i,0,structuredClone(b));changeRender()})+btn('Remove',()=>{if(confirm('Remove block?')){arr.splice(i,1);changeRender()}}))+'</article>','Choose a block below to add to your film.')+
 row(actions('text heading image gallery video embed pair videos split bts credits divider space'.split(' '),type=>{
 arr.push({type,title:'',text:'',media:Array(['pair','videos'].includes(type)?2:['image','gallery','video','embed','split','bts'].includes(type)?1:0).fill(''),hidden:false});changeRender()
 }))
}
function project(){
 const sched={}
 return bar(btn('← Projects',()=>go(1)))+editor(
 '<section>'+(p.demo?'<p>Sample project. Removing demo content deletes this project, including edits.</p>':'')+field(p,'title','text','Project title',()=>{changed();if(!p.slug)$('#slug input').placeholder=slug(p.title)})+'<div id=slug>'+field(p,'slug','text','URL slug')+'</div>'+fields(p,'client')+check(p,'featured','Feature on homepage')+
 site.categories.map(c=>field({yes:p.categories.includes(c.name)},'yes','checkbox',c.name,v=>{p.categories=v?[...p.categories,c.name]:p.categories.filter(x=>x!==c.name);changed()})).join('')+'</section>'+
 panel('Film & artwork',media(p,'cover')+media(p,'video','Main video')+media(p,'mobileCover')+media(p,'preview','Hover preview'),true)+
 panel('Details & credits',field(p,'date','date','Completion date')+fields(p,'short description brief production role credits','long'))+
 panel('Search & sharing',fields(p,'seoTitle seoDescription')+media(p,'socialImage'))+
 panel('Schedule publication',field(sched,'date','datetime-local','Local time',()=>{})+btn('Schedule',async()=>{if(!sched.date||Date.parse(sched.date)<=Date.now())throw Error('Select a future publication time');await save();await action('publish',{id:p.id,scheduledAt:new Date(sched.date).toISOString()});go(1)}))+blocks())
}
const statuses=['New','Contacted','Meeting Scheduled','Proposal Sent','Won','Lost','Archived']
function search(options=[]){
 function update(){const focus=document.activeElement.id;render();const t=$('#'+focus);t.focus();if(t.type==='search')t.setSelectionRange(query.length,query.length)}
 return '<input id=q aria-label=Search type=search placeholder="Search…" data-edit="'+on(v=>{query=v;update()})+'" value="'+esc(query)+'">'+row((options.length?'<select id=filter aria-label=Status data-edit="'+on(v=>{filter=v;update()})+'"><option value="">All statuses</option>'+options.map(v=>'<option '+(filter===v?'selected':'')+'>'+v+'</option>').join('')+'</select>':'')+(page===7?'<label>Since <input type=date id=since data-edit="'+on(v=>{since=v;update()})+'" value="'+esc(since)+'"></label>':''))
}
const match=x=>(!filter||x.status===filter)&&(!since||x.created>=since)&&JSON.stringify(x).toLowerCase().includes(query.toLowerCase())
function projects(){
 if(p)return project()
 const arr=state.projects
 return row(btn('+ New project',addProject,true)+btn(mode==='list'?'Grid':'List',()=>{mode=mode==='list'?'grid':'list';render()})+btn('Archive selected',async()=>{
 const selected=Array.from(document.querySelectorAll('article input:checked'))
 if(selected.length&&confirm('Archive '+selected.length+' projects?')){for(const t of selected)await action('archive',{id:t.value});go(1)}
 }))+search(['draft','published','scheduled','archived'])+'<div class='+mode+'>'+seq(arr.filter(match),x=>'<article>'+picture(x.cover)+'<div><small>'+esc(x.status+(x.live&&x.changed?' • edited':'')+(x.featured?' ★':'')+' · '+x.updated.slice(0,10))+'</small><h3>'+esc(x.title)+'</h3>'+esc([x.client,...x.categories].filter(Boolean).join(' · '))+'</div><div>'+
 row('<input type=checkbox value="'+esc(x.id)+'" aria-label="Select project">'+(x.status==='archived'?'':btn('Edit',()=>go(1,x),true))+actions(x.status==='archived'?['restore','delete']:['duplicate',...(x.live||x.scheduledAt?['unpublish']:[]),'archive'],k=>projectAction(k,x.id)))+
 (!query&&!filter?mover(arr,arr.indexOf(x),async()=>{await action('order',{ids:arr.map(y=>y.id)});render()}):'')+'</div></article>')+'</div>'
}
function sections(o){
 return '<h2>Section order</h2>'+seq(o.sections,(s,i)=>'<article>'+esc(words(s.name))+check(s,'hidden','Hidden')+mover(o.sections,i)+'</article>')
}
function home(){
 const h=site.home,featured=state.projects.filter(x=>x.featured)
 const ordered=[...new Set([...h.featured,...featured.map(x=>x.id)])].filter(id=>featured.some(x=>x.id===id))
 return bar()+editor(panel('Hero',fields(h,'title')+fields(h,'text','long')+['video','cover','mobileVideo','mobileCover'].map(k=>media(h,k)).join('')+fields(h,'cta url cta2 url2'),true)+
 panel('Featured order','Feature films in the project editor.'+seq(ordered,(id,i)=>'<article>'+esc(featured.find(x=>x.id===id).title)+mover(ordered,i,()=>{h.featured=ordered;changeRender()})+'</article>'))+fields(h,'services','long')+fields(h,'footerCta')+sections(h))
}
function pagesEditor(){
 const o=site[path.slice(1)]
 return bar(row(['/about','/contact','/privacy'].map(v=>btn(words(v.slice(1)),()=>{path=v;render()},path===v)).join('')))+editor(path==='/privacy'?field(site,'privacy','long'):fields(o,'title')+panel('Search appearance',fields(o,'seoTitle seoDescription'))+fields(o,'text','long')+media(o,'image')+(path==='/about'?fields(o,'background philosophy services','long'):fields(site,'email phone location')+fields(site,'social','long'))+sections(o))
}
function directory(){
 const clients=page===6,arr=clients?site.clients:site.categories
 return (clients?'<p>Visible clients appear in the homepage banner in this order. Use transparent light logos for the dark background. A name is displayed when no logo is supplied.</p>':'')+bar(btn(clients?'+ Add client':'+ Add category',()=>{arr.unshift({name:'',hidden:false});changeRender()}))+seq(arr,(c,i)=>'<article>'+fields(c,'name')+
 (clients?media(c,'logo')+fields(c,'url')+fields(c,'quote','long')+fields(c,'author role')+field(c,'project',['',...state.projects.map(x=>x.title)]):'')+check(c,'hidden','Hidden')+mover(arr,i)+btn('Remove',()=>{if(confirm('Remove entry?')){arr.splice(i,1);changeRender()}})+'</article>')
}
function settings(){
 return bar()+editor(panel('Identity',fields(site,'name')+media(site,'logo')+media(site,'favicon')+field(site,'accent','color'),true)+panel('Contact',fields(site,'email phone location')+field(site,'social','long','Social links · one URL per line'))+panel('Navigation & footer',fields(site,'navWork navAbout navContact footer'))+panel('Search & sharing',fields(site,'seoTitle seoDescription workSeoTitle workSeoDescription privacySeoTitle privacySeoDescription')+media(site,'socialImage'))+panel('Availability & privacy',check(site,'analytics','Count visits and interactions')+check(site,'notify','Email inquiry alerts (requires email service)')+check(site,'offline','Take public website offline'))+panel('Before launch','Permanently remove sample films and demo artwork. '+btn('Remove demo content',async()=>{if(confirm('Remove all sample films and demo artwork permanently?')){await save();await action('clearDemo');go(9)}})))
}
async function upload(files){
 const progress=$('progress')
 for(const file of files){
 try{
 let width=0,height=0,blob=file
 if(file.type.startsWith('image/')){
 const img=await createImageBitmap(file)
 const scale=Math.min(1,2560/Math.max(img.width,img.height))
 width=Math.max(1,Math.round(img.width*scale));height=Math.max(1,Math.round(img.height*scale))
 if(file.size>512000||scale<1){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  canvas.getContext('2d').drawImage(img,0,0,width,height)
  const compressed=await new Promise(r=>canvas.toBlob(r,'image/webp',0.89))
  if(compressed&&(compressed.size<file.size||scale<1))blob=compressed
 }
 img.close()
 }
 await new Promise((resolve,reject)=>{
 const xhr=new XMLHttpRequest()
 xhr.open('POST','/api/upload?'+new URLSearchParams({name:file.name,width,height}))
 xhr.responseType='json'
 xhr.upload.onprogress=e=>progress.value=e.loaded/e.total
 xhr.onerror=()=>reject(Error('Upload failed'))
 xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error(xhr.response?.error||'Unsupported file'))
 xhr.send(blob)
 })
 }catch(err){alert(file.name+': '+err.message)}
 }
 state=await api('state');if(page===2)render()
}
function library(){
 const ext={id:crypto.randomUUID(),name:'',url:'',type:'video/external',size:0,width:0,height:0,tags:'',alt:''}
 async function write(m){await action('media',{media:m});render();tell('Media saved')}
 return '<section class=drop>Drop JPEG, PNG, WebP, MP4 or WebM here. 64 MB limit. Large stills are optimized for the web.<input type=file aria-label="Upload media" multiple accept="image/*,video/*" data-edit="'+on((v,t)=>upload(t.files))+'"><progress aria-label="Upload progress" max=1 value=0></progress></section>'+
 panel('Register hosted video',fields(ext,'name url')+btn('Add link',()=>write(ext)))+search()+'<div class=grid>'+seq(state.media.filter(match),x=>{
 const m=structuredClone(x)
 return '<article>'+(m.type?.startsWith('image')?picture(m.url):m.url.startsWith('/media/')?'<video controls preload=none src="'+esc(m.url)+'"></video>':'▶ Hosted video')+'<h3>'+esc(m.name)+'</h3><small>'+esc([m.type,m.size?Math.ceil(m.size/1024)+' KB':'',m.width?m.width+' × '+m.height:''].join(' '))+'</small>Used by '+esc(m.usedBy?.join(', ')||'no projects')+
 panel('Details',fields(m,'name alt tags')+row(btn('Save details',()=>write(m))+btn('Replace in drafts',()=>picker(async url=>{if(confirm('Replace uses in drafts? Publish affected drafts separately.')){await action('replaceMedia',{id:m.id,url});render()}}))+btn('Delete',async()=>{if(confirm('Delete unused media?')){await action('deleteMedia',{id:m.id});render()}})))+'</article>'
 })+'</div>'
}
function csv(items){
 const keys='name email phone company projectType budget timeline description referral created status notes'.split(' ')
 const rows=[keys,...items.map(x=>keys.map(k=>x[k]))]
 const text=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.download='inquiries.csv';a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function crm(){
 if(lead)return bar(btn('← Inquiries',()=>go(7)))+'<section>'+field(lead,'status',statuses)+check(lead,'read','Read')+field(lead,'notes','long','Private notes')+
 'name email company phone projectType budget timeline description referral created'.split(' ').map(k=>lead[k]?'<h3>'+words(k)+'</h3>'+esc(lead[k]):'').join('')+'</section>'
 const items=state.inquiries.filter(match)
 return search(statuses)+btn('Export CSV',()=>csv(items))+seq(items,x=>'<article class=line><div><small>'+esc(x.status+' · '+x.created.slice(0,10))+'</small><h3>'+(x.read?'':'● New · ')+esc(x.name)+'</h3>'+esc(x.projectType)+'</div>'+btn('View inquiry',()=>go(7,x))+'</article>')
}
function dashboard(){
 const a=state.projects
 return row(btn('+ New project',addProject,true)+btn('Upload media',()=>go(2))+btn('Edit homepage',()=>go(3))+btn('View inquiries',()=>go(7))+btn('Preview website',()=>window.open('/','_blank','noopener')))+
 '<div class=grid>'+[a.length,a.filter(x=>x.live).length,a.filter(x=>x.status==='draft').length,a.filter(x=>x.featured).length,state.inquiries.filter(x=>!x.read).length,...(state.site.analytics?[state.analytics.filter(x=>x.event==='page').reduce((n,x)=>n+x.count,0)]:[])].map((n,i)=>'<section><small>'+['Projects','Published','Drafts','Featured','Unread inquiries','Page views'][i]+'</small><h1>'+n+'</h1></section>').join('')+'</div><h2>Recent activity</h2>'+seq(state.activity.slice(0,12),x=>'<article class=line>'+esc(x.text)+'<small>'+esc(x.created)+'</small></article>')
}
function account(){
 const o={email:state.email}
 return '<section>'+fields(o,'email')+fields(o,'currentPassword','password')+field(o,'password','password','New password · 12–256 characters (optional)')+btn('Update account',async()=>{await api('account',o);location.reload()},true)+'</section>'
}
function render(){
 const opened=Array.from(document.querySelectorAll('details')).map(d=>d.open)
 events=[]
 $('aside').innerHTML='<strong>◩ &nbsp; Studio office</strong>'+pages.map((v,i)=>'<a href="#'+i+'" class="'+(i===page?'active':'')+'" data-nav="'+i+'">'+esc(v)+'</a>').join('')+'<hr><a target=_blank rel=noopener href="/">Live website ↗</a>'+btn('Log out',async()=>{await save();await api('logout',{});location.href='/admin'})
 $('aside').onclick=e=>{if(e.target.dataset.nav){e.preventDefault();go(+e.target.dataset.nav)}}
 main.innerHTML='<small>WORKSPACE &nbsp; / &nbsp; '+esc(site.name)+'</small><h1>'+esc(p?p.title||'New project':lead?lead.name:pages[page])+'</h1>'+[dashboard,projects,library,home,pagesEditor,directory,directory,crm,()=>seq(state.analytics,x=>'<article class=line>'+esc(x.event+' · '+x.path)+'<b>'+x.count+'</b></article>','No traffic recorded. Enable analytics in Settings.'),settings,account][page]()
 if(main.dataset.page===String(page))document.querySelectorAll('details').forEach((d,i)=>{if(i<opened.length)d.open=opened[i]})
 main.dataset.page=page;resize();preview()
}
state=await api('state')
go(0)

