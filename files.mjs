import {statSync,createReadStream,writeFileSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {extname,join} from 'node:path'
import {check} from './auth.mjs'

const formats={'.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.webm':'video/webm','.mp4':'video/mp4','.css':'text/css','.js':'text/javascript','.html':'text/html'}
export function upload(dir,params,type,buf,store){
 const ext=Object.keys(formats).find(k=>formats[k]===type)
 const magic={'.jpg':buf.toString('hex',0,3)==='ffd8ff','.png':buf.toString('hex',0,8)==='89504e470d0a1a0a','.webp':buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP','.mp4':buf.toString('ascii',4,8)==='ftyp','.webm':buf.toString('hex',0,4)==='1a45dfa3'}
 check(buf.length>12&&magic[ext],'Upload a valid JPEG, PNG, WebP, MP4 or WebM')
 const id=randomUUID(),file=join(dir,id+ext)
 const media={id,url:'/media/'+id+ext,type,name:(params.get('name')||id).slice(0,255),size:buf.length,width:parseInt(params.get('width'))||0,height:parseInt(params.get('height'))||0,alt:'',tags:''}
 writeFileSync(file,buf,{flag:'wx'})
 try{store.action({action:'media',media})}catch(e){unlinkSync(file);throw e}
 return media
}
export function stream(req,res,file,cache=false){
 const size=statSync(file,{throwIfNoEntry:false})?.size
 check(size, 'Not found',404)
 let start=0,end=size-1
 if(req.headers.range){
  const r=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
  check(r,'Invalid range',416)
  start=Number(r[1]);if(r[2])end=Math.min(end,Number(r[2]))
  check(start<=end,'Invalid range',416)
  res.statusCode=206
  res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)
 }
 if(cache)res.setHeader('Cache-Control','public,max-age=1800')
 res.setHeader('Content-Type',formats[extname(file)]||'application/octet-stream')
 res.setHeader('Accept-Ranges','bytes')
 res.setHeader('Content-Length',end-start+1)
 if(req.method==='HEAD')return res.end()
 const input=createReadStream(file,{start,end})
 res.on('close',()=>input.destroy())
 input.on('error',()=>res.destroy()).pipe(res)
}
