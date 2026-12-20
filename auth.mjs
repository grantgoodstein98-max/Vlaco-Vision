import { randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import {promisify} from 'node:util'
import {readFileSync} from 'node:fs'

export function check(ok,message='Invalid request',status=400){
 if(!ok)throw Object.assign(Error(message),{status})
}
const secret=()=>randomBytes(32).toString('hex')
const hash=t=>createHash('sha256').update(t).digest('hex')
const derive=(password,salt)=>promisify(scrypt)(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024**2})
export async function accounts(db,origin,send){
 db.exec(readFileSync(new URL('./migrations/002.sql',import.meta.url),'utf8'))
 const query=q=>db.prepare(q)
 const owner=()=>query('SELECT * FROM owner').get()
 let busy=false
 async function protect(fn){
  check(!busy,'Please try again shortly',429)
  busy=true
  try{return await fn()}finally{busy=false}
 }
 async function change(email,password){
  check(typeof email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email')
  check(typeof password==='string'&&password.length>=12&&password.length<=256,'Use 12–256 characters')
  const salt=secret(), digest=await derive(password,salt)
  db.exec('BEGIN IMMEDIATE')
  try{
   query('INSERT OR REPLACE INTO owner VALUES(1,?,?,?)').run(email.toLowerCase(),salt,digest.toString('hex'))
   db.exec('DELETE FROM tickets; COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 const env=process.env
 if(!owner()&&env.ADMIN_PASSWORD)await change(env.ADMIN_EMAIL,env.ADMIN_PASSWORD)
 function issue(kind,seconds){
  const token=secret()
  query('DELETE FROM tickets WHERE expires<=? OR kind=?').run(Date.now(),kind==='reset'?kind:'')
  query('INSERT INTO tickets(hash,kind,expires) VALUES(?,?,?)').run(hash(token),kind,Date.now()+seconds*1000)
  return token
 }
 const valid=(t,k='session')=>typeof t==='string'&&!!query('SELECT 1 FROM tickets WHERE hash=? AND kind=? AND expires>?').get(hash(t),k,Date.now())
 async function verify(password){
  const o=owner()
  check(o&&typeof password==='string'&&password.length<=256&&timingSafeEqual(await derive(password,o.salt),Buffer.from(o.digest,'hex')),'Incorrect email or password',401)
 }
 const resetLink=()=>origin+'/admin?token='+issue('reset',1200)
 return {valid,resetLink,email:()=>owner()?.email,handle:(path,b,t,res)=>protect(async()=>{
  const email=owner()?.email
  let session=''
  if(path==='login'){
   await verify(b.password)
   check(email===b.email?.toLowerCase(),'Incorrect email or password',401)
   session=issue('session',43200)
  }else if(path==='logout'){
   query('DELETE FROM tickets WHERE hash=?').run(hash(t))
  }else if(path==='reset'){
   if(!b.token){
    if(email&&b.email?.toLowerCase()===email)void send(email,'Reset your studio password','Use this link within 20 minutes: '+resetLink())
    return
   }
   check(valid(b.token,'reset'),'Invalid or expired link')
   await change(email,b.password)
  }else{
   check(valid(t),'Sign in again',401)
   await verify(b.currentPassword)
   await change(b.email||email,b.password||b.currentPassword)
   session=issue('session',43200)
  }
  res.setHeader('Set-Cookie','studio='+session+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(session?43200:0)+(origin.startsWith('https:')?'; Secure':''))
 })}
}
