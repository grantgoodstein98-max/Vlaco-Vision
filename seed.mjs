export function seed(){
 const sections=s=>s.split(' ').map(name=>({name,hidden:false}))
 const categories=['Commercial','Brand Films','Corporate','Product','Events','Music Videos','Lifestyle','Documentary','Personal Projects']
 const site={name:'Framehouse',accent:'#ff542e',categories:categories.map(name=>({name,hidden:false})),clients:[],analytics:false,notify:false,offline:false,
 home:{title:'Framehouse',text:'Independent film & commercial production',cta:'Explore work',url:'/work',cover:'/assets/demo1.jpg',video:'/assets/demo.webm',services:'Direction, cinematography and post-production for commercials, short documentaries and live events.',footerCta:'Start a project',featured:[3,8,7,4,1,2,5,6].map(i=>'demo'+i),sections:sections('clients work hero services')},
 about:{title:'Behind the camera',text:'I make short films about people, places and the things we build. My starting point is a conversation about what matters to you and what viewers should remember.',image:'/assets/demo3.jpg',philosophy:'I like to leave room in a shoot for the moments we couldn’t plan. A look between takes can tell the whole story.',services:'From a first treatment and location scout to direction, camera work, editing and color.',sections:sections('intro background philosophy services clients testimonials')},
 contact:{title:'Let’s talk.',text:'Tell me a little about the film you have in mind.',sections:sections('intro form')},
 privacy:'Information you send through the inquiry form is stored to review your project and respond to you. Contact the studio to request access or deletion. Embedded video providers may receive device and connection information when their players load.'}
 const projects=['Last Light','Second Hand','Low Water','House Lights','Salt Lines','Night Shift','Resonance','The Landing'].map((title,i)=>({
 id:'demo'+(i+1),title,slug:title.toLowerCase().replace(' ','-'),categories:[[0,1],[3],[7],[4],[6],[8],[5],[2]][i].map(n=>categories[n]),status:'published',featured:true,demo:true,updated:new Date().toISOString(),date:'2025-09-01',
 cover:'/assets/demo'+(i+1)+'.jpg',video:i===0?site.home.video:'',short:['A desert drive in the last few minutes of daylight.','A close study of metal, glass and time.','A working morning on the water.','One night, from soundcheck to encore.','A morning shaped by the tide.','The city between midnight and dawn.','A cellist rehearses in the morning light.','A study of human scale in concrete.'][i],
 blocks:[{type:i%2?'text':'heading',text:['Chasing the sun','Narrow strips of reflected light trace each edge of the case.','Before the first catch','A film built around the breath between songs.','Just past the break','Streetlights and passing headlights set the rhythm.','Before the performance','A single figure moves through hard afternoon light.'][i],media:[],hidden:false}],
 brief:i===0?'Follow the changing light across the body of a car. Keep the horizon in view.':'',production:i===2?'Stay close to the hands at work. Record the sound of the ropes and engine before the harbor wakes up.':''
 }))
 projects[1].blocks.unshift({type:'divider',media:[]})
 projects[2].blocks.push({type:'split',media:[projects[2].cover],text:'The harbor before the first catch. A sample layout for production notes alongside a frame.'})
 projects[5].blocks.push({type:'gallery',title:'Light studies',media:[projects[5].cover,projects[3].cover]})
 return {site,projects}
}
