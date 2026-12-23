import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import os from 'node:os'
import path from 'node:path'
import {isIP} from 'node:net'
import {X509Certificate,createPrivateKey} from 'node:crypto'
import {execFile,execFileSync,spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify,stripVTControlCharacters} from 'node:util'
import {fileURLToPath} from 'node:url'
import {updater} from './updates.mjs'
import {hidden,accessPolicy,loginPolicy,scriptPalette,sessionStore,sessionSeconds} from './policy.mjs'
import {firstRun,checkPair,home,installLauncher} from './install.mjs'
import {maintenance,configEditor,configOptions} from './maintenance.mjs'
import {createHash} from 'node:crypto'
process.chdir(home)
process.umask(0o077)
const read=p=>JSON.parse(fs.readFileSync(p))
if(!fs.existsSync('private/config.json')){
 firstRun()
}
const c=read('private/config.json')
try{checkPair(c)}catch{console.error('Check the resource folder and bridge pairing in Settings.')}
const url=new URL(c.origin),tls=url.protocol==='https:'
if(url.origin!==c.origin||!url.port||(!tls&&(c.bind!=='127.0.0.1'||url.hostname!=='127.0.0.1'||url.protocol!=='http:')))throw Error('Use an exact HTTPS origin with port, or local HTTP on 127.0.0.1')
const file='private/state.json',state=fs.existsSync(file)?read(file):{links:[],audit:[],times:[],broadcasts:[]}
function save(){
 fs.writeFileSync(file+'.tmp',JSON.stringify(state),{flush:true})
 fs.renameSync(file+'.tmp',file)
}
const now=Date.now,token=()=>randomBytes(32).toString('hex')
const logs=[],sessions=sessionStore('private/sessions.json',c),instance=token()
function resourceColours(){
 const names=[]
 function visit(dir,depth){
  if(depth>8||!fs.existsSync(dir))return
  for(const f of fs.readdirSync(dir,{withFileTypes:true})){
   if(!f.isDirectory()||f.isSymbolicLink())continue
   if(/^\[.+\]$/.test(f.name))visit(path.join(dir,f.name),depth+1)
   else names.push(f.name)
  }
 }
 try{visit(path.join(c.cwd,'resources'),0)}catch{console.warn('Resource colours will be assigned as scripts log messages.')}
 return scriptPalette(names)
}
let classify=resourceColours()
const allowed=accessPolicy(c),admit=loginPolicy()
const launch=process.argv.includes('--start')
function openPanel(){
 const open=spawn(path.join(process.env.SystemRoot,'System32','rundll32.exe'),['url.dll,FileProtocolHandler',c.origin+'/'],{stdio:'ignore',windowsHide:true})
 open.on('error',()=>console.log('  Open this address in your browser: '+c.origin+'/'))
}
function panelBanner(){
 const address=c.origin+'/'
 const border='='.repeat(Math.max(58,address.length+6))
 const color=process.stdout.isTTY&&!process.env.NO_COLOR
 const pink=color?'\x1b[1;95m':'',reset=color?'\x1b[0m':''
 const link=color?'\x1b[1;97;45m':''
 console.log('\n'+pink+'  '+border+'\n  BM CONSOLE    /    OPEN WEB PANEL'+reset)
 console.log('  '+link+'  '+address+'  '+reset)
 if(fs.existsSync('private/first-login.txt'))console.log('  FIRST LOGIN  /  Username and password on this server:\n  '+path.resolve('private/first-login.txt'))
 console.log(pink+'  '+border+reset+'\n')
}
let child,started=0,stopping=false,relaunch=false,shutdown=false,failures=0,retry,force,busy=false
let snapshot={},heartbeat=0,jobs=[],seq=0
const events=[],samples=[],arrivals=new Map()
let countdown=null,peak=0
function event(kind,label,message){
 events.unshift({time:now(),kind,label,message})
 events.length=Math.min(200,events.length)
}
function observe(next){
 const t=now(),first=!heartbeat
 if(first){
  arrivals.clear()
  event('bridge','Connected',next.players.length+' players · '+next.resources.length+' resources')
 }
 const before=new Map((snapshot.players||[]).map(p=>[p.ref,p]))
 for(const p of next.players){
  if(!before.delete(p.ref)&&!first)event('player',p.name+' #'+p.id,'Joined')
  if(!arrivals.has(p.ref))arrivals.set(p.ref,t)
  p.since=arrivals.get(p.ref)
 }
 for(const p of before.values()){
  arrivals.delete(p.ref)
  if(!first)event('player',p.name+' #'+p.id,'Left')
 }
 if(!first){
  const prev=new Map(snapshot.resources.map(r=>[r.name,r.state]))
  for(const r of next.resources){
   if(prev.get(r.name)!==r.state)event('resource',r.name,(prev.get(r.name)||'Detected')+' → '+r.state)
   prev.delete(r.name)
  }
  for(const name of prev.keys())event('resource',name,'Removed')
 }
 peak=Math.max(peak,next.players.length)
 if(!samples.length||t-samples.at(-1).time>=30000){
  samples.push({time:t,players:next.players.length,running:next.resources.filter(r=>r.state==='started').length,memory:Math.round((1-os.freemem()/os.totalmem())*100)})
  if(samples.length>120)samples.shift()
 }
}
const fresh=()=>!!child&&now()-heartbeat<6500
const offline=()=>!child&&!retry&&!stopping&&(!c.manager||identity==="offline")
let identity='',logFile='',offset=0,remainder=''
const invoke=(...args)=>execFileSync(c.manager,args,{windowsHide:true,timeout:30000,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
let generation=0,monitoring=false
function checkManager(id=invoke('status')){
 generation++
 requireOk(/^(offline|\d+-\d+)$/.test(id),'VI:MP status unavailable')
 if(id!==identity){
  heartbeat=0;snapshot={};jobs=[]
  identity=id
  child=id==='offline'?null:{pid:id.split('-')[0]}
  if(child)started=Number(BigInt(id.split('-')[1])/10000n-11644473600000n)
 }
 return id
}
async function monitor(){
 if(stopping||monitoring)return
 monitoring=true
 const revision=generation
 try{
  const {stdout}=await promisify(execFile)(c.manager,['status'],{windowsHide:true,timeout:5000,encoding:'utf8'})
  if(stopping||generation!==revision)return
  checkManager(stdout.trim())
  const dir=path.join(c.cwd,'server-logs')
  const f=fs.readdirSync(dir).filter(x=>/^console-[\d-]+-stdout\.log$/.test(x)).sort().pop()
  if(!f)return
  const file=path.join(dir,f),size=fs.statSync(file).size
  if(logFile!==file||offset>size||size-offset>131072){
   offset=Math.max(0,size-65536);logFile=file;remainder=''
  }
  if(size===offset)return
  const buf=Buffer.alloc(size-offset),fd=fs.openSync(file,'r')
  let n
  try{n=fs.readSync(fd,buf,0,buf.length,offset)}finally{fs.closeSync(fd)}
  offset+=n
  const parts=(remainder+buf.subarray(0,n).toString()).split(/\r?\n/)
  remainder=parts.pop().slice(0,4096)
  for(const line of parts)log(/secret|passwor|token|authorization|cookie|bearer|private|credential|session(?!manager\b)|accesslink|oauth|\.env|\.key\b|webhook|https?:\/\/|[a-f0-9]{24,}/i.test(line)?'[private line hidden]':line.replace(/(?:\d{1,3}\.){3}\d{1,3}(:\d+)?|\b\d{15,}\b|(?:license2?|discord|ip):\S+/gi,'[hidden]'))
 }catch{if(!stopping&&generation===revision){identity='';heartbeat=0;child=null}}
 finally{monitoring=false}
}
async function control(mode,...args){
 const {execFile}=await import('node:child_process')
 try{await promisify(execFile)(c.manager,[mode,...args],{windowsHide:true,timeout:30000})}
 catch{throw Error('JDM '+mode+' failed. Check the server and Windows session.')}
}
async function start(){
 if(!c.manager)return directStart()
 requireOk(!busy&&!stopping&&checkManager()==='offline','Server or updater busy')
 stopping=true
 try{await control('start');requireOk(checkManager()!=='offline','Server did not start')}
 finally{stopping=false}
}
async function stop(again=false,updating=false){
 countdown=null
 if((again||updating)&&fresh()&&snapshot.players?.length){
  requireOk(!stopping,'Restart already in progress')
  const pid=child.pid
  job('announce',{text:'Server restarting now. Please reconnect shortly.',sound:'restart'})
  stopping=true
  try{await new Promise(done=>setTimeout(done,2800))}finally{stopping=false}
  requireOk(child?.pid===pid&&!shutdown,'Game changed during restart warning')
 }
 if(!c.manager)return directStop(again)
 requireOk(!stopping&&child&&identity&&identity!=='offline','Server unavailable')
 const id=identity
 stopping=true
 try{
  await control('stop',id)
  requireOk(checkManager()==='offline','Server still running')
  if(again){await control('start');requireOk(checkManager()!=='offline','Server did not restart')}
 }finally{stopping=false}
}

let updates=updater(c,state,save,offline)
const maintenanceUI=maintenance(c,offline,state)
async function checkVersions(){
 try{await maintenanceUI.check()}catch(e){log('Release check failed: '+e.message)}
}
setInterval(checkVersions,6*3600000)
function log(line){
 const text=stripVTControlCharacters(line).replaceAll(c.key,'[private]').replace(/\^\d/g,'').slice(0,1500)
 if(!c.manager&&child&&c.exe&&!c.detectedVersion){
  const version=text.match(/^\[\d\d:\d\d:\d\d\] VI:MP server ".*" v(\d+\.\d+\.\d+(?:-beta\.\d+)?) on /)
  if(version){
   c.detectedVersion=version[1]
   c.detectedHash=createHash('sha256').update(fs.readFileSync(c.exe)).digest('hex')
   setTimeout(checkVersions,2000)
  }
 }
 if(hidden(text,c))return
 const safe=/licensekey|mysql_connection|password|secret|token|webhook|api[_-]?key|authorization|:\/\/[^ ]+@/i.test(text)?'[sensitive line hidden]':text.replace(/(?:identifier\.)?license2?:[a-z0-9_-]+/gi,'[license hidden]')
 const {source,colour}=classify(safe)
 const level=/\b(?:errors?|failed|failure|fatal|exception|panic)\b/i.test(safe)?'error':/\b(?:warn|warning|warnings)\b/i.test(safe)?'warn':''
 const tint=c.console?.scriptColours===false?undefined:colour
 logs.push({id:++seq,time:now(),text:safe,source,colour:tint,level})
 if(launch){
  const rgb=tint&&process.stdout.isTTY&&!process.env.NO_COLOR?tint.slice(1).match(/../g).map(v=>parseInt(v,16)).join(';'):null
  console.log(rgb?'\x1b[38;2;'+rgb+'m'+safe+'\x1b[0m':safe)
 }
 if(logs.length>800)logs.shift()
}
function audit(who,event){
 state.audit.unshift({time:now(),who,event})
 state.audit.length=Math.min(state.audit.length,500);save()
}
function requireOk(value,msg='Permission denied'){if(!value)throw Error(msg)}
function valid(s,len=240){
 requireOk(typeof s==='string'&&s.trim()&&s.length<=len&&!/[\x00-\x1f\x7f]/.test(s),'Invalid input')
 return s.trim()
}
function job(op,data={},actor='system'){
 requireOk(fresh()&&jobs.length<50,'Game bridge unavailable or busy')
 jobs.push({op,...data,actor,id:token(),until:now()+10000})
}
function directStart(){
 requireOk(offline()&&!busy&&!shutdown,'Server or updater is busy')
 started=now();heartbeat=0;snapshot={};jobs=[]
 log('Starting VI:MP')
 const proc=child=spawn(c.exe,c.args,{cwd:c.root||c.cwd,windowsHide:true,stdio:'pipe'})
 proc.stdin.on('error',e=>log(e.message))
 proc.on('error',e=>log(e.message))
 for(const stream of [proc.stdout,proc.stderr]){
  let buf=''
  stream.setEncoding('utf8')
  stream.on('data',chunk=>{
   const parts=(buf+chunk).split(/\r?\n/)
   buf=parts.pop().slice(0,4096)
   for(const line of parts)log(line)
  })
  stream.on('end',()=>{if(buf)log(buf)})
 }
 proc.once('close',(code,signal)=>{
  clearTimeout(force)
  log('VI:MP exited • '+(signal||code))
  const crash=!stopping
  child=null;stopping=false;heartbeat=0;jobs=[];snapshot={}
  if(shutdown)return process.exit()
  if(now()-started>120000)failures=0
  if(relaunch||(crash&&c.recover&&++failures<=4)){
   const delay=relaunch?2500:5000*failures
   log('Starting again in '+delay/1000+'s')
   retry=setTimeout(()=>{retry=null;start()},delay)
  }else if(crash)log('Automatic recovery paused')
  relaunch=false
 })
}
function directStop(again=false){
 if(retry&&!again){clearTimeout(retry);retry=null;return}
 requireOk(child&&!stopping,'Server not running or already stopping')
 stopping=true;relaunch=again
 log(again?'Restart requested':'Stop requested')
 child.kill('SIGINT')
 force=setTimeout(()=>{if(child){log('Grace period elapsed. Forcing exit.');child.kill('SIGKILL')}},30000)
}
const perms={
 owner:['view','moderate','ban','announce','resources','restart','power','schedule','logs','console','updates','audit','licenses','staff'],
 operator:['view','moderate','ban','announce','resources','restart','power','schedule','logs','audit'],
 moderator:['view','moderate','announce'],viewer:['view']
}
const capabilities={open:'Open staff menu',logs:'Read console',console:'Run console commands',resources:'Manage resources',restart:'Restart game',announce:'Announcements',moderate:'Message, warn and kick',ban:'Ban and unban',licenses:'View player licenses',noclip:'Noclip',reviveSelf:'Revive self',revivePlayer:'Revive others',teleport:'Go to player',bring:'Bring player',passenger:'Join vehicle',heal:'Heal self',repair:'Repair vehicle',flip:'Flip vehicle',back:'Return to last position'}
const staff=state.staff??={groups:[],members:[]}
const memberId=license=>createHash('sha256').update(c.key+'\0'+license).digest('hex')
function assigned(license){
 if(!license)return null
 const id=memberId(license)
 const member=staff.members.find(m=>m.id===id)
 if(!member)return null
 return staff.groups.find(g=>g.id===member.group)?.rights||[]
}
function changeStaff(a){
 const group=staff.groups.find(g=>g.id===a.group)
 if(a.op==='groupSave'){
  const name=valid(a.name,36)
  requireOk(!staff.groups.some(g=>g!==group&&g.name.toLowerCase()===name.toLowerCase()),'Group name already in use')
  requireOk(Array.isArray(a.rights)&&a.rights.every(r=>Object.hasOwn(capabilities,r)),'Invalid group permissions')
  const rights=[...new Set(a.rights)]
  if(rights.includes('console')&&!rights.includes('logs'))rights.push('logs')
  if(group)Object.assign(group,{name,rights})
  else{
   requireOk(!a.group&&staff.groups.length<60,'Group changed or limit reached')
   staff.groups.push({id:token(),name,rights})
  }
  return 'Saved group '+name
 }
 if(a.op==='groupDelete'){
  requireOk(group&&!staff.members.some(m=>m.group===a.group),'Reassign group members first')
  staff.groups.splice(staff.groups.indexOf(group),1)
  return 'Deleted group '+group.name
 }
 if(a.op==='memberRemove'){
  const member=staff.members.find(m=>m.id===a.member)
  requireOk(member,'Assignment changed')
  staff.members.splice(staff.members.indexOf(member),1)
  return 'Restored ACE access for '+member.name
 }
 requireOk(group,'Choose a staff group')
 const p=fresh()&&snapshot.players.find(p=>p.ref===a.ref)
 const license=p&&snapshot.licenses?.[p.ref]
 requireOk(license&&/^license:[a-z0-9]{1,120}$/i.test(license),'Player left or license unavailable')
 const id=memberId(license)
 staff.members=staff.members.filter(m=>m.id!==id)
 staff.members.push({id,name:p.name,group:group.id})
 return 'Assigned '+p.name+' to '+group.name
}
function status(who,rights,cursor,game=false,page){
 const live=fresh(),can=p=>rights.includes(p)
 const reveal=page==='Players'&&can('licenses')
 const players=live?snapshot.players.map(({id,name,ref,ping,since})=>{
  const player={id,name,ref,ping,since}
  const license=reveal&&snapshot.licenses?.[ref]
  if(typeof license==='string'&&/^license:[a-z0-9]{1,120}$/i.test(license))player.license=license
  return player
 }):[]
 const maintenance=maintenanceUI.status()
 const history=events.filter(e=>e.kind!=='resource'||can('resources'))
 return {who,rights,live,phase:retry?'Recovering':stopping?'Stopping':c.manager&&!identity?'Checking':!child?'Offline':live?'Online':'Waiting for bridge',
  uptime:child?Math.max(1,Math.floor((now()-started)/1000)):0,
  host:game?null:{total:os.totalmem(),free:os.freemem(),cores:os.cpus().length},
  players,resources:live&&can('resources')?snapshot.resources:can('updates')?updates.inventory():[],
  bans:live&&can('ban')?snapshot.bans:[],max:live?snapshot.max:0,
  times:state.times,broadcasts:can('schedule')?state.broadcasts:[],
  audit:can('audit')&&(!page||page==='Activity')?state.audit.slice(0,120):[],
  staff:can('staff')&&!game?{...staff,capabilities}:null,
  logs:can('logs')&&(!page||page==='Overview'||page==='Console')?logs.filter(l=>l.id>(Number(cursor)||0)).slice(game?-40:-400):[],
  links:can('updates')?state.links.map(({files,previous,...u})=>({...u,backup:previous?.id})):[],
  versions:maintenance.summary,maintenance:can('updates')?maintenance:null,busy,clock:now(),
  events:history.slice(0,page&&page!=='Monitor'?4:game?30:150),peak,bridgeAge:heartbeat?now()-heartbeat:null,
  samples:page&&page!=='Monitor'?[]:samples.slice(game?-30:-120).map(x=>({time:x.time,players:x.players,running:can('resources')?x.running:null,memory:game?null:x.memory})),
  countdown:countdown?.due||null}
}
async function action(who,rights,a,game=false){
 const op=valid(a.op,24)
 if(op==='state'){
  const data=status(who,rights,a.instance&&a.instance!==instance?0:a.cursor,game,a.page)
  if(!game)data.instance=instance
  return data
 }
 const need=p=>requireOk(rights.includes(p))
 if(['groupSave','groupDelete','memberRemove','memberAssign'].includes(op)){
  need('staff');requireOk(!game)
  const before=structuredClone(staff)
  try{const result=changeStaff(a);audit(who,result);return result}
  catch(e){Object.assign(staff,before);throw e}
 }
 if(['cfgRead','cfgSave','cfgOptions'].includes(op)){
  need('updates')
  requireOk(!game,'Use the owner web panel')
  if(op==='cfgOptions')return configOptions(maintenanceUI.status(),a.refresh===true)
  if(op==='cfgSave')requireOk(!busy&&!stopping,'Wait for maintenance to finish')
  const result=configEditor(c,a)
  if(op==='cfgSave')audit(who,'Saved server.cfg · '+result.count+' changes · backup '+result.backup)
  return result
 }
 let detail='',result='Requested • '+op
 if(['versions','paths','selfUpdate','serverUpdate','serverChannel'].includes(op)){
  need('updates');requireOk(!busy&&!stopping,'Maintenance already in progress')
  busy=true
  try{
   if(c.manager)checkManager()
   if(op==='versions'){await maintenanceUI.check();result='Version check complete'}
   if(op==='serverChannel'){
    requireOk(!game,'Use web Settings')
    maintenanceUI.channel(a.channel)
    save()
    detail=a.channel
    await maintenanceUI.check()
    result='VI:MP channel saved · '+a.channel
   }
   if(op==='paths'){
    maintenanceUI.paths(a);updates=updater(c,state,save,offline);classify=resourceColours();result='Paths saved'
   }
   if(op==='selfUpdate'){result=await maintenanceUI.self(a);detail=result}
   if(op==='serverUpdate'){
    const running=child?.pid
    requireOk(Boolean(running)===a.cycle&&!retry,'Server status changed. Review again.')
    const update=await maintenanceUI.prepareServer(a.tag)
    try{
     if(c.manager)checkManager()
     requireOk(child?.pid===running&&!retry&&!stopping,'Game process changed during download')
     if(running){
      if(c.manager)await stop(false,true)
      else{const closed=once(child,'close');await stop(false,true);await closed}
     }
     await update.apply()
     detail=a.tag;result='Installed VI:MP '+a.tag
     if(running){busy=false;await start()}
    }finally{update.clean()}
   }
  }finally{busy=false}
 }else if(['link','unlink','preview','apply','rollback','check','protect','compare','discover'].includes(op)){
  need('updates');requireOk(!busy,'Update in progress')
  if(['compare','discover'].includes(op))return updates.run(a)
  busy=true
  try{
   detail=op==='check'?'':valid(a.name,100)
   if(c.manager&&['rollback','apply'].includes(op))checkManager()
   if(op==='apply')requireOk(Boolean(child)===a.cycle&&!retry,'Server status changed. Review again.')
   if(op==='apply'&&a.cycle===true){
    requireOk(child&&!stopping&&fresh(),'Server must be online for a managed update')
    updates.validate(a)
    if(c.manager)await stop(false,true)
    else {const closed=once(child,'close');await stop(false,true);await closed}
    try{result=await updates.run(a)}
    catch(e){
     log('Update stopped: '+e.message)
     throw Error(e.message+' • Server left offline. Verify files before starting.')
    }
    busy=false
    await start()
   }
   else if(op==='check'){await updates.poll();result='Checked releases'}
   else result=await updates.run(a)
   if(typeof result==='string')detail+=' '+result
  }finally{busy=false}
 }else if(op==='start'){need('power');failures=0;await start()}
 else if(op==='countdown'){
  need('restart')
  requireOk(fresh()&&!stopping&&!busy&&!countdown,'Server unavailable or restart already pending')
  const minutes=Number(a.minutes)
  requireOk([1,5,10,15,30,60].includes(minutes),'Invalid countdown')
  const due=now()+minutes*60000
  requireOk(!state.times.some(time=>{
   const [h,m]=time.split(':').map(Number)
   const at=new Date();at.setUTCHours(h,m,0,0)
   if(at.getTime()<=now())at.setUTCDate(at.getUTCDate()+1)
   return at.getTime()<=due+60000
  }),'A daily restart is already due in this window')
  detail=minutes+' min'
  job('announce',{sound:'restart',text:'Server restarting in '+minutes+' minute'+(minutes===1?'':'s')+'.'},who)
  countdown={due,pid:child.pid,left:minutes*60}
  result='Restart countdown started'
 }else if(op==='cancelCountdown'){
  need('restart');requireOk(countdown,'No pending countdown')
  countdown=null
  if(fresh())scheduled('The manual server restart has been cancelled.')
  result='Restart cancelled'
 }
 else if(op==='stop'||op==='restart'){need(op==='stop'?'power':'restart');await stop(op==='restart')}
 else if(op==='console'){
  need('console')
  const line=valid(a.text,150)
  const match=/^(start|ensure|stop|restart) ([\w.-]+)$/.exec(line)
  if(match)return action(who,rights,{op:'resource',verb:match[1],name:match[2]})
  if(line==='refresh')return action(who,rights,{op:'refresh'})
  if(['players','resources','status'].includes(line)){
   requireOk(fresh(),'Game bridge unavailable')
   if(line==='status')log('VI:MP online • '+snapshot.players.length+' players • '+snapshot.resources.length+' resources')
   else for(const r of snapshot[line])log(line==='players'?'#'+r.id+' '+r.name:r.name+' • '+r.state)
  }else throw Error('Use status, players, resources, refresh or start/stop/ensure/restart <resource>')
  detail=line
 }else if(op==='schedule'){
  need('schedule')
  const time=t=>valid(t,5).match(/^([01]\d|2[0-3]):[0-5]\d$/)?.[0]||(()=>{throw Error('Use HH:MM UTC')})()
  requireOk(Array.isArray(a.times)&&Array.isArray(a.broadcasts)&&a.times.length<=24&&a.broadcasts.length<=24,'Limit 24 entries per list')
  const times=[...new Set(a.times.map(time))].sort()
  const broadcasts=a.broadcasts.map(b=>({time:time(b.time),text:valid(b.text)}))
  Object.assign(state,{times,broadcasts});detail=times.join(', ')
 }else if(op==='announce'){need('announce');detail=valid(a.text);job(op,{text:detail},who)}
 else if(op==='resource'){
  need('resources')
  const name=valid(a.name,100),verb=valid(a.verb,10)
  requireOk(['start','stop','ensure','restart'].includes(verb)&&/^[\w-][\w.-]*$/.test(name)&&name.toLowerCase()!=='bm_console'&&snapshot.resources?.some(r=>r.name===name),'Invalid or protected resource')
  job(op,{verb,name},who);detail=verb+' '+name
 }else if(op==='refresh'){need('resources');job(op,{},who)}
 else if(['kick','warn','message','ban'].includes(op)){
  need(op==='ban'?'ban':'moderate')
  const p=snapshot.players?.find(x=>x.ref===a.ref)
  requireOk(p,'Player no longer connected')
  const text=valid(a.text),hours=Number(a.hours||0)
  requireOk(Number.isInteger(hours)&&hours>=0&&hours<=87600,'Invalid duration')
  job(op,{ref:p.ref,text,hours},who);detail=p.name+' #'+p.id+' • '+text+(op==='ban'?' ('+(hours||'permanent')+(hours?'h':'')+')':'')
 }else if(op==='unban'){
  need('ban');detail=valid(a.ref,80);job(op,{ref:detail},who)
 }else throw Error('Unknown operation')
 audit(who,op+' '+detail)
 return result
}
const hhmm=t=>new Date(t).toISOString().slice(11,16)
let minute=Math.floor(now()/60000)
setInterval(()=>{
 if(countdown){
  const left=Math.ceil((countdown.due-now())/1000)
  if(!child||child.pid!==countdown.pid||stopping||left< -10){
   countdown=null;audit('scheduler','Countdown cleared after server state changed')
  }else if(left<=0){
   countdown=null
   if(busy||!fresh()){audit('scheduler','Countdown skipped · server unavailable or busy');return}
   audit('scheduler','Countdown restart')
   stop(true).catch(e=>log(e.message))
   return
  }else{
   const crossed=[900,600,300,180,120,60,30,10].some(n=>countdown.left>n&&left<=n)
   countdown.left=left
   if(crossed&&fresh())scheduled('Server restarting in '+(left>=60&&left%60===0?left/60+' minute'+(left===60?'':'s'):left+' seconds')+'.','restart')
  }
 }
 const m=Math.floor(now()/60000)
 if(m===minute)return
 minute=m
 if(!child||stopping||busy)return
 for(const b of state.broadcasts)if(fresh()&&b.time===hhmm(now()))scheduled(b.text)
 for(const n of [15,10,5,3,2,1,0]){
  if(!state.times.includes(hhmm(now()+n*60000)))continue
  if(n===0){audit('scheduler','restart');Promise.resolve().then(()=>stop(true)).catch(e=>log(e.message));break}
  if(fresh())scheduled('Server restarting in '+n+' minute'+(n===1?'':'s')+'.','restart')
 }
},1000)
function scheduled(text,sound='announce'){try{job('announce',{text,sound});audit('scheduler',text)}catch(e){log(e.message)}}
setInterval(async()=>{
 if(busy||!state.links.length)return
 busy=true
 try{await updates.poll()}finally{busy=false}
},6*3600000)
async function body(req,max){
 let size=0,parts=[]
 for await(const part of req){size+=part.length;requireOk(size<=max,'Request too large');parts.push(part)}
 return JSON.parse(Buffer.concat(parts))
}
function reply(res,data,code=200){
 res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))
}
const bridge=http.createServer(async(req,res)=>{
 try{
  requireOk(child&&req.method==='POST'&&req.headers.authorization==='Bearer '+c.key)
  const a=await body(req,3000000)
  if(req.url==='/sync'){
   for(const k of ['players','resources','bans','results'])if(a[k]&&!Array.isArray(a[k])&&!Object.keys(a[k]).length)a[k]=[]
   requireOk(Array.isArray(a.players)&&Array.isArray(a.resources)&&Array.isArray(a.bans))
   if(!heartbeat)panelBanner()
   observe(a);snapshot=a;heartbeat=now()
   for(const r of a.results||[])log('Bridge • '+r)
   const pending=jobs.splice(0).filter(x=>x.until>=now())
   if(a.staffSync===true){
    const roles={}
    for(const p of a.players){
     const rights=assigned(a.licenses?.[p.ref])
     if(rights)roles[p.ref]=Object.fromEntries(rights.map(name=>[name,true]))
    }
    pending.unshift({op:'staffSync',roles})
   }
   return reply(res,pending)
  }
  if(a.rights&&!Array.isArray(a.rights)&&!Object.keys(a.rights).length)a.rights=[]
  requireOk(req.url==='/staff'&&Array.isArray(a.rights))
  const assignedRights=a.actorRef&&assigned(snapshot.licenses?.[a.actorRef])
  if(assignedRights)requireOk(assignedRights.includes('open'))
  const rights=['view',...a.rights.filter(x=>['moderate','ban','announce','resources','restart','licenses','logs','console'].includes(x)&&(!assignedRights||assignedRights.includes(x)))]
  reply(res,{data:await action('ACE '+valid(a.who,100),rights,a.request,true)})
 }catch(e){reply(res,{error:e.message},400)}
})
const assets=new Map(['index.html','style.css','app.js'].map(f=>['/'+f,fs.readFileSync(new URL('resource/bm_console/ui/'+f,import.meta.url))]))
const cookie=tls?'__Host-bmconsole':'bmconsole'
const flags='; Path=/; HttpOnly; SameSite=Strict'+(tls?'; Secure':'')
let nextSecurityNotice=0
async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 try{
  const ip=req.socket.remoteAddress
  if(!ip||!allowed(ip))return reply(res,{error:'Access restricted'},403)
  requireOk(req.headers.host===url.host,'Wrong panel host')
  const path=req.url==='/'?'/index.html':req.url
  if(req.method==='GET'&&assets.has(path)){
   res.setHeader('Content-Type',path.endsWith('js')?'text/javascript':path.endsWith('css')?'text/css':'text/html; charset=utf-8')
   return res.end(assets.get(path))
  }
  requireOk(path==='/api'&&req.method==='POST'&&req.headers.origin===c.origin&&req.headers['content-type']==='application/json')
  const a=await body(req,20000)
  const id=req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.split('=')[1]
  if(a.op==='login'){
   const name=typeof a.name==='string'&&/^[\w-]{2,32}$/.test(a.name)?a.name:''
   const slot=admit(ip,name)
   if(slot.retry){
    if(now()>nextSecurityNotice){
     nextSecurityNotice=now()+60000
     audit('security','Login throttling active')
    }
    res.setHeader('Retry-After',String(slot.retry))
    return reply(res,{error:'Too many login attempts. Retry in '+slot.retry+' seconds.'},429)
   }
   const user=c.accounts.find(x=>x.name===a.name)
   let ok=false
   try{
    const password=typeof a.password==='string'&&a.password.length<=256?a.password:''
    const key=await promisify(scrypt)(password,user?.salt||c.key,64,{N:65536,maxmem:128*1024**2})
    const match=timingSafeEqual(key,user?Buffer.from(user.hash,'hex'):Buffer.alloc(64))
    ok=!!user&&match
   }finally{slot.finish(ok)}
   if(!ok)return reply(res,{error:'Invalid credentials'},401)
   const freshId=sessions.issue(user,id)
   res.setHeader('Set-Cookie',cookie+'='+freshId+flags+'; Max-Age='+sessionSeconds)
   audit(user.name,'signed in')
   if(user.role==='owner'&&fs.existsSync('private/first-login.txt')){
    try{fs.unlinkSync('private/first-login.txt')}catch{log('Remove the first-login file manually')}
   }
   return reply(res,{data:true})
  }
  const session=sessions.get(id)
  if(!session)return reply(res,{error:'Sign in to continue'},401)
  if(a.op==='logout'){
   sessions.revoke(id);res.setHeader('Set-Cookie',cookie+'='+flags+'; Max-Age=0')
   return reply(res,{data:true})
  }
  const data=await action(session.user.name,perms[session.user.role],a)
  if(a.op==='state')data.sessionExpires=session.expires
  reply(res,{data})
 }catch(e){reply(res,{error:e.message},400)}
}
setInterval(()=>{
 try{sessions.prune()}catch{log('Check session storage permissions')}
},60000)
function credentials(){
 const {cert,key}=c.bundle?read(c.bundle):{key:fs.readFileSync(c.tlsKey),cert:fs.readFileSync(c.tlsCert)}
 const x=new X509Certificate(cert)
 requireOk(x.checkPrivateKey(createPrivateKey(key))&&(isIP(url.hostname)?x.checkIP(url.hostname):x.checkHost(url.hostname))&&Date.parse(x.validTo)>now()&&Date.parse(x.validFrom)<=now(),'Invalid TLS certificate')
 return {key,cert,minVersion:'TLSv1.2'}
}
const server=tls?https.createServer(credentials(),handler):http.createServer(handler)
server.headersTimeout=10000
server.requestTimeout=15000
server.setTimeout(30000)
server.maxConnections=256
server.maxRequestsPerSocket=200
if(c.bundle)setInterval(()=>{try{server.setSecureContext(credentials())}catch{log('Check certificate renewal')}},60000)
if(process.argv.includes('--desktop')){
 const listenError=e=>{
  console.error(e.code==='EADDRINUSE'?'  This panel port is already in use. Check for an open BM Console window before starting again.':'  Could not open the panel. '+e.message)
  process.exit(1)
 }
 bridge.once('error',listenError)
 server.once('error',listenError)
}
bridge.listen(c.bridgePort,'127.0.0.1',()=>server.listen(Number(url.port),c.bind,()=>{
 panelBanner()
 if(process.platform==='win32'){
  try{installLauncher()}catch{console.warn('Could not create Start BM Console.bat. Check folder permissions.')}
  if(process.argv.includes('--desktop')){
   openPanel()
   if(fs.existsSync('private/first-login.txt')){
    spawn(path.join(process.env.SystemRoot,'explorer.exe'),['/select,',path.resolve('private/first-login.txt')],{stdio:'ignore',windowsHide:true}).on('error',()=>console.log('Open private/first-login.txt for your login.'))
   }
  }
 }
 checkVersions()
 if(!tls)console.log('  Local access only. Remote access requires a tunnel or HTTPS.')
 if(process.platform==='win32'&&process.stdin.isTTY){
  console.log('  Ctrl+click the link in Windows Terminal or type /panel and press Enter.')
  const terminal=createInterface({input:process.stdin,output:process.stdout})
  terminal.on('line',line=>{
   if(line.trim().toLowerCase()!=='/panel'){
    if(launch&&child?.stdin?.writable)child.stdin.write(line+'\n')
    return
   }
   openPanel()
  })
  terminal.on('SIGINT',()=>process.emit('SIGINT'))
 }
 console.log('  Keep this window open while managing VI:MP.\n')
 if(c.manager){monitor();setInterval(monitor,2000)}else if(c.autoStart||launch)start()
}))
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{
 shutdown=true
 if(c.manager||!child)process.exit()
 if(!stopping)stop()
})
