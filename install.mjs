import fs from 'node:fs'
import path from 'node:path'
import {randomBytes,scryptSync} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const base=path.resolve(fileURLToPath(new URL('.',import.meta.url)))
export const home=path.basename(base)==='runtime'&&fs.existsSync(path.join(base,'../start.mjs'))?path.dirname(base):base
const secret=()=>randomBytes(24).toString('base64url')
const assert=(v,msg)=>{if(!v)throw Error(msg)}
const safeDir=d=>assert(fs.lstatSync(d).isDirectory()&&!fs.lstatSync(d).isSymbolicLink(),'A real directory is required: '+d)
const pair=c=>JSON.stringify({key:c.key,port:c.bridgePort,origin:c.origin})
function installed(root){
 const found=[]
 function walk(dir){
  safeDir(dir)
  for(const f of fs.readdirSync(dir,{withFileTypes:true})){
   const sub=path.join(dir,f.name)
   if(f.name.toLowerCase()==='bm_console')found.push(sub)
   else if(/^\[.+\]$/.test(f.name)&&f.isDirectory())walk(sub)
  }
 }
 walk(root)
 return found
}
function plan(c){
 const file=path.join(c.cwd,'server.cfg')
 assert(fs.lstatSync(file).isFile(),'Expected a regular server.cfg')
 const original=fs.readFileSync(file)
 const text=original.toString('utf8')
 assert(!text.includes('\0')&&Buffer.from(text).equals(original),'Use a UTF-8 server.cfg')
 const lines=text.split(/\r?\n/).map(l=>l.replace(/#.*/,'').replace(/["']/g,'').trim().replace(/\s+/g,' ').toLowerCase())
 assert(!lines.some(l=>/^(start|ensure|stop|restart) bm_console\b/.test(l)),'Existing bm_console entry found. Review server.cfg before installation.')
 const required=fs.readFileSync(path.join(base,'permissions.cfg'),'utf8').trim().split(/\r?\n/).filter(l=>!lines.includes(l.trim().toLowerCase()))
 const nl=text.includes('\r\n')?'\r\n':'\n'
 return {file,original,append:['','','# BM Console / VI:MP administration',...required,''].join(nl)}
}
export function prepare(c){
 const root=path.join(c.cwd,'resources')
 if(!fs.existsSync(root))fs.mkdirSync(root)
 assert(!path.resolve(base).toLowerCase().startsWith(path.resolve(root).toLowerCase()+path.sep),'Manager must be outside resources')
 assert(!installed(root).length,'Existing bm_console found. Use its original manager and private config.')
 c.target=path.join(root,'bm_console')
 const config=plan(c)
 const backup=path.join(home,'private','server.cfg.before-'+Date.now())
 fs.copyFileSync(config.file,backup,fs.constants.COPYFILE_EXCL)
 return ()=>{
  assert(!fs.existsSync(c.target),'Resource appeared during setup')
  fs.cpSync(path.join(base,'resource/bm_console'),c.target,{recursive:true,errorOnExist:true,force:false})
  fs.writeFileSync(path.join(c.target,'bridge.json'),pair(c),{flag:'wx',mode:0o600})
  assert(fs.readFileSync(config.file).equals(config.original),'server.cfg changed during setup. Review the backup.')
  fs.appendFileSync(config.file,config.append)
  console.log('VI:MP bridge installed. Config backup: '+backup)
 }
}
export function saveFirstLogin(name,password,origin){
 const dir=path.join(home,'private'),file=path.join(dir,'first-login.txt')
 safeDir(dir)
 const fd=fs.openSync(file,'wx',0o600)
 try{
  if(process.platform==='win32'){
   const sys=path.join(process.env.SystemRoot,'System32')
   const sid=execFileSync(path.join(sys,'whoami.exe'),['/user','/fo','csv','/nh'],{windowsHide:true,encoding:'utf8'}).match(/S-1-[0-9-]+/)?.[0]
   assert(sid,'Could not identify the setup account')
   execFileSync(path.join(sys,'icacls.exe'),[file,'/inheritance:r','/grant:r','*'+sid+':F'],{windowsHide:true,stdio:'ignore'})
  }
  fs.writeFileSync(fd,['BM CONSOLE  /  FIRST LOGIN','',origin,'Username: '+name,'Password: '+password,'','Save these in your password manager before signing in.','The file is removed when the owner signs in. Never share it.',''].join('\r\n'))
 }catch(e){
  fs.closeSync(fd);fs.unlinkSync(file);throw e
 }
 fs.closeSync(fd)
 console.log('\nFIRST LOGIN  /  Open this file on the server before signing in:\n'+file+'\n')
}
export function firstRun(show=saveFirstLogin){
 const root=path.resolve(home,'..')
 const exe=path.join(root,'vimp-server.exe')
 const cwd=path.join(root,'server')
 assert(fs.existsSync(exe)&&fs.statSync(exe).isFile()&&fs.existsSync(path.join(cwd,'server.cfg')),'Custom VI:MP layout. Run '+(home===base?'node setup.mjs':'node start.mjs setup')+' first.')
 safeDir(cwd)
 const name='admin-'+secret().slice(0,12),password=secret(),salt=secret()
 const hash=scryptSync(password,salt,64,{N:65536,maxmem:128*1024**2}).toString('hex')
 const c={root,exe,cwd,args:['--cfg','server/server.cfg'],origin:'http://127.0.0.1:40120',bind:'127.0.0.1',bridgePort:40121,key:secret(),accounts:[{name,role:'owner',salt,hash}],autoStart:false,recover:true,console:{hidePeriodicStats:true,scriptColours:true},allowedIPs:[]}
 const priv=path.join(home,'private')
 fs.mkdirSync(priv,{recursive:true,mode:0o700})
 safeDir(priv)
 const install=prepare(c)
 assert(!fs.existsSync(path.join(priv,'config.json')),'Already configured')
 show(name,password,c.origin)
 fs.writeFileSync(path.join(priv,'config.json'),JSON.stringify(c,null,2),{flag:'wx',mode:0o600})
 install()
}
export function checkPair(c){
 if(!c.target)return
 const target=path.resolve(c.target)
 const root=path.resolve(c.cwd,'resources')
 assert(target.startsWith(root+path.sep)&&path.basename(target)==='bm_console','Unexpected bridge location')
 safeDir(c.cwd)
 if(!fs.existsSync(root))fs.mkdirSync(root)
 safeDir(root)
 const found=installed(root)
 assert(!found.length||found.length===1&&path.resolve(found[0])===target,'Check resource path before repairing bridge')
 const template=path.join(base,'resource/bm_console')
 if(!found.length){
  assert(path.dirname(target)===root||path.dirname(path.dirname(target))===root&&/^\[.+\]$/.test(path.basename(path.dirname(target))),'Check resource folder')
  fs.mkdirSync(path.dirname(target),{recursive:true})
  safeDir(path.dirname(target))
  fs.mkdirSync(target)
 }
 safeDir(target)
 for(const f of ['fxmanifest.lua','server.lua','client.lua','config.lua','ui/index.html','ui/app.js','ui/style.css']){
  const dst=path.join(target,f)
  if(!fs.existsSync(path.dirname(dst)))fs.mkdirSync(path.dirname(dst))
  safeDir(path.dirname(dst))
  if(!fs.existsSync(dst))fs.copyFileSync(path.join(template,f),dst,fs.constants.COPYFILE_EXCL)
  assert(fs.lstatSync(dst).isFile(),'Expected regular resource file')
 }
 const file=path.join(target,'bridge.json')
 let actual
 if(fs.existsSync(file)){
  assert(fs.lstatSync(file).isFile(),'Expected a regular bridge.json')
  try{actual=JSON.parse(fs.readFileSync(file))}catch{}
 }
 if(actual?.key!==c.key||actual.port!==c.bridgePort||actual.origin!==c.origin){
  for(const f of ['fxmanifest.lua','server.lua']){
   assert(fs.readFileSync(path.join(target,f)).equals(fs.readFileSync(path.join(template,f))),'Verify the bridge resource version')
  }
  if(fs.existsSync(file))fs.copyFileSync(file,path.join(home,'private','bridge.before-'+secret()),fs.constants.COPYFILE_EXCL)
  const tmp=file+'.'+secret()
  fs.writeFileSync(tmp,pair(c),{flag:'wx',mode:0o600,flush:true})
  fs.renameSync(tmp,file)
  console.log('BM Console bridge paired with this installation.')
 }
 const cfg=path.join(c.cwd,'server.cfg')
 if(!fs.existsSync(cfg))return
 assert(fs.lstatSync(cfg).isFile(),'Expected regular server.cfg')
 const text=fs.readFileSync(cfg,'utf8')
 if(!/^\s*(?:ensure|start|stop|restart)\s+["']?bm_console\b/im.test(text)){
  fs.copyFileSync(cfg,path.join(home,'private','server.cfg.before-'+secret()),fs.constants.COPYFILE_EXCL)
  const nl=text.includes('\r\n')?'\r\n':'\n'
  fs.appendFileSync(cfg,nl+'ensure bm_console'+nl)
 }
}

export function installLauncher(){
 const dest=path.join(home,"Start BM Console.bat")
 if(fs.existsSync(dest))return
 const script=String.raw`@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BM Console - VI:MP
pushd "%~dp0" || exit /b 1
echo BM Console - Keep this window open while the server is running.
if not exist "start.mjs" if not exist "service.mjs" goto missing
call :findnode
if defined NODE_EXE goto launch
echo Node.js 22 or newer is required.
if not exist "%LOCALAPPDATA%\Microsoft\WindowsApps\winget.exe" goto manual
"%SystemRoot%\System32\choice.exe" /C YN /M "Install Node.js LTS with Windows Package Manager"
if not "%errorlevel%"=="1" goto manual
"%LOCALAPPDATA%\Microsoft\WindowsApps\winget.exe" install --id OpenJS.NodeJS.LTS --exact --source winget --interactive
call :findnode
if not defined NODE_EXE goto manual
:launch
if not exist "start.mjs" goto legacy
"%NODE_EXE%" "start.mjs" --desktop
goto finished
:legacy
"%NODE_EXE%" "service.mjs" --start --desktop
:finished
if errorlevel 1 goto failed
popd
exit /b 0
:findnode
set "NODE_EXE="
if exist "%ProgramFiles%\nodejs\node.exe" call :checknode "%ProgramFiles%\nodejs\node.exe"
if defined NODE_EXE exit /b
for %%I in (node.exe) do if not "%%~$PATH:I"=="" call :checknode "%%~$PATH:I"
exit /b
:checknode
"%~1" -e "process.exit(parseInt(process.versions.node,10)>=22?0:1)" >nul 2>&1
if not errorlevel 1 set "NODE_EXE=%~1"
exit /b
:manual
echo Install Node.js LTS from https://nodejs.org/ then reopen this launcher.
goto failed
:missing
echo Extract the entire bm_console folder before starting.
:failed
echo BM Console could not start. Check the messages above.
pause
popd
exit /b 1`
 fs.writeFileSync(dest,script.replace(/\r?\n/g,"\r\n")+"\r\n",{flag:"wx"})
}
