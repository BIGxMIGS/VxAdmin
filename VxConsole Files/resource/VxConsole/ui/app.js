'use strict'
const $=s=>document.querySelector(s),game=typeof GetParentResourceName==='function'
document.body.className=game?'game':'web'
// Only translate interface strings. Player names, command input and raw server logs stay intact.
const dictionary=JSON.parse(document.getElementById('vx-strings').textContent)
const languages=['en','es','de','ru','fr']
const languageNames=['English','Español','Deutsch','Русский','Français']
const preferenceKey='vxconsole.locale'
let preferred=''
try{preferred=localStorage.getItem(preferenceKey)||''}catch{}
let defaultLang=document.documentElement.lang
let lang=languages.includes(preferred)?preferred:defaultLang
function tr(s){
 if(typeof s!=='string'||lang==='en')return s
 const k=s.trim(),row=dictionary[k]
 return Array.isArray(row)?s.replace(k,()=>row[languages.indexOf(lang)-1]||k):s
}
function systemMessage(s){
 if(typeof s!=='string'||lang==='en'||!s)return s
 const restart=s.match(/^Server restarting in (\d+) (min|seconds)\.$/)
 if(restart)return tr('Server restarting in')+' '+restart[1]+' '+(restart[2]==='min'?'min':tr('seconds'))+'.'
 if(tr(s)!==s)return tr(s)
 for(const prefix of ['Update available','Up to date','Saved group','Deleted','Requested •','Assigned','Maintenance:','Checked','GitHub HTTP','Revive sent to #','Local edit','Check failed','Installed','Restart in','Saved','Linked','Removed','Invalid','Disconnected','Signed in until','Player left','Server restart']){
  if(s.startsWith(prefix+' '))return tr(prefix)+s.slice(prefix.length)
 }
 return s
}
const fixedUI=[]
for(const el of document.querySelectorAll('body *:not(script):not(style)')){
 for(const node of el.childNodes){
  if(node.nodeType!==3||!node.data.trim())continue
  const text=node.data
  if(el.id==='flightTip')continue
  fixedUI.push(()=>{
   if(text.includes('MANAGEMENT'))node.data=text.replace('MANAGEMENT',tr('MANAGEMENT'))
   else if(text.includes('Sign in')&&text.includes('→'))node.data=text.replace('Sign in',tr('Sign in'))
   else node.data=tr(text)
  })
 }
 for(const attr of ['placeholder','aria-label','title']){
  if(!el.hasAttribute(attr))continue
  const text=el.getAttribute(attr)
  fixedUI.push(()=>el.setAttribute(attr,tr(text)))
 }
}
function applyLocale(){
 document.documentElement.lang=lang
 for(const update of fixedUI)update()
 for(const b of document.querySelectorAll('.languageButton')){
  b.textContent=tr('Language')+' · '+languageNames[languages.indexOf(lang)]
 }
}
function serverLocale(code){
 if(!languages.includes(code))return
 defaultLang=code
 if(!languages.includes(preferred)&&lang!==code){lang=code;applyLocale()}
}
applyLocale()
for(const b of document.querySelectorAll('.languageButton'))b.onclick=()=>{
 const dialog=document.getElementById('languages')
 dialog.replaceChildren()
 for(const [i,title] of [tr('Use default language'),...languageNames].entries()){
  const option=document.createElement('button')
  option.type='button';option.textContent=title
  option.onclick=()=>{
   preferred=languages[i-1]||''
   try{localStorage.setItem(preferenceKey,preferred)}catch{}
   lang=preferred||defaultLang
   dialog.close();applyLocale()
   if(state&&active){
    delete document.querySelector('#expiry').dataset.expiry
    if(game)useKeys(bindings)
    render({...state,logs:[]},true)
   }
  }
  dialog.append(option)
 }
 dialog.showModal()
}

