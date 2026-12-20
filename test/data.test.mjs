import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {init} from '../data.mjs'
import {seed} from '../seed.mjs'
function setup(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 return {db,...init(db,seed())}
}
test('separate drafts, scheduled versions, live redirects, archive and restore',t=>{
 const d=setup(t)
 const id='p'
 const project={id,title:'First',slug:'first'}
 const op=(action,data={})=>d.action({action,id,...data})
 const live=()=>d.publicState().projects.find(p=>p.id===id)
 op('save',{project});assert.equal(live(),undefined)
 op('publish');assert.equal(live().title,'First')
 op('save',{project:{...project,title:'Next',slug:'next'}})
 op('publish',{scheduledAt:'2099-01-01T01:30Z'})
 op('save',{project:{...project,title:'Later'}})
 assert.equal(live().title,'First')
 d.db.exec("UPDATE projects SET due='2000' WHERE scheduled IS NOT NULL")
 assert.equal(live().title,'Next')
 assert.equal(d.redirect('first'),'next')
 op('archive');assert.equal(live(),undefined);assert.equal(d.redirect('first'),null)
 op('restore');assert.equal(live(),undefined)
 op('publish');assert.equal(live().title,'Later')
 op('unpublish');assert.equal(live(),undefined)
 op('duplicate');op('delete')
 assert.equal(d.state().projects.length,seed().projects.length+1)
 assert.deepEqual(d.db.prepare('PRAGMA foreign_key_check').all(),[])
})
test('media usage, hidden blocks and transactional save',t=>{
 const d=setup(t),id='abc',url='/media/abc.png'
 d.action({action:'media',media:{id,url}})
 const project={id,title:'Demo',slug:'demo',blocks:[{type:'image',media:[url],hidden:true}]}
 d.action({action:'save',project});d.action({action:'publish',id})
 assert.equal(d.canReadMedia(url),false)
 assert.throws(()=>d.action({action:'deleteMedia',id}))
 project.blocks[0].hidden=false
 d.action({action:'save',project});assert.equal(d.canReadMedia(url),false)
 d.action({action:'publish',id});assert.equal(d.canReadMedia(url),true)
 assert.throws(()=>d.action({action:'save',project:{...project,title:'Wrong',categories:['invalid']}}))
 assert.equal(d.state().projects.at(-1).title,'Demo')
})
test('settings, categories, inquiries, demo removal across restart',t=>{
 const d=setup(t),site=d.state().site
 site.categories[0].name='Films'
 d.action({action:'site',site,publish:true})
 assert.equal(d.publicState().projects[0].categories[0],'Films')
 site.categories.shift()
 assert.throws(()=>d.action({action:'site',site}))
 const i=d.addInquiry({name:'A',email:'a@example.com',description:'Test',status:'Won'})
 assert.equal(i.status,'New')
 d.action({action:'inquiry',inquiry:{...i,status:'Won',notes:'Accepted'}})
 d.action({action:'clearDemo'})
 const restored=init(d.db,seed())
 assert.equal(restored.state().projects.length,0)
 assert.equal(restored.state().inquiries[0].notes,'Accepted')
 assert.equal(restored.publicState().inquiries,undefined)
})

