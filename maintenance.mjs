import fs from 'node:fs'
import {home} from './install.mjs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
const base=fileURLToPath(new URL('.',import.meta.url))
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
const must=(ok,msg)=>{if(!ok)throw Error(msg)}
const sha=b=>createHash('sha256').update(b).digest('hex')
const hashFile=f=>sha(fs.readFileSync(f))
const gitHash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')
const regular=p=>fs.lstatSync(p).isFile()
const folder=p=>fs.lstatSync(p).isDirectory()
const safeDir=p=>{
 must(path.isAbsolute(p)&&!p.startsWith('\\\\')&&folder(p)&&fs.realpathSync(p).toLowerCase()===path.resolve(p).toLowerCase(),'Use a local, absolute directory without links')
 return path.resolve(p)
}
const tagRE=/^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-beta\.(\d{1,6}))?$/
export function compare(a,b){
 const parts=s=>{const m=tagRE.exec(s);must(m,'Unknown installed or release version');return [+m[1],+m[2],+m[3],m[4]?+m[4]:Infinity]}
 const x=parts(a),y=parts(b)
 for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1
 return 0
}
async function download(url,limit=6000000,redirect=false){
 const r=await fetch(url,{headers:{'User-Agent':'bm_console'},redirect:redirect?'follow':'error',signal:AbortSignal.timeout(60000)})
 if(!r.ok)throw Object.assign(Error('GitHub HTTP '+r.status),{status:r.status})
 if(redirect)must(/^https:\/\/(github\.com|[\w.-]+\.githubusercontent\.com)\//.test(r.url),'Unexpected release host')
 const chunks=[]
 for await(const b of r.body){limit-=b.length;must(limit>=0,'Release exceeds size limit');chunks.push(b)}
 return Buffer.concat(chunks)
}
const github=async(repo,q)=>JSON.parse(await download('https://api.github.com/repos/'+repo+'/'+q))
export const current='0.1.3'
const repo='BIGxMIGS/bm_console'
const template='resource/bm_console/'
const files=['service.mjs','maintenance.mjs','update-server.ps1','setup.mjs','updates.mjs','install.mjs','policy.mjs','permissions.cfg','README.md','test/policy.test.mjs',...['client.lua','server.lua','config.lua','fxmanifest.lua','ui/app.js','ui/index.html','ui/style.css'].map(f=>template+f)]
function info(c,prefs){
 const data=path.resolve(c.cwd),root=c.root|| (c.exe?path.dirname(c.exe):path.dirname(data))
 let cfg='',installed,metadataError=false
 try{cfg=fs.readFileSync(path.join(data,'server.cfg'),'utf8')}catch{}
 const channel=prefs.serverChannel||(c.manager?([...cfg.matchAll(/^\s*set\s+jdm_server_update_channel\s+"?(beta|stable)"?/gmi)].at(-1)?.[1]||'stable'):(c.channel==='beta'?'beta':'stable'))
 const state=path.join(root,'server-updates','installed.json')
 try{
  if(fs.existsSync(state)){
   installed=read(state)
   if(!tagRE.test(installed?.version)||!(/^[a-f0-9]{64}$/i.test(installed?.hash))){metadataError=true;installed=null}
  }
 }catch{metadataError=true}
 if(metadataError)return {root,data,resources:path.join(data,'resources'),target:c.target||path.join(data,'resources','bm_console'),channel,version:'',locked:!!c.manager,metadataError:true}
 return {root,data,resources:path.join(data,'resources'),target:c.target||path.join(data,'resources','bm_console'),channel,version:installed?.version||c.detectedVersion||'',locked:!!c.manager}
}
function inspectFiles(c,view){
 const errors={}
 const probe=(name,p,dir=false)=>{
  try{
   const st=fs.lstatSync(p)
   if(dir?!st.isDirectory():!st.isFile()||!st.size)errors[name]='Invalid '+(dir?'folder':'file')
   else fs.accessSync(p,fs.constants.R_OK)
  }catch(e){errors[name]=['ENOENT','ENOTDIR'].includes(e.code)?'Not found':'Cannot read'}
 }
 probe('root',view.root,true)
 probe('exe',c.exe||path.join(view.root,'vimp-server.exe'))
 probe('data',view.data,true)
 probe('cfg',path.join(view.data,'server.cfg'))
 probe('resources',view.resources,true)
 probe('target',view.target,true)
 for(const f of ['fxmanifest.lua','server.lua','client.lua','config.lua','bridge.json','ui/app.js','ui/style.css','ui/index.html'])probe(f,path.join(view.target,f))
 if(!errors['bridge.json']){
  try{
   const b=read(path.join(view.target,'bridge.json'))
   if(b.key!==c.key||b.port!==c.bridgePort)errors['bridge.json']='Pairing mismatch'
  }catch{errors['bridge.json']='Invalid pairing file'}
 }
 if(view.metadataError)errors.metadata='Invalid version metadata'
 const server=errors.root?'Server folder not found':errors.exe?'Server file not found':errors.data?'Data folder not found':errors.cfg?'Check server.cfg':errors.resources?'Resources folder not found':errors.metadata
 const panel=errors.resources?'Resources folder not found':errors.target?'BM Console folder not found':errors['bridge.json']?'Check bridge.json':Object.keys(errors).some(k=>k.includes('.'))?'Resource files missing':''
 return {errors,server,panel}
}
function badge(version,problem,note,tag,checking,installed=false){
 const row=(kind,label)=>({kind,label,version:version||'',latest:tag||''})
 if(problem)return row('missing',problem)
 if(installed)return row('pending','Restart panel')
 if(checking)return row('checking','Checking…')
 if(tag)return row('update','Update available')
 if(note.startsWith('Up to date'))return row('current','Up to date')
 if(note.startsWith('Waiting for'))return row('unpublished','No public release')
 if(!version)return row('unknown','Version unknown')
 if(note.startsWith('Checking'))return row('checking','Checking…')
 return row('unknown','Check unavailable')
}
export function maintenance(c,offline,prefs={}){
 let view=info(c,prefs),checking=false,installed=false,serverRelease,consoleRelease,updatedAt=0
 let serverNote='Checking GitHub…',consoleNote='Checking GitHub…'
 let inspected=0,diagnosis
 function inspect(force=false){
  if(force||!diagnosis||Date.now()-inspected>3000){
   const latest=info(c,prefs)
   if(view.version!==latest.version||view.channel!==latest.channel){
    serverRelease=null;serverNote='Check for updates'
   }
   view=latest
   diagnosis=inspectFiles(c,view);inspected=Date.now()
  }
  return diagnosis
 }
 function status(){
  const d=inspect()
  const summary={
   server:badge(view.version,d.server,serverNote,serverRelease?.tag,checking),
   panel:badge(current,d.panel,consoleNote,consoleRelease?.tag,checking,installed),
   updatedAt
  }
  return {...view,current,repo,checking,installed,updatedAt,summary,errors:d.errors,
   serverNote:d.server||serverNote,consoleNote:d.panel||consoleNote,
   serverTag:d.server?undefined:serverRelease?.tag,consoleTag:d.panel?undefined:consoleRelease?.tag,commit:consoleRelease?.commit}
 }
 async function check(){
  if(checking||installed)return
  checking=true
  try{
   inspect(true);serverRelease=null;consoleRelease=null
   await Promise.all([
    (async()=>{
     const versions=await github('VI-MP/VI-MP','releases?per_page=30')
     const r=versions.filter(x=>!x.draft&&/^v\d+\.\d+\.\d+(-beta\.\d+)?$/.test(x.tag_name)&&(view.channel==='beta'||(!x.prerelease&&!x.tag_name.includes('-')))).sort((a,b)=>compare(b.tag_name,a.tag_name))[0]
     must(r,'No eligible VI:MP version')
     const tag=r.tag_name,asset=r.assets.find(a=>a.name==='VI-MP-server-'+tag+'-win64.zip')||r.assets.find(a=>a.name==='VI-MP-'+tag+'-windows-x64.zip')
     must(asset&&/^sha256:[a-f0-9]{64}$/.test(asset.digest),'Missing official SHA-256 digest')
     if(!view.version){serverNote='Start VI:MP once to detect its version, then check again.';return}
     if(compare(tag,view.version)<=0){serverNote='Up to date · '+tag;return}
     serverRelease={tag,name:asset.name,digest:asset.digest.slice(7)}
     serverNote='Update available · '+tag
    })().catch(e=>serverNote=e.message),
    (async()=>{
     const r=await github(repo,'releases/latest'),tag=r.tag_name
     must(!r.draft&&!r.prerelease&&/^v\d+\.\d+\.\d+$/.test(tag),'Expected a stable vX.Y.Z release')
     if(compare(tag,current)<=0){consoleNote='Up to date · '+tag;return}
     const commit=(await github(repo,'commits/'+tag)).sha
     must(/^[a-f0-9]{40}$/.test(commit),'Bad release commit')
     consoleRelease={tag,commit}
     consoleNote='Update available · '+tag
    })().catch(e=>consoleNote=e.status===404?'Waiting for the first public release':e.message)
   ])
   updatedAt=Date.now()
  }finally{checking=false}
 }
 function paths(a){
  must(!c.manager,'JDM manager controls these paths')
  must(offline()&&!checking&&!installed,'Stop the server and wait for checks to finish')
  const root=safeDir(a.root),cwd=safeDir(a.data),resources=safeDir(a.resources)
  must(resources===path.join(cwd,'resources')&&regular(path.join(cwd,'server.cfg')),'Select the resources folder belonging to server.cfg')
  const exe=path.join(root,'vimp-server.exe')
  must(regular(exe)&&hashFile(exe)===hashFile(c.exe),'Choose a copy of this VI:MP build. For a different build use local setup.')
  const target=path.join(resources,path.relative(view.resources,view.target))
  must(target.startsWith(resources+path.sep)&&safeDir(target)===target&&regular(path.join(target,'bridge.json'))&&read(path.join(target,'bridge.json')).key===c.key,'Select the paired bm_console installation')
  const args=[...c.args],i=args.indexOf('--cfg')
  must(i>=0&&i+1<args.length,'Check your local --cfg launch arguments')
  args[i+1]=path.join(cwd,'server.cfg')
  const next={...c,root,exe,cwd,target,args}
  const p='private/config.json'
  fs.copyFileSync(p,p+'.before-'+randomUUID(),fs.constants.COPYFILE_EXCL)
  fs.writeFileSync(p+'.save',JSON.stringify(next,null,2),{flag:'wx'})
  fs.renameSync(p+'.save',p);Object.assign(c,next);view=info(c,prefs);serverRelease=null
  inspect(true);serverNote='Check for updates'
 }
 async function prepareServer(tag){
  must(!inspect(true).server,'Check server files in Settings')
  must(!checking&&tag&&serverRelease?.tag===tag,'Check again before installing')
  const rel=serverRelease
  const root=safeDir(view.root),exe=path.join(root,'vimp-server.exe')
  must(regular(exe)&&(!c.exe||path.resolve(c.exe)===exe),'Unexpected server executable')
  const before=hashFile(exe),state=path.join(root,'server-updates','installed.json')
  if(fs.existsSync(state))must(read(state).hash.toLowerCase()===before,'Unrecognized server binary. Check the installed version.')
  else must(c.detectedHash===before,'Start the managed game to verify the installed executable first')
  const url='https://github.com/VI-MP/VI-MP/releases/download/'+tag+'/'+rel.name
  const zip=await download(url,134217728,true)
  must(sha(zip)===rel.digest,'Archive verification failed')
  const file=path.join(home,'private',randomUUID()+'.zip')
  fs.writeFileSync(file,zip,{flag:'wx'})
  return {clean:()=>fs.rmSync(file,{force:true}),apply:async()=>{
   must(offline(),'Server must be stopped')
   const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
   try{
    await promisify(execFile)(shell,['-NoProfile','-NonInteractive','-File',path.join(base,'update-server.ps1'),'-Root',root,'-Archive',file,'-Digest',rel.digest,'-Before',before,'-Tag',tag],{timeout:60000,windowsHide:true,env:{SystemRoot:process.env.SystemRoot,windir:process.env.SystemRoot,PATH:path.join(process.env.SystemRoot,'System32'),TEMP:process.env.TEMP,TMP:process.env.TMP}})
   }catch{throw Error('Executable replacement failed. Check Windows permissions, update locks and server-updates backups.')}
   view=info(c,prefs)
   must(compare(view.version,tag)===0,'Verify VI:MP update metadata')
   serverRelease=null;serverNote='Installed '+tag
  }}
 }
 async function self(a){
  must(!inspect(true).panel,'Check BM Console files in Settings')
  const r=consoleRelease
  must(!installed&&offline()&&!checking&&r&&r.tag===a.tag&&r.commit===a.commit,'Stop VI:MP and review the latest release first')
  const tree=await github(repo,'git/trees/'+r.commit+'?recursive=1')
  must(!tree.truncated,'Incomplete release')
  const prefix=tree.tree.some(f=>f.path==='service.mjs')?'':'bm_console/'
  const data=new Map()
  for(const name of files){
   if(name.startsWith('test/')&&!fs.existsSync(path.join(base,name)))continue
   const f=tree.tree.find(x=>x.path===prefix+name)
   must(f&&/^100(644|755)$/.test(f.mode)&&f.size<2000000,'Unsupported release layout: '+name)
   const b=await download('https://raw.githubusercontent.com/'+repo+'/'+r.commit+'/'+prefix+name,2000000)
   must(gitHash(b)===f.sha,'Verification failed: '+name)
   data.set(name,b)
  }
  must(data.get(template+'fxmanifest.lua').toString().includes("version '"+r.tag.slice(1)+"'")&&data.get('maintenance.mjs').toString().includes("current='"+r.tag.slice(1)+"'"),'Release version mismatch')
  const target=safeDir(view.target)
  must(read(path.join(target,'bridge.json')).key===c.key&&offline(),'Bridge or game state changed')
  const backup=path.join(home,'private','self-backups',randomUUID())
  const plan=[]
  function stage(dest,key,b){
   safeDir(path.dirname(dest))
   must(regular(dest),'Unexpected local file: '+key)
   const copy=path.join(backup,key)
   fs.mkdirSync(path.dirname(copy),{recursive:true})
   fs.copyFileSync(dest,copy,fs.constants.COPYFILE_EXCL)
   plan.push({dest,copy,b})
  }
  for(const [name,b] of data){
   stage(path.join(name==='README.md'?home:base,name),'manager/'+name,b)
   if(name.startsWith(template)&&name!==template+'config.lua')stage(path.join(target,name.slice(template.length)),'resource/'+name.slice(template.length),b)
  }
  const changed=[]
  try{
   for(const {dest,copy,b} of plan){
    const tmp=dest+'.bm-'+randomUUID()
    fs.writeFileSync(tmp,b,{flag:'wx'})
    fs.renameSync(tmp,dest)
    changed.push({dest,copy})
   }
  }catch(e){for(const f of changed.reverse())fs.copyFileSync(f.copy,f.dest);throw e}
  installed=true;consoleRelease=null;consoleNote='Installed '+r.tag+' · restart the panel to activate'
  return 'Installed '+r.tag+'. Restart the panel. Backup '+path.basename(backup)
 }
 function channel(value){
  must(value==='stable'||value==='beta','Choose Stable or Beta')
  must(!checking&&!installed,'Wait for the check or restart the updated panel')
  prefs.serverChannel=value
  inspect(true)
 }
 return {status,check,paths,prepareServer,self,channel}
}


// The config editor is restricted to the paired instance's server.cfg.
const configCache=new Map()
const cfgPattern=/^(?:setr?|sets|ensure|start|stop|exec|add_ace|remove_ace|add_principal|remove_principal|endpoint_add_udp|endpoint_add_tcp|load_server_icon|load_server_banner)\s+\S+/i
const cfgSensitive=/passw(?:or)?d|passphrase|secret|token|credential|webhook|(?:api|license|private|access|auth|encryption)[_-]?key|connection[_-]?string|identifier[.:]|bearer\s|:\/\/[^/\s]*@|[a-f0-9]{32,}|-----BEGIN|(?:^|\s)(?:setr?|sets)\s+\S*(?:_key|_pwd|_dsn)\s/i
function privateLine(line){
 const body=line.trim().replace(/^(?:#|\/\/)\s*/,'')
 if(/^setr?\s+vimp_big_map_key\s+"?\w{1,12}"?$/i.test(body))return false
 return cfgSensitive.test(line)||/^(?:ensure|start|stop)\s+["']?bm_console\b/i.test(body)
}
const hints={
 vimp_world_mode:'Pedestrians, NPCs and traffic. This controls the world mode, not a numeric population cap.',
 vimp_traffic_max:'Limit for shared traffic vehicles, not pedestrians.',
 vimp_parked_max:'Limit for shared parked vehicles.',
 vimp_traffic_radius:'Distance around a player for shared traffic.',
 vimp_npc_max:'NPC / pedestrian count limit. Check the build notes for availability.',
 vimp_net_budget_kbps:'Network send budget in kilobits per second.',
 vimp_max_dgram_bytes:'Maximum datagram size in bytes.',
 vimp_delay_max_ms:'Upper limit on delay in milliseconds.',
 endpoint_add_tcp:'TCP listener for server information. Check the UDP endpoint and launch flags too.'
}
export function parseOptions(text){
 const options=[],seen=new Set()
 let section='General',notes=[],prior=''
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim()
  const header=line.match(/^#\s*-{4,}\s*(.+)/)
  if(header){
   if(/^Server console/i.test(header[1]))break
   section=header[1].split(' (')[0];notes=[];prior='';continue
  }
  if(!line||line==='#'){notes=[];continue}
  const sample=line.replace(/^#\s*/,'')
  if(!cfgPattern.test(sample)){
   if(line.startsWith('#'))notes.push(sample)
   continue
  }
  const [cmd,inline]=sample.split(/\s+#\s+/,2)
  const [verb,arg]=cmd.split(/\s+/)
  const key=/^sets?$/i.test(verb)||verb==='setr'?arg:verb
  const detail=notes.join(' ')||prior
  if(notes.length)prior=detail
  notes=[]
  if(seen.has(cmd)||cmd.length>1000)continue
  seen.add(cmd)
  const tip=[hints[key],inline,detail].filter(Boolean).join(' ')
  options.push({section,key,cmd,tip:tip||'Example from the VI:MP server configuration.',locked:privateLine(cmd)})
 }
 return options
}
export async function configOptions(view,force=false){
 const version=tagRE.test(view.version)?view.version.replace(/^v/,''):''
 const key=view.root+'|'+version,cached=configCache.get(key)
 if(!force&&cached&&cached.until>Date.now())return cached.data
 let options=[],source='Unavailable',url=''
 if(version){
  const tag='v'+version
  const file='VI-MP/VI-MP/'+tag+'/packaging/server.cfg.example'
  try{
   const res=await fetch('https://raw.githubusercontent.com/'+file,{redirect:'error',signal:AbortSignal.timeout(8000)})
   must(res.ok,'Example unavailable')
   const bytes=Buffer.from(await res.arrayBuffer())
   must(bytes.length<=500000,'Example too large')
   options=parseOptions(bytes.toString())
   if(options.length){source='GitHub · '+tag;url='https://github.com/VI-MP/VI-MP/blob/'+tag+'/packaging/server.cfg.example'}
  }catch{}
 }
 if(!options.length){
  const file=path.join(view.root,'server.cfg.example')
  try{
   if(regular(file)&&fs.statSync(file).size<500000){
    options=parseOptions(fs.readFileSync(file,'utf8'))
    source='Local server.cfg.example · version unverified'
   }
  }catch{}
 }
 const data={options,source,url,version}
 configCache.set(key,{until:Date.now()+(url?21600000:60000),data})
 return data
}
export function configEditor(c,request,privateRoot=path.join(home,'private')){
 const dir=safeDir(c.cwd),file=path.join(dir,'server.cfg')
 must(regular(file)&&fs.statSync(file).size<=512000,'Expected a regular server.cfg under 500 KB')
 const bytes=fs.readFileSync(file),bom=bytes.subarray(0,3).equals(Buffer.from([239,187,191]))
 const text=bytes.toString().slice(bom?1:0)
 must(!/[\0\ufffd]|\r(?!\n)/.test(text),'Save server.cfg as UTF-8 before editing')
 const lines=text.match(/[^\n]*\n|[^\n]+$/g)||[]
 const original=lines.map(line=>line.replace(/\r?\n$/,''))
 const revision=sha(Buffer.concat([Buffer.from(file+'\0'),bytes]))
 const visible=original.map(value=>privateLine(value)?null:value)
 if(request.op==='cfgRead'){
  const masked=original.map((line,i)=>{
   if(visible[i]!==null)return ''
   const m=line.match(/^\s*(#|\/\/)?\s*(?:set[rs]?\s+(sv_password|vimp_session_token)\b|ensure\s+(bm_console)\b)/i)
   return m?(m[1]?'# ':'')+(m[2]?'set '+m[2]:'ensure bm_console'):''
  })
  return {revision,lines:visible,masked}
 }
 must(request.op==='cfgSave'&&request.revision===revision,'server.cfg changed. Reload it and review your changes again.')
 const {changes}=request
 must(Array.isArray(changes)&&changes.length>0&&changes.length<=500,'Choose 1–500 changes')
 const seen=new Set(),newline=text.includes('\r\n')?'\r\n':'\n'
 let appended=''
 for(const entry of changes){
  const {index,value}=entry
  must(Number.isInteger(index)&&index>=-1&&index<lines.length,'Invalid line number')
  if(index!==-1){
   must(!seen.has(index)&&visible[index]!==null,'Protected or duplicate line')
   seen.add(index)
   if(value===null){lines[index]='';continue}
  }
  must(typeof value==='string'&&value.length<=4096&&!/[\x00-\x08\x0a-\x1f\x7f\u2028\u2029]/.test(value),'Enter one line per change')
  must(!privateLine(value),'Sensitive and panel startup lines must be edited locally')
  const clean=value.trim()
  must(!clean||/^(#|\/\/)/.test(clean)||/^[\w.-]+\s+\S/.test(clean),'Check syntax on '+(index<0?'the added line':'line '+(index+1)))
  if(/^set[rs]?\s/i.test(clean))must(/^set[rs]?\s+[\w.-]+\s+\S/i.test(clean),'A setting needs both a name and a value')
  if(index===-1)appended+=value+newline
  else lines[index]=value+lines[index].slice(original[index].length)
 }
 let updated=lines.join('')
 if(appended)updated+=(updated&&!updated.endsWith('\n')?newline:'')+appended
 must(updated.trim()&&updated!==text&&Buffer.byteLength(updated)<=511997,'No changes, empty file or size limit reached')
 const backups=path.join(privateRoot,'cfg-backups')
 fs.mkdirSync(backups,{recursive:true,mode:0o700})
 must(folder(backups),'Invalid backup folder')
 const backup=Date.now()+'-'+randomUUID()+'.cfg'
 fs.writeFileSync(path.join(backups,backup),bytes,{flag:'wx',mode:0o600,flush:true})
 const tmp=file+'.bm-'+randomUUID()
 try{
  fs.writeFileSync(tmp,(bom?'\ufeff':'')+updated,{flag:'wx',mode:fs.statSync(file).mode&0o777,flush:true})
  must(regular(file)&&fs.readFileSync(file).equals(bytes),'File changed during save. Reload before continuing.')
  fs.renameSync(tmp,file)
 }finally{fs.rmSync(tmp,{force:true})}
 return {backup,count:changes.length}
}