const paths={
 Reports:'M5 3h14v18l-3-2-4 2-4-2-3 2z M9 8h6 M9 12h4',
 'Staff chat':'M3 4h18v13H9l-6 4z M7 9h10 M7 13h6',
 Discord:'M4 6l4-2 1 2h6l1-2 4 2 2 11-5 3-2-3H9l-2 3-5-3z M8 11v2 M16 11v2',
 Whitelist:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 12l3 3 5-6',
 Messages:'M3 4h18v13H9l-6 5z M7 9h10 M7 13h6',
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
const button=(op,title,cls='',key='')=>'<button type="button" class="'+cls+'" data-op="'+op+'" data-key="'+esc(key)+'">'+esc(tr(title))+'</button>'
const card=(title,body,tools='')=>'<section class="card"><div class="bar"><h2>'+esc(tr(title))+'</h2>'+tools+'</div>'+body+'</section>'
const item=(title,sub,tools='')=>'<div class="item"><div><b>'+esc(title)+'</b><p>'+esc(sub)+'</p></div><div class="row">'+tools+'</div></div>'
const empty=s=>'<div class="empty">'+esc(s)+'</div>'
const field=(label,key,placeholder='',value='',req=true)=>'<label>'+esc(tr(label))+'<input name="'+key+'" placeholder="'+esc(placeholder)+'" value="'+esc(value)+'" '+(req?'required':'')+'></label>'
const area=(label,key,value='')=>'<label>'+esc(tr(label))+'<textarea name="'+key+'">'+esc(value)+'</textarea></label>'
let state,page='Overview',cursor=0,lines=[],query='',active=!game,polling=false,toastTimer,noticeTimer,reqId=0,submit,epoch=0
const pending=new Map(),can=p=>state.rights.includes(p)
let compact=false,switchKey='Tab',openKey='F11'
let bindings={},followPitch=true,cfgDraft=null
const bindNames={panel:'Open menu',switch:'Switch views',noclip:'Toggle noclip',reviveSelf:'Revive myself',revivePlayer:'Open revive by ID',forward:'Forward',back:'Backward',left:'Left',right:'Right',rise:'Up',descend:'Down',fast:'Fast movement'}
const bindKeys=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',...Array.from({length:12},(_,i)=>'F'+(i+1)),'TAB','SHIFT','CTRL','ALT','SPACE','INSERT','HOME','END','UP','DOWN','LEFT','RIGHT']
function useKeys(keys){
 bindings=keys
 switchKey=keys.switch??'TAB';openKey=keys.panel??'F11'
 $('#flightTip').textContent='NOCLIP   ·   '+[keys.forward,keys.left,keys.back,keys.right].join(' ')+tr(" move   /   ")+keys.rise+' ↑   '+keys.descend+' ↓   '+keys.fast+tr(" fast")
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
  const title=tr(bindNames[field.name])||field.getAttribute('aria-label')||({minutes:tr("Delay"),kind:tr("Event type")})[field.name||field.id]||tr("Choose an option")
  function sync(){
   trigger.textContent=field.selectedOptions[0]?.text||tr(title)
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
   $('#pickTitle').textContent=tr(title)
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
   section.textContent=movement?tr("NOCLIP MOVEMENT"):tr("MENU & ACTIONS")
   fields.append(section)
  }
  const row=document.createElement('label'),input=document.createElement('select')
  input.name=name;row.textContent=tr(label)
  if(!movement)input.add(new Option(tr('Unbound'),''))
  for(const key of bindKeys)input.add(new Option(key,key))
  input.value=bindings[name]||''
  row.append(input);fields.append(row)
 }
 $('#keyError').textContent=''
 if(state.tools?.noclip){
  fields.insertAdjacentHTML('beforeend',("<label class=\"pitchSetting\">"+esc(tr("Follow camera pitch · forward / back"))+"<input id=\"followPitch\" type=\"checkbox\"></label>"))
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
  if(used.has(key)){$('#keyError').textContent=key+tr(" is assigned to both ")+used.get(key)+tr(" and ")+tr(bindNames[name])+'.';return}
  used.set(key,tr(bindNames[name]))
 }
 try{
  const saved=await (await nui('bindings',{reset,keys,followPitch:$('#followPitch')?.checked})).json()
  if(saved.error)throw Error(saved.error)
  followPitch=saved.followPitch??(reset?true:$('#followPitch')?.checked??followPitch)
  useKeys(saved.keys);quick();$('#keysDialog').close()
  toast(reset?tr("Default controls restored"):tr("Keybinds saved"))
 }catch(e){$('#keyError').textContent=systemMessage(e.message)}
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
 $('#targetName').textContent=p?p.name:$('#target').value?tr("No other player with that ID"):''
 $('#byid button').disabled=!p
}
function quick(){
 $('#app').hidden=compact
 $('#mini').hidden=!compact
 $('#collapse').hidden=!game||!!state.personal
 $('#fullKeys').hidden=!game||!!state.personal
 if(!compact)return
 const tools=state.tools||{}
 $('#identity').textContent=state.who.replace(/^(ACE|F11) /,'')+'   ·   '+(state.count??state.players.length)+tr(" online")
 $('#flight').hidden=!tools.noclip
 $('#mode').textContent=(bindings.noclip?bindings.noclip+' · ':'')+(state.flying?tr("ON"):tr("OFF"))
 $('#restore kbd').hidden=!bindings.reviveSelf
 $('#restore kbd').textContent=bindings.reviveSelf||''
 $('#restore').hidden=!tools.reviveSelf
 $('#byid').hidden=!tools.revivePlayer
 $('#quickAnnounce').hidden=!can('announce')
 $('#quickPlayers').hidden=!can('players')
 $('#quickReports').hidden=!can('reports')
 $('#quickChat').hidden=!can('staffChat')
 $('#quickConsole').hidden=!can('logs')
 const shortcuts={heal:tr("Heal self"),repair:tr("Repair vehicle"),flip:tr("Flip vehicle")}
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
$('#quickReports').onclick=()=>expandTo('Reports')
$('#quickChat').onclick=()=>expandTo('Staff chat')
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
 if(p)modal(tr("Revive #")+p.id+' · '+p.name,("<p>"+esc(tr("Send a revive to this player?"))+"</p>"),tr("Revive"),()=>({op:'revivePlayer',target:String(p.id),ref:p.ref}))
}
document.addEventListener('keydown',e=>{
 if(!game||!active||e.isComposing)return
 if($('#languages').open){
  if(e.key==='Backspace'||e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();$('#languages').close()}
  else if(['ArrowDown','ArrowUp'].includes(e.key)){
   e.preventDefault();const opts=[...$('#languages').children];opts[(opts.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+opts.length)%opts.length].focus()
  }
  return
 }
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
  else if(!compact&&!state?.personal)$('#collapse').click()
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
 if(matches(switchKey)&&!state?.personal){
  if(!compact&&e.target.matches('input,textarea,select'))return
  e.preventDefault()
  $(compact?'#expand':'#collapse').click()
 }
})
function toast(s){
 clearTimeout(toastTimer);$('#toast').hidden=false;$('#toast').textContent=systemMessage(s)
 toastTimer=setTimeout(()=>$('#toast').hidden=true,4500)
}
function reset(){
 $('#languages').close()
 cfgDraft=null
 picker.close()
 frozen=null
 $('#keysDialog').close()
 $('#mini').hidden=true;$('#target').value='';compact=false
 ticket=0;deskFilter="Active";lastChat=0;lastAlert=null;seenAlert=0
 epoch++;state=null;active=false;cursor=0;lines=[];page='Overview';query=''
 $('#app').hidden=true;$('#content').replaceChildren();$('dialog').close();$('#modal').replaceChildren()
 $('#login').hidden=game
}
const nui=(path,data)=>fetch('https://'+GetParentResourceName()+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
if(game)window.addEventListener('message',e=>{
 const a=e.data
 if(a.kind==='coordinates')return copyPosition(a.text)
 if(a.kind==='open'){
  followPitch=a.followPitch!==false
  $('#soundStatus').textContent='Only you can hear this test.'
  $('#testAnnouncement').onclick=async()=>{
   const status=$('#soundStatus')
   if(Number(a.volume)<=0){status.textContent='Muted in config.lua · AlertVolume';return}
   const mode=await playAlert(a.volume,a.alertFile)
   status.textContent=mode?'Local playback · '+mode:'Playback blocked. Check the VI:MP client audio settings.'
  }
 }
 if(a.kind==='open'){if(state)reset();serverLocale(JSON.parse(a.payload).data.locale);useKeys(a.keys||{});compact=a.mini!==false;active=true;render(JSON.parse(a.payload).data,true);if(a.focusPlayer&&!$('#byid').hidden)$('#target').focus();else if(compact)focusMini()}
 if(a.kind==='flight'){if(a.keys)useKeys(a.keys);$('#flightTip').hidden=!a.on;if(state)state.flying=a.on}
 if(a.kind==='close')reset()
 if(a.kind==='reply')pending.get(a.id)?.(JSON.parse(a.payload))
 if(a.kind==='notice'){
  if(a.sound==='announce'||a.sound==='restart')playAlert(a.volume,a.alertFile)
  clearTimeout(noticeTimer);$('#notice').hidden=false;serverLocale(a.locale);$('#notice b').textContent=tr(a.title);$('#notice div').textContent=a.system||['Staff tools','VxConsole','Noclip'].includes(a.title)?systemMessage(a.text):a.text
  noticeTimer=setTimeout(()=>$('#notice').hidden=true,9000)
 }
})
const staffWrites=new Set(['discordMap','webCreate','webRole','webRemove','groupSave','groupDelete','memberAssign','memberRemove'])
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
   if(response&&!response.ok)throw Error(tr("Staff save rejected (HTTP ")+response.status+tr("). Check your session and panel address."))
  }
 }
 throw Error(tr("Could not confirm this save. Reconnect using the address in VxConsole, then check Staff before trying again. If a login exists without a password, revoke it and grant access again."))
}
async function api(request){
 let result
 if(game){
  result=await new Promise((resolve,reject)=>{
   const id=++reqId
   const timer=setTimeout(()=>{pending.delete(id);reject(Error(tr("Staff request timed out")))},request.op==='state'?7500:60000)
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
 if(result.error)throw Error(systemMessage(result.error))
 return result.data
}
async function poll(){
 if(!active||polling)return
 polling=true
 const id=epoch
 try{
  const requested=page
  const currentTicket=ticket
  const s=await api(state?.personal?{op:'inbox',action:'read',ticket,seen:seenAlert}:{op:'state',page,ticket,seen:seenAlert,cursor,instance:state?.instance})
  if(ticket!==currentTicket)return
  if(active&&epoch===id&&page===requested&&(!state||!$('dialog[open]')&&performance.now()>=typingUntil))render(s,!state)
 }catch(e){
  if(game&&/access denied|permission denied/i.test(e.message))return $('#exit').click()
  if(active){$('#phase').textContent=tr("Reconnecting…");$('#phase').className='';if(!state)toast(e.message)}
 }finally{polling=false}
}
let typingUntil=0,searchTimer,nextPoll=0
document.addEventListener('input',()=>{typingUntil=performance.now()+500})
setInterval(()=>{
 if(!active||document.hidden||$('dialog[open]')||performance.now()<typingUntil||Date.now()<nextPoll)return
 nextPoll=Date.now()+(state?.countdown?1000:['Reports','Staff chat'].includes(page)?2200:page==='Overview'?2500:page==='Resources'?10000:5000)
 poll()
},500)
let ticket=0,deskFilter='Active',lastChat=0,seenAlert=0,lastAlert=null
if(!game)poll()
$('#auth').onsubmit=async e=>{
 e.preventDefault();$('#error').textContent=''
 try{
  await api({op:'login',...Object.fromEntries(new FormData(e.target))})
  e.target.reset();active=true;await poll()
 }catch(err){$('#error').textContent=systemMessage(err.message)}
}
$('#exit').onclick=async()=>{
 try{if(game)await nui('close',{});else await api({op:'logout'});reset()}
 catch{if(active)toast(tr("Could not sign out. Reconnect and try again."))}
}
document.addEventListener('keydown',e=>{if(game&&active&&e.key==='Escape'&&!$('dialog[open]'))$('#exit').click()})
function duration(n){return Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m '+n%60+'s'}
function render(s,first){
 serverLocale(s.locale)
 const restarted=!game&&state&&s.instance!==state.instance
 const switched=!game&&state&&s.who!==state.who
 if(restarted||switched){
  cursor=0;lines=[];frozen=null
  if($('#feed')){delete $('#feed').dataset.last;$('#feed').replaceChildren()}
  if(switched){cfgDraft=null;$('dialog').close()}
 }
 const changed=first||switched||JSON.stringify(state?.rights)!==JSON.stringify(s.rights)
 if(changed&&!first){cfgDraft=null;lines=[];cursor=0;frozen=null;$('#modal').replaceChildren();$('dialog').close()}
 if(s.staff){
  for(const k of ['groups','members','web'])if(!Array.isArray(s.staff[k]))s.staff[k]=[]
  for(const g of s.staff.groups)if(!Array.isArray(g.rights))g.rights=[]
 }
 for(const k of ['players','resources','bans','rights','times','logs','links','audit','broadcasts','events','samples'])if(!Array.isArray(s[k]))s[k]=[]
 state=s
 $('#login').hidden=true;$('#app').hidden=false
 if(!game&&s.sessionExpires){
  $('#expiry').hidden=false
  if($('#expiry').dataset.expiry!==String(s.sessionExpires)){
   $('#expiry').dataset.expiry=s.sessionExpires
   $('#expiry').textContent=tr("Signed in until ")+new Date(s.sessionExpires).toLocaleString(lang,{weekday:'short',hour:'2-digit',minute:'2-digit'})
  }
 }
 if(changed){
  ticket=0;deskFilter='Active';lastChat=0;lastAlert=null;seenAlert=0
  if(s.personal)page='Reports'
  else if(!first)page='Overview'
  $('#who').textContent=s.who;$('#exit').textContent=game?tr("Close panel"):tr("Sign out")
  const pages={Overview:'view',Console:'logs',Monitor:'monitor',Players:'players',Reports:s.personal?'personal':'reports','Staff chat':'staffChat',Staff:'staff',Discord:'owner',Whitelist:can('manualAccess')?'manualAccess':can('joinHistory')?'joinHistory':'whitelist',Messages:'messages',Resources:'resourceView','Server.cfg':'cfg',Bans:'ban',Schedule:'schedule',Activity:'audit',Settings:'updates'}
  $('nav').innerHTML=Object.entries(pages).filter(([,r])=>can(r)).map(([k])=>'<button data-page="'+k+'">'+icon(k)+esc(tr(k==='Activity'?'Logs':k))+'</button>').join('')
  $('#announce').hidden=!can('announce')
 }
 if($('#phase').textContent!==tr(s.phase))$('#phase').textContent=tr(s.phase)
 $('#phase').classList.toggle('online',s.live)
 $('#countdown').hidden=!s.countdown
 if(s.countdown)$('#countdown').innerHTML=("<b>"+esc(tr("Restart in "))+"")+duration(Math.max(0,Math.ceil((s.countdown-s.clock)/1000)))+'</b>'+(can('restart')?button('cancelCountdown',tr("Cancel restart")):'')
 const stats=[['Players',s.live?(s.count??s.players.length)+' / '+s.max:'—','Players'],[tr("Uptime"),s.uptime?duration(s.uptime):'—','Schedule']]
 if(can('resourceView'))stats.push([tr("Running resources"),s.live?s.resources.filter(r=>r.state==='started').length:'—','Resources'])
 if(s.host)stats.push([tr("Host memory"),Math.round((1-s.host.free/s.host.total)*100)+tr("% used"),'Activity'])
 renderBell(s)
 const badge=(k,n)=>{
  const b=$('nav [data-page="'+k+'"]')
  if(b){if(n)b.dataset.badge=n;else delete b.dataset.badge}
 }
 if(!lastChat||page==='Staff chat')lastChat=s.chatTime||-1
 badge('Reports',s.openReports)
 badge('Staff chat',s.chatTime>lastChat?'●':'')
 const statBox=$('#stats')
 statBox.hidden=!!s.personal
 if(statBox.childElementCount!==stats.length||changed)statBox.innerHTML=stats.map(([k,v,i])=>'<article>'+icon(i)+'<small>'+esc(tr(k).toUpperCase())+'</small><b>'+esc(v)+'</b></article>').join('')
 else stats.forEach(([,v],i)=>{const el=statBox.children[i].querySelector('b');if(el.textContent!==String(v))el.textContent=v})
 if(s.logs.length){lines=lines.concat(s.logs).slice(-800);cursor=lines.at(-1).id}
 if(game){quick();if(compact){if(changed)$('#content').replaceChildren();return}}
 if(changed)show()
 else update()
}
let frozen=null
function versionRows(s,detail=false){
 if(!s.versions)return empty(tr("Waiting for version information"))
 return ['server','panel'].map(k=>{
  const v=s.versions[k],name=k==='server'?tr("VI:MP server"):'VxConsole'
  if(!v)return ''
  if(v.kind==='pending'&&!game&&can('power')&&!s.maintenance?.locked&&s.phase==='Offline'&&v.label==='Start server'){
   return '<button class="versionRow pending" data-op="start"><span><b>VxConsole</b></span><span class="versionStatus">'+esc(tr("Start server"))+' →</span></button>'
  }
  const actionable=['missing','update','unknown','pending'].includes(v.kind)
  const dest=v.kind==='missing'?'paths':k
  const click=!detail&&actionable&&can('updates')
  const tag=click?'button':'div'
  return '<'+tag+' class="versionRow '+esc(v.kind)+'"'+(click?' data-op="versionDetail" data-key="'+dest+'"':'')+'><span><b>'+name+'</b><em>'+esc(v.version?'v'+v.version:'—')+'</em></span><span class="versionStatus">'+esc(systemMessage(v.label))+(v.latest?' · '+esc(v.latest):'')+(click?'  →':'')+'</span></'+tag+'>'
 }).join('')
}
function listingCard(s){
 const {status='Checking',localOnly=false,port=''}=s.listing||{}
 const tone=localOnly||status==='Connection failed'||status==='Unverified'?'bad':status==='Verified'?'good':'muted'
 const hint=localOnly?'Listed but local only. Run the network command.':status==='Unverified'?'Check the game port and firewall.':status==='Private'?'Listing off. Direct connections may still work.':''
 return card(tr('Masterlist'),'<div class="pad listing"><strong class="'+tone+'">'+esc(tr(status))+'</strong>'+
   (port?' <code>· '+esc(tr('Game port'))+' '+esc(port)+'</code>':'')+
   (hint?'<p class="'+tone+'">'+esc(tr(hint))+'</p>':'')+
   (localOnly?'<code>&amp; &#39;.\\Start VxConsole.bat&#39; network</code>':'')+'</div>')
}
function versionCard(s){
 const checked=s.versions?.updatedAt
 return card(tr("Versions"),versionRows(s)+'<div class="checked">'+(checked?tr("Checked ")+new Date(checked).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+tr(" · every 6h"):tr("Checking releases…"))+'</div>',can('updates')?button('versionDetail',tr("View"),'', 'versions'):'')
}
function activityEntry(time,label,message,kind){
 const date=new Date(time)
 const stamp=(kind==='staff'?date.toLocaleDateString('en-GB',{day:'2-digit',month:'short'})+' ':'')+date.toLocaleTimeString('en-GB')
 return '<div class="activityRow '+esc(kind)+'" tabindex="0" title="'+esc(date.toLocaleString(lang)+' · '+label+' · '+message)+'"><time>'+esc(stamp)+'</time><b>'+esc(label)+'</b><span>'+esc(message)+'</span></div>'
}
function activityRows(s,n=5,filter=''){
 const rows=s.events.filter(e=>(!filter||filter===e.kind)&&(page!=='Monitor'||[e.label,e.message].join(' ').toLowerCase().includes(query))).slice(0,n)
 return rows.map(e=>activityEntry(e.time,e.kind==='player'||e.kind==='resource'?e.label:tr(e.label),e.message,e.kind)).join('')||empty(tr("No matching activity yet."))
}
function graph(s,key,title,unit=''){
 const data=s.samples.filter(i=>i[key]!=null)
 if(!data.length)return ''
 const max=Math.max(1,...data.map(i=>i[key])),last=data.at(-1)
 const points=data.map((d,i)=>[Math.round((i+120-data.length)*320/119),Math.round(73-d[key]*62/max)])
 const path=points.map(([x,y])=>x+','+y).join(' ')
 return '<section class="chart"><small>'+title+'</small><div><b>'+last[key]+unit+("</b> <span>"+esc(tr("Peak "))+"")+max+unit+'</span></div><svg viewBox="0 0 326 80" preserveAspectRatio="none" aria-label="'+title+' trend"><path d="M0 12H320M0 42H320M0 73H320" stroke="#263442" stroke-dasharray="3 5"/><polyline points="'+path+'" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="320" cy="'+points.at(-1)[1]+'" r="3" fill="currentColor"/></svg></section>'
}
function diagnostics(m){
 const labels={root:tr("Server folder"),exe:'vimp-server.exe',data:tr("Data folder"),cfg:'server.cfg',resources:tr("Resources folder"),target:'VxConsole',metadata:'installed.json'}
 const entries=Object.entries(m.errors||{})
 return entries.length?entries.map(([k,v])=>'<p class="bad">'+esc(tr(labels[k]||k))+' · '+esc(systemMessage(v))+'</p>').join(''):("<p class=\"good\">"+esc(tr("Server and bridge files detected"))+"</p>")
}
function jumpToVersions(key){
 if(!can('updates'))return
 page='Settings'
 show()
 const target=(key==='paths'?$('#paths'):key==='server'||key==='panel'?$(key==='server'?'[data-op=serverUpdate]':'[data-op=selfUpdate]')?.closest('.item'):null)||$('#versions')||$('#readOnly')
 if(target){
  target.scrollIntoView({block:'nearest'})
  target.classList.add('focusedPanel')
  setTimeout(()=>target.classList.remove('focusedPanel'),2200)
 }
}
function logTools(){
 return ("<div class=\"logTools\"><input type=\"search\" id=\"logQuery\" aria-label=\""+esc(tr("Search log"))+"\" placeholder=\""+esc(tr("Search console"))+"\"><select id=\"sourceFilter\" aria-label=\""+esc(tr("Filter by script"))+"\"></select><select id=\"severity\" aria-label=\""+esc(tr("Filter by severity"))+"\"><option value=\"\">"+esc(tr("All levels"))+"</option><option value=\"warn\">"+esc(tr("Warnings"))+"</option><option value=\"error\">"+esc(tr("Errors"))+"</option></select></div>")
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
  filter.replaceChildren(new Option(tr("All scripts"),''),...names.map(name=>new Option(name,name)))
  filter.value=selected
  if(game)filter.nextElementSibling.textContent=filter.selectedOptions[0]?.text||tr("All scripts")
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
   flag.textContent=l.level==='warn'?tr("WARN"):tr("ERROR")
   row.append(flag)
  }
  row.append(document.createTextNode(stamp?l.text.slice(stamp[0].length):l.text))
  rows.append(row)
 }
 if(append)feed.append(rows)
 else if(rows.childElementCount)feed.replaceChildren(rows)
 else feed.innerHTML=empty(lines.length?tr("No log entries match these filters."):tr("Console output will appear when VI:MP starts."))
 feed.dataset.last=cursor
 if(follow)feed.scrollTop=feed.scrollHeight
}
const templates={checking:'Checking access',unlinked:'Discord not linked',whitelist:'Whitelist required',blocked:'Access blocked',unavailable:'Verification unavailable',ban:'Ban',kick:'Kick',warn:'Warning',message:'Direct message'}
const accessReason={joined:'Joined',blocked:'Manual block',unlinked:'Discord ID not verified',whitelist:'Required Discord role missing',unavailable:'Verification unavailable',ban:'Active ban',missing:'No manual grant'}
const asRows=v=>Array.isArray(v)?v:[]
const shortKey=k=>k?' · '+k.slice(0,8):''
const when=n=>new Date(n).toLocaleString(lang)
function whitelistBoard(c,rules){
 const roster=asRows(c.roster),attempts=asRows(c.attempts)
 const matches=(...parts)=>parts.join(' ').toLowerCase().includes(query)
 const grant=(id,blocked=false)=>can('manualAccess')&&id?button('directGrant',blocked?'Replace block':'Grant whitelist','',id):''
 const assignments=roster.filter(p=>matches(p.name,p.key,p.group,p.roles,p.manual,p.reason,p.staff)).map(p=>{
  const detail=[p.online?'Online':'Offline',p.group?'Staff · '+p.group:'',p.roles,p.verified?'Last verified '+when(p.verified):'',p.manual?p.manual+' by '+p.staff:'',p.reason].filter(Boolean).join(' · ')
  const actions=(p.manual==='Allowed'?'':grant(p.key,p.manual==='Blocked'))+(p.manual&&can('manualAccess')?button('accessRemove','Remove override','danger',p.key):'')
  return item(p.name+shortKey(p.key),detail,actions)
 })
 const attemptsHtml=attempts.filter(p=>matches(p.name,p.key,accessReason[p.kind],when(p.time))&&(!$('#declines')?.checked||p.kind!=='joined')).map(p=>{
  const row=roster.find(m=>m.key===p.key)
  const action=p.kind==='ban'?'<small>Check bans</small>':!p.key?'<small>No verified license</small>':row?.manual==='Allowed'?'<small class="gateOk">Granted</small>':grant(p.key,row?.manual==='Blocked')
  return item(p.name+shortKey(p.key),when(p.time)+' · '+(accessReason[p.kind]||p.kind),action)
 })
 const tools=(can('manualAccess')?button('accessAdd','Manual grant','primary'):'')+(can('whitelist')?button('saveWhitelist','Edit rules'):'')
 const table=(name,items,placeholder)=>card(name+' · '+items.length,'<div class="accessList">'+(items.join('')||empty(placeholder))+'</div>')
 return '<div class="stack">'+(tools?card('Whitelist',can('whitelist')?rules:'', '<div class="row">'+tools+'</div>'):'')+
  '<div class="gateColumns">'+((can('whitelist')||can('manualAccess'))?table('Assigned players',assignments,'No matching assignments.'):'')+
  (can('joinHistory')?table('Join attempts',attemptsHtml,'No matching attempts recorded yet.'):'')+'</div></div>'
}
function grantKnown(key){
 const c=state.community
 const p=asRows(c.roster).find(x=>x.key===key)||asRows(c.attempts).find(x=>x.key===key)
 if(!p||!key)return toast('Record changed. Refresh and try again.')
 const note=p.manual==='Blocked'?'This replaces the current manual block. ':''
 modal('Grant whitelist · '+p.name,'<p>'+esc(note)+'Allow this player on the next join, even without a Discord role. Active bans still apply.</p><small>Player reference '+esc(key.slice(0,8))+'</small>'+field('Reason (optional)','reason','','',false),'Grant whitelist',f=>({op:'accessAdd',known:key,allow:true,revision:c.revision,reason:f.reason}))
}
function offlineSearch(){
 modal('Offline players','<input id="findOffline" type="search" placeholder="Search by name or player reference" autocomplete="off" maxlength="80"><p>Recent players and declined connections. Check the reference and last activity before banning.</p><div id="offlineRows" class="accessList"></div>','Close',()=>null)
 $('#modal .primary').remove()
 $('#modal [data-op=cancel]').textContent='Close'
 const input=$('#findOffline'),list=$('#offlineRows')
 let timer,seq=0
 const search=async n=>{
  try{
   const rows=await api({op:'offlineSearch',query:input.value})
   if(n!==seq||!input.isConnected||!$('dialog[open]'))return
   list.innerHTML=asRows(rows).map(p=>item(p.name+shortKey(p.key),(p.joined?'Last activity':'Attempted only')+' · '+when(p.seen),p.banned?'<small>Already banned</small>':button('offlineBan','Ban','danger',p.key))).join('')||empty('No matching offline players.')
   for(const btn of list.querySelectorAll('button'))btn.onclick=e=>{
    e.stopPropagation()
    const p=rows.find(r=>r.key===btn.dataset.key)
    modal('Ban offline player · '+p.name,'<p>'+esc('Reference '+p.key.slice(0,8)+' · '+when(p.seen))+'</p>'+area('Ban reason','text')+field('Hours · 0 for permanent','hours','','0')+'<p>This blocks the next join, even when the whitelist is off.</p>','Confirm ban',f=>({op:'offlineBan',key:p.key,...f}))
   }
  }catch(e){if(n===seq)list.textContent=e.message}
 }
 input.oninput=()=>{clearTimeout(timer);list.textContent='Searching…';const n=++seq;timer=setTimeout(()=>search(n),320)}
 input.focus();search(++seq)
}
function logCategory(event){
 const op=event.split(' ')[0]
 if(['ban','warn','unban','kick','message','offlineBan','offlineRevoke','Added'].includes(op))return 'Moderation'
 if(/^(access|saveWhitelist|saveMessages|discord|group|web|member)/i.test(op))return 'Access'
 if(/^(resource|refresh|apply|rollback)/i.test(op))return 'Resources'
 return 'Staff'
}
function logView(){
 const categories=['All','Staff','Moderation','Access','Resources','Connections','Server']
 if(can('reports'))categories.push('Reports')
 return card('Server logs','<div class="logFilters"><input type="search" id="search" placeholder="Search player, staff or action"><select id="logGroup" aria-label="Event type">'+categories.map(k=>'<option>'+k+'</option>').join('')+'</select><select id="logPeriod" aria-label="Time range"><option value="0">All retained</option><option value="1">Last hour</option><option value="24">Last 24 hours</option><option value="168">Last 7 days</option></select></div><div id="logCount" class="pad"></div><div id="timeline"></div>',button('copyTimeline','Copy filtered logs'))
}
function timeline(s){
 const kind=$('#logGroup').value,hours=Number($('#logPeriod').value)
 const actions={offlineBan:'Offline ban',offlineRevoke:'Offline ban revoked',accessAdd:'Manual access',accessRemove:'Manual access removed',saveWhitelist:'Whitelist rules saved',saveMessages:'Messages updated',ban:'Ban requested',kick:'Kick requested',warn:'Warning requested',message:'Message requested',unban:'Unban requested'}
 const rows=s.audit.map(a=>({time:a.time,kind:logCategory(a.event),actor:a.who,detail:systemMessage(a.event.replace(/^\w+/,op=>Object.hasOwn(actions,op)?actions[op]:op))}))
 for(const e of asRows(s.reportEvents))rows.push({...e,kind:'Reports'})
 for(const a of asRows(s.connections))rows.push({time:a.time,kind:'Connections',actor:a.name,detail:accessReason[a.kind]||a.kind})
 for(const e of s.events){
  if(e.kind==='player'&&e.message==='Joined'&&can('joinHistory'))continue
  rows.push({time:e.time,kind:e.kind==='resource'?'Resources':e.kind==='player'?'Connections':'Server',actor:e.label,detail:e.message})
 }
 const filtered=rows.filter(a=>(kind==='All'||kind===a.kind)&&(!hours||s.clock-a.time<=hours*3600000)&&[a.kind,a.actor,a.detail,when(a.time)].join(' ').toLowerCase().includes(query)).sort((a,b)=>b.time-a.time)
 $('#logCount').textContent=filtered.length+' events · newest first · select a row for details'
 const list=$('#timeline')
 list.copyText=filtered.map(a=>[when(a.time),a.kind,a.actor,a.detail].join(' | ')).join('\n')
 setMarkup(list,filtered.map(a=>'<details><summary><time>'+esc(when(a.time))+'</time><b class="type'+a.kind+'">'+esc(a.kind)+'</b><strong>'+esc(a.actor)+'</strong><span>'+esc(a.detail)+'</span></summary><p>'+esc(a.actor+' · '+a.detail)+'</p></details>').join('')||empty('No matching events.'))
}

function accessPages(){
 const c=state.community
 const list=(v)=>Array.isArray(v)?v:[]
 const roles=list(c.roles),allowed=list(c.allowed),entries=list(c.entries)
 const row=(name,note)=>'<div class="pad gateNote"><strong>'+esc(tr(name))+'</strong><p>'+esc(tr(note))+'</p></div>'
 if(page==='Discord'){
  const actions=button('discordGuide','Bot setup & server ID')+(c.connected?button('discordRefresh','Refresh roles'):'')+(!game?button('discordConnect',c.connected?'Change token':'Connect bot','primary'):'')
  const status=c.connected?(c.status||'Configured'):'Not connected'
  const roleRows=roles.map(r=>{
   const group=state.staff.groups.find(g=>g.discord===r.id)
   return item('@'+r.name,r.id,(allowed.includes(r.id)?'<small class="gateOk">'+esc(tr('Whitelist'))+'</small>':'')+(group?button('discordMap',group.name,'',group.id):''))
  }).join('')
  const mappings=state.staff.groups.map(g=>item(g.name,roles.find(r=>r.id===g.discord)?.name||(g.discord?'Missing role · '+g.discord:tr('No Discord role')),button('discordMap',tr('Map role'),'',g.id))).join('')
  const details=item(status,c.guild||tr('Connect a bot to load your server roles.'),actions)+
    (c.checked?row('Last role refresh',new Date(c.checked).toLocaleString()):'')+
    row('Player verification','VI:MP 0.3.8+ · Launcher → Settings → Discord account → Link Discord.')+
    (!game&&!c.connected?row('Bot setup','Create a bot in the Discord Developer Portal and invite it to your server. Administrator and Manage Roles are unnecessary.'):'')+
    (game?row('Bot token','Use the owner web panel to manage the bot token.'):'')+
    (c.connected&&!game?'<div class="pad">'+button('discordRemove','Disconnect bot','danger')+'</div>':'')
  return '<div class="gateColumns"><div class="stack">'+card(tr('Discord server'),details)+card(tr('Staff roles'),row('Automatic F11 access','Manual assignments come first. Otherwise the highest mapped Discord role wins. No web login is created.')+mappings)+'</div>'+card(tr('Discord roles')+' · '+roles.length,roleRows||empty(tr('No roles loaded.')) )+'</div>'
 }
 if(page==='Whitelist'){
  const rules=row(c.enabled?'Whitelist enabled':'Whitelist off','New connections only. Bans and manual blocks take priority. An allowed license or any selected Discord role grants entry.')+
   roles.filter(r=>allowed.includes(r.id)).map(r=>item('@'+r.name,r.id)).join('')+
   allowed.filter(id=>!roles.some(r=>r.id===id)).map(id=>item(tr('Missing role'),id)).join('')+
   (!allowed.length?empty(tr('No Discord roles selected.')):'')
  return whitelistBoard(c,rules)
 }
 const groups=[['Join messages',['checking','unlinked','whitelist','blocked','unavailable']],['Staff messages',['kick','ban','warn','message']]]
 return '<div class="stack">'+card(tr('Message tags'),row('$user · $Staff · $reason · $duration · $invite','Select a message to edit it and preview the result. Tags ignore capitalization.')+item(tr('Discord invite'),c.invite||'—',button('editMessage','Edit','','invite')))+
  '<div class="gateColumns">'+groups.map(([title,keys])=>card(tr(title),keys.map(k=>item(tr(templates[k]),c.messages[k],button('editMessage','Edit','',k))).join(''))).join('')+'</div></div>'
}
function discordGuide(){
 const step=(title,text,open=false)=>'<details'+(open?' open':'')+'><summary>'+esc(tr(title))+'</summary><p>'+esc(tr(text))+'</p></details>'
 const portal='https://discord.com/developers/applications'
 const link=game?'<code>'+portal+'</code>':'<a href="'+portal+'" target="_blank" rel="noopener noreferrer">'+esc(tr('Open Discord Developer Portal'))+' ↗</a>'
 const guide=step('1 · Create a Discord bot','Sign in to the Developer Portal with an account that can manage your Discord server. Choose New Application, enter a name and create it. Open Bot to find the bot account. VxConsole handles the requests for you.',true)+
  step('2 · Invite the bot','In Installation, enable Guild Install. Choose Discord Provided Link. Under Default Install Settings → Guild Install, add the bot scope and save. Leave bot permissions empty. Copy the install link, open it in a browser, select Add to Server, pick your server and authorize. Check the member list for the bot. It can appear offline.')+
  step('3 · Copy the server ID','In Discord, open User Settings → Advanced and enable Developer Mode. Right-click your server icon and choose Copy Server ID. On mobile, tap the server name and scroll to Copy Server ID. Paste the digits into Server ID under Connect bot in the owner web panel. A channel ID, application ID or invite link will fail.')+
  step('4 · Connect securely','In the Developer Portal, open Bot → Reset Token for a new bot and copy it privately. Resetting invalidates any previous token. In the owner web panel on localhost or trusted HTTPS, paste only the bot token into Bot token and select Verify and save. Keep it out of chat and screenshots. If exposed, reset it and use Change token.')+
  step('5 · Check roles before enabling the whitelist','Use Refresh roles and check that the expected roles appear. Check the server ID and bot membership if they do not. Use Map role for staff access. In Whitelist, select allowed roles and save. Check that your own linked account has an allowed role before enabling enforcement.')+
  step('Linked in VI:MP but asked to link again?','VI:MP did not provide a verified Discord ID for this connection. Fully quit the game. Update both the launcher and client on the PC you play on. In Settings → Discord account, link the correct account and confirm Link in the browser. If already linked, unlink and link again. Launch directly into the same public server address as a working player. Private VPN routes can prevent verification.')+
  step('Discord recognized but access denied?','Check that the linked account joined the correct Discord server and has an allowed role. Check Whitelist for a manual block. A role mapping grants staff rights separately. If the bot cannot verify anyone, check its membership and refresh the roles.')
 submit=null
 $('#modal').innerHTML='<h2>'+esc(tr('Discord setup'))+'</h2><div class="discordGuide">'+link+guide+'</div><footer>'+button('cancel','Close','primary')+'</footer>'
 $('dialog').showModal()
}
function accessDialog(op,key){
 const c=state.community,revision=c.revision,roles=Array.isArray(c.roles)?c.roles:[]
 const allowed=Array.isArray(c.allowed)?c.allowed:[]
 const info=text=>'<p>'+esc(tr(text))+'</p>'
 if(op==='discordConnect'){
  return modal(tr('Connect Discord'),info('Invite a bot to your Discord server. Copy the server ID using Developer Mode. Enter the raw bot token, not the application secret.')+
   field(tr('Server ID'),'guild','',c.guild)+
   '<label>'+esc(tr('Bot token'))+'<input type="password" name="token" autocomplete="off" required maxlength="256"></label>'+
   info('The token is encrypted on this Windows account. It is never sent to players.'),tr('Verify and save'),f=>({op,revision,...f}))
 }
 if(op==='discordRefresh')return run({op,revision})
 if(op==='discordRemove')return modal(tr("Disconnect bot"),info("Clear whitelist roles and staff mappings before disconnecting."),tr('Disconnect'),()=>({op,revision}))
 if(op==='discordMap'){
  const g=state.staff.groups.find(x=>x.id===key)
  if(!g)return
  const items=roles.filter(r=>!state.staff.groups.some(x=>x.id!==key&&x.discord===r.id))
  const opts=[['',tr('No Discord role')],...items.map(r=>[r.id,r.name+' · '+r.id])]
  return modal(g.name,selectStaff('Discord role','discord',opts,g.discord,false)+info("Everyone with this Discord role gets this group's F11 permissions.")+(g.id==='owner'?'<label class="confirmOwner"><input type="checkbox" name="confirmed"> '+esc(tr("I understand this grants full Owner access."))+'</label>':''),tr('Save'),f=>{
   if(g.id==='owner'&&f.discord&&!f.confirmed)throw Error(tr('Confirm Owner access first.'))
   return {op,group:key,discord:f.discord,confirmed:!!f.confirmed}
  })
 }
 if(op==='saveWhitelist'){
  const picks=roles.map(r=>'<label><input type="checkbox" name="role'+esc(r.id)+'" '+(allowed.includes(r.id)?'checked':'')+'>'+esc(r.name)+'</label>').join('')
  return modal(tr('Join rules'),selectStaff('Whitelist','enabled',[['off',tr('Off')],['on',tr('Enabled')]],c.enabled?'on':'off')+
    info('Whitelist rules apply to new connections, including staff. Add your own license or role before enabling.')+
    (picks?'<div class="staffChecks">'+picks+'</div>':info('Connect Discord to select roles, or add a manual entry.')),tr('Save'),f=>({op,revision,enabled:f.enabled==='on',allowed:roles.filter(r=>f['role'+r.id]).map(r=>r.id)}))
 }
 if(op==='accessAdd'){
  const opts=[['',tr('Enter a license')],...state.players.map(playerChoice)]
  modal(tr('Manual access'),selectStaff('Player','ref',opts,key,false)+'<div id="manualLicense">'+field(tr('Name'),'name','', '',false)+field(tr('License'),'license','license:…','',false)+'</div>'+
   selectStaff('Access','rule',[['allow',tr('Allow')],['block',tr('Block')]],'allow')+field(tr('Reason'),'reason','','',false)+info('Saving replaces any previous entry for this license.'),tr('Save'),f=>({op,revision,ref:f.ref,name:f.name,license:f.license,allow:f.rule==='allow',reason:f.reason}))
  const sel=$('#modal [name=ref]')
  sel.onchange=()=>$('#manualLicense').hidden=!!sel.value
  sel.onchange()
  return
 }
 if(op==='accessRemove')return modal(tr('Remove entry'),info('The normal whitelist rules will apply on the next join.'),tr('Remove'),()=>({op,revision,hash:key}))
 if(op==='editMessage'){
  const save=edits=>({op:'saveMessages',revision,messages:c.messages,invite:c.invite,...edits})
  if(key==='invite')return modal(tr('Discord invite'),field(tr('Invite URL'),'invite','https://discord.gg/…',c.invite,false),tr('Save'),f=>save({invite:f.invite}))
  const samples={user:'Alex',staff:'Jordan',reason:'Server rules',duration:'1h',invite:c.invite||'https://discord.gg/example'}
  const tags=['$user',...(['blocked','kick','ban','warn','message'].includes(key)?['$Staff','$reason']:[]),...(key==='ban'?['$duration']:[]),'$invite']
  modal(tr(templates[key]),area(tr('Message'),'template',c.messages[key])+'<div class="row tagStrip">'+tags.map(tag=>button('insertTag',tag,'',tag)).join('')+button('defaultText','Reset','',key)+'</div><small>'+esc(tr('Preview'))+'</small><div id="gatePreview"></div>',tr('Save'),f=>save({messages:{...c.messages,[key]:f.template}}))
  const input=$('#modal textarea')
  input.maxLength=400;input.required=true
  input.oninput=()=>$('#gatePreview').textContent=input.value.replace(/\$([a-z]+)/gi,(s,k)=>samples[k.toLowerCase()]??s)
  input.oninput()
  return
 }
 const input=$('#modal textarea')
 if(op==='insertTag')input.setRangeText(key,input.selectionStart,input.selectionEnd,'end')
 else input.value=c.defaults[key]
 input.oninput();input.focus()
}

function renderBell(s){
 const bell=$('#bell'),badge=$('#bell span')
 bell.hidden=!s.alerts
 if(!s.alerts){lastAlert=null;seenAlert=0;return}
 const items=Array.isArray(s.alerts.items)?s.alerts.items:[]
 const latest=items[0]?.id||0
 if(s.alerts.read>=seenAlert)seenAlert=0
 const unread=items.filter(n=>n.id>Math.max(s.alerts.read,seenAlert)).length
 badge.hidden=!unread;badge.textContent=String(unread)
 bell.setAttribute('aria-label',unread+' unread report notifications')
 if(!game&&unread&&lastAlert!==null&&latest>lastAlert)toast(items[0].text)
 lastAlert=latest
}
$('#bell').onclick=()=>{
 if(!state?.alerts)return
 const items=Array.isArray(state.alerts.items)?state.alerts.items:[]
 const list=items.map(n=>'<button type="button" class="ticketRow '+(n.id>state.alerts.read?'chosen':'')+'" data-op="openAlert" data-key="'+n.ticket+'"><small>'+esc(new Date(n.time).toLocaleString())+'</small><strong>'+esc(n.text)+'</strong></button>').join('')
 submit=null
 $('#modal').innerHTML='<h2>Report notifications</h2><div class="alertRows">'+(list||empty('You have no report notifications.'))+'</div><footer>'+button('cancel','Close')+(items.some(n=>n.id>state.alerts.read)?button('readAlerts','Mark all read','primary'):'')+'</footer>'
 $('dialog').showModal()
}
function handleAlert(op,key){
 $('dialog').close()
 if(op==='readAlerts')seenAlert=state.alerts.items[0].id
 else{deskFilter='All';ticket=Number(key);page='Reports';show()}
 typingUntil=0;nextPoll=0;poll()
}
const categories=['Player report','Bug report','General assistance','Lost item','Vehicle issue','Rule violation','Other']
function deskLayout(){
 const chat=page==='Staff chat'
 const filters='<div class="deskFilters">'+['Active','Mine','Closed','All'].filter(k=>!state.personal||k!=='Mine').map(k=>button('filterDesk',k,'',k)).join('')+'</div>'
 const list=card(state.personal?'My reports':'Report queue',filters+'<div id="deskList"></div>',state.personal?button('createDesk','New report','primary'):'')
 const thread=card(chat?'Staff chat':'Conversation','<div id="deskHead"></div><div id="deskStream" role="log"></div><form id="deskForm" hidden><input name="text" autocomplete="off" maxlength="800" required><div class="row" id="deskButtons"></div></form>',chat?'<small>STAFF ONLY · LAST 60</small>':'')
 return chat?thread:'<div class="deskGrid">'+list+thread+'</div>'
}
function deskRender(){
 const chat=page==='Staff chat',d=state.desk,staff=!state.personal
 const head=$('#deskHead'),stream=$('#deskStream'),form=$('#deskForm')
 if(!form)return
 const selected=d?.selected?.id===ticket?d.selected:null
 if(!chat){
  document.querySelectorAll('.deskFilters button').forEach(b=>b.classList.toggle('primary',b.dataset.key===deskFilter))
  const rows=Array.isArray(d?.rows)?d.rows:[]
  const filtered=rows.filter(r=>deskFilter==='All'||(deskFilter==='Mine'?r.mine&&r.status==='Claimed':deskFilter==='Closed'?r.status==='Closed':r.status!=='Closed'))
  setMarkup($('#deskList'),filtered.map(r=>'<button type="button" class="ticketRow '+(r.id===ticket?'chosen':'')+'" data-op="selectDesk" data-key="'+r.id+'"><small>#'+r.id+' · '+esc(r.category)+' · '+esc(r.status)+'</small><strong>'+esc(r.title)+'</strong><span>'+esc(r.reporter)+' → '+esc(r.agent||'Unassigned')+'</span></button>').join('')||empty(d?'No reports in this view':'Loading…'))
 }
 const t=selected,closed=t?.status==='Closed',mine=t?.mine||can('owner')
 let actions=''
 if(staff&&t){
  const act=(k,label,style='')=>button('changeDesk',label,style,k)
  if(closed)actions+=act('reopen','Reopen')
  else{
   if(t.status==='Open')actions+=act('claim','Claim','primary')
   else if(mine)actions+=act('release','Unclaim')
   if(mine||t.status==='Open')actions+=act('close','Close report','danger')
  }
  if(t.ref&&can('players'))actions+=button('profile','Player profile','',t.ref)
 }
 setMarkup(head,chat?'':!t?empty(ticket?'Loading report…':staff?'Select a report to read the conversation.':'Select a report or create a new one.'):
  '<div class="ticketHead"><strong>#'+t.id+' · '+esc(t.title)+'</strong><p>'+esc(t.status)+' · '+esc(t.reporter)+' → '+esc(t.agent||'Unassigned')+'</p><div class="row">'+actions+'</div></div>')
 const messages=chat?state.chat:t?.thread
 const nearEnd=stream.scrollHeight-stream.scrollTop-stream.clientHeight<55
 const key=chat?'chat':String(t?.id||0)
 if(form.dataset.channel!==key){form.reset();form.dataset.channel=key;stream.scrollTop=0}
 const html=(Array.isArray(messages)?messages:[]).map(m=>'<article class="deskMsg '+esc(m.kind)+'"><div><b>'+esc(m.who)+'</b><small>'+esc(({player:'PLAYER',staff:'STAFF',note:'PRIVATE NOTE',event:'STATUS'})[m.kind])+' · '+esc(new Date(m.time).toLocaleString())+'</small></div><p>'+esc(m.text)+'</p></article>').join('')
 setMarkup(stream,html||(chat?empty('Start a conversation with your team.'):''))
 if(stream.dataset.key!==key||nearEnd)stream.scrollTop=stream.scrollHeight
 stream.dataset.key=key
 form.hidden=!chat&&(!t||closed)
 const reply=chat||!staff||t?.mine
 form.elements.text.placeholder=chat?'Message staff':reply?'Write a reply':'Claim to reply, or leave a private note'
 setMarkup($('#deskButtons'),(reply?'<button class="primary" value="'+(chat?'chat':'reply')+'">'+(chat?'Send':'Reply')+'</button>':'')+(!chat&&staff?'<button value="note">Private note</button>':''))
 form.onsubmit=async e=>{
  e.preventDefault()
  const action=e.submitter?.value||(reply?(chat?'chat':'reply'):'note')
  if(!chat&&ticket!==t?.id)return
  const input=form.elements.text
  if(input.readOnly)return
  input.readOnly=true
  try{
   if(await deskSend(action,input.value)&&form.dataset.channel===key)input.value=''
  }finally{input.readOnly=false}
 }
}
async function deskSend(action,text){
 const session=epoch
 try{
  await api({op:state.personal?'inbox':'desk',action,ticket,text})
  if(session===epoch){typingUntil=0;nextPoll=Date.now()+400;setTimeout(()=>poll(),320)}
  return true
 }catch(e){toast(e.message);return false}
}
function deskClick(op,key){
 if(op==='createDesk'){
  return modal('New report','<label>Category<select name="category">'+categories.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Subject<input required name="title" maxlength="80"></label><label>What happened?<textarea required name="text" maxlength="800" rows="4" placeholder="Include relevant player IDs and location."></textarea></label><small>Only you and authorized staff can read your report. Up to three active reports.</small>','Submit report',f=>({op:'inbox',action:'create',...f}))
 }
 if(op==='changeDesk')return deskSend(key)
 if(op==='filterDesk')deskFilter=key
 ticket=op==='selectDesk'?Number(key):0
 typingUntil=0;deskRender();nextPoll=0;poll()
}

function show(){
 query='';frozen=null
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page))
 $('#title').textContent=tr(page==='Activity'?'Logs':page)
 if(page==='Server.cfg'){showConfig();return}
 let html=''
 if(['Reports','Staff chat'].includes(page))html=deskLayout()
 else if(page==='Activity')html=logView()
 else if(page==='Whitelist')html='<div class="logFilters"><input id="search" type="search" placeholder="Search name, role or reason">'+(can('joinHistory')?'<label><input id="declines" type="checkbox"> Declined only</label>':'')+'</div><div id="gatePage"></div>'
 else if(['Discord','Messages'].includes(page))html='<div id="gatePage"></div>'
 else if(page==='Overview'||page==='Console'){
  const consoleBox=card(tr("Live console"),logTools()+'<div id="feed"></div>'+(can('console')?("<form id=\"cmd\"><b>›</b><input aria-label=\""+esc(tr("VI:MP command"))+"\" placeholder=\"players, resources, refresh, ensure name…\" autocomplete=\"off\" required maxlength=\"512\"><button>"+esc(tr("Send"))+"</button></form>"):''),'<div class="row">'+button('pause',tr("Pause"))+button('copy',tr("Copy log"))+'</div>')
  html='<div class="grid"><div class="column">'+(can('logs')?consoleBox:can('players')?card(tr("Connected players"),'<div id="list"></div>'):'')+(can('monitor')?card(tr("Recent activity"),'<div id="recent"></div>',button('monitor',tr("View history"))):'')+'</div><div id="side" class="stack"></div></div>'
  if(page==='Console')html='<div class="consolePage">'+consoleBox+'</div>'
 }else if(page==='Staff'){
  const address=state.origin?.startsWith('https:')?item(state.origin+'/',tr("Share this link with your staff."),button('staffUrl',tr("Copy staff URL"))):("<p class=\"pad\">"+esc(tr("Local access only. To invite remote staff, run setup and choose option 2."))+"</p>")
  html=card(tr("Web logins"),address+'<div id="webUsers"></div>',button('webCreate',tr("Grant access"),'primary'))+
   card(tr("Staff roles"),("<p class=\"pad\">"+esc(tr("Linked accounts share one role on the web and in F11. Removing a membership restores ACE access."))+"</p><div id=\"groups\"></div>"),button('groupEdit',tr("+ Group"),'primary'))+
   card(tr("Members"),'<div id="members"></div>',button('memberEdit',tr("Assign player"),'primary'))
 }else if(page==='Monitor'){
  html='<div class="column">'+card(tr("Server history"),'<div id="charts"></div><p class="pad" id="sampleNote"></p>')+card(tr("Event history"),'<div id="events"></div>',("<div class=\"row\"><input id=\"search\" type=\"search\" placeholder=\""+esc(tr("Search events"))+"\"><select id=\"kind\"><option value=\"\">"+esc(tr("All events"))+"</option><option value=\"player\">"+esc(tr("Players"))+"</option>")+(can('resourceView')?("<option value=\"resource\">"+esc(tr("Resources"))+"</option>"):'')+("<option value=\"bridge\">"+esc(tr("Bridge"))+"</option></select></div>"))+'</div>'
 }else if(page==='Settings'){
  const m=state.maintenance
  const hints=m.locked?tr("Your JDM launcher pins these folders. Changing them also requires moving the JDM installation."):tr("Stop VI:MP before saving. Select an existing paired installation of this build. The resources folder must belong to the data directory.")
  const channels=("<div class=\"pad\"><label>"+esc(tr("VI:MP release channel"))+"<select id=\"serverChannel\"><option value=\"stable\">"+esc(tr("Stable"))+"</option><option value=\"beta\">"+esc(tr("Beta"))+"</option></select></label><p>"+esc(tr("Beta includes preview builds. Switching checks for newer versions without installing or downgrading."))+"")+(m.locked?tr(" The separate JDM startup updater follows server.cfg."):'')+'</p></div>'
  const remote=state.origin?.startsWith('https:')
  const access=remote?item(state.origin+'/','TCP '+(new URL(state.origin).port||443)+tr(" · Use separate staff accounts. Check provider and router rules if access fails."),button('staffUrl',tr("Copy staff URL"))):item(state.origin+'/',tr("Local only. To enable staff HTTPS, stop the game and panel, then run \"Start VxConsole.bat\" setup. Opening a firewall port alone will not work."))
  html='<div class="stack settings">'+card(tr("Web access"),access)+card(tr("Software updates"),channels+'<div id="versions"></div>',button('versions',tr("Check now")))+
   card(tr("Server folders"),'<form class="pad" id="paths"><div id="diagnostics"></div><p>'+hints+'</p>'+field(tr("Server folder · vimp-server.exe"),'root','',m.root)+field(tr("Data folder · server.cfg"),'data','',m.data)+field(tr("Resources folder"),'resources','',m.resources)+(m.locked?'':("<button class=\"primary\">"+esc(tr("Save paths"))+"</button>"))+'</form>')+
   card(tr("Update protection"),("<p class=\"pad\">"+esc(tr("VI:MP updates replace only vimp-server.exe and record the previous build in server-updates. Your server.cfg, resources, database and keys stay in place. VxConsole backups are stored in private/self-backups."))+"</p>"))+'</div>'
 }else if(page==='Schedule'){
  html=card(tr("Daily schedule · UTC"),("<form id=\"schedule\" class=\"pad\"><p>"+esc(tr("Enter one restart time per line in 24-hour format. Warnings go out 15, 10, 5, 3, 2 and 1 minute before each restart."))+"</p>")+area(tr("Restart times · e.g. 04:00"),'times',state.times.join('\n'))+area(tr("Announcements · one per line, e.g. 18:30 Welcome to the server"),'broadcasts',state.broadcasts.map(b=>b.time+' '+b.text).join('\n'))+("<button class=\"primary\">"+esc(tr("Save schedule"))+"</button></form>"))
 }else html=card(page,'<div id="list"></div>','<div class="row"><input id="search" type="search" placeholder="Filter '+page.toLowerCase()+'">'+(['Players','Bans'].includes(page)&&can('offlineBan')&&can('ban')?button('offlineSearch','Offline players'):'')+(page==='Resources'?(can('updates')?button('check',tr("Check updates")):'')+(can('resources')?button('refresh',tr("Refresh")):''):'')+'</div>')
 $('#content').innerHTML=html
 gamePickers($('#content'))
 if($('#sourceFilter'))for(const id of ['#sourceFilter','#logQuery','#severity'])$(id).oninput=()=>{
  const feed=$('#feed')
  const refresh=()=>{if(feed.isConnected){delete feed.dataset.last;refreshFeed(feed)}}
  clearTimeout(searchTimer)
  if(id==='#logQuery')searchTimer=setTimeout(refresh,90)
  else refresh()
 }
 for(const id of ['#kind','#logGroup','#logPeriod','#declines'])if($(id))$(id).onchange=update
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
function canAssign(p){
 const {members,groups,web,actor}=state.staff
 const old=members.find(m=>m.id===p.member)
 return p.member&&p.member!==actor&&(!old||groups.some(g=>g.id===old.group&&g.assign))&&!web.some(u=>u.member===p.member&&u.self)
}
function selectStaff(label,key,options,current='',required=true){
 return '<label>'+esc(tr(label))+'<select aria-label="'+esc(tr(label))+'" name="'+key+'" '+(required?'required':'')+'>'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(current===id?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'
}
function rolePicker(key,current=''){
 const roles=state.staff.groups.filter(g=>g.assign).map(g=>[g.id,g.name])
 return selectStaff("Web role",key,[['',tr("Choose…")],...roles],current)
}
function playerChoice(p){return [p.ref,'#'+p.id+' · '+p.name]}
async function openProfile(ref){
 const previous=page,session=epoch
 try{
  const p=await api({op:'profile',ref})
  if(!active||previous!==page||session!==epoch||$('dialog[open]')||!state.players.some(q=>q.ref===ref))return
  const stat=(k,v)=>'<div><small>'+esc(tr(k))+'</small><strong>'+esc(v)+'</strong></div>'
  const identity=(label,value)=>value?'<div class="profileId"><small>'+esc(tr(label))+'</small><code>'+esc(value)+'</code>'+button('copyProfile','Copy','',value)+'</div>':''
  const facts=stat('Server ID','#'+p.id)+stat('Ping',p.ping==null?'—':p.ping+' ms')+stat('Observed',duration(Math.max(0,Math.floor((p.clock-p.since)/1000))))+
   (p.group?stat('Staff role',p.group+' · '+p.source):'')+(p.access?stat('Whitelist',tr(p.access)):'')
  const history=Array.isArray(p.history)?p.history:[]
  const entries=p.history?'<h3>'+esc(tr('Recent staff activity'))+'</h3><div class="caseRows">'+(history.map(h=>'<article><small>'+esc(new Date(h.time).toLocaleString())+' · '+esc(h.who)+'</small><p><b>'+esc(h.op==='note'?tr('Note'):tr('Requested')+' · '+h.op)+'</b> '+esc(h.text)+'</p></article>').join('')||empty(tr('No entries yet.')))+'</div>':''
  const actions=playerActions({...state.players.find(q=>q.ref===ref),...p},state)
  const body='<div class="profile"><div class="profileStats">'+facts+'</div>'+identity('License',p.license)+identity('ACE',''+(p.license?'identifier.'+p.license:''))+identity('Discord',p.discord)+
    '<div class="row">'+actions+'</div>'+entries+(p.notes?area(tr('Private staff note'),'text'):'')+'</div>'
  modal(p.name,body,tr('Save note'),f=>({op:'playerNote',ref,text:f.text}))
  if(p.notes){
   const note=$('#modal textarea')
   note.required=true;note.maxLength=240
  }else{
   $('#modal .primary').remove()
   $('#modal [data-op=cancel]').textContent=tr('Close')
   submit=()=>null
  }
 }catch(e){toast(e.message)}
}
async function copyPosition(text){
 try{
  await navigator.clipboard.writeText(text)
  toast(tr('Coordinates copied')+' · '+text)
 }catch{
  const dialog=$('#coordinateBox'),input=dialog.querySelector('input')
  await nui('coordinateFocus',{on:true})
  input.value=text
  dialog.showModal();input.focus();input.select()
 }
}
if(game){
 const dialog=document.createElement('dialog')
 dialog.id='coordinateBox'
 dialog.innerHTML='<h2>'+esc(tr("Coordinates"))+'</h2><p>'+esc(tr('Press Ctrl+C to copy'))+'</p><input aria-label="Coordinates" readonly><footer><button type="button">'+esc(tr('Close'))+'</button></footer>'
 document.body.append(dialog)
 dialog.querySelector('button').onclick=()=>dialog.close()
 dialog.onclose=()=>nui('coordinateFocus',{on:false})
}

function playerActions(p,s){
 const tools={teleport:tr("Go to"),bring:tr("Bring"),passenger:tr("Join vehicle"),revivePlayer:tr("Revive")}
 const movement=game&&String(p.id)!==String(s.selfId)?Object.entries(tools).filter(([op])=>s.tools?.[op]).map(([op,label])=>button(op,label,'',p.ref)).join(''):''
 const controls=movement+(can('manualAccess')?button('accessAdd','Whitelist','',p.ref):'')+(can('moderate')?['Message','Warn','Kick'].map(k=>button(k.toLowerCase(),k,k==='Kick'?'danger':'',p.ref)).join(''):'')+(can('ban')?button('ban',tr("Ban"),'danger',p.ref):'')+(can('staff')&&p.member&&p.member!==s.staff?.actor&&canAssign(p)?button('memberEdit',tr("Staff group"),'',p.ref):'')
 return controls
}
function playerRow(p,s){
 const controls=playerActions(p,s)
 const details=(p.ping==null?tr("Connected"):p.ping+' ms')+(p.since?tr(" · observed ")+duration(Math.max(0,Math.floor((s.clock-p.since)/1000))):'')
 return '<div class="item playerEntry"><div><b>'+esc('#'+p.id+' · '+p.name)+'</b><p>'+esc(details)+'</p></div><div class="row">'+button('profile','View player','',p.ref)+controls+'</div></div>'
}
function update(){
 if($("#deskForm"))return deskRender()
 if($("#timeline"))return timeline(state)
 const s=state,feed=$('#feed'),list=$('#list')
 if($('#gatePage')&&s.community)setMarkup($('#gatePage'),page==='Whitelist'&&!s.community.entries&&!s.community.attempts?empty(tr('Loading…')):accessPages())
 if($('#groups')&&s.staff){
  const {groups,members,web=[]}=s.staff
  const roleName=id=>groups.find(g=>g.id===id)?.name||tr("Unknown")
  const writable=u=>u.manage&&(!u.member||u.member!==s.staff.actor)
  setMarkup($('#webUsers'),web.map(u=>{
   const linked=members.find(m=>m.id===u.member)
   const actions=writable(u)?button('webRole',u.self?tr("Link player"):tr("Edit"),'',u.name)+(u.self?'':button('webRemove',tr("Revoke"),'danger',u.name)):''
   return item(u.name,roleName(u.role)+(linked?' · '+linked.name:''),actions)
  }).join('')||empty(tr("No staff logins yet. Grant access to create one.")))
  setMarkup($('#groups'),groups.map(g=>{
   const used=members.some(m=>m.group===g.id)||web.some(u=>u.role===g.id)
   const actions=(can('owner')?button('discordMap','Discord','',''+g.id):'')+(g.edit?button('groupEdit',tr("Edit"),'',g.id)+(used||g.discord?'':button('groupDelete',tr("Delete"),'danger',g.id)):'')
   return item(g.name,g.rights.length+tr(" permissions · ")+members.filter(m=>m.group===g.id).length+tr(" members"),actions)
  }).join(''))
  setMarkup($('#members'),members.map(m=>{
   const u=web.find(u=>u.member===m.id)
   const edit=groups.some(g=>g.id===m.group&&g.assign)&&m.id!==s.staff.actor&&!u?.self
   return item(m.name,roleName(m.group)+(u?' · '+u.name:''),edit?(u?button('webRole',tr("Edit"),'',u.name):'')+button('memberRemove',tr("Remove"),'danger',m.id):'')
  }).join('')||empty(tr("Assign an online player here or from Players.")))
 }

 if($('#recent'))setMarkup($('#recent'),activityRows(s,4))
 if($('#events')){
  setMarkup($('#events'),activityRows(s,150,$('#kind').value))
  setMarkup($('#charts'),graph(s,'players',tr("PLAYERS"))+graph(s,'running',tr("RUNNING RESOURCES"))+graph(s,'memory',tr("HOST MEMORY"),'%')||empty(tr("Waiting for the first sample.")))
  $('#sampleNote').textContent=s.samples.length+tr(" sample")+(s.samples.length===1?'':'s')+tr(" · every 30 seconds while connected · peak ")+s.peak+tr(" players since panel startup")
 }
 if($('#versions')){
  const m=s.maintenance
  setMarkup($('#diagnostics'),diagnostics(m))
  const parts=item(tr("VI:MP server  ·  ")+(m.version||tr("Unknown"))+'  /  '+m.channel,systemMessage(m.serverNote),button('serverUpdate',tr("Update now"),'primary'))+
   item('VxConsole  ·  '+m.current,m.repo+' · '+systemMessage(m.consoleNote),button('selfUpdate',tr("Update console")))+
   '<p class="pad">'+esc(m.checking?tr("Checking releases…"):m.updatedAt?tr("Checked ")+new Date(m.updatedAt).toLocaleString(lang)+tr(" · every 6 hours"):tr("Waiting for check"))+'</p>'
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
  const power=(can('power')&&s.phase==='Offline'?button('start',tr("Start server"),'primary'):'')+(can('restart')&&s.uptime?button('restart',tr("Restart server")):'')+(can('power')&&s.phase!=='Offline'?button('stop',tr("Stop server"),'danger'):'')
  const t=new Date(s.clock).toISOString().slice(11,16),next=s.times.find(x=>x>t)||s.times[0]
  const timer=can('restart')&&s.live&&!s.countdown?button('countdown',tr("Restart with warning")):''
  const side=(power?card(tr("Server controls"),'<div class="power">'+power+timer+'</div>'):'')+listingCard(s)+versionCard(s)+card(tr("Operations"),(can('schedule')?item(next?next+' UTC':tr("None scheduled"),tr("Daily restart · ")+t+tr(" UTC now")):'')+item(s.live?tr("Connected"):tr("Disconnected"),tr("Game bridge")+(s.live?tr(" · syncing"):tr(" · check resource"))))
  if($('#side').dataset.view!==side){$('#side').innerHTML=side;$('#side').dataset.view=side}
 }
 if(!list)return
 let rows=[]
 if(['Players','Overview'].includes(page))rows=s.players.filter(p=>match(p.name,p.id)).map(p=>playerRow(p,s))
 if(page==='Resources')rows=resourceRows(s,match)
 if(page==='Bans')rows=s.bans.filter(b=>match(b.name,b.text)).map(b=>item(b.name,b.text+' · '+(b.expires?new Date(b.expires).toLocaleString(lang):tr("Permanent")),button('unban',tr("Revoke"),'',b.ref)))
 if(page==='Bans'&&can('offlineBan'))rows=asRows(s.offlineBans).filter(b=>match(b.name,b.text,b.staff)).map(b=>item(b.name+' · Offline ban',b.text+' · '+b.staff+' · '+(b.expires?when(b.expires):tr('Permanent')),button('offlineRevoke','Revoke','',b.ref))).concat(rows)
 const html=rows.join('')||empty(!s.live&&page!=='Activity'?tr("Waiting for the game bridge."):tr("No matching entries."))
 if(list.lastRows!==html){list.innerHTML=html;list.lastRows=html}
}
function modal(title,html,label,fn){
 $('#modal').innerHTML='<h2>'+esc(tr(title))+'</h2>'+html+'<p class="bad" id="problem"></p><footer>'+button('cancel',tr("Cancel"))+'<button class="primary">'+esc(label)+'</button></footer>'
 gamePickers($('#modal'))
 submit=fn;$('dialog').showModal()
}
$('dialog').addEventListener('close',()=>{
 if(!$('dialog').open&&($('#staffSecret')||$('#modal [name=token]'))){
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
 b.textContent=tr("Working…")
 $('#problem').textContent=''
 try{
  const request=submit(Object.fromEntries(new FormData(e.target)))
  if(!request)return
  if(request.op==='apply')e.target.inert=true
  const result=await api(request)
  if(b.isConnected)$('dialog').close()
  if(request.op==='inbox'&&b.isConnected){
   ticket=Number(result);deskFilter='Active';typingUntil=0;toast('Report #'+ticket+' submitted');nextPoll=0;setTimeout(()=>poll(),350);return
  }
  if(result?.password&&staffWrites.has(request.op)){
   if(!active||!b.isConnected)return
   const box=$('#modal')
   box.innerHTML=("<h2>"+esc(tr("Login created"))+"</h2><p>"+esc(tr("Send this privately. The password is shown once."))+"</p><label>"+esc(tr("Staff login"))+"<textarea id=\"staffSecret\" readonly rows=\"5\"></textarea></label><footer>")+button('cancel',tr("Done"))+button('copyStaff',tr("Copy login"),'primary')+'</footer>'
   $('#staffSecret').value=(result.origin?.startsWith('https:')?result.origin+'/\n':tr("Local panel only\n"))+tr("Username: ")+result.name+tr("\nRole: ")+result.role+tr("\nPassword: ")+result.password
   submit=null
   $('dialog').showModal()
   return
  }
  if(request.op==='offlineBan'||request.op==='offlineRevoke'){
   typingUntil=0;toast(result);nextPoll=0;setTimeout(poll,320);return
  }
  if(request.op==='cfgSave'){
   cfgDraft=null
   if(active&&page==='Server.cfg')showConfig()
   toast(tr("server.cfg saved · backup ")+result.backup)
   return
  }
  typingUntil=0
  if(['resource','refresh'].includes(request.op))nextPoll=Date.now()+1500
  toast(result);poll()
 }catch(err){if(b.isConnected)$('#problem').textContent=systemMessage(err.message);else toast(err.message)}
 finally{e.target.inert=false;b.disabled=false;b.textContent=caption}
}
async function run(a){
 try{const r=await api(a);toast(r);poll();return true}catch(e){toast(e.message);return false}
}
$('#announce').onclick=()=>modal(tr("Server announcement"),area(tr("Message for all connected players"),'text'),tr("Broadcast"),f=>({op:'announce',...f}))
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.page){page=b.dataset.page;show();poll();return}
 const {op,key}=b.dataset
 if(!op)return
 if(op==='readAlerts'||op==='openAlert')return handleAlert(op,key)
 if(['createDesk','changeDesk','selectDesk','filterDesk'].includes(op))return deskClick(op,key)
 if(op==='directGrant')return grantKnown(key)
 if(op==='offlineSearch')return offlineSearch()
 if(op==='offlineRevoke'){
  const record=asRows(state.offlineBans).find(x=>x.ref===key)
  if(record)return modal('Revoke ban · '+record.name,'<p>Normal whitelist checks will still apply.</p>','Revoke ban',()=>({op,ref:key}))
  return
 }
 if(op==='copyTimeline'){
  const text=$('#timeline').copyText
  if(!text)return toast('No matching events')
  try{await navigator.clipboard.writeText(text);toast('Filtered logs copied')}
  catch{modal('Copy filtered logs','<textarea readonly rows="8">'+esc(text)+'</textarea>','Close',()=>null);$('#modal .primary').remove();$('#modal textarea').select()}
  return
 }
 if(op==='discordGuide')return discordGuide()
 if(['discordConnect','discordRemove','discordRefresh','discordMap','saveWhitelist','accessAdd','accessRemove','editMessage','insertTag','defaultText'].includes(op))return accessDialog(op,key)
 if(op==='profile')return openProfile(key)
 if(op==='copyProfile'){
  try{await navigator.clipboard.writeText(key);toast(tr("Copied"))}
  catch{const range=document.createRange();range.selectNodeContents(b.previousElementSibling);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);toast(tr("Press Ctrl+C to copy"))}
  return
 }
 if(op==='utility')return tool({op:key})
 if(['teleport','bring','passenger','revivePlayer'].includes(op)){
  const p=state.players.find(x=>x.ref===key)
  if(!p)return toast(tr("Player left"))
  const note={teleport:tr("Move to this player on foot."),bring:tr("Move this player to you. They must be on foot."),passenger:tr("Join an available passenger seat in this player’s vehicle."),revivePlayer:tr("Send a revive request.")}
  return modal(b.textContent+' · #'+p.id+' '+p.name,'<p>'+note[op]+'</p>',tr("Confirm"),()=>({op,target:String(p.id),ref:key}))
 }
 if(op==='webCreate'||op==='webRole'){
  const creating=op==='webCreate',u=creating?null:state.staff.web.find(x=>x.name===key)
  const linked=u?.member&&state.staff.members.find(m=>m.id===u.member)
  const online=state.players.filter(p=>canAssign(p)&&!state.staff.web.some(x=>x.member===p.member))
  const link=linked?[['',linked.name],['unlink',tr("Unlink player")]]:[['',tr("Web only")],...online.map(playerChoice)]
  const choose=selectStaff("Player",'ref',link,'',false)
  const role=u?.self?'<p>'+esc(state.staff.groups.find(g=>g.id===u.role).name)+'</p>':rolePicker('role',u?.role)
  const hint=creating?tr("Pick a player to use their name or enter a username. A password will be shown once."):tr("Linked accounts share one role on the web and in F11. Removing a membership restores ACE access.")
  return modal(creating?tr("Grant staff access"):tr("Edit")+' · '+key,choose+(creating?field(tr("Username"),'name',tr("Automatic for players"),'',false):'')+role+'<p>'+esc(hint)+'</p>',creating?tr("Create login"):tr("Save role"),f=>({op,name:creating?f.name:key,role:u?.self?u.role:f.role,ref:f.ref}))
 }
 if(op==='webRemove')return modal(tr("Revoke access for ")+key,'<p>'+esc(tr("Remove the login and linked membership? ACE access will apply."))+'</p>',tr("Revoke access"),()=>({op,name:key}))
 if(op==='groupEdit'){
  const g=state.staff.groups.find(g=>g.id===key)
  const groups={'Players & moderation':'players licenses moderate ban offlineBan reports staffChat','Access & whitelist':'staff whitelist manualAccess joinHistory messages','Logs & server':'monitor audit logs console resourceView resources updates cfg power restart schedule announce','In-game tools':'noclip reviveSelf revivePlayer teleport bring passenger heal repair flip'}
  const remaining=new Set(Object.keys(state.staff.capabilities))
  const section=(name,keys)=>{
   const controls=keys.filter(k=>remaining.delete(k)).map(k=>'<label><input type="checkbox" name="'+k+'" '+(g?.rights.includes(k)?'checked':'')+'>'+esc(tr(state.staff.capabilities[k]))+'</label>').join('')
   return controls?'<h3>'+esc(tr(name))+'</h3><div class="staffChecks">'+controls+'</div>':''
  }
  const choices=Object.entries(groups).map(([name,keys])=>section(name,keys.split(' '))).join('')+section('Other permissions',[...remaining])
  modal(g?tr('Edit staff group'):tr('New staff group'),field(tr('Group name'),'name','Support',g?.name||'')+'<p>Assigned players get F11 access. Offline bans require Ban and unban. Join history and manual grants are separate permissions.</p>'+choices,tr('Save group'),f=>({op:'groupSave',name:f.name,group:key,rights:Object.keys(state.staff.capabilities).filter(k=>f[k])}))
  const online=$('#modal [name=ban]'),offline=$('#modal [name=offlineBan]')
  if(online&&offline){
   offline.onchange=()=>{if(offline.checked)online.checked=true}
   online.onchange=()=>{if(!online.checked)offline.checked=false}
  }
  return
 }
 if(op==='memberEdit'){
  const players=state.players.filter(p=>canAssign(p)&&(!key||p.ref===key))
  if(!players.length)return toast(tr("No eligible players online"))
  const old=key&&state.staff.members.find(m=>m.id===players[0].member)
  const pick=selectStaff("Player",'ref',[['',tr("Choose…")],...players.map(playerChoice)],key||'')
  return modal(tr("Assign staff group"),pick+rolePicker('group',old?.group)+'<p>'+esc(tr("New members get a web login. Linked members keep their password."))+'</p>',tr("Assign"),f=>({op:'memberAssign',...f}))
 }
 if(op==='groupDelete'||op==='memberRemove')return modal(b.textContent,op==='groupDelete'?tr("Delete this empty group?"):tr("Remove the login and linked membership? ACE access will apply."),tr("Confirm"),()=>({op,group:key,member:key}))
 if(op==='copyStaff'){
  const value=$('#staffSecret')
  try{await navigator.clipboard.writeText(value.value);toast(tr("Staff login copied"))}catch{value.select();toast(tr("Press Ctrl+C to copy"))}
  return
 }
 if(op==='staffUrl'&&state.origin?.startsWith('https:')){
  try{await navigator.clipboard.writeText(state.origin+'/');toast(tr("Staff URL copied"))}
  catch{toast(tr("Copy the address shown under Web access"))}
  return
 }
 if(op==='cancel')return $('dialog').close()
 if(op==='versionDetail')return jumpToVersions(key)
 if(op==='monitor'&&can('monitor')){page='Monitor';show();poll();return}
 if(op==='pause'){
  frozen=frozen?null:lines.slice()
  b.textContent=frozen?tr("Resume"):tr("Pause")
  b.classList.toggle('paused',!!frozen)
  if(!frozen){delete $('#feed').dataset.last;refreshFeed($('#feed'))}
  return
 }
 if(op==='countdown')return modal(tr("Restart with warning"),("<p>"+esc(tr("Players receive an announcement now and reminders before the restart. You can cancel from the dashboard."))+"</p><label>"+esc(tr("Delay"))+"<select name=\"minutes\">")+[1,5,10,15,30,60].map(n=>'<option '+(n===5?tr("selected "):'')+'value="'+n+'">'+n+' min</option>').join('')+'</select></label>',tr("Start countdown"),f=>({op,minutes:Number(f.minutes)}))
 if(op==='cancelCountdown')return run({op})
 if(op==='versions')return run({op})
 if(op==='serverUpdate'){
  const tag=state.maintenance.serverTag,cycle=Boolean(state.uptime)
  return modal(tr("Update VI:MP to ")+tag+'?',("<p>"+esc(tr("Download and verify the official Windows release, back up the current executable and replace it."))+"")+(cycle?tr(" All players will disconnect when the server restarts."):tr(" The server will stay offline."))+(""+esc(tr(" If installation fails after stopping, check the backup before starting."))+"</p>"),tr("Update now"),()=>({op,tag,cycle}))
 }
 if(op==='selfUpdate'){
  const {consoleTag:tag,commit,repo}=state.maintenance
  if(state.phase!=='Offline')return toast(tr("Stop VI:MP before updating VxConsole."))
  return modal(tr("Install VxConsole ")+tag+'?',("<p>"+esc(tr("Review the release on "))+"")+esc(repo)+'. This installs new code on your host.</p><p>'+esc(state.maintenance.locked?tr("Restart panel"):tr("Overview")+" → "+tr("Start server"))+' </p><pre>'+esc(commit)+'</pre>',tr("Install update"),()=>({op,tag,commit}))
 }
 if(op==='copy'){
  try{await navigator.clipboard.writeText(visibleLogs().map(l=>l.text).join('\n'));toast(tr("Log copied"))}catch{toast(tr("Clipboard unavailable"))}
  return
 }
 if(['check','refresh','start'].includes(op))return run({op})
 if(['message','warn','kick','ban'].includes(op)){
  const p=state.players.find(p=>p.ref===key)
  if(!p)return
  return modal(b.textContent+' · '+p.name,area(tr("Message or reason"),'text')+(op==='ban'?field(tr("Duration in hours · 0 for permanent"),'hours','','0'):''),b.textContent,f=>({op,ref:key,...f}))
 }
 if(op==='link')return releaseSettings(key)
 if(['preview','unlink','rollback'].includes(op)&&$('dialog').open)$('dialog').close()
 if(op==='preview'){
  const label=b.textContent;b.disabled=true;b.textContent=tr("Checking…")
  try{
   const p=await api({op,name:key})
   if(!active)return
   if(page==='Resources'&&!$('dialog[open]'))reviewFiles(p)
  }catch(err){toast(err.message)}finally{b.disabled=false;b.textContent=tr(label)}
  return
 }
 const resource=op.startsWith('res')&&op!=='restart'
 const action=resource?{op:'resource',name:key,verb:op.slice(3).toLowerCase()}:{op,name:key,ref:key}
 const warning=op==='rollback'?tr("Restore the previous release and retain current configuration and protected files. The current folder will be backed up."):op==='restart'||op==='stop'?tr("All connected players will disconnect. The web panel stays online."):tr("Confirm this action on the server.")
 modal(b.textContent+(key?' · '+key:''),'<p>'+warning+'</p>',tr("Confirm"),()=>action)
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
  let actions=!can('resources')||system||!s.live||r.state==='Unavailable'?'':(running?['Restart','Stop']:['Start']).map(k=>button('res'+k,tr(k),k==='Stop'?'danger':'',key)).join('')
  if(can('updates')){
   if(system)actions=button('versionDetail','Settings','','panel')
   else if(key!=='jdm_admin'){
    const updates=(hasUpdate(u)?button('preview',tr("Update"),'primary',key):'')+button('link',tr("+Updater"),'',key)
    actions='<span class="resourceActions">'+updates+'</span>'+(actions?'<span class="resourceActions">'+actions+'</span>':'')
   }
  }
  return '<div class="resourceRow"><strong title="'+esc(u?.repo||key)+'">'+esc(key)+'</strong><div class="rMeta"><span class="'+(running?'running':'')+'">'+esc(tr(r.state))+'</span><code>'+esc(version)+'</code></div><div class="row">'+(u?.error?'<span class="bad" title="'+esc(systemMessage(u.error))+("\">"+esc(tr("Check failed"))+"</span>"):'')+actions+'</div></div>'
 })
}
async function releaseSettings(key){
 const u=state.links.find(x=>x.name===key)
 if(u){
  const controls=button('preview',tr("Review files"),'',key)+(u.backup?button('rollback',tr("Rollback"),'',key):'')+button('unlink',tr("Unlink"),'danger',key)
  modal(tr("Updater · ")+key,'<p>GitHub · '+esc(u.repo+(u.folder?' / '+u.folder:''))+'</p><p>'+esc((u.tag||tr("Unknown"))+' → '+u.latest)+(u.partial?' · '+u.partial+tr(" skipped"):'')+'</p>'+
   (u.error?'<p class="bad">'+esc(systemMessage(u.error))+'</p>':'')+'<div class="row">'+controls+'</div>'+
   field(tr("Additional protected paths · comma-separated"),'extra','shared/custom.lua, translations',u.extra.join(', '),false)+
   ("<p>"+esc(tr("Configuration files stay locked. Save changes before reviewing files."))+"</p>"),tr("Save protection"),f=>({op:'protect',name:key,extra:f.extra}))
  return
 }
 const html=field(tr("GitHub repository or release URL"),'url','https://github.com/owner/repo/releases')+
  ("<p id=\"detected\">"+esc(tr("Reading installed manifest…"))+"</p>")+
  field(tr("Additional protected paths · comma-separated"),'extra','shared/custom.lua, translations','',false)+
  ("<details><summary>"+esc(tr("Advanced options"))+"</summary>")+field(tr("Installed tag"),'tag','Auto-detect','',false)+field(tr("GitHub subfolder"),'folder','Auto-detect','',false)+'</details>'
 modal(tr("Updater · ")+key,html,tr("Link GitHub"),f=>({op:'link',name:key,...f}))
 const form=$('#modal'),url=form.elements.url,note=$('#detected')
 form.autocomplete='off';form.spellcheck=false;url.focus()
 try{
  const data=await api({op:'discover',name:key})
  if(!note.isConnected)return
  if(!url.value)url.value=data.url
  note.textContent=(data.version?tr("Installed ")+data.version+'. ':'')+tr("Verify the publisher before linking. Configuration files stay protected.")
 }catch(e){note.textContent=systemMessage(e.message)}
}
function reviewFiles(p){
 const cycle=Boolean(state.uptime)
 const labels={add:tr("Add"),replace:tr("Replace"),conflict:tr("Local edit"),remove:tr("Remove"),keep:tr("Locked")}
 const rows=p.rows.map((r,i)=>'<div class="fileRow '+r.kind+'"><label><input type="checkbox" data-index="'+i+'" '+(r.locked?'disabled':r.kind==='conflict'?'':'checked')+'><span>'+labels[r.kind]+'</span><code>'+esc(r.file)+'</code></label>'+(r.locked?'':button('compare',tr("Diff"),'',String(i)))+'</div>').join('')
 const intro=("<p>"+esc(tr("Checked files follow GitHub, including marked removals. Unchecked files stay as they are. Configuration and protected paths are locked."))+"</p>")
 const tools='<div class="reviewTools">'+button('keepAll',tr("Keep all"))+button('replaceAll',tr("Use GitHub for all"))+'<b id="picked"></b></div>'
 const warning=cycle?("<p class=\"bad\">"+esc(tr("Installing disconnects all players. VI:MP restarts after a successful update."))+"</p>"):("<p>"+esc(tr("VI:MP will remain offline."))+"</p>")
 modal(p.name+' → '+p.tag,intro+tools+'<div id="fileRows">'+(rows||empty(tr("No file differences")))+("</div><small>"+esc(tr("Commit "))+"")+esc(p.commit)+'</small>'+warning,cycle?tr("Stop, install & start"):tr("Install selected"),()=>({op:'apply',id:p.id,name:p.name,cycle,selected:chosen()}))
 const list=$('#fileRows'),boxes=[...list.querySelectorAll('input:not(:disabled)')]
 const chosen=()=>boxes.filter(el=>el.checked).map(el=>Number(el.dataset.index))
 function count(){
  const ids=chosen(),removed=ids.filter(i=>p.rows[i].kind==='remove').length
  $('#picked').textContent=ids.length+tr(" selected · ")+removed+tr(" removals")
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
  if(row.querySelector('pre')){row.querySelector('pre').remove();b.textContent=tr("Diff");return}
  const pre=document.createElement('pre')
  pre.textContent=tr("Comparing…");row.append(pre);b.textContent=tr("Hide")
  try{
   const d=await api({op:'compare',name:p.name,id:p.id,index:Number(b.dataset.key)})
   pre.textContent=tr("Local ")+d.local+tr(" bytes   /   GitHub ")+d.release+tr(" bytes\n")
   if(!d.rows)pre.append(tr("Binary or large file. Text preview unavailable."))
   else for(const [op,n,text] of d.rows){
    const span=document.createElement('span')
    span.className=op==='+'?'running':'bad'
    span.textContent=op+' '+n+'  '+text+'\n'
    pre.append(span)
   }
   if(d.truncated)pre.append(tr("Preview truncated. Review the complete file before replacing."))
  }catch(err){pre.textContent=systemMessage(err.message)}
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
 const html=card('server.cfg',("<div class=\"cfgTools\"><input type=\"search\" id=\"cfgFind\" placeholder=\""+esc(tr("Find a line, setting or resource"))+"\" aria-label=\""+esc(tr("Search configuration"))+"\"><button id=\"cfgNew\">"+esc(tr("+ Line"))+"</button></div><div id=\"cfgLines\">"+esc(tr("Reading server.cfg…"))+"</div><div id=\"cfgFoot\"><span id=\"cfgCount\"></span><button id=\"cfgReview\" class=\"primary\" disabled>"+esc(tr("Review changes"))+"</button></div>"),("<button id=\"cfgReload\">"+esc(tr("Reload"))+"</button>"))+
 card(tr("VI:MP options"),("<div class=\"cfgTools\"><input id=\"cfgSearch\" type=\"search\" placeholder=\""+esc(tr("Search options, e.g. ped amounts"))+"\" aria-label=\""+esc(tr("Search VI:MP options"))+"\"><select id=\"cfgFilter\" aria-label=\""+esc(tr("Option status"))+"\"><option value=\"\">"+esc(tr("All"))+"</option><option value=\"Missing\">"+esc(tr("Missing"))+"</option><option value=\"Active\">"+esc(tr("Active"))+"</option><option value=\"Commented\">"+esc(tr("Commented"))+"</option></select></div><p id=\"cfgSource\">"+esc(tr("Checking installed build…"))+"</p><div id=\"cfgOptions\"></div>"),("<button id=\"cfgRefresh\">"+esc(tr("Refresh"))+"</button>"))
 $('#content').innerHTML='<div class="cfgGrid">'+html+("</div><p class=\"cfgNote\">"+esc(tr("Edits stay in this tab until you review and save. Sensitive and panel startup lines are locked. Command-line flags can override settings. Included files are separate. Saving never restarts VI:MP."))+"</p>")
 const list=$('#cfgLines'),catalog=$('#cfgOptions'),source=$('#cfgSource')
 let doc,options=[],timer,sequence=0
 $('#cfgReload').onclick=()=>{
  if(cfgChanges().length&&!confirm(tr("Discard the unsaved draft and read server.cfg from disk?")))return
  cfgDraft=null;showConfig()
 }
 async function fetchOptions(refresh){
  const seq=++sequence
  source.textContent=tr("Fetching the example for your build…")
  try{
   const data=await api({op:'cfgOptions',refresh})
   if(!list.isConnected||seq!==sequence)return
   options=data.options
   source.innerHTML=(data.url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(data.url)+'">'+esc(data.source)+'</a>':esc(data.source))+' · '+options.length+tr(" examples")
   if(!options.length)source.textContent=tr("No matching example available. Check GitHub access and the installed version.")
   if(doc)renderOptions()
  }catch(e){source.textContent=systemMessage(e.message)}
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
 }catch(e){list.textContent=systemMessage(e.message);return}
 const rows=doc.rows
 const control=(act,label,title=label)=>'<button type="button" data-cfg="'+act+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+esc(tr(label))+'</button>'
 function updateCount(){
  const n=cfgChanges().length
  $('#cfgCount').textContent=n?n+tr(" unsaved change")+(n===1?'':'s'):rows.length+tr(" lines · saved")
  $('#cfgReview').disabled=!n
 }
 function drawRow(i){
  const row=rows[i],value=row.value,locked=row.original===null,deleted=value===null&&!locked
  const el=row.el||document.createElement('div')
  row.el=el;el.dataset.index=i
  el.className='cfgLine'+(value!==row.original?tr(" modified"):'')+(deleted?tr(" deleted"):'')
  const label=row.index<0?'+':i+1
  const off=/^\s*(#|\/\/)/.test(value)
  el.innerHTML='<small>'+label+'</small>'+(locked?'<span>'+esc(row.masked||tr("Protected"))+(""+esc(tr(" · edit on the host"))+"</span>"):deleted?'<del>'+esc(row.original||tr("New line"))+'</del>'+control('undo',tr("Undo")):
   '<input aria-label="Configuration line '+label+'" spellcheck="false" autocomplete="off" maxlength="4096" value="'+esc(value)+'">'+control('hash',off?tr("On"):'#',off?tr("Uncomment line"):tr("Comment out line"))+control('copy','⧉',tr("Copy line"))+control('remove','×',tr("Remove line")))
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
  try{await navigator.clipboard.writeText(line);toast(tr("Copied to clipboard"))}
  catch{modal(tr("Copy line"),'<textarea readonly>'+esc(line)+'</textarea>',tr("Close"),()=>null);$('#modal .primary').remove();$('#modal textarea').select()}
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
  if(keys.has('vimp_npc_max')&&!options.some(o=>o.key==='vimp_npc_max'))entries.unshift({section:tr("Local setting"),key:'vimp_npc_max',cmd:'set vimp_npc_max',local:true,tip:tr("Pedestrian / NPC limit in your file. This build’s example does not document it. It may have no effect.")})
  const html=[]
  for(const [id,o] of entries.entries()){
   const term=(o.key+' '+o.cmd+' '+tr(o.tip)+' '+o.tip+' '+o.section).toLowerCase()
   if(q&&!term.includes(q)&&!(ped&&/npc|pedestrian|vimp_world_mode|vimp_ped_/.test(term)))continue
   const hits=keys.get(cfgLine(o.cmd).key)||[],live=hits.filter(x=>!x.off)
   const status=live.length?'Active':hits.length?'Commented':'Missing'
   if(filter&&filter!==status)continue
   const hit=live[0]||hits[0],locked=o.locked
   const actions=locked?("<small>"+esc(tr("Host edit only"))+"</small>"):hit?control('find',tr("Find"))+control('toggle',hit.off?tr("Enable"):'# Disable')+control('delete',tr("Remove")):control('add',tr("+ Add"))
   html.push('<article data-option="'+id+'" data-hit="'+(hit?.i??'')+'"><div><small>'+esc(tr(o.section))+'</small><b class="'+(live.length?'running':'')+'">'+esc(tr(status))+(live.length>1?' × '+live.length:'')+'</b></div><code>'+esc(o.local?rows[hit.i].value:o.cmd)+'</code><p>'+esc(tr(o.tip))+'</p><div>'+actions+control('copy',tr("Copy"))+'</div></article>')
  }
  catalog.entriesShown=entries
  catalog.innerHTML=html.join('')||empty(tr("No matching settings."))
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
  const summary=pending.map(r=>'<section><small>'+(r.index<0?tr("New line"):tr("Line ")+(r.index+1))+'</small>'+(r.index<0?'':'<code class="bad">− '+esc(r.original)+'</code>')+(r.value===null?'':'<code class="running">+ '+esc(r.value)+'</code>')+'</section>').join('')
  modal(tr("Review server.cfg"),("<p>"+esc(tr("A backup will be saved in private/cfg-backups before the file is replaced. Restart VI:MP separately to apply changes."))+"</p><div id=\"cfgDiff\">")+summary+'</div>',tr("Save server.cfg"),()=>({op:'cfgSave',revision:doc.revision,changes}))
 }
}

// Kept inside the UI so older updaters with a fixed file list also install the alert.
const bundledAlert='data:audio/mpeg;base64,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'
let alertContext,alertBuffer,stopAlert,alertSequence=0,blockedAlert
function unlockAlert(){
 if(alertContext?.state==='suspended')alertContext.resume().catch(()=>{})
 if(blockedAlert){
  const pending=blockedAlert
  blockedAlert=null
  if(Date.now()<pending.until)playAlert(pending.volume,pending.file)
 }
}
if(game){
 window.addEventListener('pointerdown',unlockAlert,true)
 window.addEventListener('keydown',unlockAlert,true)
 window.addEventListener('pagehide',()=>{++alertSequence;blockedAlert=null;stopAlert?.();stopAlert=null})
}
async function playAlert(volume,file){
 const level=Math.max(0,Math.min(1,Number(volume??0.45)))
 const seq=++alertSequence
 blockedAlert=null
 stopAlert?.();stopAlert=null
 if(!level)return
 const custom=typeof file==='string'&&/^[a-zA-Z0-9_-]{1,60}\.(?:wav|mp3)$/i.test(file)
 // Use a decoded buffer for the built-in clip so the NUI never needs a media URL or a request.
 if(!custom&&window.AudioContext){
  try{
   if(!alertContext||alertContext.state==='closed'){
    alertContext=new AudioContext()
    alertBuffer=null
   }
   const ctx=alertContext
   if(ctx.state==='suspended')await Promise.race([ctx.resume(),new Promise(done=>setTimeout(done,250))])
   if(ctx.state==='running'){
    if(!alertBuffer){
     const bytes=Uint8Array.from(atob(bundledAlert.split(',')[1]),c=>c.charCodeAt(0))
     alertBuffer=ctx.decodeAudioData(bytes.buffer).catch(e=>{alertBuffer=null;throw e})
    }
    const buffer=await alertBuffer
    if(seq!==alertSequence)return
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.buffer=buffer;gain.gain.value=level
    src.connect(gain);gain.connect(ctx.destination)
    const release=()=>{
     src.onended=null;src.disconnect();gain.disconnect()
     if(seq===alertSequence)stopAlert=null
    }
    src.onended=release
    stopAlert=()=>{try{src.stop()}catch{}release()}
    src.start()
    return 'Web Audio'
   }
  }catch{if(seq===alertSequence){stopAlert?.();stopAlert=null}}
 }
 // Older clients and user-supplied alerts use the media element path.
 for(const source of custom?[file,bundledAlert]:[bundledAlert]){
  if(seq!==alertSequence)return
  try{
   const clip=new Audio()
   clip.volume=level
   const release=()=>{
    clip.onended=null;clip.onerror=null
    if(seq===alertSequence)stopAlert=null
   }
   clip.onended=release
   clip.onerror=release
   stopAlert=()=>{release();clip.pause()}
   clip.src=source
   await clip.play()
   return 'Media'
  }catch(e){
   if(seq!==alertSequence)return
   stopAlert?.();stopAlert=null
   if(e.name==='NotAllowedError'){
    blockedAlert={volume:level,file,until:Date.now()+4000}
    return
   }
  }
 }
}
