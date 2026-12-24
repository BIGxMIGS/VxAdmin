'use strict'
const $=s=>document.querySelector(s),game=typeof GetParentResourceName==='function'
document.body.className=game?'game':'web'
const paths={
 Staff:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
 'Server.cfg':'M5 3h10l4 4v14H5z M14 3v6h5 M8 13h8 M8 17h6',
 Monitor:'M2 4h20v13H2z M8 21h8 M12 17v4 M5 11h3l2-4 4 7 2-3h3',
 Updates:'M20 8a9 9 0 1 0 1 7 M20 3v6h-6 M12 7v6l3 2',
 Settings:'M3 6h4m4 0h10M3 18h10m4 0h4 M7 3h4v6H7z M13 15h4v6h-4z',
 Overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Players:'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 4a4 4 0 0 1 0 7 M18 14q4 1 4 7',
 Resources:'M12 2 2 7l10 5 10-5z M2 7v10l10 5 10-5V7 M12 12v10',
 Schedule:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
 Releases:'M12 3v12 M7 10l5 5 5-5 M3 15v5h18v-5',
 Bans:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M5 5l14 14',
 Activity:'M2 12h5l3-9 4 18 3-9h5',
 Console:'M4 5l7 7-7 7 M12 19h8'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const button=(op,title,cls='',key='')=>'<button type="button" class="'+cls+'" data-op="'+op+'" data-key="'+esc(key)+'">'+esc(title)+'</button>'
const card=(title,body,tools='')=>'<section class="card"><div class="bar"><h2>'+esc(title)+'</h2>'+tools+'</div>'+body+'</section>'
const item=(title,sub,tools='')=>'<div class="item"><div><b>'+esc(title)+'</b><p>'+esc(sub)+'</p></div><div class="row">'+tools+'</div></div>'
const empty=s=>'<div class="empty">'+esc(s)+'</div>'
const field=(label,key,placeholder='',value='',req=true)=>'<label>'+esc(label)+'<input name="'+key+'" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'" '+(req?'required':'')+'></label>'
const area=(label,key,value='')=>'<label>'+esc(label)+'<textarea name="'+key+'">'+esc(value)+'</textarea></label>'
let state,page='Overview',cursor=0,lines=[],query='',active=!game,polling=false,toastTimer,noticeTimer,reqId=0,submit,epoch=0
const pending=new Map(),can=p=>state.rights.includes(p)
let compact=false,switchKey='Tab',openKey='F11'
let bindings={},followPitch=true,cfgDraft=null
const bindNames={panel:'Open menu',switch:'Switch views',noclip:'Toggle noclip',reviveSelf:'Revive myself',revivePlayer:'Open revive by ID',forward:'Forward',back:'Backward',left:'Left',right:'Right',rise:'Up',descend:'Down',fast:'Fast movement'}
const bindKeys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',...Array.from({length:12},(_,i)=>'F'+(i+1)),'TAB','SHIFT','CTRL','ALT','SPACE','INSERT','HOME','END','UP','DOWN','LEFT','RIGHT']
function useKeys(keys){
 bindings=keys
 switchKey=keys.switch??'TAB';openKey=keys.panel??'F11'
 $('#flightTip').textContent='NOCLIP   ·   '+[keys.forward,keys.left,keys.back,keys.right].join(' ')+' move   /   '+keys.rise+' ↑   '+keys.descend+' ↓   '+keys.fast+' fast'
}
// Embedded game browsers may not draw native popup windows. Keep the original
// controls for form submission and render the choices inside the game surface.
const picker=$('#picker')
$('#pickBack').onclick=()=>picker.close()
function gamePickers(root){
 if(!game)return
 for(const field of root.querySelectorAll('select')){
  const trigger=document.createElement('button')
  trigger.type='button'
  trigger.className='pickButton'
  trigger.dataset.field=field.name||field.id
  trigger.setAttribute('aria-haspopup','dialog')
  const title=bindNames[field.name]||field.getAttribute('aria-label')||({minutes:'Delay',kind:'Event type'})[field.name||field.id]||'Choose an option'
  function sync(){
   trigger.textContent=field.selectedOptions[0]?.text||title
   trigger.setAttribute('aria-label',title+' · '+trigger.textContent)
  }
  field.hidden=true
  field.after(trigger)
  field.addEventListener('change',sync)
  sync()
  trigger.onclick=()=>{
   const grid=$('#choices')
   grid.replaceChildren()
   grid.classList.toggle('keyGrid',!!bindNames[field.name])
   $('#pickTitle').textContent=title
   for(const option of field.options){
    const choice=document.createElement('button')
    choice.type='button'
    choice.textContent=option.text
    choice.disabled=option.disabled
    choice.setAttribute('aria-pressed',String(option.selected))
    choice.onclick=()=>{
     picker.close()
     field.value=option.value
     field.dispatchEvent(new Event('input',{bubbles:true}))
     field.dispatchEvent(new Event('change',{bubbles:true}))
    }
    grid.append(choice)
   }
   picker.showModal()
   grid.querySelector('[aria-pressed=true]')?.focus()
  }
 }
}
function showKeys(){
 if(!game||!active)return
 const fields=$('#keyFields')
 fields.replaceChildren()
 for(const [name,label] of Object.entries(bindNames)){
  const movement=['forward','back','left','right','rise','descend','fast'].includes(name)
  if(movement&&!state.tools?.noclip)continue
  if(['noclip','reviveSelf','revivePlayer'].includes(name)&&!state.tools?.[name])continue
  if(name==='panel'||name==='forward'){
   const section=document.createElement('small')
   section.textContent=movement?'NOCLIP MOVEMENT':'MENU & ACTIONS'
   fields.append(section)
  }
  const row=document.createElement('label'),input=document.createElement('select')
  input.name=name;row.textContent=label
  if(!movement)input.add(new Option('Unbound',''))
  for(const key of bindKeys)input.add(new Option(key,key))
  input.value=bindings[name]||''
  row.append(input);fields.append(row)
 }
 $('#keyError').textContent=''
 if(state.tools?.noclip){
  fields.insertAdjacentHTML('beforeend','<label class="pitchSetting">Follow camera pitch · forward / back<input id="followPitch" type="checkbox"></label>')
  $('#followPitch').checked=followPitch
 }
 gamePickers(fields)
 $('#keysDialog').showModal()
}
async function saveKeys(reset){
 const keys={...bindings,...Object.fromEntries(new FormData($('#keysForm')))}
 const used=new Map()
 if(!reset)for(const [name,key] of Object.entries(keys)){
  if(!key)continue
  if(used.has(key)){$('#keyError').textContent=key+' is assigned to both '+used.get(key)+' and '+bindNames[name]+'.';return}
  used.set(key,bindNames[name])
 }
 try{
  const saved=await (await nui('bindings',{reset,keys,followPitch:$('#followPitch')?.checked})).json()
  if(saved.error)throw Error(saved.error)
  followPitch=saved.followPitch??(reset?true:$('#followPitch')?.checked??followPitch)
  useKeys(saved.keys);quick();$('#keysDialog').close()
  toast(reset?'Default controls restored':'Keybinds saved')
 }catch(e){$('#keyError').textContent=e.message}
}
$('#miniKeys').onclick=showKeys
$('#fullKeys').onclick=showKeys
$('#cancelKeys').onclick=()=>$('#keysDialog').close()
$('#keysForm').onchange=()=>$('#keyError').textContent=''
$('#defaultKeys').onclick=()=>saveKeys(true)
$('#keysForm').onsubmit=e=>{e.preventDefault();saveKeys(false)}
function playerById(){
 return state?.players.find(p=>String(p.id)===$('#target').value.trim()&&String(p.id)!==state.selfId)
}
function targetChanged(){
 const p=playerById()
 $('#targetName').textContent=p?p.name:$('#target').value?'No other player with that ID':''
 $('#byid button').disabled=!p
}
function quick(){
 $('#app').hidden=compact
 $('#mini').hidden=!compact
 $('#collapse').hidden=!game
 $('#fullKeys').hidden=!game
 if(!compact)return
 const tools=state.tools||{}
 $('#identity').textContent=state.who.replace(/^ACE /,'')+'   ·   '+state.players.length+' online'
 $('#flight').hidden=!tools.noclip
 $('#mode').textContent=(bindings.noclip?bindings.noclip+' · ':'')+(state.flying?'ON':'OFF')
 $('#restore kbd').hidden=!bindings.reviveSelf
 $('#restore kbd').textContent=bindings.reviveSelf||''
 $('#restore').hidden=!tools.reviveSelf
 $('#byid').hidden=!tools.revivePlayer
 $('#quickAnnounce').hidden=!can('announce')
 $('#quickConsole').hidden=!can('logs')
 const shortcuts={heal:'Heal self',back:'Teleport back',repair:'Repair vehicle',flip:'Flip vehicle'}
 setMarkup($('#staffShortcuts'),Object.entries(shortcuts).filter(([k])=>tools[k]).map(([k,label])=>button('utility',label,'',k)).join(''))
 $('#expand kbd').textContent=switchKey||'→'
 targetChanged()
}
$('#target').oninput=targetChanged
$('#expand').onclick=()=>{compact=false;quick();show()}
function miniItems(){
 return [...document.querySelectorAll('#mini .quick button,#mini .quick input'),$('#expand'),$('#miniKeys'),$('#dismiss')].filter(el=>!el.disabled&&el.getClientRects().length)
}
function focusMini(){miniItems()[0]?.focus()}
$('#collapse').onclick=()=>{compact=true;quick();focusMini()}
$('#dismiss').onclick=()=>$('#exit').click()
$('#quickAnnounce').onclick=()=>$('#announce').click()
function expandTo(dest){compact=false;page=dest;quick();show();poll()}
$('#quickPlayers').onclick=()=>expandTo('Players')
$('#quickConsole').onclick=()=>expandTo('Console')
async function tool(request){
 try{
  const msg=await api(request)
  if(['noclip','repair','heal','flip','back'].includes(request.op))$('#exit').click()
  else toast(msg)
 }catch(err){toast(err.message)}
}
$('#flight').onclick=()=>tool({op:'noclip'})
$('#restore').onclick=()=>tool({op:'reviveSelf'})
$('#byid').onsubmit=e=>{
 e.preventDefault()
 const p=playerById()
 if(p)modal('Revive #'+p.id+' · '+p.name,'<p>Send a revive to this player?</p>','Revive',()=>({op:'revivePlayer',target:String(p.id),ref:p.ref}))
}
document.addEventListener('keydown',e=>{
 if(!game||!active||e.isComposing)return
 if(picker.open){
  if(['Backspace','Escape'].includes(e.key)){
   e.preventDefault();e.stopImmediatePropagation();picker.close()
  }else if(e.key.startsWith('Arrow')){
   e.preventDefault()
   const grid=$('#choices'),items=[...grid.children]
   const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length
   const step=({ArrowUp:-columns,ArrowDown:columns,ArrowLeft:-1,ArrowRight:1})[e.key]
   items[(items.indexOf(e.target)+step+items.length)%items.length]?.focus()
  }else if(e.repeat&&e.key==='Enter')e.preventDefault()
  return
 }
 const dialog=$('dialog[open]'),editing=e.target.matches('input,textarea,[contenteditable=true]')
 if(e.key==='Backspace'&&(!editing||e.target.id==='target'&&!e.target.value)){
  e.preventDefault()
  if(e.repeat)return
  if(dialog)dialog.close()
  else if(!compact)$('#collapse').click()
  else $('#exit').click()
  return
 }
 if(dialog){
  if(e.key==='Tab'&&e.target.tagName!=='TEXTAREA')return
  if(!editing&&e.target.tagName!=='SELECT'&&e.key.startsWith('Arrow')){
   const options=[...dialog.querySelectorAll('button:not(:disabled),input,select,textarea')].filter(el=>!el.hidden)
   const dir=['ArrowDown','ArrowRight'].includes(e.key)?1:-1
   e.preventDefault();options[(options.indexOf(e.target)+dir+options.length)%options.length]?.focus()
  }
  return
 }
 if(compact&&e.key.startsWith('Arrow')){
  if(editing&&['ArrowLeft','ArrowRight'].includes(e.key))return
  const items=miniItems(),dir=['ArrowDown','ArrowRight'].includes(e.key)?1:-1
  e.preventDefault();items[(items.indexOf(e.target)+dir+items.length)%items.length]?.focus()
  return
 }
 if(compact&&e.key==='Enter'){
  if(e.repeat){e.preventDefault();return}
  if(!editing){e.preventDefault();(miniItems().includes(e.target)?e.target:miniItems()[0])?.click()}
  return
 }
 if(e.repeat)return
 const actual=({Control:'CTRL',' ':'SPACE',ArrowUp:'UP',ArrowDown:'DOWN',ArrowLeft:'LEFT',ArrowRight:'RIGHT'})[e.key]||e.key.toUpperCase()
 const matches=k=>k&&String(k).toUpperCase()===actual
 if(editing&&e.key.length===1)return
 if(matches(openKey)){e.preventDefault();$('#exit').click();return}
 if(matches(switchKey)){
  if(!compact&&e.target.matches('input,textarea,select'))return
  e.preventDefault()
  $(compact?'#expand':'#collapse').click()
 }
})
function toast(s){
 clearTimeout(toastTimer);$('#toast').hidden=false;$('#toast').textContent=s
 toastTimer=setTimeout(()=>$('#toast').hidden=true,4500)
}
function reset(){
 cfgDraft=null
 picker.close()
 frozen=null
 $('#keysDialog').close()
 $('#mini').hidden=true;$('#target').value='';compact=false
 epoch++;state=null;active=false;cursor=0;lines=[];page='Overview';query=''
 $('#app').hidden=true;$('#content').replaceChildren();$('dialog').close();$('#modal').replaceChildren()
 $('#login').hidden=game
}
const nui=(path,data)=>fetch('https://'+GetParentResourceName()+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
if(game)window.addEventListener('message',e=>{
 const a=e.data
 if(a.kind==='open')followPitch=a.followPitch!==false
 if(a.kind==='open'){useKeys(a.keys||{});compact=a.mini!==false;active=true;render(JSON.parse(a.payload).data,true);if(a.focusPlayer&&!$('#byid').hidden)$('#target').focus();else if(compact)focusMini()}
 if(a.kind==='flight'){if(a.keys)useKeys(a.keys);$('#flightTip').hidden=!a.on;if(state)state.flying=a.on}
 if(a.kind==='close')reset()
 if(a.kind==='reply')pending.get(a.id)?.(JSON.parse(a.payload))
 if(a.kind==='notice'){
  if(a.sound==='announce'||a.sound==='restart')playAlert(a.sound,a.volume)
  clearTimeout(noticeTimer);$('#notice').hidden=false;$('#notice b').textContent=a.title;$('#notice div').textContent=a.text
  noticeTimer=setTimeout(()=>$('#notice').hidden=true,9000)
 }
})
const staffWrites=new Set(['webCreate','webRole','webRemove','groupSave','groupDelete','memberAssign','memberRemove'])
async function saveStaff(request){
 const saveId=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 const body=JSON.stringify({...request,saveId,instance:state.instance})
 const started=Date.now(),session=epoch
 for(let attempt=0;attempt<2;attempt++){
  if(attempt){
   await new Promise(resolve=>setTimeout(resolve,450))
   if(!active||session!==epoch||Date.now()-started>20000)break
  }
  let response
  try{
   response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(15000)})
   if(response.status===401)reset()
   return await response.json()
  }catch(err){
   if(response&&!response.ok)throw Error('Staff save rejected (HTTP '+response.status+'). Check your session and panel address.')
  }
 }
 throw Error('Could not confirm this save. Reconnect using the address in VxConsole, then check Staff before trying again. If a login exists without a password, revoke it and grant access again.')
}
async function api(request){
 let result
 if(game){
  result=await new Promise((resolve,reject)=>{
   const id=++reqId
   const timer=setTimeout(()=>{pending.delete(id);reject(Error('Staff request timed out'))},7500)
   pending.set(id,r=>{clearTimeout(timer);pending.delete(id);resolve(r)})
   nui('api',{id,request}).catch(reject)
  })
 }else if(staffWrites.has(request.op)){
  result=await saveStaff(request)
 }else{
  const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),signal:request.op==='state'?AbortSignal.timeout(10000):undefined})
  if(r.status===401)reset()
  result=await r.json()
 }
 if(result.error)throw Error(result.error)
 return result.data
}
async function poll(){
 if(!active||polling)return
 polling=true
 const id=epoch
 try{
  const requested=page
  const s=await api({op:'state',page,cursor,instance:state?.instance})
  if(active&&epoch===id&&page===requested&&(!state||!$('dialog[open]')&&performance.now()>=typingUntil))render(s,!state)
 }catch(e){
  if(game&&/access denied|permission denied/i.test(e.message))return $('#exit').click()
  if(active){$('#phase').textContent='Reconnecting…';$('#phase').className='';if(!state)toast(e.message)}
 }finally{polling=false}
}
let typingUntil=0,searchTimer,nextPoll=0
document.addEventListener('input',()=>{typingUntil=performance.now()+500})
setInterval(()=>{
 if(!active||document.hidden||$('dialog[open]')||performance.now()<typingUntil||Date.now()<nextPoll)return
 nextPoll=Date.now()+(state?.countdown?1000:page==='Overview'?2500:page==='Resources'?10000:5000)
 poll()
},500)
if(!game)poll()
$('#auth').onsubmit=async e=>{
 e.preventDefault();$('#error').textContent=''
 try{
  await api({op:'login',...Object.fromEntries(new FormData(e.target))})
  e.target.reset();active=true;await poll()
 }catch(err){$('#error').textContent=err.message}
}
$('#exit').onclick=async()=>{
 try{if(game)await nui('close',{});else await api({op:'logout'});reset()}
 catch{if(active)toast('Could not sign out. Reconnect and try again.')}
}
document.addEventListener('keydown',e=>{if(game&&active&&e.key==='Escape'&&!$('dialog[open]'))$('#exit').click()})
function duration(n){return Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m '+n%60+'s'}
function render(s,first){
 const restarted=!game&&state&&s.instance!==state.instance
 const switched=!game&&state&&s.who!==state.who
 if(restarted||switched){
  cursor=0;lines=[];frozen=null
  if($('#feed')){delete $('#feed').dataset.last;$('#feed').replaceChildren()}
  if(switched){cfgDraft=null;$('dialog').close()}
 }
 const changed=first||switched||JSON.stringify(state?.rights)!==JSON.stringify(s.rights)
 for(const k of ['players','resources','bans','rights','times','logs','links','audit','broadcasts','events','samples'])if(!Array.isArray(s[k]))s[k]=[]
 state=s
 $('#login').hidden=true;$('#app').hidden=false
 if(!game&&s.sessionExpires){
  $('#expiry').hidden=false
  if($('#expiry').dataset.expiry!==String(s.sessionExpires)){
   $('#expiry').dataset.expiry=s.sessionExpires
   $('#expiry').textContent='Signed in until '+new Date(s.sessionExpires).toLocaleString(undefined,{weekday:'short',hour:'2-digit',minute:'2-digit'})
  }
 }
 if(changed){
  if(!first)page='Overview'
  $('#who').textContent=s.who;$('#exit').textContent=game?'Close panel':'Sign out'
  const pages={Overview:'view',Console:'logs',Monitor:'view',Players:'view',Staff:'staff',Resources:'resources','Server.cfg':'updates',Bans:'ban',Schedule:'schedule',Activity:'audit',Settings:'updates',Updates:can('updates')?'none':'view'}
  $('nav').innerHTML=Object.entries(pages).filter(([,r])=>can(r)).map(([k])=>'<button data-page="'+k+'">'+icon(k)+k+'</button>').join('')
  $('#announce').hidden=!can('announce')
 }
 if($('#phase').textContent!==s.phase)$('#phase').textContent=s.phase
 $('#phase').classList.toggle('online',s.live)
 $('#countdown').hidden=!s.countdown
 if(s.countdown)$('#countdown').innerHTML='<b>Restart in '+duration(Math.max(0,Math.ceil((s.countdown-s.clock)/1000)))+'</b>'+(can('restart')?button('cancelCountdown','Cancel restart'):'')
 const stats=[['Players',s.live?s.players.length+' / '+s.max:'—','Players'],['Uptime',s.uptime?duration(s.uptime):'—','Schedule']]
 if(can('resources'))stats.push(['Running resources',s.live?s.resources.filter(r=>r.state==='started').length:'—','Resources'])
 if(s.host)stats.push(['Host memory',Math.round((1-s.host.free/s.host.total)*100)+'% used','Activity'])
 const statBox=$('#stats')
 if(statBox.childElementCount!==stats.length||changed)statBox.innerHTML=stats.map(([k,v,i])=>'<article>'+icon(i)+'<small>'+k.toUpperCase()+'</small><b>'+esc(v)+'</b></article>').join('')
 else stats.forEach(([,v],i)=>{const el=statBox.children[i].querySelector('b');if(el.textContent!==String(v))el.textContent=v})
 if(s.logs.length){lines=lines.concat(s.logs).slice(-800);cursor=lines.at(-1).id}
 if(game){quick();if(compact)return}
 if(changed)show()
 else update()
}
let frozen=null
function versionRows(s,detail=false){
 if(!s.versions)return empty('Waiting for version information')
 return ['server','panel'].map(k=>{
  const v=s.versions[k],name=k==='server'?'VI:MP server':'VxConsole'
  if(!v)return ''
  const actionable=['missing','update','unknown','pending'].includes(v.kind)
  const dest=v.kind==='missing'?'paths':k
  const click=!detail&&actionable
  const tag=click?'button':'div'
  return '<'+tag+' class="versionRow '+esc(v.kind)+'"'+(click?' data-op="versionDetail" data-key="'+dest+'"':'')+'><span><b>'+name+'</b><em>'+esc(v.version?'v'+v.version:'—')+'</em></span><span class="versionStatus">'+esc(v.label)+(v.latest?' · '+esc(v.latest):'')+(click?'  →':'')+'</span></'+tag+'>'
 }).join('')
}
function versionCard(s){
 const checked=s.versions?.updatedAt
 return card('Versions',versionRows(s)+'<div class="checked">'+(checked?'Checked '+new Date(checked).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+' · every 6h':'Checking releases…')+'</div>',button('versionDetail','View','', 'versions'))
}
function activityEntry(time,label,message,kind){
 const date=new Date(time)
 const stamp=(kind==='staff'?date.toLocaleDateString('en-GB',{day:'2-digit',month:'short'})+' ':'')+date.toLocaleTimeString('en-GB')
 return '<div class="activityRow '+esc(kind)+'" tabindex="0" title="'+esc(date.toLocaleString()+' · '+label+' · '+message)+'"><time>'+esc(stamp)+'</time><b>'+esc(label)+'</b><span>'+esc(message)+'</span></div>'
}
function activityRows(s,n=5,filter=''){
 const rows=s.events.filter(e=>(!filter||filter===e.kind)&&(page!=='Monitor'||[e.label,e.message].join(' ').toLowerCase().includes(query))).slice(0,n)
 return rows.map(e=>activityEntry(e.time,e.label,e.message,e.kind)).join('')||empty('No matching activity yet.')
}
function graph(s,key,title,unit=''){
 const data=s.samples.filter(i=>i[key]!=null)
 if(!data.length)return ''
 const max=Math.max(1,...data.map(i=>i[key])),last=data.at(-1)
 const points=data.map((d,i)=>[Math.round((i+120-data.length)*320/119),Math.round(73-d[key]*62/max)])
 const path=points.map(([x,y])=>x+','+y).join(' ')
 return '<section class="chart"><small>'+title+'</small><div><b>'+last[key]+unit+'</b> <span>Peak '+max+unit+'</span></div><svg viewBox="0 0 326 80" preserveAspectRatio="none" aria-label="'+title+' trend"><path d="M0 12H320M0 42H320M0 73H320" stroke="#263442" stroke-dasharray="3 5"/><polyline points="'+path+'" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="320" cy="'+points.at(-1)[1]+'" r="3" fill="currentColor"/></svg></section>'
}
function diagnostics(m){
 const labels={root:'Server folder',exe:'vimp-server.exe',data:'Data folder',cfg:'server.cfg',resources:'Resources folder',target:'VxConsole',metadata:'installed.json'}
 const entries=Object.entries(m.errors||{})
 return entries.length?entries.map(([k,v])=>'<p class="bad">'+esc(labels[k]||k)+' · '+esc(v)+'</p>').join(''):'<p class="good">Server and bridge files detected</p>'
}
function jumpToVersions(key){
 page=can('updates')?'Settings':'Updates'
 show()
 const target=(key==='paths'?$('#paths'):key==='server'||key==='panel'?$(key==='server'?'[data-op=serverUpdate]':'[data-op=selfUpdate]')?.closest('.item'):null)||$('#versions')||$('#readOnly')
 if(target){
  target.scrollIntoView({block:'nearest'})
  target.classList.add('focusedPanel')
  setTimeout(()=>target.classList.remove('focusedPanel'),2200)
 }
}
function logTools(){
 return '<div class="logTools"><input type="search" id="logQuery" aria-label="Search log" placeholder="Search console"><select id="sourceFilter" aria-label="Filter by script"></select><select id="severity" aria-label="Filter by severity"><option value="">All levels</option><option value="warn">Warnings</option><option value="error">Errors</option></select></div>'
}

function visibleLogs(){
 const source=$('#sourceFilter')?.value
 const level=$('#severity')?.value,q=$('#logQuery')?.value.toLowerCase()
 return (frozen||lines).filter(l=>(!source||l.source===source)&&(!level||l.level===level)&&(!q||l.text.toLowerCase().includes(q)))
}
function refreshFeed(feed){
 const filter=$('#sourceFilter'),selected=filter.value
 const names=[...new Set((frozen||lines).map(l=>l.source).filter(Boolean).concat(selected||[]))].sort()
 const list=names.join('|')
 if(filter.dataset.list!==list){
  filter.replaceChildren(new Option('All scripts',''),...names.map(name=>new Option(name,name)))
  filter.value=selected
  if(game)filter.nextElementSibling.textContent=filter.selectedOptions[0]?.text||'All scripts'
  filter.dataset.list=list
 }
 const follow=!feed.dataset.last||feed.scrollHeight-feed.scrollTop-feed.clientHeight<60
 const rows=document.createDocumentFragment(),visible=visibleLogs()
 const append=feed.dataset.last&&visible.length&&feed.firstElementChild?.dataset.logId&&visible.some(l=>String(l.id)===feed.lastElementChild.dataset.logId)
 if(append)while(feed.firstElementChild&&Number(feed.firstElementChild.dataset.logId)<visible[0].id)feed.firstElementChild.remove()
 for(const l of visible){
  if(append&&l.id<=Number(feed.dataset.last))continue
  const row=document.createElement('div'),time=document.createElement('time')
  const stamp=/^\s*\[(\d{2}:\d{2}:\d{2})\]\s*/.exec(l.text)
  row.dataset.logId=l.id
  time.textContent=stamp?stamp[1]:new Date(l.time).toLocaleTimeString('en-GB')
  row.append(time)
  if(l.source)row.title=l.source
  if(l.colour)row.style.color=l.colour
  if(l.level){
   const flag=document.createElement('b')
   flag.className=l.level==='warn'?'warn':'bad'
   flag.textContent=l.level==='warn'?'WARN':'ERROR'
   row.append(flag)
  }
  row.append(document.createTextNode(stamp?l.text.slice(stamp[0].length):l.text))
  rows.append(row)
 }
 if(append)feed.append(rows)
 else if(rows.childElementCount)feed.replaceChildren(rows)
 else feed.innerHTML=empty(lines.length?'No log entries match these filters.':'Console output will appear when VI:MP starts.')
 feed.dataset.last=cursor
 if(follow)feed.scrollTop=feed.scrollHeight
}
function show(){
 query='';frozen=null
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page))
 $('#title').textContent=page
 if(page==='Server.cfg'){showConfig();return}
 let html=''
 if(page==='Overview'||page==='Console'){
  const consoleBox=card('Live console',logTools()+'<div id="feed"></div>'+(can('console')?'<form id="cmd"><b>›</b><input aria-label="VI:MP command" placeholder="players, resources, refresh, ensure name…" autocomplete="off" required maxlength="512"><button>Send</button></form>':''),'<div class="row">'+button('pause','Pause')+button('copy','Copy log')+'</div>')
  html='<div class="grid"><div class="column">'+(can('logs')?consoleBox:card('Connected players','<div id="list"></div>'))+card('Recent activity','<div id="recent"></div>',button('monitor','View history'))+'</div><div id="side" class="stack"></div></div>'
  if(page==='Console')html='<div class="consolePage">'+consoleBox+'</div>'
 }else if(page==='Staff'){
  const address=location.protocol==='https:'?item(location.origin+'/','Share this link with your staff.',button('staffUrl','Copy staff URL')):'<p class="pad">Local access only. To invite remote staff, run setup and choose option 2.</p>'
  html=card('Web logins',address+'<div id="webUsers"></div>',button('webCreate','Grant access','primary'))+
   card('In-game staff groups','<p class="pad">Groups control the F11 menu. Assign one group per license. A group replaces VxConsole ACE grants while assigned. Removing membership restores ACE permissions.</p><div id="groups"></div>',button('groupEdit','+ Group','primary'))+
   card('Members','<div id="members"></div>',button('memberEdit','Assign player','primary'))
 }else if(page==='Monitor'){
  html='<div class="column">'+card('Server history','<div id="charts"></div><p class="pad" id="sampleNote"></p>')+card('Event history','<div id="events"></div>','<div class="row"><input id="search" type="search" placeholder="Search events"><select id="kind"><option value="">All events</option><option value="player">Players</option>'+(can('resources')?'<option value="resource">Resources</option>':'')+'<option value="bridge">Bridge</option></select></div>')+'</div>'
 }else if(page==='Updates'){
  html=card('Software updates','<div id="readOnly"></div><p class="pad">Updates and folder repairs require the owner account in the web panel. Open Settings there to review and install.</p>')
 }else if(page==='Settings'){
  const m=state.maintenance
  const hints=m.locked?'Your JDM launcher pins these folders. Changing them also requires moving the JDM installation.':'Stop VI:MP before saving. Select an existing paired installation of this build. The resources folder must belong to the data directory.'
  const channels='<div class="pad"><label>VI:MP release channel<select id="serverChannel"><option value="stable">Stable</option><option value="beta">Beta</option></select></label><p>Beta includes preview builds. Switching checks for newer versions without installing or downgrading.'+(m.locked?' The separate JDM startup updater follows server.cfg.':'')+'</p></div>'
  const remote=location.protocol==='https:'
  const access=remote?item(location.origin+'/','TCP '+(location.port||443)+' · Use separate staff accounts. Check provider and router rules if access fails.',button('staffUrl','Copy staff URL')):item(location.origin+'/','Local only. To enable staff HTTPS, stop the game and panel, then run "Start VxConsole.bat" setup. Opening a firewall port alone will not work.')
  html='<div class="stack settings">'+card('Web access',access)+card('Software updates',channels+'<div id="versions"></div>',button('versions','Check now'))+
   card('Server folders','<form class="pad" id="paths"><div id="diagnostics"></div><p>'+hints+'</p>'+field('Server folder · vimp-server.exe','root','',m.root)+field('Data folder · server.cfg','data','',m.data)+field('Resources folder','resources','',m.resources)+(m.locked?'':'<button class="primary">Save paths</button>')+'</form>')+
   card('Update protection','<p class="pad">VI:MP updates replace only vimp-server.exe and record the previous build in server-updates. Your server.cfg, resources, database and keys stay in place. VxConsole backups are stored in private/self-backups.</p>')+'</div>'
 }else if(page==='Schedule'){
  html=card('Daily schedule · UTC','<form id="schedule" class="pad"><p>Enter one restart time per line in 24-hour format. Warnings go out 15, 10, 5, 3, 2 and 1 minute before each restart.</p>'+area('Restart times · e.g. 04:00','times',state.times.join('\n'))+area('Announcements · one per line, e.g. 18:30 Welcome to the server','broadcasts',state.broadcasts.map(b=>b.time+' '+b.text).join('\n'))+'<button class="primary">Save schedule</button></form>')
 }else html=card(page==='Activity'?'Staff activity':page,'<div id="list"></div>','<div class="row"><input id="search" type="search" placeholder="Filter '+page.toLowerCase()+'">'+(page==='Resources'?(can('updates')?button('check','Check updates'):'')+button('refresh','Refresh'):'')+'</div>')
 $('#content').innerHTML=html
 gamePickers($('#content'))
 if($('#sourceFilter'))for(const id of ['#sourceFilter','#logQuery','#severity'])$(id).oninput=()=>{
  const feed=$('#feed')
  const refresh=()=>{if(feed.isConnected){delete feed.dataset.last;refreshFeed(feed)}}
  clearTimeout(searchTimer)
  if(id==='#logQuery')searchTimer=setTimeout(refresh,90)
  else refresh()
 }
 if($('#kind'))$('#kind').onchange=update
 if($('#paths')){
  const selector=$('#serverChannel')
  selector.onchange=async()=>{
   selector.dataset.pending='yes'
   selector.disabled=true
   $('[data-op=serverUpdate]').disabled=true
   if(!await run({op:'serverChannel',channel:selector.value}))selector.value=state.maintenance.channel
   delete selector.dataset.pending
   poll()
  }
  for(const input of document.querySelectorAll('#paths input'))input.readOnly=state.maintenance.locked
  $('#paths').onsubmit=e=>{e.preventDefault();run({op:'paths',...Object.fromEntries(new FormData(e.target))})}
 }
 if($('#search'))$('#search').oninput=e=>{
  const input=e.target
  clearTimeout(searchTimer)
  searchTimer=setTimeout(()=>{if(input.isConnected){query=input.value.toLowerCase();update()}},90)
 }
 if($('#cmd'))$('#cmd').onsubmit=async e=>{
  e.preventDefault();const input=$('#cmd input')
  if(await run({op:'console',text:input.value}))input.value=''
 }
 if($('#schedule'))$('#schedule').onsubmit=e=>{
  e.preventDefault()
  const rows=k=>e.target.elements[k].value.split('\n').map(x=>x.trim()).filter(Boolean)
  run({op:'schedule',times:rows('times'),broadcasts:rows('broadcasts').map(x=>({time:x.slice(0,5),text:x.slice(5).trim()}))})
 }
 update()
}
function playerRow(p,s){
 const tools={teleport:'Go to',bring:'Bring',passenger:'Join vehicle',revivePlayer:'Revive'}
 const movement=game&&String(p.id)!==String(s.selfId)?Object.entries(tools).filter(([op])=>s.tools?.[op]).map(([op,label])=>button(op,label,'',p.ref)).join(''):''
 const controls=movement+(can('moderate')?['Message','Warn','Kick'].map(k=>button(k.toLowerCase(),k,k==='Kick'?'danger':'',p.ref)).join(''):'')+(can('ban')?button('ban','Ban','danger',p.ref):'')+(can('staff')&&p.license?button('memberEdit','Staff group','',p.ref):'')
 const details=(p.ping==null?'Connected':p.ping+' ms')+(p.since?' · observed '+duration(Math.max(0,Math.floor((s.clock-p.since)/1000))):'')
 const show=page==='Players'&&can('licenses')
 const license=show?(p.license?'<div class="licenseLine"><code>'+esc(p.license)+'</code><div class="row">'+button('copyLicense','Copy license','',p.ref)+button('copyPrincipal','Copy ACE ID','',p.ref)+'</div></div>':'<p>License unavailable</p>'):''
 return '<div class="item playerEntry"><div><b>#'+esc(p.id)+' · '+esc(p.name)+'</b><p>'+esc(details)+'</p>'+license+'</div><div class="row">'+controls+'</div></div>'
}
function update(){
 const s=state,feed=$('#feed'),list=$('#list')
 if($('#groups')&&s.staff){
  const {groups,members,web=[]}=s.staff
  setMarkup($('#webUsers'),web.map(u=>item(u.name,u.role,button('webRole','Change role','',u.name)+button('webRemove','Revoke','danger',u.name))).join('')||empty('No staff logins yet. Grant access to create one.'))
  setMarkup($('#groups'),groups.map(g=>item(g.name,g.rights.length+' permissions · '+members.filter(m=>m.group===g.id).length+' members',button('groupEdit','Edit','',g.id)+button('groupDelete','Delete','danger',g.id))).join('')||empty('No groups yet. Existing ACE permissions apply.'))
  setMarkup($('#members'),members.map(m=>item(m.name,groups.find(g=>g.id===m.group)?.name||'Unknown',button('memberRemove','Restore ACE','danger',m.id))).join('')||empty('Assign an online player here or from Players.'))
 }
 if($('#readOnly'))setMarkup($('#readOnly'),versionRows(s,true))
 if($('#recent'))setMarkup($('#recent'),activityRows(s,4))
 if($('#events')){
  setMarkup($('#events'),activityRows(s,150,$('#kind').value))
  setMarkup($('#charts'),graph(s,'players','PLAYERS')+graph(s,'running','RUNNING RESOURCES')+graph(s,'memory','HOST MEMORY','%')||empty('Waiting for the first sample.'))
  $('#sampleNote').textContent=s.samples.length+' sample'+(s.samples.length===1?'':'s')+' · every 30 seconds while connected · peak '+s.peak+' players since panel startup'
 }
 if($('#versions')){
  const m=s.maintenance
  setMarkup($('#diagnostics'),diagnostics(m))
  const parts=item('VI:MP server  ·  '+(m.version||'Unknown')+'  /  '+m.channel,m.serverNote,button('serverUpdate','Update now','primary'))+
   item('VxConsole  ·  '+m.current,m.repo+' · '+m.consoleNote,button('selfUpdate','Update console'))+
   '<p class="pad">'+esc(m.checking?'Checking releases…':m.updatedAt?'Checked '+new Date(m.updatedAt).toLocaleString()+' · every 6 hours':'Waiting for check')+'</p>'
  if($('#versions').dataset.view!==parts){$('#versions').innerHTML=parts;$('#versions').dataset.view=parts}
  const selector=$('#serverChannel')
  if(!selector.dataset.pending)selector.value=m.channel
  selector.disabled=!!selector.dataset.pending||m.checking||s.busy||m.installed
  $('[data-op=serverUpdate]').disabled=!m.serverTag||selector.disabled
  $('[data-op=selfUpdate]').disabled=!m.consoleTag||m.checking||s.busy||m.installed
  $('[data-op=versions]').disabled=m.checking||s.busy||m.installed
 }
 const match=(...fields)=>fields.join(' ').toLowerCase().includes(query)
 if(feed&&!frozen&&feed.dataset.last!==String(cursor))refreshFeed(feed)
 if($('#side')){
  const power=(can('power')&&s.phase==='Offline'?button('start','Start server','primary'):'')+(can('restart')&&s.uptime?button('restart','Restart server'):'')+(can('power')&&s.phase!=='Offline'?button('stop','Stop server','danger'):'')
  const t=new Date(s.clock).toISOString().slice(11,16),next=s.times.find(x=>x>t)||s.times[0]
  const timer=can('restart')&&s.live&&!s.countdown?button('countdown','Restart with warning'):''
  const side=(power?card('Server controls','<div class="power">'+power+timer+'</div>'):'')+versionCard(s)+card('Operations',item(next?next+' UTC':'None scheduled','Daily restart · '+t+' UTC now')+item(s.live?'Connected':'Disconnected','Game bridge'+(s.live?' · syncing':' · check resource')))
  if($('#side').dataset.view!==side){$('#side').innerHTML=side;$('#side').dataset.view=side}
 }
 if(!list)return
 let rows=[]
 if(['Players','Overview'].includes(page))rows=s.players.filter(p=>match(p.name,p.id,p.license)).map(p=>playerRow(p,s))
 if(page==='Resources')rows=resourceRows(s,match)
 if(page==='Bans')rows=s.bans.filter(b=>match(b.name,b.text)).map(b=>item(b.name,b.text+' · '+(b.expires?new Date(b.expires).toLocaleString():'Permanent'),button('unban','Revoke','',b.ref)))
 if(page==='Activity')rows=s.audit.filter(a=>match(a.who,a.event)).map(a=>activityEntry(a.time,a.who,a.event,'staff'))
 const html=rows.join('')||empty(!s.live&&page!=='Activity'?'Waiting for the game bridge.':'No matching entries.')
 if(list.lastRows!==html){list.innerHTML=html;list.lastRows=html}
}
function modal(title,html,label,fn){
 $('#modal').innerHTML='<h2>'+esc(title)+'</h2>'+html+'<p class="bad" id="problem"></p><footer>'+button('cancel','Cancel')+'<button class="primary">'+esc(label)+'</button></footer>'
 gamePickers($('#modal'))
 submit=fn;$('dialog').showModal()
}
$('dialog').addEventListener('close',()=>{
 if(!$('dialog').open&&$('#staffSecret')){
  $('#modal').replaceChildren()
  typingUntil=0
  if(active)poll()
 }
})
$('#modal').onsubmit=async e=>{
 e.preventDefault()
 const b=e.submitter||e.target.querySelector('.primary')
 if(!b||b.disabled)return
 b.disabled=true
 const caption=b.textContent
 b.textContent='Working…'
 $('#problem').textContent=''
 try{
  const request=submit(Object.fromEntries(new FormData(e.target)))
  if(request.op==='apply')e.target.inert=true
  const result=await api(request)
  if(b.isConnected)$('dialog').close()
  if(request.op==='webCreate'){
   if(!active||page!=='Staff'||!b.isConnected)return
   const box=$('#modal')
   box.innerHTML='<h2>Login created</h2><p>Send this privately. The password is shown once.</p><label>Staff login<textarea id="staffSecret" readonly rows="5"></textarea></label><footer>'+button('cancel','Done')+button('copyStaff','Copy login','primary')+'</footer>'
   $('#staffSecret').value=(location.protocol==='https:'?location.origin+'/\n':'Local panel only\n')+'Username: '+result.name+'\nRole: '+result.role+'\nPassword: '+result.password
   submit=null
   $('dialog').showModal()
   return
  }
  if(request.op==='cfgSave'){
   cfgDraft=null
   if(active&&page==='Server.cfg')showConfig()
   toast('server.cfg saved · backup '+result.backup)
   return
  }
  typingUntil=0
  if(['resource','refresh'].includes(request.op))nextPoll=Date.now()+1500
  toast(result);poll()
 }catch(err){if(b.isConnected)$('#problem').textContent=err.message;else toast(err.message)}
 finally{e.target.inert=false;b.disabled=false;b.textContent=caption}
}
async function run(a){
 try{const r=await api(a);toast(r);poll();return true}catch(e){toast(e.message);return false}
}
$('#announce').onclick=()=>modal('Server announcement',area('Message for all connected players','text'),'Broadcast',f=>({op:'announce',...f}))
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.page){page=b.dataset.page;show();poll();return}
 const {op,key}=b.dataset
 if(!op)return
 if(op==='utility')return tool({op:key})
 if(['teleport','bring','passenger','revivePlayer'].includes(op)){
  const p=state.players.find(x=>x.ref===key)
  if(!p)return toast('Player left')
  const note={teleport:'Move to this player on foot.',bring:'Move this player to you. They must be on foot.',passenger:'Join an available passenger seat in this player’s vehicle.',revivePlayer:'Send a revive request.'}
  return modal(b.textContent+' · #'+p.id+' '+p.name,'<p>'+note[op]+'</p>','Confirm',()=>({op,target:String(p.id),ref:key}))
 }
 if(op==='webCreate'||op==='webRole'){
  const creating=op==='webCreate',current=state.staff.web.find(u=>u.name===key)?.role
  const roles=[['viewer','Viewer · view status and players'],['moderator','Moderator · messages, kicks and announcements'],['operator','Operator · bans, server controls, resources, logs and schedules']]
  const pick='<label>Web role<select name="role" required>'+roles.map(([v,label])=>'<option value="'+v+'" '+(v===current?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
  return modal(creating?'Grant staff access':'Change role for '+key,(creating?field('Username','name','e.g. Alex'):'')+pick+'<p>'+(creating?'A unique password will be shown once.':'Changing the role signs this user out.')+' F11 permissions are managed separately below.</p>',creating?'Create login':'Save role',f=>({op,name:creating?f.name:key,role:f.role}))
 }
 if(op==='webRemove')return modal('Revoke access for '+key,'<p>Remove this web login and sign out all its sessions? In-game permissions stay unchanged.</p>','Revoke access',()=>({op,name:key}))
 if(op==='groupEdit'){
  const g=state.staff.groups.find(g=>g.id===key)
  const choices=Object.entries(state.staff.capabilities).map(([k,v])=>'<label><input type="checkbox" name="'+k+'" '+((g?g.rights.includes(k):k==='open')?'checked':'')+'>'+esc(v)+'</label>').join('')
  return modal(g?'Edit staff group':'New staff group',field('Group name','name','Support',g?.name||'')+'<p>Open staff menu is required for access. Console commands also enable log access. Resource commands need Manage resources.</p><div class="staffChecks">'+choices+'</div>','Save group',f=>({op:'groupSave',name:f.name,group:key,rights:Object.keys(state.staff.capabilities).filter(k=>f[k])}))
 }
 if(op==='memberEdit'){
  if(!state.staff.groups.length)return toast('Create a group in Staff first.')
  if(!state.players.length)return toast('No players online.')
  const choose=(label,name,options)=>'<label>'+label+'<select required name="'+name+'"><option value="">Choose…</option>'+options.join('')+'</select></label>'
  const players=state.players.filter(p=>!key||p.ref===key).map(p=>'<option value="'+esc(p.ref)+'" '+(key?'selected':'')+'>#'+esc(p.id)+' · '+esc(p.name)+'</option>')
  const groups=state.staff.groups.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>')
  return modal('Assign staff group',choose('Player','ref',players)+choose('Group','group',groups)+'<p>Replaces the player’s VxConsole permissions until removed. Other scripts keep their ACE permissions.</p>','Assign',f=>({op:'memberAssign',...f}))
 }
 if(op==='groupDelete'||op==='memberRemove')return modal(b.textContent,op==='groupDelete'?'Delete this empty group?':'Remove this assignment and restore the player’s ACE permissions?','Confirm',()=>({op,group:key,member:key}))
 if(op==='copyStaff'){
  const value=$('#staffSecret')
  try{await navigator.clipboard.writeText(value.value);toast('Staff login copied')}catch{value.select();toast('Press Ctrl+C to copy')}
  return
 }
 if(op==='staffUrl'&&!game&&location.protocol==='https:'){
  try{await navigator.clipboard.writeText(location.origin+'/');toast('Staff URL copied')}
  catch{toast('Copy the address shown under Web access')}
  return
 }
 if(op==='copyLicense'||op==='copyPrincipal'){
  const player=state.players.find(p=>p.ref===key)
  if(page!=='Players'||!can('licenses')||!player?.license)return toast('License unavailable')
  const principal=op==='copyPrincipal'
  const value=(principal?'identifier.':'')+player.license
  try{await navigator.clipboard.writeText(value);toast(principal?'ACE identifier copied':'License copied')}
  catch{
   if(page!=='Players'||!active||!state?.rights.includes('licenses'))return
   modal(principal?'Copy ACE identifier':'Copy license','<p>Press Ctrl+C to copy this player identifier.</p><input readonly value="'+esc(value)+'">','Close',()=>null)
   $('#modal .primary').remove()
   $('#modal [data-op=cancel]').textContent='Close'
   $('#modal input').select()
  }
  return
 }
 if(op==='cancel')return $('dialog').close()
 if(op==='versionDetail')return jumpToVersions(key)
 if(op==='monitor'){page='Monitor';show();poll();return}
 if(op==='pause'){
  frozen=frozen?null:lines.slice()
  b.textContent=frozen?'Resume':'Pause'
  b.classList.toggle('paused',!!frozen)
  if(!frozen){delete $('#feed').dataset.last;refreshFeed($('#feed'))}
  return
 }
 if(op==='countdown')return modal('Restart with warning','<p>Players receive an announcement now and reminders before the restart. You can cancel from the dashboard.</p><label>Delay<select name="minutes">'+[1,5,10,15,30,60].map(n=>'<option '+(n===5?'selected ':'')+'value="'+n+'">'+n+' min</option>').join('')+'</select></label>','Start countdown',f=>({op,minutes:Number(f.minutes)}))
 if(op==='cancelCountdown')return run({op})
 if(op==='versions')return run({op})
 if(op==='serverUpdate'){
  const tag=state.maintenance.serverTag,cycle=Boolean(state.uptime)
  return modal('Update VI:MP to '+tag+'?','<p>Download and verify the official Windows release, back up the current executable and replace it.'+(cycle?' All players will disconnect when the server restarts.':' The server will stay offline.')+' If installation fails after stopping, check the backup before starting.</p>','Update now',()=>({op,tag,cycle}))
 }
 if(op==='selfUpdate'){
  const {consoleTag:tag,commit,repo}=state.maintenance
  if(state.phase!=='Offline')return toast('Stop VI:MP before updating VxConsole.')
  return modal('Install VxConsole '+tag+'?','<p>Review the release on '+esc(repo)+'. This installs new code on your host. Restart the panel after installation to activate it.</p><pre>'+esc(commit)+'</pre>','Install update',()=>({op,tag,commit}))
 }
 if(op==='copy'){
  try{await navigator.clipboard.writeText(visibleLogs().map(l=>l.text).join('\n'));toast('Log copied')}catch{toast('Clipboard unavailable')}
  return
 }
 if(['check','refresh','start'].includes(op))return run({op})
 if(['message','warn','kick','ban'].includes(op)){
  const p=state.players.find(p=>p.ref===key)
  if(!p)return
  return modal(b.textContent+' · '+p.name,area('Message or reason','text')+(op==='ban'?field('Duration in hours · 0 for permanent','hours','','0'):''),b.textContent,f=>({op,ref:key,...f}))
 }
 if(op==='link')return releaseSettings(key)
 if(['preview','unlink','rollback'].includes(op)&&$('dialog').open)$('dialog').close()
 if(op==='preview'){
  const label=b.textContent;b.disabled=true;b.textContent='Checking…'
  try{
   const p=await api({op,name:key})
   if(!active)return
   if(page==='Resources'&&!$('dialog[open]'))reviewFiles(p)
  }catch(err){toast(err.message)}finally{b.disabled=false;b.textContent=label}
  return
 }
 const resource=op.startsWith('res')&&op!=='restart'
 const action=resource?{op:'resource',name:key,verb:op.slice(3).toLowerCase()}:{op,name:key,ref:key}
 const warning=op==='rollback'?'Restore the previous release and retain current configuration and protected files. The current folder will be backed up.':op==='restart'||op==='stop'?'All connected players will disconnect. The web panel stays online.':'Confirm this action on the server.'
 modal(b.textContent+(key?' · '+key:''),'<p>'+warning+'</p>','Confirm',()=>action)
})

