import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {gunzip} from 'node:zlib'
import {promisify} from 'node:util'

const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const safe=p=>typeof p==='string'&&p.length<230&&p.split('/').every(s=>/^[\w@.[\]()+ -]+$/.test(s)&&!/[. ]$/.test(s)&&!/^(\.git|con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s))
const protectedFile=p=>/(config|settings|secret|credential|\.env|(^|\/)(cfg|web-private|data|database|locales?|logs?|storage)(\/|\.|$)|\.(cfg|ini|toml|ya?ml|sql|db|sqlite3?|pem|key)$)/i.test(p)
async function get(url,limit=5000000){
 const r=await fetch(url,{headers:{'User-Agent':'bm_console'},redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!r.ok){
  await r.body?.cancel()
  const limited=r.status===429||r.status===403&&r.headers.get('x-ratelimit-remaining')==='0'
  throw Object.assign(Error(limited?'GitHub API quota exhausted. Try again after the reset.':'GitHub HTTP '+r.status+' • Check the public repository and release tag.'),{limited,status:r.status})
 }
 const parts=[]
 for await(const b of r.body){limit-=b.length;check(limit>=0,'Download too large');parts.push(b)}
 return Buffer.concat(parts)
}
const api=async(repo,p)=>JSON.parse(await get('https://api.github.com/repos/'+repo+'/'+p))
async function apiTree(repo,tag){
 const commit=(await api(repo,'commits/'+encodeURIComponent(tag))).sha
 check(/^[a-f0-9]{40}$/.test(commit),'Invalid commit')
 const t=await api(repo,'git/trees/'+commit+'?recursive=1')
 check(!t.truncated,'Repository too large')
 return {commit,tree:t.tree}
}
// Read GitHub's tag archive in memory only. Never extract paths to the host.
// The normal installer still fetches each changed blob at the pinned commit.
async function archiveTree(repo,tag){
 const data=await promisify(gunzip)(await get('https://codeload.github.com/'+repo+'/tar.gz/refs/tags/'+encodeURIComponent(tag),80000000),{maxOutputLength:90000000})
 let root,commit,offset=0
 const tree=[]
 while(offset+512<=data.length){
  const h=data.subarray(offset,offset+512)
  if(h.every(x=>x===0))break
  const str=(start,len)=>h.toString('utf8',start,start+len).split('\0')[0]
  const size=parseInt(str(124,12),8),kind=str(156,1)
  check(Number.isSafeInteger(size)&&size>=0&&offset+512+size<=data.length,'Invalid GitHub archive')
  const bytes=data.subarray(offset+512,offset+512+size)
  offset+=512+Math.ceil(size/512)*512
  if(kind==='g'&&!root&&!commit){
   commit=/^52 comment=([0-9a-f]{40})$/m.exec(bytes.toString())?.[1]
   continue
  }
  const name=[str(345,155),str(0,100)].filter(Boolean).join('/')
  root??=name.split('/')[0]+'/'
  check(commit&&name.startsWith(root)&&['0','5'].includes(kind),'Unsupported archive entry. Retry after GitHub API quota resets.')
  if(kind==='5')continue
  check(tree.length<12000,'Repository too large')
  tree.push({path:name.slice(root.length),mode:'100644',size,sha:hash(bytes)})
 }
 check(commit&&tree.length&&offset+1024<=data.length&&data.subarray(offset).every(x=>x===0),'Incomplete GitHub archive')
 return {commit,tree}
}
const validTag=v=>typeof v==='string'&&/^[\w-][\w.+-]{0,119}$/.test(v)
async function tree(repo,tag,folder){
 check(validTag(tag),'Use a simple release tag such as v1.0.0')
 let t
 try{t=await apiTree(repo,tag)}catch(e){
  if(!e.limited)throw e
  t=await archiveTree(repo,tag)
 }
 const files=new Map(),seen=new Set()
 let size=0
 for(const f of t.tree){
  if(!f.path.startsWith(folder)||f.type==='tree')continue
  const p=f.path.slice(folder.length)
  if(/^(\.github\/|\.gitignore$)/.test(p))continue
  check(safe(p)&&/^100(644|755)$/.test(f.mode)&&!seen.has(p.toLowerCase()),'Unsupported path or link: '+p)
  seen.add(p.toLowerCase())
  size+=f.size
  check(f.size<=10000000&&size<=80000000&&files.size<1500,'Release exceeds limits')
  files.set(p,f.sha)
 }
 check(files.has('fxmanifest.lua')||files.has('__resource.lua'),'No resource manifest. Check subfolder.')
 return {commit:t.commit,files}
}
async function latest(u){
 const base='https://github.com/'+u.repo+'/releases/'
 const r=await fetch(base+'latest',{redirect:'manual',signal:AbortSignal.timeout(12000)})
 await r.body?.cancel()
 const location=r.headers.get('location')||''
 const prefix=base+'tag/'
 if(r.status===302&&location.toLowerCase().startsWith(prefix.toLowerCase())){
  const tag=decodeURIComponent(location.slice(prefix.length))
  check(validTag(tag),'Unsupported GitHub release tag')
  return tag
 }
 check(r.status!==404&&!/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/?$/i.test(location),'No public stable release found for '+u.repo)
 return (await api(u.repo,'releases/latest')).tag_name
}
function metadata(dir){
 const read=f=>{
  const p=path.join(dir,f)
  if(!fs.existsSync(p))return ''
  const st=fs.lstatSync(p)
  return st.isFile()&&st.size<=500000?fs.readFileSync(p,'utf8'):''
 }
 const src=read('fxmanifest.lua')||read('__resource.lua')
 let info
 try{info=JSON.parse(read('vimp-resource.json'))}catch{}
 const raw=src.match(/^\s*(?:repository|homepage|url)\s*\(?\s*['"]([^'"]+)['"]/mi)?.[1]
 const url=[raw,info?.repository?.url,info?.repository,info?.homepage].find(x=>typeof x==='string'&&/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\/releases)?\/?$/i.test(x))||''
 const version=src.match(/^\s*version\s*\(?\s*['"]([^'"]+)['"]/mi)?.[1]||(typeof info?.version==='string'?info.version:'')
 return {version,url}
}
async function detectSource(item,dir,root){
 const local=path.relative(root,dir).split(path.sep).join('/')
 const manifest=async(folder,tag)=>{
  for(const file of ['fxmanifest.lua','__resource.lua']){
   const url='https://raw.githubusercontent.com/'+item.repo+'/refs/tags/'+encodeURIComponent(tag)+'/'+(folder+file).split('/').map(encodeURIComponent).join('/')
   try{await get(url,500000);return true}catch(e){if(e.status!==404)throw e}
  }
  return false
 }
 if(!await manifest(item.folder,item.latest)){
  const paths=item.folder?[local+'/','resources/'+local+'/'].includes(item.folder)?['']:[]:[item.name+'/',local+'/','resources/'+local+'/']
  let found=false
  for(const folder of new Set(paths)){
   if(await manifest(folder,item.latest)){item.folder=folder;found=true;break}
  }
  check(found,'Manifest missing. Enter the resource folder inside GitHub under Advanced options.')
 }
 const version=metadata(dir).version.match(/^v?(\d+\.\d+\.\d+(?:-[\w.-]+)?)$/)?.[1]
 if(version&&(!item.tag||item.tag===item.latest&&item.tag.replace(/^v/,'')!==version)){
  const candidates=item.latest.startsWith('v')?['v'+version,version]:[version,'v'+version]
  for(const tag of candidates){
   if(tag===item.latest||await manifest(item.folder,tag)){item.tag=tag;return}
  }
  check(!item.tag,'Installed version '+version+' differs from the latest release. Enter its actual GitHub tag.')
 }
}
const locked=(p,extra)=>protectedFile(p)||extra.some(x=>('/'+p.toLowerCase()+'/').startsWith('/'+x.toLowerCase()+'/'))
const parseExtra=value=>{
 const extra=String(value||'').split(',').map(x=>x.trim().replace(/\\/g,'/').replace(/\/$/,'')).filter(Boolean)
 check(extra.every(safe),'Use relative protected paths')
 return extra
}
function scan(dir){
 const files=new Map()
 function walk(d,prefix){
  for(const f of fs.readdirSync(d,{withFileTypes:true})){
   const p=prefix+f.name,abs=path.join(d,f.name)
   check(safe(p)&&!f.isSymbolicLink()&&(f.isFile()||f.isDirectory()),'Unsupported local file: '+p)
   if(f.isDirectory())walk(abs,p+'/')
   else files.set(p,hash(fs.readFileSync(abs)))
  }
 }
 walk(dir,'')
 return files
}
export function diff(local,old,next,extra){
 const changes={add:[],replace:[],remove:[],keep:[],conflict:[]}
 const names=new Set([...local.keys(),...next.keys()])
 check(new Set([...names].map(p=>p.toLowerCase())).size===names.size,'Filename case conflict')
 for(const p of names){
  const l=local.get(p),o=old.get(p),n=next.get(p)
  if(l===n)continue
  if(locked(p,extra)){changes.keep.push(p);continue}
  if(!l)changes.add.push(p)
  else if(!n)changes[o===l?'remove':'keep'].push(p)
  else changes[l!==o?'conflict':'replace'].push(p)
 }
 return changes
}
function candidates(dir,local,old,next,extra){
 const equivalent=new Map(local)
 for(const [file,digest] of local){
  if(digest===next.get(file)||locked(file,extra)||!/\.(lua|js|mjs|cjs|ts|jsx|tsx|json|css|html?|md|txt|xml|svg|vue|scss|sh|bat|ps1|csv)$/i.test(file))continue
  const data=fs.readFileSync(path.join(dir,file))
  if(data.includes(0)||data.length>10000000)continue
  const text=data.toString('utf8')
  if(text.includes('\ufffd'))continue
  const lf=text.replaceAll('\r\n','\n')
  const variants=[hash(Buffer.from(lf)),hash(Buffer.from(lf.replaceAll('\n','\r\n')))]
  for(const ref of [next.get(file),old.get(file)])if(ref&&variants.includes(ref)){equivalent.set(file,ref);break}
 }
 const changes=diff(equivalent,old,next,extra)
 return ['conflict','replace','add','remove','keep'].flatMap(kind=>changes[kind].map(file=>({file,kind,locked:kind==='keep'})))
}
async function download(u,p,file){
 const bytes=await get('https://raw.githubusercontent.com/'+u.repo+'/'+p.next.commit+'/'+(u.folder+file).split('/').map(encodeURIComponent).join('/'),10000000)
 check(hash(bytes)===p.next.files.get(file),'File verification failed: '+file)
 return bytes
}
function compareFiles(a,b){
 const summary={local:a.length,release:b.length}
 if(a.length+b.length>1200000||a.includes(0)||b.includes(0))return summary
 const [left,right]=[a,b].map(buf=>buf.length?buf.toString().replaceAll('\r\n','\n').split('\n'):[])
 const rows=[]
 let i=0,j=0,chars=0
 function push(op,line,text){rows.push([op,line,text.slice(0,500)]);chars+=text.length}
 while((i<left.length||j<right.length)&&rows.length<300&&chars<60000){
  if(i<left.length&&left[i]===right[j]){i++;j++;continue}
  let del=Number(i<left.length),add=Number(j<right.length)
  outer:for(let d=1;d<=24;d++)for(let x=0;x<=d;x++){
   if(i+x<left.length&&left[i+x]===right[j+d-x]){del=x;add=d-x;break outer}
  }
  while(del--)push('-',i+1,left[i++])
  while(add--)push('+',j+1,right[j++])
 }
 return {...summary,rows,truncated:i<left.length||j<right.length||rows.some(r=>r[2].length===500)}
}
export function updater(c,state,save,offline){
 const plans=new Map()
 const root=path.resolve(c.cwd,'resources')
 let catalog=[],expires=0
 function inventory(){
  if(Date.now()<expires)return catalog
  catalog=[];expires=Date.now()+30000
  function visit(dir){
   for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(!e.isDirectory()||e.isSymbolicLink())continue
    const abs=path.join(dir,e.name)
    if(/^\[.+\]$/.test(e.name)){visit(abs);continue}
    for(const f of ['fxmanifest.lua','__resource.lua']){
     const file=path.join(abs,f)
     if(!fs.existsSync(file)||!fs.lstatSync(file).isFile())continue
     const version=fs.readFileSync(file,'utf8').match(/^\s*version\s*\(?\s*['"]([^'"]+)['"]/mi)?.[1]
     catalog.push({name:e.name,version,state:'Unavailable'})
     break
    }
   }
  }
  try{if(!fs.lstatSync(root).isSymbolicLink())visit(root)}catch{}
  return catalog
 }
 function target(name){
  check(/^[\w-][\w.-]*$/.test(name)&&!['bm_console','jdm_admin'].includes(name.toLowerCase())&&!/[.]$/.test(name),'Invalid resource')
  const hits=[]
  function walk(dir){
   for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(!e.isDirectory()||e.isSymbolicLink())continue
    const abs=path.join(dir,e.name)
    if(e.name===name)hits.push(abs)
    else if(/^\[.+\]$/.test(e.name))walk(abs)
   }
  }
  check(!fs.lstatSync(root).isSymbolicLink(),'Linked root unsupported')
  walk(root)
  check(hits.length===1,'Expected one installed resource with this name')
  return hits[0]
 }
 function plan(a){
  const p=plans.get(a.name)
  check(p&&p.id===a.id&&Date.now()<p.expires&&target(a.name)===p.dir&&state.links.some(u=>u.name===a.name&&u.latest===p.tag),'Preview again. Release or plan changed.')
  return p
 }
 function validate(a){
  const p=plan(a)
  check(Array.isArray(a.selected)&&a.selected.length&&a.selected.every(i=>Number.isInteger(i)&&p.rows[i]&&!p.rows[i].locked)&&new Set(a.selected).size===a.selected.length,'Select only unlocked changes')
  check(JSON.stringify([...scan(p.dir)])===JSON.stringify([...p.local]),'Local files changed. Preview again.')
  return p
 }
 async function poll(){
  for(const u of state.links){
   try{u.latest=await latest(u);u.error=''}catch(e){u.error=e.message}
   u.checked=Date.now();save()
  }
 }
 async function run(a){
  const name=a.name,dir=target(name)
  const u=state.links.find(x=>x.name===name)
  if(a.op==='discover')return metadata(dir)
  if(a.op==='link'){
   const m=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git|\/releases(?:\/latest|\/tag\/[\w.+-]+)?)?\/?$/i.exec(a.url.trim())
   check(m&&!m[1].split('/').some(x=>/^\.{1,2}$/.test(x)),'Use https://github.com/owner/repository')
   check(!u,'Resource already linked')
   const folder=a.folder?.trim().replace(/\/$/,'')||''
   const extra=parseExtra(a.extra)
   check((!folder||safe(folder))&&extra.every(safe),'Invalid relative paths')
   const item={name,repo:m[1],folder:folder?folder+'/':'',extra,tag:a.tag?.trim()||''}
   item.latest=await latest(item)
   check(validTag(item.latest)&&(!item.tag||validTag(item.tag)),'Invalid release tag')
   await detectSource(item,dir,root)
   item.checked=Date.now()
   state.links.push(item);save();return 'Linked '+name+' · '+(item.tag||'Unknown')+' → '+item.latest
  }
  check(u,'Link missing')
  if(a.op==='protect'){
   u.extra=parseExtra(a.extra);plans.delete(name);save();return 'Protected paths saved'
  }
  if(a.op==='compare'){
   const p=plan(a),r=p.rows[a.index]
   check(Number.isInteger(a.index)&&r&&!r.locked&&!locked(r.file,u.extra),'Protected file')
   check(JSON.stringify([...scan(dir)])===JSON.stringify([...p.local]),'Local files changed. Preview again.')
   const data=p.local.has(r.file)?fs.readFileSync(path.join(dir,r.file)):Buffer.alloc(0)
   return compareFiles(data,p.next.files.has(r.file)?await download(u,p,r.file):Buffer.alloc(0))
  }
  if(a.op==='unlink'){state.links.splice(state.links.indexOf(u),1);plans.delete(name);save();return 'Link removed. Backups retained.'}
  if(a.op==='preview'){
   u.latest=await latest(u);u.checked=Date.now();u.error='';save()
   const next=await tree(u.repo,u.latest,u.folder)
   const old=u.files?new Map(u.files):u.tag===u.latest?next.files:u.tag?(await tree(u.repo,u.tag,u.folder)).files:new Map()
   const local=scan(dir),rows=candidates(dir,local,old,next.files,u.extra)
   const id=randomUUID()
   plans.set(name,{id,dir,rows,next,local,tag:u.latest,expires:Date.now()+1800000})
   return {rows,id,name,tag:u.latest,commit:next.commit,baseline:!!(u.files||u.tag)}
  }
  check(offline(),'Stop VI:MP first')
  const backupRoot=path.join(c.cwd,'.vimp-backups')
  fs.mkdirSync(backupRoot,{recursive:true,mode:0o700})
  check(!fs.lstatSync(backupRoot).isSymbolicLink(),'Linked backups unsupported')
  const backup=path.join(backupRoot,randomUUID()),stage=backup+'.stage'
  const current=scan(dir),before=JSON.stringify([...current])
  let meta
  try{
   if(a.op==='rollback'){
    check(u.previous,'No backup')
    const src=path.join(backupRoot,u.previous.id)
    const restored=scan(src)
    fs.cpSync(src,stage,{recursive:true})
    for(const file of restored.keys())if(locked(file,u.extra)&&!current.has(file))fs.unlinkSync(path.join(stage,file))
    for(const file of current.keys())if(locked(file,u.extra)){
     fs.mkdirSync(path.dirname(path.join(stage,file)),{recursive:true})
     fs.copyFileSync(path.join(dir,file),path.join(stage,file))
    }
    meta={tag:u.previous.tag,files:u.previous.files,partial:u.previous.partial||0}
   }else{
    check(a.op==='apply','Unknown operation')
    const p=validate(a)
    fs.cpSync(dir,stage,{recursive:true})
    const selected=a.selected.map(i=>p.rows[i])
    const queue=[]
    for(const {file,kind} of selected){
     check(!locked(file,u.extra),'Protected file')
     if(kind==='remove')fs.unlinkSync(path.join(stage,file))
     else queue.push(file)
    }
    const workers=Array.from({length:4},async()=>{
     while(queue.length){
      const file=queue.pop(),abs=path.join(stage,file)
      const data=await download(u,p,file)
      fs.mkdirSync(path.dirname(abs),{recursive:true})
      fs.writeFileSync(abs,data)
     }
    })
    const failure=(await Promise.allSettled(workers)).find(r=>r.status==='rejected')
    if(failure)throw failure.reason
    const baseline=new Map(p.next.files)
    for(const r of p.rows)if(r.kind==='remove'&&!selected.includes(r))baseline.set(r.file,p.local.get(r.file))
    meta={tag:p.tag,files:[...baseline],partial:p.rows.filter(r=>!r.locked).length-selected.length}
   }
   check(offline()&&target(name)===dir&&JSON.stringify([...scan(dir)])===before,'Server or files changed')
   const previous={id:path.basename(backup),tag:u.tag,files:u.files,partial:u.partial}
   fs.renameSync(dir,backup)
   try{fs.renameSync(stage,dir)}catch(e){fs.renameSync(backup,dir);throw e}
   Object.assign(u,meta,{previous});plans.delete(name);expires=0;save()
   return 'Installed • backup '+previous.id
  }finally{fs.rmSync(stage,{recursive:true,force:true})}
 }
 return {run,poll,validate,inventory}
}
