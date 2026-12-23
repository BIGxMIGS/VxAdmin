import fs from 'node:fs'
import path from 'node:path'
import {randomBytes,scryptSync} from 'node:crypto'
import {createInterface} from 'node:readline/promises'
import {fileURLToPath} from 'node:url'
import {prepare,saveFirstLogin,home} from './install.mjs'
process.chdir(home)
process.umask(0o077)
const rl=createInterface({input:process.stdin,output:process.stdout})
const ask=async q=>(await rl.question(q)).trim().replace(/^"|"$/g,'')
const random=()=>randomBytes(24).toString('base64url')
const cfg='private/config.json'
try {
 const existing=fs.existsSync(cfg)
 const mode=process.argv[2]
 if(existing && !['account','deploy','remove'].includes(mode)) throw Error('Already configured. Run '+(fs.existsSync('start.mjs')?'node start.mjs':'node setup.mjs')+' account, remove or deploy with the service stopped.')
 let c,install
 if(existing) c=JSON.parse(fs.readFileSync(cfg))
 else {
  console.log('\nBM / INSTALL     Stop VI:MP before installation.\n')
  const exe=path.resolve(await ask('Full path to vimp-server.exe > '))
  const cwd=path.resolve(await ask('Server data folder containing server.cfg > '))
  if(!fs.statSync(exe).isFile()||!fs.statSync(path.join(cwd,'server.cfg')).isFile())throw Error('Check the executable and server.cfg paths.')
  const target=path.join(cwd,'resources','bm_console')
  if(fs.existsSync(target))throw Error('Existing resource found. Back it up and move it first.')
  if(process.cwd().toLowerCase().startsWith(path.join(cwd,'resources').toLowerCase()))throw Error('Install the manager outside resources.')
  c={exe,cwd,args:['--cfg',path.join(cwd,'server.cfg')],origin:'http://127.0.0.1:40120',bind:'127.0.0.1',bridgePort:40121,key:random(),accounts:[],autoStart:false,recover:true}
  c.console={hidePeriodicStats:true,scriptColours:true}
  c.allowedIPs=[]
  const host=await ask('Remote HTTPS IP or hostname (requires certificate, Enter for localhost) > ')
  if(host){
   if(!/^[a-zA-Z0-9.-]+$/.test(host))throw Error('Enter just the IPv4 address or DNS name.')
   c.origin=new URL('https://'+host+':40120').origin
   c.bind='0.0.0.0'
   c.tlsCert=path.resolve(await ask('Full path to certificate chain PEM > '))
   c.tlsKey=path.resolve(await ask('Full path to private key PEM > '))
   if(!fs.statSync(c.tlsCert).isFile()||!fs.statSync(c.tlsKey).isFile())throw Error('Check certificate paths.')
  }
  fs.mkdirSync('private',{recursive:true,mode:0o700})
  install=prepare(c)
 }
 if(!existing||['account','remove'].includes(mode)){
  const name=(await ask(existing?'Username (letters, digits, _ or -) > ':'Owner username (Enter to generate one) > '))||(!existing?'admin-'+random().slice(0,12):'')
  if(!/^[\w-]{2,32}$/.test(name))throw Error('Invalid username')
  c.accounts=c.accounts.filter(a=>a.name!==name)
  if(mode!=='remove'){
   const role=existing?await ask('Role (owner, operator, moderator or viewer) > '):'owner'
   if(!['owner','operator','moderator','viewer'].includes(role))throw Error('Invalid role')
   const password=random(),salt=random()
   c.accounts.push({name,role,salt,hash:scryptSync(password,salt,64,{N:65536,maxmem:128*1024**2}).toString('hex')})
   if(!existing)saveFirstLogin(name,password,c.origin)
   else console.log('\nSave this login in your password manager now. Shown once.\nUsername:',name,'\nPassword:',password,'\n')
  }
  if(!c.accounts.some(a=>a.role==='owner'))throw Error('Keep at least one owner.')
  fs.mkdirSync('private',{recursive:true})
  fs.writeFileSync(cfg+'.new',JSON.stringify(c,null,2))
  fs.renameSync(cfg+'.new',cfg)
  if(existing&&fs.existsSync('private/first-login.txt')&&fs.readFileSync('private/first-login.txt','utf8').split(/\r?\n/).includes('Username: '+name))fs.unlinkSync('private/first-login.txt')
 }
 if(install)install()
 if(existing&&mode==='deploy'){
  const target=c.target||path.join(c.cwd,'resources','bm_console')
  fs.cpSync(fileURLToPath(new URL('resource/bm_console',import.meta.url)),target,{recursive:true,filter:(_,dest)=>path.basename(dest)!=='config.lua'||!fs.existsSync(dest)})
  fs.writeFileSync(path.join(target,'bridge.json'),JSON.stringify({key:c.key,port:c.bridgePort,origin:c.origin}))
  console.log('Resource redeployed. Verify the existing permissions.cfg entries in server.cfg before starting.')
 }
 console.log('Start with',fs.existsSync('node.exe')?'Start BM Console.bat':fs.existsSync('start.mjs')?'node start.mjs':'node service.mjs --start','and open',c.origin)
} catch(e){console.error(e.message);process.exitCode=1} finally{rl.close()}