function setMarkup(el,value){if(el.lastMarkup!==value){el.innerHTML=value;el.lastMarkup=value}}
function hasUpdate(link){
 if(!link?.latest||link.error||!link.tag)return false
 const parse=tag=>/^v?(\d+)\.(\d+)\.(\d+)(?:\+[^ ]+)?$/i.exec(tag)?.slice(1).map(Number)
 const next=parse(link.latest),current=parse(link.tag)
 if(!next||!current)return link.latest!==link.tag
 for(let i=0;i<3;i++)if(next[i]!==current[i])return next[i]>current[i]
 return false
}
function resourceRows(s,match){
 const links=new Map(s.links.map(u=>[u.name,u]))
 const all=new Map(s.resources.map(r=>[r.name,r]))
 for(const u of s.links)if(!all.has(u.name))all.set(u.name,{name:u.name,state:'Unavailable'})
 return [...all.values()].filter(r=>match(r.name,r.state,r.version,links.get(r.name)?.repo)).sort((a,b)=>a.name.localeCompare(b.name)).map(r=>{
  const key=r.name,u=links.get(key),running=r.state==='started'
  const system=['vxconsole','bm_console'].includes(key.toLowerCase()),version=r.version||u?.tag||'—'
  let actions=system||!s.live||r.state==='Unavailable'?'':(running?['Restart','Stop']:['Start']).map(k=>button('res'+k,k,k==='Stop'?'danger':'',key)).join('')
  if(can('updates')){
   if(system)actions=button('versionDetail','Settings','','panel')
   else if(key!=='jdm_admin'){
    const updates=(hasUpdate(u)?button('preview','Update','primary',key):'')+button('link','+Updater','',key)
    actions='<span class="resourceActions">'+updates+'</span>'+(actions?'<span class="resourceActions">'+actions+'</span>':'')
   }
  }
  return '<div class="resourceRow"><strong title="'+esc(u?.repo||key)+'">'+esc(key)+'</strong><div class="rMeta"><span class="'+(running?'running':'')+'">'+esc(r.state)+'</span><code>'+esc(version)+'</code></div><div class="row">'+(u?.error?'<span class="bad" title="'+esc(u.error)+'">Check failed</span>':'')+actions+'</div></div>'
 })
}
async function releaseSettings(key){
 const u=state.links.find(x=>x.name===key)
 if(u){
  const controls=button('preview','Review files','',key)+(u.backup?button('rollback','Rollback','',key):'')+button('unlink','Unlink','danger',key)
  modal('Updater · '+key,'<p>GitHub · '+esc(u.repo+(u.folder?' / '+u.folder:''))+'</p><p>'+esc((u.tag||'Unknown')+' → '+u.latest)+(u.partial?' · '+u.partial+' skipped':'')+'</p>'+
   (u.error?'<p class="bad">'+esc(u.error)+'</p>':'')+'<div class="row">'+controls+'</div>'+
   field('Additional protected paths · comma-separated','extra','shared/custom.lua, translations',u.extra.join(', '),false)+
   '<p>Configuration files stay locked. Save changes before reviewing files.</p>','Save protection',f=>({op:'protect',name:key,extra:f.extra}))
  return
 }
 const html=field('GitHub repository or release URL','url','https://github.com/owner/repo/releases')+
  '<p id="detected">Reading installed manifest…</p>'+
  field('Additional protected paths · comma-separated','extra','shared/custom.lua, translations','',false)+
  '<details><summary>Advanced options</summary>'+field('Installed tag','tag','Auto-detect','',false)+field('GitHub subfolder','folder','Auto-detect','',false)+'</details>'
 modal('Updater · '+key,html,'Link GitHub',f=>({op:'link',name:key,...f}))
 const form=$('#modal'),url=form.elements.url,note=$('#detected')
 form.autocomplete='off';form.spellcheck=false;url.focus()
 try{
  const data=await api({op:'discover',name:key})
  if(!note.isConnected)return
  if(!url.value)url.value=data.url
  note.textContent=(data.version?'Installed '+data.version+'. ':'')+'Verify the publisher before linking. Configuration files stay protected.'
 }catch(e){note.textContent=e.message}
}
function reviewFiles(p){
 const cycle=Boolean(state.uptime)
 const labels={add:'Add',replace:'Replace',conflict:'Local edit',remove:'Remove',keep:'Locked'}
 const rows=p.rows.map((r,i)=>'<div class="fileRow '+r.kind+'"><label><input type="checkbox" data-index="'+i+'" '+(r.locked?'disabled':r.kind==='conflict'?'':'checked')+'><span>'+labels[r.kind]+'</span><code>'+esc(r.file)+'</code></label>'+(r.locked?'':button('compare','Diff','',String(i)))+'</div>').join('')
 const intro='<p>Checked files follow GitHub, including marked removals. Unchecked files stay as they are. Configuration and protected paths are locked.</p>'
 const tools='<div class="reviewTools">'+button('keepAll','Keep all')+button('replaceAll','Use GitHub for all')+'<b id="picked"></b></div>'
 const warning=cycle?'<p class="bad">Installing disconnects all players. VI:MP restarts after a successful update.</p>':'<p>VI:MP will remain offline.</p>'
 modal(p.name+' → '+p.tag,intro+tools+'<div id="fileRows">'+(rows||empty('No file differences'))+'</div><small>Commit '+esc(p.commit)+'</small>'+warning,cycle?'Stop, install & start':'Install selected',()=>({op:'apply',id:p.id,name:p.name,cycle,selected:chosen()}))
 const list=$('#fileRows'),boxes=[...list.querySelectorAll('input:not(:disabled)')]
 const chosen=()=>boxes.filter(el=>el.checked).map(el=>Number(el.dataset.index))
 function count(){
  const ids=chosen(),removed=ids.filter(i=>p.rows[i].kind==='remove').length
  $('#picked').textContent=ids.length+' selected · '+removed+' removals'
  $('#modal .primary').disabled=!ids.length
 }
 count()
 list.onchange=count
 for(const op of ['keepAll','replaceAll'])$('#modal [data-op='+op+']').onclick=event=>{
  event.stopPropagation()
  for(const el of boxes)el.checked=op==='replaceAll'
  count()
 }
 list.onclick=async e=>{
  const b=e.target.closest('[data-op=compare]')
  if(!b)return
  e.stopPropagation()
  const row=b.closest('.fileRow')
  if(row.querySelector('pre')){row.querySelector('pre').remove();b.textContent='Diff';return}
  const pre=document.createElement('pre')
  pre.textContent='Comparing…';row.append(pre);b.textContent='Hide'
  try{
   const d=await api({op:'compare',name:p.name,id:p.id,index:Number(b.dataset.key)})
   pre.textContent='Local '+d.local+' bytes   /   GitHub '+d.release+' bytes\n'
   if(!d.rows)pre.append('Binary or large file. Text preview unavailable.')
   else for(const [op,n,text] of d.rows){
    const span=document.createElement('span')
    span.className=op==='+'?'running':'bad'
    span.textContent=op+' '+n+'  '+text+'\n'
    pre.append(span)
   }
   if(d.truncated)pre.append('Preview truncated. Review the complete file before replacing.')
  }catch(err){pre.textContent=err.message}
 }
}

