const $=q=>document.querySelector(q)
document.addEventListener('error',e=>{
 const el=e.target
 if(el instanceof HTMLImageElement){
  el.hidden=true
  if(el.closest('.frame'))el.closest('.frame').classList.add('missing')
 }else if(el instanceof HTMLVideoElement&&el.controls&&!el.parentElement.querySelector('.unavailable')){
  const notice=document.createElement('p')
  notice.className='unavailable'
  notice.textContent='This film is unavailable. Please try again later.'
  el.after(notice)
 }
},true)
const films=document.querySelectorAll('.film')
document.querySelectorAll('.filters button').forEach((button,i)=>button.onclick=()=>{
 $('.filters [aria-pressed=true]').setAttribute('aria-pressed','false')
 button.setAttribute('aria-pressed','true')
 films.forEach(el=>el.hidden=!!i&&!JSON.parse(el.dataset.tags).includes(button.textContent))
})
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches&&!navigator.connection?.saveData
if(motion&&matchMedia('(hover:hover)').matches)films.forEach(el=>{
 const video=el.querySelector('video')
 if(!video)return
 el.onfocus=el.onmouseenter=()=>{
 if(video.hasAttribute("src"))return
 video.src=video.dataset.src
 video.play().then(()=>video.classList.add('active')).catch(()=>{})
 }
 el.onblur=el.onmouseleave=()=>{video.classList.remove('active');video.removeAttribute('src');video.load()}
})
const bg=$('[data-bg]')
if(bg){
 const pause=$('.pause'),dlg=$('dialog')
 const src=matchMedia('(max-width:680px)').matches&&bg.dataset.mobile||bg.dataset.bg
 if(motion&&src&&!/youtube|youtu\.be|vimeo|mux\.com|cloudflarestream|videodelivery/.test(src)){
 bg.src=src
 bg.play().then(()=>{pause.hidden=false;bg.classList.add("ready")}).catch(()=>bg.hidden=true)
 }
 pause.onclick=()=>{if(bg.paused){bg.play();pause.textContent='Pause'}else{bg.pause();pause.textContent='Resume'}}
 $('.play').onclick=()=>{
 if(!bg.paused)pause.click()
 dlg.append($('template').content.cloneNode(true))
 dlg.showModal()
 dlg.querySelector('video')?.play().catch(()=>{})
 
 }
 $('.close').onclick=()=>dlg.close()
 dlg.onclose=()=>{for(const n of dlg.querySelectorAll('video,iframe,.unavailable'))n.remove()}
}
const clock=document.querySelector('.local time')
if(clock){
 const format=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',hour:'2-digit',minute:'2-digit',second:'2-digit'})
 const tick=()=>clock.textContent=format.format(new Date())+' PT'
 tick();setInterval(tick,1000)
}
const strip=$('.brands')
if(strip&&motion){
 const track=strip.querySelector('.marks'),toggle=strip.querySelector('button')
 const originals=[...track.children]
 function update(){
  track.querySelectorAll('[aria-hidden]').forEach(el=>el.remove())
  const width=track.offsetWidth
  if(!width)return
  for(let group=0;group<Math.ceil(strip.clientWidth/width);group++){
   originals.forEach(el=>{
    const copy=el.cloneNode(true)
    copy.setAttribute('aria-hidden','true')
    track.append(copy)
   })
  }
  track.style.setProperty('--duration',width/48+'s')
  track.style.setProperty('--travel',-width+'px')
  strip.classList.add('running')
  toggle.hidden=false
 }
 toggle.onclick=()=>{
  const stop=strip.classList.toggle('paused')
  toggle.textContent=stop?'▶':'Ⅱ'
  toggle.setAttribute('aria-label',stop?'Resume logo scroll':'Pause logo scroll')
 }
 new ResizeObserver(update).observe(strip)
}
