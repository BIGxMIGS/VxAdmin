import {isIP} from 'node:net'
import fs from 'node:fs'
import {createHash,randomBytes} from 'node:crypto'

export const sessionSeconds=24*60*60
const digest=value=>createHash('sha256').update(value).digest('hex')
const validId=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id)

// Only a digest of the browser's random bearer token is kept on the server.
export function sessionStore(file,config,clock=Date.now){
 const stamp=user=>digest(JSON.stringify([config.origin,user.name,user.role,user.salt,user.hash]))
 const lookup=row=>{
  if(!row||!validId(row.id)||!Number.isSafeInteger(row.issued))return null
  const time=clock(),expires=row.issued+sessionSeconds*1000
  if(time<row.issued||time>=expires)return null
  const user=config.accounts.find(a=>a.name===row.name)
  return user&&row.stamp===stamp(user)?{user,expires}:null
 }
 let records=new Map()
 if(fs.existsSync(file)){
  const rows=JSON.parse(fs.readFileSync(file,'utf8'))
  if(!Array.isArray(rows))throw Error('Invalid session store. Move private/sessions.json aside to revoke all sessions.')
  for(const row of rows)if(lookup(row))records.set(row.id,row)
 }
 function commit(next){
  const temp=file+'.'+randomBytes(12).toString('hex')+'.tmp'
  fs.writeFileSync(temp,JSON.stringify([...next.values()]),{mode:0o600,flag:'wx',flush:true})
  fs.renameSync(temp,file)
  records=next
 }
 function live(){return new Map([...records].filter(([,row])=>lookup(row)))}
 return {
  issue(user,previous){
   const raw=randomBytes(32).toString('hex'),id=digest(raw)
   const next=live()
   if(validId(previous))next.delete(digest(previous))
   const own=[...next.values()].filter(row=>row.name===user.name)
   while(own.length>=32)next.delete(own.shift().id)
   next.set(id,{id,name:user.name,stamp:stamp(user),issued:clock()})
   commit(next)
   return raw
  },
  get(raw){return validId(raw)?lookup(records.get(digest(raw))):null},
  revoke(raw){
   if(!validId(raw))return
   const next=live()
   next.delete(digest(raw))
   commit(next)
  },
  prune(){const next=live();if(next.size!==records.size)commit(next)}
 }
}

// Match only VI:MP's periodic summary, leaving separate warnings and user messages intact.
const stats=/^\s*(?:\[?\d{2}:\d{2}:\d{2}\]?\s+){0,2}\d+\s+player\(s\)\s+\[.{0,900}?\],\s+\d+\s+entities\s*\|\s*in\s+[\d.]+\s+pkt\/s\s*\|\s*out\s+[\d.]+\s+pkt\/s,\s+[\d.]+\s+[KMG]?B\/s\s*\|\s*loop:\s*longest pass\s+[\d.]+\s+ms,\s*tick up to\s+[\d.]+\s+ms late,\s*up to\s+\d+\s+datagram\(s\) a pass\s*$/i
export function hidden(line,c){
 return c.console?.hidePeriodicStats!==false && stats.test(line)
}
export function accessPolicy(c){
 const list=c.allowedIPs===undefined?[]:c.allowedIPs
 if(!Array.isArray(list)||!list.every(s=>typeof s==='string'&&isIP(s)))throw Error('allowedIPs must contain exact IP addresses')
 const allowed=new Set(list)
 return ip=>!allowed.size||allowed.has(ip)||allowed.has(ip.replace(/^::ffff:/,''))
}

// Reserve a slot before password verification so simultaneous requests count.
// Only the most recent five minutes of admitted attempts need to be retained.
export function loginPolicy(clock=Date.now){
 let records=[],active=0
 return function admit(ip,name){
  const t=clock()
  records=records.filter(r=>r.at>t-300000)
  const perIP=records.filter(r=>r.ip===ip)
  const perAccount=records.filter(r=>r.name===name)
  const recent=records.filter(r=>r.at>t-60000)
  const wait=Math.max(
   active>=3?2000:0,
   perIP.length>=5?perIP[0].at+300000-t:0,
   perAccount.length>=10?perAccount[0].at+300000-t:0,
   recent.length>=40?recent[0].at+60000-t:0
  )
  if(wait)return {retry:Math.ceil(wait/1000)}
  const entry={ip,name,at:t}
  records.push(entry)
  active++
  return {finish(ok){
   active--
   if(ok)records=records.filter(r=>r!==entry)
  }}
 }
}

// VI:MP stdout can include script labels, lifecycle messages and Lua file locations.
// Keep the resource and severity distinct so a failure never loses its origin.
export function identifyScript(line,known){
 const s=line.replace(/^\s*(?:\[\d\d:\d\d:\d\d\]\s*)?/,'')
 const tagged=/^\[\s*(?:(?:script|resource)\s*:\s*)?([\w.-]{1,96})\s*\]/i.exec(s)
 if(tagged&&!/^(?:warn(?:ing)?|debug|info|error|fatal|server|hidden|chat|trace|system)$/i.test(tagged[1]))return tagged[1].toLowerCase()
 if(tagged&&known.has(tagged[1].toLowerCase()))return tagged[1].toLowerCase()
 const lifecycle=/^(?:(?:failed to |could not )?(?:start(?:ed|ing)?|stop(?:ped|ping)?|restart(?:ed|ing)?|ensur(?:e|ed|ing)|load(?:ed|ing)?)\s+(?:resource\s+)?|resource\s+)['"]?([\w-][\w.-]{0,95})(?=['":\s(]|$)/i.exec(s)
 if(lifecycle&&!/^starting VI:MP\b/i.test(s))return lifecycle[1].toLowerCase()
 const lua=/^(?:(?:script|lua)\s+error:\s*|\[string\s+["'])?@([\w.-]{1,96})[/\\]/i.exec(s)
 if(lua)return lua[1].toLowerCase()
 const plain=/^([\w.-]{1,96})(?:\s*:\s|\s+•\s)/.exec(s)
 return plain&&known.has(plain[1].toLowerCase())?plain[1].toLowerCase():null
}

// Pick bright colours on a dark background. Compare candidates against the colours
// already used, so similar resource names don't all land on neighbouring hues.
export function scriptPalette(names=[]){
 const colours=new Map(),points=[]
 function assign(name){
  if(colours.has(name))return colours.get(name)
  let seed=2166136261
  for(const ch of name)seed=Math.imul(seed^ch.charCodeAt(0),16777619)
  const next=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  let best,score=-1
  for(let i=0;i<36;i++){
   const hue=next()*6,sat=0.64+next()*0.34,light=0.67+next()*0.15
   const a=sat*(1-light)
   const rgb=[0,8,4].map(n=>{
    const k=(n+hue*2)%12
    return Math.round(255*(light-a*Math.max(-1,Math.min(k-3,9-k,1))))
   })
   const [r,g,b]=rgb
   if(g<138&&r<165)continue
   let distance=Infinity
   for(const [x,y,z] of points)distance=Math.min(distance,2*(r-x)**2+3*(g-y)**2+(b-z)**2)
   if(distance>score){best=rgb;score=distance}
   if(distance===Infinity)break
  }
  best??=[140,211,255]
  const colour='#'+best.map(v=>v.toString(16).padStart(2,'0')).join('')
  if(colours.size<1024){colours.set(name,colour);points.push(best)}
  return colour
 }
 for(const name of [...new Set(names.map(s=>s.toLowerCase()))].sort())assign(name)
 return line=>{
  const source=identifyScript(line,colours)
  return source?{source,colour:assign(source)}:{}
 }
}