function cfgLine(text){
 const m=text?.match(/^\s*(#|\/\/)?\s*([\w.-]+)(?:\s+("[^"]*"|\S+))?(?:\s+("[^"]*"|\S+))?/)
 if(!m)return null
 const cmd=m[2].toLowerCase(),arg=(m[3]||'').replaceAll('"','')
 const key=/^set[rs]?$/.test(cmd)?arg:/^(ensure|start|stop|exec|add_ace|add_principal)$/.test(cmd)?[cmd==='start'?'ensure':cmd,arg,cmd==='add_ace'?m[4]:''].join(' ').trim():cmd
 return {key:key.toLowerCase(),off:!!m[1]}
}
function cfgChanges(){
 return cfgDraft?.rows.filter(r=>r.original!==r.value&&!(r.index<0&&!r.value?.trim()))||[]
}
window.addEventListener('beforeunload',e=>{if(cfgChanges().length){e.preventDefault();e.returnValue=''}})
async function showConfig(){
 const html=card('server.cfg','<div class="cfgTools"><input type="search" id="cfgFind" placeholder="Find a line, setting or resource" aria-label="Search configuration"><button id="cfgNew">+ Line</button></div><div id="cfgLines">Reading server.cfg…</div><div id="cfgFoot"><span id="cfgCount"></span><button id="cfgReview" class="primary" disabled>Review changes</button></div>','<button id="cfgReload">Reload</button>')+
 card('VI:MP options','<div class="cfgTools"><input id="cfgSearch" type="search" placeholder="Search options, e.g. ped amounts" aria-label="Search VI:MP options"><select id="cfgFilter" aria-label="Option status"><option value="">All</option><option>Missing</option><option>Active</option><option>Commented</option></select></div><p id="cfgSource">Checking installed build…</p><div id="cfgOptions"></div>','<button id="cfgRefresh">Refresh</button>')
 $('#content').innerHTML='<div class="cfgGrid">'+html+'</div><p class="cfgNote">Edits stay in this tab until you review and save. Sensitive and panel startup lines are locked. Command-line flags can override settings. Included files are separate. Saving never restarts VI:MP.</p>'
 const list=$('#cfgLines'),catalog=$('#cfgOptions'),source=$('#cfgSource')
 let doc,options=[],timer,sequence=0
 $('#cfgReload').onclick=()=>{
  if(cfgChanges().length&&!confirm('Discard the unsaved draft and read server.cfg from disk?'))return
  cfgDraft=null;showConfig()
 }
 async function fetchOptions(refresh){
  const seq=++sequence
  source.textContent='Fetching the example for your build…'
  try{
   const data=await api({op:'cfgOptions',refresh})
   if(!list.isConnected||seq!==sequence)return
   options=data.options
   source.innerHTML=(data.url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(data.url)+'">'+esc(data.source)+'</a>':esc(data.source))+' · '+options.length+' examples'
   if(!options.length)source.textContent='No matching example available. Check GitHub access and the installed version.'
   if(doc)renderOptions()
  }catch(e){source.textContent=e.message}
 }
 $('#cfgRefresh').onclick=()=>fetchOptions(true)
 fetchOptions(false)
 try{
  if(!cfgDraft){
   const {lines,revision,masked}=await api({op:'cfgRead'})
   if(!list.isConnected)return
   cfgDraft={revision,rows:lines.map((value,index)=>({index,original:value,value,masked:masked?.[index]}))}
  }
  doc=cfgDraft
 }catch(e){list.textContent=e.message;return}
 const rows=doc.rows
 const control=(act,label,title=label)=>'<button type="button" data-cfg="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+esc(label)+'</button>'
 function updateCount(){
  const n=cfgChanges().length
  $('#cfgCount').textContent=n?n+' unsaved change'+(n===1?'':'s'):rows.length+' lines · saved'
  $('#cfgReview').disabled=!n
 }
 function drawRow(i){
  const row=rows[i],value=row.value,locked=row.original===null,deleted=value===null&&!locked
  const el=row.el||document.createElement('div')
  row.el=el;el.dataset.index=i
  el.className='cfgLine'+(value!==row.original?' modified':'')+(deleted?' deleted':'')
  const label=row.index<0?'+':i+1
  const off=/^\s*(#|\/\/)/.test(value)
  el.innerHTML='<small>'+label+'</small>'+(locked?'<span>'+esc(row.masked||'Protected')+' · edit on the host</span>':deleted?'<del>'+esc(row.original||'New line')+'</del>'+control('undo','Undo'):
   '<input aria-label="Configuration line '+label+'" spellcheck="false" autocomplete="off" maxlength="4096" value="'+esc(value)+'">'+control('hash',off?'On':'#',off?'Uncomment line':'Comment out line')+control('copy','⧉','Copy line')+control('remove','×','Remove line'))
  if(!el.isConnected)list.append(el)
 }
 function reveal(i,focus=true){
  $('#cfgFind').value='';filterLines()
  const el=rows[i].el
  el.scrollIntoView({block:'nearest'})
  if(focus){const input=el.querySelector('input');input?.focus({preventScroll:true});input?.select()}
 }
 function changed(i){
  drawRow(i);updateCount();renderOptions()
 }
 function append(value){
  const i=rows.push({index:-1,value,original:undefined})-1
  changed(i);reveal(i)
 }
 function toggle(i){
  const row=rows[i]
  row.value=/^\s*(#|\/\/)/.test(row.value)?row.value.replace(/^(\s*)(?:#|\/\/) ?/,'$1'):row.value.replace(/^(\s*)/,'$1# ')
  changed(i)
 }
 async function copy(line){
  try{await navigator.clipboard.writeText(line);toast('Copied to clipboard')}
  catch{modal('Copy line','<textarea readonly>'+esc(line)+'</textarea>','Close',()=>null);$('#modal .primary').remove();$('#modal textarea').select()}
 }
 function filterLines(){
  const q=$('#cfgFind').value.trim().toLowerCase()
  for(const r of rows)r.el.hidden=!!q&&!(r.value||r.original||r.masked||'').toLowerCase().includes(q)
 }
 function renderOptions(){
  if(!list.isConnected)return
  const keys=new Map()
  rows.forEach((row,i)=>{
   const entry=cfgLine(row.value??row.masked)
   if(!entry)return
   if(!keys.has(entry.key))keys.set(entry.key,[])
   keys.get(entry.key).push({i,off:entry.off})
  })
  const q=$('#cfgSearch').value.trim().toLowerCase(),filter=$('#cfgFilter').value
  const ped=/\b(peds?|pedestrians?|npcs?|population)\b/.test(q)
  const entries=options.slice()
  if(keys.has('vimp_npc_max')&&!options.some(o=>o.key==='vimp_npc_max'))entries.unshift({section:'Local setting',key:'vimp_npc_max',cmd:'set vimp_npc_max',local:true,tip:'Pedestrian / NPC limit in your file. This build’s example does not document it. It may have no effect.'})
  const html=[]
  for(const [id,o] of entries.entries()){
   const term=(o.key+' '+o.cmd+' '+o.tip+' '+o.section).toLowerCase()
   if(q&&!term.includes(q)&&!(ped&&/npc|pedestrian|vimp_world_mode|vimp_ped_/.test(term)))continue
   const hits=keys.get(cfgLine(o.cmd).key)||[],live=hits.filter(x=>!x.off)
   const status=live.length?'Active':hits.length?'Commented':'Missing'
   if(filter&&filter!==status)continue
   const hit=live[0]||hits[0],locked=o.locked
   const actions=locked?'<small>Host edit only</small>':hit?control('find','Find')+control('toggle',hit.off?'Enable':'# Disable')+control('delete','Remove'):control('add','+ Add')
   html.push('<article data-option="'+id+'" data-hit="'+(hit?.i??'')+'"><div><small>'+esc(o.section)+'</small><b class="'+(live.length?'running':'')+'">'+status+(live.length>1?' × '+live.length:'')+'</b></div><code>'+esc(o.local?rows[hit.i].value:o.cmd)+'</code><p>'+esc(o.tip)+'</p><div>'+actions+control('copy','Copy')+'</div></article>')
  }
  catalog.entriesShown=entries
  catalog.innerHTML=html.join('')||empty('No matching settings.')
 }
 list.replaceChildren()
 rows.forEach((row,i)=>{row.el=null;drawRow(i)})
 updateCount();renderOptions()
 $('#cfgFind').oninput=filterLines
 $('#cfgSearch').oninput=()=>{clearTimeout(timer);timer=setTimeout(renderOptions,120)}
 $('#cfgFilter').onchange=renderOptions
 $('#cfgNew').onclick=()=>append('')
 list.oninput=e=>{
  const el=e.target.closest('.cfgLine'),r=rows[+el.dataset.index]
  r.value=e.target.value;el.classList.toggle('modified',r.value!==r.original)
  updateCount();clearTimeout(timer);timer=setTimeout(renderOptions,250)
 }
 list.onclick=e=>{
  const action=e.target.dataset.cfg
  if(!action)return
  const i=+e.target.closest('.cfgLine').dataset.index,r=rows[i]
  if(action==='copy')return copy(r.value)
  if(action==='hash')return toggle(i)
  if(action==='remove')r.value=null
  if(action==='undo')r.value=r.original??''
  changed(i)
 }
 catalog.onclick=e=>{
  const action=e.target.dataset.cfg
  if(!action)return
  const {option,hit}=e.target.closest('article').dataset,o=catalog.entriesShown[option],i=Number(hit)
  if(action==='copy')return copy(o.local?rows[i].value:o.cmd)
  if(action==='add'){
   if(rows.some(r=>cfgLine(r.value)?.key===cfgLine(o.cmd).key)){renderOptions();return}
   return append(o.cmd)
  }
  if(cfgLine(rows[i]?.value)?.key!==cfgLine(o.cmd).key){renderOptions();return}
  if(action==='toggle')toggle(i)
  if(action==='delete'){rows[i].value=null;changed(i)}
  reveal(i,action!=='delete')
 }
 $('#cfgReview').onclick=()=>{
  const pending=cfgChanges()
  const changes=pending.map(({index,value})=>({index,value}))
  const summary=pending.map(r=>'<section><small>'+(r.index<0?'New line':'Line '+(r.index+1))+'</small>'+(r.index<0?'':'<code class="bad">− '+esc(r.original)+'</code>')+(r.value===null?'':'<code class="running">+ '+esc(r.value)+'</code>')+'</section>').join('')
  modal('Review server.cfg','<p>A backup will be saved in private/cfg-backups before the file is replaced. Restart VI:MP separately to apply changes.</p><div id="cfgDiff">'+summary+'</div>','Save server.cfg',()=>({op:'cfgSave',revision:doc.revision,changes}))
 }
}

let alertContext
async function playAlert(kind,volume){
 const level=Math.max(0,Math.min(1,Number(volume??0.45)))
 if(!level||!window.AudioContext)return
 try{
  const ctx=alertContext??=new AudioContext()
  if(ctx.state!=='running')await ctx.resume()
  const start=ctx.currentTime+0.02
  const tones=kind==='restart'?[[0,880,0.27],[0.29,880,0.27],[0.59,659.26,0.63]]:[[0,659.26,0.5],[0.18,987.77,0.78]]
  for(const [delay,hz,length] of tones)for(const [ratio,amplitude] of [[1,0.32],[2.001,0.055]]){
   const osc=ctx.createOscillator(),gain=ctx.createGain(),t=start+delay
   osc.frequency.value=hz*ratio
   gain.gain.setValueAtTime(0,t)
   gain.gain.linearRampToValueAtTime(amplitude*level,t+0.012)
   gain.gain.exponentialRampToValueAtTime(0.0001,t+length)
   osc.connect(gain);gain.connect(ctx.destination)
   osc.onended=()=>{osc.disconnect();gain.disconnect()}
   osc.start(t);osc.stop(t+length+0.02)
  }
 }catch{ /* Keep the visual notification available on muted clients. */ }
}
