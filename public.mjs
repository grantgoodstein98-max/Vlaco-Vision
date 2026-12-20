const e=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const url=v=>/^(?:https:\/\/|\/(?![\/\\])|#)[^\s\\]*$/i.test(v)?e(v):''
const link=(u,t,c='')=>url(u)&&t?`<a class="${c}" href="${url(u)}">${e(t)}</a>`:''
const row=(a,b)=>b?`<section class="row"><h2>${e(a)}</h2><p>${e(b)}</p></section>`:''
const sections=(o,map)=>o.sections?.map(({name,hidden})=>hidden?'':Object.hasOwn(map,name)?map[name]:'').join('')||''
function player(u,poster){
 if(!url(u)) return ''
 if(!URL.canParse(u,'https://local'))return ''
 const v=new URL(u,'https://local'),host=v.hostname.replace(/^(?:www|player|stream)\./,''),parts=v.pathname.split('/')
 let id=v.searchParams.get('v')||parts[1]==='video'&&parts[2]||parts.at(-1)
 let embed=''
 if(['youtu.be','youtube.com','youtube-nocookie.com'].includes(host)) embed='https://www.youtube-nocookie.com/embed/'
 if(host==='vimeo.com')embed='https://player.vimeo.com/video/'
 if(host==='mux.com'){embed='https://player.mux.com/';id=id.replace(/\.m3u8$/,'')}
 if(host.endsWith('cloudflarestream.com')||host.endsWith('videodelivery.net')){embed='https://iframe.videodelivery.net/';id=parts[1]}
 if(embed&&/^[\w-]+$/.test(id))return `<iframe loading="lazy" title="Film player" allowfullscreen src="${embed+id}"></iframe>`
 return `<video controls playsinline preload="none" poster="${url(poster)}" src="${url(u)}"></video>`
}
export function render(path,{site:s,projects:ps,media=[]},origin){
 const h=s.home,a=s.about,c=s.contact,home=path==='/',work=path==='/work',about=path==='/about',contact=path==='/contact',privacy=path==='/privacy'
 const p=ps.find(x=>path==='/work/'+x.slug)
 const cats=s.categories.filter(x=>!x.hidden).map(x=>x.name)
 const img=(src,alt='',mobile,priority=false)=>url(src)?`<picture>${url(mobile)?`<source media="(max-width:680px)" srcset="${url(mobile)}">`:''}<img decoding="async" ${priority?'fetchpriority="high"':'loading="lazy"'} src="${url(src)}" alt="${e(media.find(m=>m.url===src)?.alt||alt)}"></picture>`:''
 const grid=items=>`<div class="grid films">${items.map((x,index)=>`<a class="film" data-tags="${e(JSON.stringify(x.categories||[]))}" href="/work/${e(x.slug)}"><div class="frame${url(x.cover)?'':' missing'}" data-title="${e(x.title)}">${img(x.cover,x.title,x.mobileCover)}${url(x.preview)?`<video muted playsinline loop data-src="${url(x.preview)}"></video>`:''}</div><div class="caption"><strong>${e(x.title)}</strong><small>${work?e(x.date?.slice(0,4)):''}</small></div><small>${e([x.demo?'Sample':null,x.client,...(x.categories||[]).filter(n=>cats.includes(n)).slice(0,home?(x.client?0:1):undefined)].filter(Boolean).join(' / '))}</small></a>`).join('')}</div>`
 const people=t=>s.clients.filter(x=>!x.hidden&&(t?x.quote:x.name||x.logo)).map(x=>t?row([x.author,x.role,x.name].filter(Boolean).join(', '),x.quote):`<div class="client">${img(x.logo,x.name)}${link(x.url,x.name)||e(x.name)}</div>`).join('')
 const featured=ps.filter(x=>x.featured),order=h.featured||[]
 if(order.length)featured.sort((x,y)=>([...order,x.id].indexOf(x.id)-[...order,y.id].indexOf(y.id)))
 const heroVisible=home&&h.sections.some(x=>!x.hidden&&x.name==='hero')
 const demo=h.cover?.startsWith('/assets/demo')||h.video?.startsWith('/assets/demo')
 const motion=player(h.video||h.mobileVideo,h.cover)
 const hero=`<section class="hero">${img(h.cover,'',h.mobileCover,true)}
 ${motion?`<video muted playsinline loop data-mobile="${url(h.mobileVideo)}" data-bg="${url(h.video)}"></video>`:''}
 <div class="transport">
 ${motion?'<button class="play">▶ &nbsp; Play reel</button>':''}
 ${demo?'<small>Sample reel</small>':''}
 ${motion?'<button hidden class="pause">Pause</button>':''}</div>
 ${motion?`<dialog aria-label="Showreel"><button class="close">Close ×</button><template>${player(h.video||h.mobileVideo,h.cover)}</template></dialog>`:''}</section>`
 const intro=o=>`<h1>${e(o.title)}</h1><p>${e(o.text)}</p>${img(o.image,o.title)}`
 const fields=[['name','Name'],['email','Email'],['projectType','Project type'],['company','Company'],['phone','Phone'],['budget','Budget'],['timeline','Timeline'],['referral','How did you hear about us?'],['description','Tell us about your project']]
 const form=`<form>${fields.map(([key,label],i)=>`<label>${label}${i<3||i===8?' *':''}${i===8?'<textarea rows="4" name="description" required maxlength="5000"></textarea>':`<input autocomplete="${({name:'name',phone:'tel',email:'email',company:'organization'})[key]||'off'}" name="${key}" type="${i===1?'email':i===4?'tel':'text'}" maxlength="200" ${i<3?'required':''} ${i===2?'list="types"':''}>`}</label>`).join('')}<datalist id="types">${cats.map(n=>`<option value="${e(n)}"></option>`).join('')}</datalist><input name="website" hidden autocomplete="off"><button>Send inquiry ↗</button><output role="status"></output></form>`
 const details=x=>{
 const index=ps.indexOf(x),next=ps[(index+1)%ps.length],prev=ps[(index+ps.length-1)%ps.length]
 return `<small>${e([x.demo?'Sample project':'',x.client,x.date,...(x.categories||[]).filter(n=>cats.includes(n))].filter(Boolean).join(' / '))}</small><h1>${e(x.title)}</h1>${player(x.video,x.cover)||img(x.cover,x.title,x.mobileCover,true)}
 ${x.short?`<p>${e(x.short)}</p>`:''}${row('Overview',x.description)}${row('Brief',x.brief)}${row('Production',x.production)}${row('Role',x.role)}
 ${(x.blocks||[]).filter(b=>!b.hidden).map(b=>{
 const type=b.type
 if(type==='divider')return '<hr>'
 if(type==='space')return '<br><br><br>'
 const images=(b.media||[]).filter(u=>url(u)).map(u=>['videos','video','embed'].includes(type)?player(u):img(u,b.title)).join('')
 return !images&&!b.title&&!b.text?'':`<section class="block">${b.title?`<h2>${e(b.title)}</h2>`:''}<div class="${['gallery','pair','videos','bts','split'].includes(type)?'grid':''}">${images}${b.text?type==='heading'?`<h2>${e(b.text)}</h2>`:`<p>${e(b.text)}</p>`:''}</div></section>`
 }).join('')}${row('Credits',x.credits)}
 ${ps.length>1?`<div class="bar">${link('/work/'+prev.slug,'← Previous')}${link('/work/'+next.slug,'Next →')}</div>${grid(ps.filter(y=>x!==y&&y.categories?.some(k=>x.categories?.includes(k))).slice(0,2))}`:''}`
 }
 const brands=s.clients.filter(c=>!c.hidden&&(c.logo||c.name))
 const samples=!s.clients.length&&ps.some(p=>p.demo)
 const marks=samples?ps.filter(p=>p.demo).slice(0,6).map(p=>({name:p.title})):brands
 const logos=marks.map(c=>`<span class="mark">${url(c.logo)?`<img src="${url(c.logo)}" alt="${e(c.name)}">`:e(c.name)}</span>`).join('')
 const banner=marks.length?`<section class="brands" aria-label="${samples?"Sample wordmarks":"Selected clients"}"><div class="belt"><div class="marks">${logos}</div></div>${samples?"<small>Sample wordmarks</small>":""}<button type="button" aria-label="Pause logo scroll" hidden>Ⅱ</button></section>`: ""
 const body=home?sections(h,{hero,work:featured.length?`<section class="wrap"><div class="bar"><h2>Projects</h2>${link('/work','All work','arrow')}</div>${grid(featured)}</section>`:'',clients:banner,services:row('Services',h.services)}):
 work?`<h1>Selected work</h1><div class="filters">${['All Projects',...cats.filter(n=>ps.some(x=>x.categories?.includes(n)))].map((n,i)=>`<button aria-pressed="${!i}">${e(n)}</button>`).join('')}</div>${grid(ps)}`:
 p?details(p):about?sections(a,{intro:intro(a),background:row('Background',a.background),philosophy:row('Approach',a.philosophy),services:row('Services',a.services),clients:people(false),testimonials:people(true)}):
 contact?sections(c,{intro:intro(c),form}):privacy?`<h1>Privacy</h1><p>${e(s.privacy)}${s.analytics?' This site counts page views, referrals and interactions.':''}</p>`:'<h1>404</h1><p>This page is unavailable.</p><a href="/">Return home ↗</a>'
 const pageTitle=about?a.seoTitle:contact?c.seoTitle:work?s.workSeoTitle:privacy?s.privacySeoTitle:''
 const pageDescription=about?a.seoDescription:contact?c.seoDescription:work?s.workSeoDescription:privacy?s.privacySeoDescription:''
 const title=e(p?.seoTitle||pageTitle||home&&s.seoTitle||[p?.title||(work?'Work':about?'About':contact?'Contact':privacy?'Privacy':home?'':'404'),s.name].filter(Boolean).join(' — '))
 const desc=e(p?.seoDescription||p?.short||pageDescription||s.seoDescription||h.text),image=url(p?.socialImage||p?.cover||s.socialImage||h.cover)
 const canonical=e(origin+path)
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${canonical}"><meta property="og:url" content="${canonical}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">${image?`<meta property="og:image" content="${image.startsWith('/')?e(origin):''}${image}">`:''}${url(s.favicon)?`<link rel="icon" href="${url(s.favicon)}">`:''}
 <link rel="stylesheet" href="/assets/public.css?v=4"><script defer src="/assets/public.js?v=4"></script></head>
 <body data-track="${!!s.analytics}" style="--accent:${/^#[\da-f]{6}$/i.test(s.accent)?s.accent:'#ff542e'}">
 <header><a class="name" aria-label="${e(s.name)} home" href="/">${img(s.logo,s.name)||'<i></i>'+e(s.name)}</a><nav>${link('/work',s.navWork||'Work')}${link('/about',s.navAbout||'About')}<span class="local">${e(s.location||'')} <time></time></span>${link('/contact',s.navContact||'Contact','contactLink')}</nav></header>
 <main class="${home?'':'inner'}">${home?'<h1 class="sr">'+e(h.title||s.name)+'</h1>':''}${body}
 ${heroVisible?`<section class="statement"><div>${h.title&&h.title!==s.name?'<h2>'+e(h.title)+'</h2>':''}${h.text?'<p>'+e(h.text)+'</p>':''}</div><div>${link(h.url,h.cta,'arrow')}${link(h.url2,h.cta2,'arrow')}</div></section>`:''}</main>
 <footer itemscope itemtype="https://schema.org/Organization">${contact?'':link('/contact',h.footerCta||'Start a project','big arrow')}<div class="bar"><strong itemprop="name">${e(s.name)}</strong>${s.email?`<a itemprop="email" href="mailto:${e(s.email)}">${e(s.email)}</a>`:''}${e(s.phone)} ${e(s.location)}${(s.social||'').split(/\s+/).filter(u=>url(u)).map(u=>link(u,u.split('/')[2])).join('')}${link('/privacy','Privacy')}</div><small>${e(s.footer)}</small></footer></body></html>`
}

