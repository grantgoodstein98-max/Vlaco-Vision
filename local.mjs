import {existsSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {execFileSync} from 'node:child_process'
if(existsSync('.env'))process.loadEnvFile()
const first=!existsSync('private/studio.sqlite')&&!process.env.ADMIN_PASSWORD
if(first){
 if(process.env.NODE_ENV==='production'||process.env.DATA_DIR||process.env.HOST&&process.env.HOST!=='127.0.0.1')throw Error('Use node server.mjs with explicit credentials for deployment')
 process.env.ADMIN_EMAIL='owner@framehouse.invalid'
 process.env.ADMIN_PASSWORD=randomUUID()
}
await import('./server.mjs')
if(first){
 const link=execFileSync(process.execPath,['server.mjs','--reset'],{encoding:'utf8'}).trim()
 console.log('Set a password using this private link within 20 minutes\n'+link+'\nLogin email is owner@framehouse.invalid. Update it under Account.')
}
console.log('Open /admin to sign in. Run Set Password.cmd locally for password recovery.')
