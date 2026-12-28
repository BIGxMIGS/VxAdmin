'use strict'
const $=s=>document.querySelector(s),game=typeof GetParentResourceName==='function'
const route=!game&&/^\/(manage|server)\/([a-f0-9]{32})\/(?:index\.html)?$/.exec(location.pathname)
const managed=!!route, fleetOwner=managed&&route[1]==='manage'
const staffAddress=()=>state.origin+(managed?'/server/'+route[2]+'/':'/')
function folderAllowed(s){
 return !game&&s.rights.includes('resourceFolder')&&!!(fleetOwner?s.localExplorer:s.localOwner)
}
function tabs(items,current){
 return '<div class="subtabs">'+items.filter(x=>x[2]).map(([id,title])=>'<button type="button" data-page="'+id+'" aria-pressed="'+(id===current)+'">'+esc(tr(title))+'</button>').join('')+'</div>'
}
const accessTabs=()=>[['Whitelist','Whitelist',can('manualAccess')||can('joinHistory')||can('whitelist')],['Discord','Discord',can('owner')],['Messages','Server Messages',can('messages')]]
const modTabs=()=>[['Bans','Bans',can('banView')],['Warnings','Warnings',can('warnings')],['Jail','Admin jail',can('jailView')]]
function mainPage(k){return ['Discord','Messages'].includes(k)?'Whitelist':['Warnings','Jail'].includes(k)?'Bans':k}
function pageTitle(k){return k==='Activity'?'Logs':k==='Bans'?'Moderation':k}
let attemptHours=24
function attemptRange(){
 return '<div class="row range">'+[12,24,48].map(n=>button('attemptHours',n+' h',n===attemptHours?'primary':'',String(n))).join('')+'</div>'
}
function resourceTabs(browse){
 return '<div class="subtabs resourceTabs">'+button('libBack','Current resources').replace('<button ','<button aria-pressed="'+!browse+'" ')+(can('resourceBrowse')?button('libBrowse','Find New Resources').replace('<button ','<button aria-pressed="'+browse+'" '):'')+(folderAllowed(state)?button('openResources','Open Resources Folder (Local)','folderLink'):'')+'</div>'
}
function optionHelp(text,id){
 if(!text)return ''
 const paragraphs=text.split(/\n+|(?<=[.!?])\s+(?=[A-ZА-Я0-9])/u).filter(Boolean)
 return '<button type="button" data-help="'+id+'" aria-expanded="false" aria-controls="tip'+id+'">'+esc(tr('Description'))+'</button><section class="cfgTip" id="tip'+id+'" hidden>'+paragraphs.map(t=>'<p>'+esc(t)+'</p>').join('')+'</section>'
}
function jailLocations(){
 const block=(exit)=>card(exit?'Exit points':'Jail locations','<div id="'+(exit?'exits':'areas')+'"></div>',can('jailEdit')?button(exit?'exitEdit':'jailEdit','+ Add'):'')
 return '<div class="jailPlaces">'+block(false)+block(true)+'</div>'
}
function drawJailLocations(s){
 for(const table of ['areas','exits']){
  const jail=table==='areas'
  setMarkup($('#'+table),asRows(s[table]).map(a=>item(a.name,[a.x,a.y,a.z].join(', ')+(jail?' · '+a.radius+' m':''),can('jailEdit')?button(jail?'jailEdit':'exitEdit','Edit','',a.id):'')).join('')||empty(tr('No entries yet.')))
 }
}
function editPoint(op,id){
 const exitPoint=op==='exitEdit',a=asRows(state[exitPoint?'exits':'areas']).find(a=>a.id===id)||{}
 modal(tr(exitPoint?'Exit point':'Jail locations'),field('Name','name','',a.name)+'<div class="xyz">'+['x','y','z'].map(k=>field(k.toUpperCase(),k,'',a[k]??'')).join('')+'</div>'+(game?button('readPosition','Use current coordinates'):'')+(exitPoint?'':field('Radius (m)','radius','',a.radius??20)),tr('Save'),f=>({op:'jailSave',exitPoint,id,...f}))
}
function jailRow(j,s){
 const active=j.until>s.clock,remaining=active?' · '+duration(Math.ceil((j.until-s.clock)/1000)):''
 return item(j.name+' · '+j.area+(j.exit?' → '+j.exit:'')+remaining,j.who+' · '+j.reason+' · '+when(j.time)+' → '+when(j.until),button('jailHistory','View history','',j.id)+(active&&can('jailTime')?button('jailTime','Adjust jail time','',j.id):'')+(active&&can('jailRelease')?button('jailRelease','Release player','danger',j.id):''))
}
let jailTimer
function jailHud(a){
 clearInterval(jailTimer)
 let box=$('#sentence')
 if(!a.seconds){box?.remove();return}
 if(!box){box=document.createElement('section');box.id='sentence';document.body.append(box)}
 const t=k=>dictionary[k]?.[languages.indexOf(preferred||a.locale||lang)-1]||k
 if(a.warn)box.dataset.warning=String(performance.now()+3400)
 const end=performance.now()+1000*a.seconds
 const tick=()=>{
  const left=Math.max(0,Math.ceil((end-performance.now())/1000))
  if(!left){clearInterval(jailTimer);box.remove();return}
  const warning=Number(box.dataset.warning)>performance.now()
  setMarkup(box,'<strong>'+esc(t('Admin jail'))+'</strong><span>'+esc(t('By'))+': '+esc(a.who)+'</span><span>'+esc(t('You cannot leave the area for'))+':</span><b>'+duration(left)+'</b><span>'+esc(a.report)+' '+esc(t('to contact staff about this issue'))+'</span>'+(warning?'<em>'+esc(t('You cannot leave until your timer expires.'))+'</em>':''))
 }
 tick();jailTimer=setInterval(tick,500)
}

function description(text){
 return text?'<details class="desc"><summary>'+esc(tr('Description'))+'</summary><p>'+esc(text)+'</p></details>':''
}
document.body.className=game?'game':'web'
// Only translate interface strings. Player names, command input and raw server logs stay intact.
const dictionary=JSON.parse(document.getElementById('vx-strings').textContent)
const languages=['en','es','de','ru','fr','pt','it','pl','nl']
const languageNames=['English','Español','Deutsch','Русский','Français','Português','Italiano','Polski','Nederlands']
const preferenceKey='vxadmin.locale'
let preferred=''
try{preferred=localStorage.getItem(preferenceKey)||''}catch{}
let defaultLang=document.documentElement.lang
let lang=languages.includes(preferred)?preferred:defaultLang
function tr(s){
 if(typeof s!=='string'||lang==='en')return s
 const k=s.trim(),row=dictionary[k]
 return Array.isArray(row)?s.replace(k,()=>row[languages.indexOf(lang)-1]||k):s
}
let gitInfo,gitStart
function readQuota(q){
 if(!q){gitInfo=null;return}
 if(gitInfo&&q.clock<gitInfo.clock)return
 gitInfo=q;gitStart=performance.now()
 paintQuota()
}
function gitClock(){return gitInfo?gitInfo.clock+performance.now()-gitStart:Date.now()}
function gitButton(el,scope,label,busy=false){
 if(!el)return
 const resume=['resources','catalog','server','node'].includes(scope)?0:gitInfo?.retry||0
 const wait=Math.ceil((Math.max(gitInfo?.[scope]||0,resume)-gitClock())/1000)
 el.dataset.gitScope=scope;el.dataset.gitLabel=label
 el.dataset.gitWait=wait>0&&!busy?'1':''
 el.disabled=!!busy||wait>0
 const text=tr(label)+(wait>0&&!busy?' · '+(wait>60?Math.ceil(wait/60)+' min':wait+'s'):'')
 if(el.textContent!==text)el.textContent=text
}
function paintQuota(){
 const q=gitInfo
 if(!q)return
 const clock=gitClock(),known=q.limit&&q.reset>clock,paused=q.retry>clock
 const time=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
 const summary='GitHub API · '+(known?q.remaining+' / '+q.limit+' '+tr('remaining'):'—')
 const reset=[known&&(!paused||q.reset!==q.retry)?tr('Resets')+' '+time(q.reset):'',paused?tr('Paused until')+' '+time(q.retry):known?'':tr('Awaiting next check')].filter(Boolean).join(' · ')
 const counts=tr('Since launch')+' · API '+q.api+' · '+tr('Repository list')+' '+q.publishers+' · library.json '+q.library
 for(const el of document.querySelectorAll('.gitQuota')){
  el.dataset.level=paused?'paused':known&&q.remaining<=5?'low':'ok'
  const usage=tr('Last hour')+' · VxAdmin '+q.hour+' / '+q.budget
  el.title=usage+' · '+counts
  const schedule=el.closest('#content[data-page="Resources"]')&&!$('#libCards')?'<span>'+esc(tr('Automatic checks every 5 min'))+'</span>':''
  setMarkup(el,'<strong>'+esc(summary)+'</strong><span>'+esc(reset)+'</span><span>'+esc(usage)+'</span>'+schedule+'<span>'+esc(counts)+'</span>')
 }
}

setInterval(()=>{
 if(!gitInfo||document.hidden||!active||!$('.gitQuota'))return
 paintQuota()
 for(const el of document.querySelectorAll('[data-git-wait]')){
  if(el.dataset.gitWait)gitButton(el,el.dataset.gitScope,el.dataset.gitLabel,false)
 }
},1000)
function systemMessage(s){
 if(typeof s!=='string'||lang==='en'||!s)return s
 const restart=s.match(/^Server restarting in (\d+) (min|seconds)\.$/)
 if(restart)return tr('Server restarting in')+' '+restart[1]+' '+(restart[2]==='min'?'min':tr('seconds'))+'.'
 if(tr(s)!==s)return tr(s)
 for(const key of ['Unsupported package file','Use the resource name from its manifest','Install dependencies first','Invalid value for','Requires']){
  if(s.startsWith(key+': ')||s.startsWith(key+' '))return tr(key)+s.slice(key.length)
 }
 for(const prefix of ['Spawned','Could not spawn','Update available','Up to date','Saved group','Deleted','Requested •','Assigned','Maintenance:','Checked','GitHub HTTP','Revive sent to #','Local edit','Check failed','Installed','Restart in','Saved','Linked','Removed','Invalid','Disconnected','Signed in until','Player left','Server restart']){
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
  option.type='button';option.textContent=i?i+' · '+title:title
  option.onclick=async()=>{
   const value=languages[i-1]||''
   if(!game&&state){
    try{await api({op:'myLanguage',code:value})}catch(e){toast(e.message);return}
    state.myLanguage=value
   }else{try{localStorage.setItem(preferenceKey,value)}catch{}}
   preferred=value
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
 SearchPlayers:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',Warning:'M12 3 2 21h20ZM12 9v5m0 3v.2',Lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',Plus:'M12 4v16M4 12h16',Copy:'M9 9h12v12H9zM5 15H3V3h12v2',Exit:'M10 4H3v16h7M9 12h12m-5-5 5 5-5 5',Pin:'M20 10q0 5-8 12-8-7-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',Car:'M3 11l3-6h12l3 6v7H3ZM3 11h18M6 14v1m12-1v1',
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
let availableKeys={}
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
  const title=field.getAttribute('aria-label')||({minutes:tr("Delay"),kind:tr("Event type")})[field.name||field.id]||tr("Choose an option")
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
// Physical keyboard codes correspond to RegisterRawKeymap's virtual keys.
const keyAliases={Control:'CTRL',' ':'SPACE',ArrowUp:'UP',ArrowDown:'DOWN',ArrowLeft:'LEFT',ArrowRight:'RIGHT',Backspace:'BACK',CapsLock:'CAPSLOCK',PageUp:'PAGEUP',PageDown:'PAGEDOWN'}
function keyName(e){
 const code=e.code||''
 if(/^Key[A-Z]$|^Digit[0-9]$/.test(code))return code.slice(-1)
 if(/^Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Decimal)$/.test(code))return code.toUpperCase()
 if(/^F(?:[1-9]|1\d|2[0-4])$/.test(code))return code
 if(/^(?:Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote|IntlBackslash)$/.test(code))return code.toUpperCase()
 return keyAliases[e.key]||e.key.toUpperCase()
}
let capture=null
function paintKey(btn,listening=false){
 const field=btn.previousElementSibling
 btn.classList.toggle('listening',listening)
 btn.textContent=listening?tr('Press a key'):field.value||tr('Unbound')
 btn.setAttribute('aria-label',tr(bindNames[field.name])+' · '+btn.textContent)
}
function stopCapture(){
 if(capture)paintKey(capture)
 capture=null
}
function setKey(btn,key){
 stopCapture()
 btn.previousElementSibling.value=key
 paintKey(btn)
 $('#keyError').textContent=''
}
$('#keysDialog').addEventListener('close',stopCapture)
document.addEventListener('keydown',e=>{
 if(game&&active&&!e.isComposing&&(e.key==='Escape'||(!capture&&openKey&&keyName(e)===openKey&&(!e.target.matches('input,textarea,[contenteditable=true]')||/^F\d+$/.test(openKey))))){
  e.preventDefault();e.stopImmediatePropagation()
  if(!e.repeat)$('#exit').click()
  return
 }
 if(!capture||!$('#keysDialog').open)return
 e.stopImmediatePropagation();e.preventDefault()
 if(e.repeat||e.isComposing)return
 if(e.key==='Escape'){stopCapture();return}
 const key=keyName(e)
 if(!Object.hasOwn(availableKeys,key)){$('#keyError').textContent=tr('Unsupported key');return}
 setKey(capture,key)
},true)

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
   const row=document.createElement('div'),input=document.createElement('input'),btn=document.createElement('button')
   row.className='bindRow'
   row.textContent=tr(label)
   input.type='hidden';input.name=name;input.value=bindings[name]||''
   btn.type='button'
   row.append(input,btn);fields.append(row)
   paintKey(btn)
   btn.onclick=()=>{stopCapture();capture=btn;paintKey(btn,true);$('#keyError').textContent=''}
   btn.onblur=()=>{if(capture===btn)stopCapture()}
   btn.onmousedown=e=>{if(e.button===2){e.preventDefault();setKey(btn,'')}}
   btn.oncontextmenu=e=>{e.preventDefault();setKey(btn,'')}
 }
 $('#keyError').textContent=''
 if(state.tools?.noclip){
  fields.insertAdjacentHTML('beforeend',("<label class=\"pitchSetting\">"+esc(tr("Follow camera pitch · forward / back"))+"<input id=\"followPitch\" type=\"checkbox\"></label>"))
  $('#followPitch').checked=followPitch
 }
 stopCapture()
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
const destinations=[
 ['waypoint','Waypoint','Waypoint'],
 ['teleport','Player','Teleport to player'],
 ['coordinates','Coordinates','Coordinates'],
 ['bring','Bring to me','Bring to me'],
 ['passenger','Vehicle','Teleport into vehicle']
]
let destination='waypoint'
function updateTeleport(step=0){
 const modes=destinations.filter(([op])=>state.tools?.[['waypoint','coordinates'].includes(op)?'teleport':op])
 $('#tpRow').hidden=!modes.length
 if(!modes.length)return
 const index=Math.max(0,modes.findIndex(([op])=>op===destination))
 const [op,label,title]=modes[(index+step+modes.length)%modes.length]
 destination=op
 $('#tpChoice').textContent=tr(label)
 $('#tpGo').title=tr(title)
 $('#tpGo').setAttribute('aria-label',tr('Teleport')+' · '+tr(title))
 $('#tpPrev').disabled=$('#tpNext').disabled=modes.length===1
}
function miniTarget(op){
 if(op==='waypoint')return tool({op})
 if(op==='coordinates'){
  modal('Coordinates',field('Coordinates','position','X, Y, Z'),tr('Confirm'),f=>({op,position:f.position.trim()}))
  $('#modal [name=position]').focus()
  return
 }
 const title=op==='revivePlayer'?'Revive a player':destinations.find(row=>row[0]===op)[2]
 const players=state.players.filter(p=>p.ref&&String(p.id)!==String(state.selfId))
 if(!players.length)return toast(tr('No other players online'))
 modal(title,selectStaff('Player','ref',[['',tr('Choose…')],...players.map(playerChoice)]),tr('Confirm'),f=>{
  const p=state.players.find(x=>x.ref===f.ref&&f.ref)
  if(!p)throw Error(tr('Player left'))
  return {op,target:String(p.id),ref:p.ref}
 })
 $('#modal .pickButton')?.focus()
}
$('#tpChoice').onclick=$('#tpGo').onclick=()=>miniTarget(destination)
for(const [id,step] of [['tpPrev',-1],['tpNext',1]]){
 $('#'+id).onclick=()=>{updateTeleport(step);$('#tpGo').focus()}
}
$('#reviveOther').onclick=()=>miniTarget('revivePlayer')

const garage={"Ambulance":["ambulance","ambulance2"],"Bicycles-scooters-mobility":["aphid","bmx","cruiser","crusher","eboost","erode","lombike","mobilityscooter","nimbe","scorcher","tribike","wheelchair"],"Boats fishing":["cretacean","fortune","hemming"],"Boats misc":["inflatableflamingo","inflatabletowring","kayak"],"Boats sail":["marquis"],"Boats small":["bombora","dinghy","lurepredator","skivvy","tao"],"Boats speed":["blade500","clarion","nepa","rhode","speeder700gt","squalo"],"Boats sports":["azure","seashark","sedna"],"Boats swamp":["airgator"],"Boats tour":["seacab"],"Boats util-transport":["flatdeck","pontoon"],"Boats yachts":["calder","dibnah","seaenchantress","shasa","torlan","yakuruna"],"Bus":["airbus","bus2","coach","rentalbus","shuttle"],"Cars classic":["devanity","impaler6","manana","parkland","sentinelclassic2","stanier55","sungrazer","woodland"],"Cars compact":["akane","blista2"],"Cars convertible":["vigero3","zion2"],"Cars coupe":["arcturus","cypher","dominator7","drafter","fr36","futo","penumbra","penumbraff","vectre"],"Cars custom":["hermes","hustler","slamvan"],"Cars electric":["raiden","schutzen"],"Cars hyper":["emerus","thrax","zorrusso"],"Cars luxury":["jubilee","paragon","windsor2"],"Cars muscle":["buccaneer","chino","deviant","dominator","dominator9","dominatorclassic","gauntlet4","gauntlet5","phoenix","ruiner","stallion","transgressor","tulip","tulip2","vamos"],"Cars off-road":["bandito","bfinjection4","bison4","dominatorbuggy","marshall","mesa","outlaw","swamp","wastelander"],"Cars pickup":["bison","bison1800","bison3800","bison900","bobcatxl","caracara4x4","contender","crawler","declasse500","ganado","kamacho","montagnepu","picador","rancher","rebel","reclaimer","reclaimerclassic","riata","riataclassic","sandkingxt","walton","yosemite","yosemite1500"],"Cars sedan":["animus","asterope2","bogan","buffalo","buffalo6","chavosxs","emperor","feroci","greta","grouse","impaler5","intruder","lowline","meritlx","pmp700","primo","schafter3","schafters","stanier","stanierg2","sugoi","sultan","tailgater2","vstr","willard"],"Cars sport":["banshee","carbonizzare","comet7","cometretro","coquette","coquette4","elegy","growler","italirsx","jugular","neon"],"Cars sport-classic":["cheetah2","coquette2","infernus2","lasso","mambagt","wymankitcar"],"Cars super":["furia","tempesta","vitello"],"Cars suv":["aleutian","allander","astron","baller2","baller8","cavalcade3","dorado","dubsta","granger","granger3600lx","gresleyxt","hellion","landstalker2","montagne","montagnexl","reblagts","toros","xls"],"Coastguard":["coastguard"],"Construction":["bulldozer","crane","digger","dump","telehandler"],"Farm":["baletrailer","furrowtc2350","graintrailer","sprayer","spreader","tractor2"],"Fire":["firetruk2"],"Flyers":["216cstreamer","buzzard","dodo","duster","duster2","dzy","dzy200","dzy80","jet","jet2","mallard","mammatus","maverick","nimbus","seasparrow","shamal","supervolito","swift","volatus"],"Industrial":["airtug","forklift","ripley"],"Military":["apc","cargobob","lazer","patriot3","rhino","ridgway","valkyrie"],"Motorbikes":["alvinov1","avarus","carbonrs","cliffhanger","double","enduro","esskey","fcr","lectro","manchez","nightblade2","pulsebike","ragno","sanchez","sfb1000","sovereign107","zombieb"],"Police":["brigade","crake","polmav","riot"],"Quads":["blast","blazer4","verus"],"Security":["stockade"],"Trailers":["freighttrailer","quadtrailer","traileradvert","trailerbaggage1","trailerbaggage2","trailerboats1","trailerboats2","trailerboats3","trailerboats4","trailerboats5","trailerbox","trailercar","trailerfood","trailerfuel","trailergenerator","trailergooseneck","trailerjetfuel","trailerlivestock","trailermotorbike","trailers","trailersmall","trailersmoker","trailertip","traileruld1","traileruld2","trailerwyman"],"Trains":["airmule","freight","freightcar","freightgrain","metromule","metrotrain2","tankercar","train","traincar2"],"Trucks":["benson","biff","guardiantx2","hauler","mb210","mule","packer","phantom3","rubble","tiptruck","towtruck"],"Utility":["caddy","caddy2","golfcarthotrod","iota","muckspreader"],"Vans":["boxville","burrito","journey","minivan","moocher","rumpo","shifter","speedo","spritz","taco","trotter","vivanite","voyager","youga2","yougaxl"]}
const weaponList={"Pistols":[["Duke 1922 Pistol","63701876"],["Fairview Kalinga .50","29EB8AE0"],["Girardi ES9 Pistol","362C337E"],["Klose K17 MCD Pistol","58A6DAA2"],["Klose K17 Pistol","5875B5DC"],["Pistol","7F0243FE"],["Schlamm DRX Pistol","9FCAD864"],["Scorpio Nipper .38","A0F6D6A7"]],"Revolvers":[["Duke Mustang .357 Revolver","63900E61"],["Hawk & Little .38","B0942FB7"],["Hawk & Little Morgan","796A1F2A"],["Scorpio Akulus Revolver","A96D4140"],["Wortham WCR1","40C2BFB8"]],"SMGs":[["AdB PD-90","78F78BAD"],["BZI Vatra","5EA6E528"],["Deever Tech DSG SMG","3B209582"],["Schlamm DW-9 SMG","42A2194A"],["Vom Feuer VF5","9B877501"],["Vom Feuer VF5C","EDDA1BF8"],["Wortham W-10","241C85A2"],["Zhang Wu Type 9","817F229B"]],"Shotguns":[["Fortune & Son Gorse 425","73C0E6BD"],["Fortune & Son Moreland 850","F238661C"],["Girardi AZ1200 Shotgun","2E40179C"],["Girardi Super400 Shotgun","A4C51AAE"],["Girardi Verro Shotgun","218CBD7D"],["Goodwin Comshot 12","8A47693C"],["Kozlov KVGA-12","62315124"],["Mason & Keen Longshot","6EE185AC"],["Mason & Keen Shortstraw","DD26FA33"],["Shotgun","E33BF980"],["Shrewsbury Drifter Shotgun","3A7F4DE1"],["Shrewsbury Hobo Shotgun","F6A49C8C"]],"Assault rifles":[["AdB FRA","D20C3144"],["Assault Rifle","A13BCF8E"],["Duke 556 Assault Rifle","298D4E30"],["Hillinger Heathen","1CDD313E"],["Kozlov Hind Assault Rifle","01B42DD9"],["Kozlov KZ-59","5DD5E66D"],["Vom Feuer VF-G1","B371B958"]],"Tactical rifles":[["Hawk & Little Mediator","E685E32F"],["Hillinger M306","ACBF3E81"],["Hillinger M306 TMR","CF339C0D"],["Wortham W-14","77080F3E"],["Wortham W-22","5694B416"]],"Sniper rifles":[["Fairview FF-50","F6F083A9"],["Fairview FF-SR","2F824957"],["Fortune & Son Laird 350","13A8DC79"],["Shrewsbury SM-69","3DB03763"],["Shrewsbury SMS-01","C4E9D4ED"]],"Machine guns":[["AdB M350","D1882243"],["Goodwin LMG 6","F2FB85F4"]],"Launchers":[["Arras Bullhead","9C7767FE"],["Deever Tech GLR40","7115D13A"],["Hauners H-AT (H-AT Launcher) 1","1FEF3CBD"],["Hauners H-AT (H-AT Launcher) 2","5DDF8E20"],["Hillinger Boomer","9A605B86"]],"Thrown":[["Flash Grenade","82ACE2D4"],["Frag Grenade","C24E18BF"],["Molotov","517AB3F0"],["Sticky Bomb","25EAE03C"]],"Special":[["Arras Flasher","CECD88AB"],["Coil Shocker","F591E1D5"]],"Melee":[["Aluminum Bat","A856495A"],["Baseball Bat","29E48687"],["Baton","304358ED"],["Brass Knuckles","E9578D10"],["Bushcraft Knife","8D6185FC"],["Chef's Knife","98E79C22"],["Claw Hammer (Hammer) 1","3BB4EDF6"],["Claw Hammer (Hammer) 2","F59F9D17"],["Claw Hammer (Hammer) 3","573FE73A"],["Cleaver","D5B28DE0"],["Club Hammer","92B24A47"],["Combat Knife","4969611C"],["Crowbar","D39BACD9"],["Diving Knife","EC26DA4A"],["EDC Knife","BB98E9A9"],["Fillet Knife","1F1A340C"],["Hunting Knife","6B992EEE"],["Machete","ED6E6008"],["Mallet","72E7B75C"],["Pipe","2EDAFB4B"],["Pipe Wrench (Wrench) 1","DC972F17"],["Pipe Wrench (Wrench) 2","2ADA4BA0"],["Pool Cue","25DCBACC"],["Shovel (01a)","FB1F3128"],["Shovel (02a) 1","57DF654F"],["Shovel (02a) 2","CD41EFD4"],["Sledgehammer","027DF103"],["Spade","44B3E022"],["Survival Knife","A17B7528"],["Switchblade","3DEF9F33"],["Torque Wrench","C64CC482"],["Vegetable Knife","8A545EC9"],["Wrench","6531E559"]],"Tools":[["Binoculars (default)","9B1C613C"],["Binoculars (hightech)","A120AF7B"],["Camera","A6023444"],["Flashlight","EBA4BBDE"],["Gas Can","A2FB1CAE"],["Metal Detector","D17E2826"]],"Sports":[["Basketball","665A20B5"],["Fishing Rod","CCCA787D"],["Football","300AEA9F"],["Golf Club (Driver)","0208AC5F"],["Golf Club (Iron)","2B14D923"],["Golf Club (Putter)","1D1EABBB"],["Golf Club (Wedge)","6D3C24F6"],["Tennis Racket","7B806ACE"],["Volleyball","C35C9BF1"],["Wheee Disc","48281305"]],"Other":[["Easter Egg","B77A8708"],["Girardi ES18 Pistol","B46F4EFE"],["Golf Club","74FBF8D2"],["Mini Football","9BFBEA47"],["Wrench","535741A4"]]}
let toolPage='',toolCategory='',menuStamp=''
const effectKeys={god:'God mode',stamina:'Unlimited stamina',ammo:'Unlimited ammo',noReload:'No reload',steadyCam:'Reduce camera shake'}
function openTools(page='',category=''){
 toolPage=page;toolCategory=category
 quick()
 $('#mini').scrollTop=0
 $('#staffShortcuts').scrollTop=0
 focusMini()
}
function toolsBack(){openTools(toolCategory?toolPage:'')}
function renderTools(tools){
 const flags=state.effects||{}
 const vehicles=tools.spawnCar||tools.repair
 const weapons=tools.giveWeapon||tools.steadyCam||tools.refill
 if(toolPage==='vehicles'&&!vehicles||toolPage==='weapons'&&!weapons)toolPage=''
 const cars=toolPage==='vehicles',catalog=cars?garage:weaponList
 const browse=cars?tools.spawnCar:tools.giveWeapon
 if(!toolPage||!browse||!Object.hasOwn(catalog,toolCategory))toolCategory=''
 const stamp=[lang,toolPage,toolCategory,...['coords','spawnCar','repair','giveWeapon','refill',...Object.keys(effectKeys)].map(k=>+!!tools[k]),...Object.keys(effectKeys).map(k=>+!!flags[k])].join('|')
 if(stamp===menuStamp)return
 menuStamp=stamp
 $('#mini .quick').classList.toggle('garage',!!toolPage)
 const menu=$('#staffShortcuts'),scroll=menu.scrollTop
 const focus=menu.contains(document.activeElement)?document.activeElement.dataset.key:null
 const toggle=k=>tools[k]?'<button type="button" data-op="effect" data-key="'+k+'" aria-pressed="'+!!flags[k]+'">'+esc(tr(effectKeys[k]))+'<kbd>'+esc(tr(flags[k]?'ON':'OFF'))+'</kbd></button>':''
 const branch=(op,key,label,count='')=>'<button type="button" data-op="'+op+'" data-key="'+esc(key)+'">'+esc(tr(label))+'<kbd>'+count+' ›</kbd></button>'
 let content=''
 if(!toolPage){
  content=toggle('god')+toggle('stamina')+toggle('ammo')+toggle('noReload')
  if(vehicles)content+=branch('toolsMenu','vehicles','Vehicle Menu')
  if(weapons)content+=branch('toolsMenu','weapons','Weapons Menu')
  if(tools.coords)content+=button('utility','Copy coordinates','','coords')
 }else{
  content=button('toolsBack','‹  '+tr(toolCategory?(cars?'Vehicle Menu':'Weapons Menu'):'Main menu'),'garageBack','back')
  if(!toolCategory){
   if(cars){
    if(tools.repair)content+=button('utility','Repair vehicle','','repair')
   }else{
    content+=toggle('steadyCam')
    if(tools.refill)content+=button('utility','Refill current weapon','','refill')
   }
   if(browse){
    const entries=Object.entries(catalog)
    content+='<small>'+esc(tr(cars?'Vehicle categories':'Weapon categories'))+' · '+entries.length+'</small>'
    for(const [name,list] of entries)content+=branch('toolCategory',name,name,list.length)
   }
  }else{
   content+='<small>'+esc(tr(toolCategory))+'</small>'
   for(const item of catalog[toolCategory])content+=cars?button('spawnCar',item.charAt(0).toUpperCase()+item.slice(1),'',item):button('giveWeapon',item[0],'',item[1])
  }
 }
 setMarkup(menu,content)
 menu.scrollTop=scroll
 if(focus&&!menu.contains(document.activeElement))Array.from(menu.querySelectorAll('button')).find(b=>b.dataset.key===focus)?.focus()
}

async function effect(b,op){
 if(b.disabled)return
 b.disabled=true
 try{
  const result=await api({op})
  if(state&&compact){
   state.effects={...state.effects,[op]:result.enabled}
   quick()
   $('#staffShortcuts [data-key="'+op+'"]')?.focus()
  }
 }catch(err){toast(err.message)}
 finally{b.disabled=false}
}
const weatherNames={"am_highpressure":"High Pressure","am_highpressure_cool":"High Pressure, Cool","am_clear":"Clear","am_clear_cool":"Clear, Cool","am_sunny":"Sunny","am_scattered_clouds":"Scattered Clouds","am_clouds":"Cloudy","am_mixed":"Mixed Clouds","am_mixed_heavy":"Heavy Clouds","am_overcast_light":"Light Overcast","am_overcast_bright":"Bright Overcast","am_overcast":"Overcast","am_haze":"Haze","am_haze_cool":"Haze, Cool","am_veryhaze":"Heavy Haze","am_misty":"Misty","am_patchymist":"Patchy Mist","am_fog":"Fog","am_veryfoggy":"Thick Fog","am_seafog":"Sea Fog","am_drizzle":"Drizzle","am_shower":"Showers","am_heavyshowera":"Heavy Showers","am_heavyshowerb":"Heavy Showers 2","am_rain":"Rain","am_heavyrain":"Heavy Rain","am_convection":"Storm Clouds Building","am_thunder":"Thunder","am_thunder_lightning":"Thunder and Lightning","am_thunder_storm":"Thunderstorm","am_tropical_storm":"Tropical Storm","am_hurricane":"Hurricane","sandstorm":"Sandstorm","highpressure":"High Pressure","sunny":"Sunny","misty":"Misty","fog":"Fog","clouds":"Cloudy","overcastdark":"Dark Overcast","drizzle":"Drizzle","rain":"Rain","thunder":"Thunder","thunderstorm":"Thunderstorm","hurricane":"Hurricane","shower":"Showers"}
const padWorld=n=>String(n).padStart(2,'0')
function worldLabel(w){
 if(!w||w.blocked)return w?.blocked?tr('Unavailable'):'—'
 const clock=w.noClock?tr('Local'):padWorld(w.hour)+':'+padWorld(w.minute)
 return clock+' · '+tr(w.cycle?'Cycle':weatherNames[w.weather]||'Local')
}
function worldEdit(){
 const w=state.world
 if(!can('world')||!state.live||!w?.provider||w.blocked)return
 const stepper=(id,label,max,val)=>'<div><label for="world'+id+'">'+esc(tr(label))+'</label><div class="clockField"><input required type="text" inputmode="numeric" maxlength="2" pattern="[0-9]{1,2}" autocomplete="off" id="world'+id+'" name="'+id+'" value="'+padWorld(val)+'"><div>'+[1,-1].map(step=>'<button type="button" data-delta="'+step+'" data-part="'+id+'" aria-label="'+esc(tr(step===1?'Increase':'Decrease')+' '+tr(label))+'">'+(step===1?'▲':'▼')+'</button>').join('')+'</div></div></div>'
 const list={...weatherNames}
 if(w.provider==='vimp-timeweather')list.auto='Automatic cycle'
 const options=Object.entries(list).map(([id,label])=>'<option value="'+esc(id)+'">'+esc(tr(label))+'</option>').join('')
 modal('Time & weather','<p>'+esc(w.provider)+' · '+esc(tr("All players"))+(w.frozen?' · '+esc(tr('Clock frozen')):'')+'</p><div id="worldFields">'+stepper('hour','Hours',23,w.hour)+stepper('minute','Minutes',59,w.minute)+'<label>'+esc(tr('Weather'))+'<select name="weather" aria-label="'+esc(tr('Weather'))+'"><option value="">'+esc(tr(w.cycle?'Keep current cycle':'Keep current weather')+(!w.cycle&&weatherNames[w.weather]?' · '+tr(weatherNames[w.weather]):''))+'</option>'+options+'</select></label></div><small>'+esc(tr('24-hour time. Choosing a weather preset overrides the current cycle.'))+(w.provider==='VI:MP'?' '+esc(tr('Changes last until restart.')):'')+'</small>',tr('Apply'),f=>{
  const h=Number(f.hour),m=Number(f.minute)
  if(!/^\d{1,2}$/.test(f.hour)||h>23||!/^\d{1,2}$/.test(f.minute)||m>59)throw Error('Enter a time from 00:00 to 23:59.')
  const setTime=h!==w.hour||m!==w.minute||!!w.noClock
  if(!setTime&&!f.weather)throw Error('Change the time or choose a weather preset.')
  return {op:'world',hour:padWorld(h),minute:padWorld(m),setTime,weather:f.weather,provider:w.provider}
 })
 function change(input,delta){
  const count=input.name==='hour'?24:60
  input.value=padWorld(((Number(input.value)||0)+delta+count)%count)
 }
 $('#worldFields').onclick=e=>{
  const b=e.target.closest('[data-delta]')
  if(b)change($('#world'+b.dataset.part),+b.dataset.delta)
 }
 $('#worldFields').onkeydown=e=>{
  if(e.target.tagName==='INPUT'&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();e.stopPropagation();change(e.target,e.key==='ArrowUp'?1:-1)
  }
 }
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
 $('#healSelf').hidden=!tools.heal
 $('#reviveOther').hidden=!tools.revivePlayer
 updateTeleport()
 $('#quickAnnounce').hidden=!can('announce')
 renderTools(tools)
 $('#expand kbd').textContent=switchKey||'→'
}
$('#expand').onclick=()=>{compact=false;quick();show()}
function miniItems(){
 return [$('#expand'),...document.querySelectorAll('#mini .quick button,#mini .quick input'),$('#miniKeys'),$('#dismiss')].filter(el=>!el.disabled&&el.tabIndex!==-1&&el.getClientRects().length)
}
function focusMini(){(toolPage?$('#staffShortcuts button'):miniItems()[0])?.focus()}
$('#collapse').onclick=()=>{compact=true;quick();focusMini()}
$('#dismiss').onclick=()=>$('#exit').click()
$('#quickAnnounce').onclick=()=>$('#announce').click()
async function tool(request){
 try{
  const msg=await api(request)
  if(['noclip','repair','spawnCar','heal','waypoint'].includes(request.op))$('#exit').click()
  else toast(msg)
 }catch(err){toast(err.message)}
}
$('#flight').onclick=()=>tool({op:'noclip'})
$('#healSelf').onclick=()=>tool({op:'heal'})
$('#restore').onclick=()=>tool({op:'reviveSelf'})
document.addEventListener('keydown',e=>{
 if(!game||!active||e.isComposing)return
 menuInput(false)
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
 if(!dialog&&compact&&e.target.closest('#tpRow')&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  if(!e.repeat)updateTeleport(e.key==='ArrowLeft'?-1:1)
  return
 }
 if(!dialog&&!e.repeat&&!editing){
  const actual=keyName(e),matches=k=>k&&k===actual
  if(matches(switchKey)&&!state?.personal){
   if(e.target.matches('select'))return
   e.preventDefault()
   $(compact?'#expand':'#collapse').click()
  }
  if(e.defaultPrevented)return
 }
 if(e.key==='Backspace'&&!editing){
  e.preventDefault()
  if(e.repeat)return
  if(dialog)dialog.close()
  else if(compact&&toolPage)toolsBack()
  else if(!compact&&!state?.personal)$('#collapse').click()
  else $('#exit').click()
  return
 }
 if(dialog){
  if(e.key==='Tab'&&e.target.tagName!=='TEXTAREA')return
  if(!editing&&e.target.tagName!=='SELECT'&&e.key.startsWith('Arrow')){
   const options=[...dialog.querySelectorAll('button:not(:disabled),input:not([type=hidden]),select,textarea')].filter(el=>!el.hidden)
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
})
function toast(s){
 clearTimeout(toastTimer);$('#toast').hidden=false;$('#toast').textContent=systemMessage(s)
 toastTimer=setTimeout(()=>$('#toast').hidden=true,4500)
}
function reset(){
 gitInfo=null
 personRoster=null;profileTarget=""
 collapsedGroups.clear();stoppedOnly=false
 toolPage=toolCategory=menuStamp=''
 $('#languages').close()
 cfgDraft=null
 picker.close()
 frozen=null
 $('#keysDialog').close()
 document.querySelectorAll('dialog[open]').forEach(d=>d.close())
 $('#mini').hidden=true;destination='waypoint';compact=false
 ticket=0;deskFilter="Active";lastChat=0;lastAlert=null;seenAlert=0
 epoch++;state=null;active=false;cursor=0;lines=[];page='Overview';query=''
 $('#app').hidden=true;$('#content').replaceChildren();$('dialog').close();$('#modal').replaceChildren()
 $('#login').hidden=game
}
function menuInput(pad){
 const menu=$('#mini')
 if(menu.classList.contains('padInput')===pad)return
 menu.classList.toggle('padInput',pad)
 const labels=['↑ ↓ Navigate','↵ Select','⌫ Back']
 menu.querySelectorAll('.keyHints span').forEach((el,i)=>{
  const label=tr(labels[i])
  el.textContent=pad?label.replace(/^(↑ ↓|↵|⌫)/,['✜','A','B'][i]):label
 })
}
function padAction(action){
 if(!game||!active||!state)return
 menuInput(true)
 const dialog=$('#languages').open?$('#languages'):picker.open?picker:$('dialog[open]')
 const focus=el=>{if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}}
 const nav=$('aside nav'),current=document.activeElement
 const goNav=()=>focus(nav.querySelector('.active')||nav.querySelector('button'))
 if(action==='back'){
  if(capture)stopCapture()
  else if(dialog)dialog.close()
  else if(compact&&toolPage)toolsBack()
  else if(!compact&&!state.personal&&!nav.contains(current))goNav()
  else if(!compact&&!state.personal)$('#collapse').click()
  else $('#exit').click()
  return
 }
 if(!dialog&&!state.personal){
  if(action==='noclip'){if(state.tools?.noclip)$('#flight').click();return}
  if(action==='mini'){openTools('');$('#collapse').click();return}
  if(action==='full'){$('#expand').click();goNav();return}
 }
 if(!['enter','up','down','left','right'].includes(action))return
 const horizontal=action==='left'||action==='right'
 const step=action==='up'||action==='left'?-1:1
 const controls=root=>[...root.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(el=>!el.disabled&&el.tabIndex>=0&&el.getClientRects().length)
 let items
 if(dialog)items=controls(dialog)
 else if(compact){
  if(horizontal&&current.closest('#tpRow'))return updateTeleport(step)
  items=miniItems()
 }else{
  if(action==='left')return goNav()
  if(action==='right')return focus(controls($('#content'))[0])
  items=controls(nav.contains(current)||!$('#app').contains(current)?nav:$('#app'))
 }
 if(!items.length)return
 const i=items.indexOf(current)
 if(action==='enter'){
  if(i<0)return focus(items[0])
  current.click()
  if(nav.contains(current))goNav()
 }else focus(items[i<0?0:(i+step+items.length)%items.length])
}
$('#mini').addEventListener('pointermove',e=>{
 menuInput(false)
 const el=e.target.closest('#tpRow')?$('#tpGo'):e.target.closest('button')
 if(el&&el.tabIndex>=0&&document.activeElement!==el)el.focus({preventScroll:true})
})
const nui=(path,data)=>fetch('https://'+GetParentResourceName()+'/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
if(game)window.addEventListener('message',e=>{
 const a=e.data
 if(a.kind==='pad')return padAction(a.action)
 if(a.kind==='sentence')return jailHud(a)
 if(a.kind==='armourResult')return toast(tr(a.ok?'Armour restored':'Equip armour first'))
 if(a.kind==='coordinates')return copyPosition(a.text)
 if(a.kind==='open'){
  availableKeys=a.availableKeys||{}
  followPitch=a.followPitch!==false
  const modeButton=$('#soundMode')
  const describe=()=>modeButton.textContent='Playback · '+(preferBuffer?'Web Audio':'WAV')
  describe()
  modeButton.onclick=()=>{
   preferBuffer=!preferBuffer
   try{localStorage.setItem('vx.playBuffer',String(preferBuffer))}catch{}
   describe()
   $('#soundStatus').textContent='Test the new playback mode.'
  }
  $('#soundStatus').textContent='Silent? Switch playback mode and test again.'
  $('#testAnnouncement').onclick=async()=>{
   const status=$('#soundStatus')
   if(Number(a.volume)<=0){status.textContent='Muted in config.lua · AlertVolume';return}
   status.textContent='Starting…'
   const mode=await playAlert(a.volume,a.alertFile,name=>{
    status.textContent=name+' finished · Silent? Check VI:MP in Windows Volume Mixer or switch mode.'
   })
   status.textContent=mode?'Local playback · '+mode+' · '+Math.round((a.volume??0.45)*100)+'%':'Playback blocked. Check the VI:MP client audio settings.'
  }
 }
 if(a.kind==='open'){if(state)reset();serverLocale(JSON.parse(a.payload).data.locale);useKeys(a.keys||{});compact=a.mini!==false;active=true;render(JSON.parse(a.payload).data,true);if(a.focusPlayer&&!$('#reviveOther').hidden)miniTarget('revivePlayer');else if(compact)focusMini();menuInput(!!a.pad);if(a.pad&&!compact)$('aside nav .active')?.focus()}
 if(a.kind==='flight'){if(a.keys)useKeys(a.keys);$('#flightTip').hidden=!a.on;if(state)state.flying=a.on}
 if(a.kind==='close')reset()
 if(a.kind==='reply')pending.get(a.id)?.(JSON.parse(a.payload))
 if(a.kind==='notice'){
  if(a.sound==='announce'||a.sound==='restart')playAlert(a.volume,a.alertFile)
  clearTimeout(noticeTimer);$('#notice').hidden=false;serverLocale(a.locale);$('#notice b').textContent=tr(a.title);$('#notice div').textContent=a.system||['Staff tools','VxAdmin','Noclip'].includes(a.title)?systemMessage(a.text):a.text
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
 throw Error(tr("Could not confirm this save. Reconnect using the address in VxAdmin, then check Staff before trying again. If a login exists without a password, revoke it and grant access again."))
}
async function api(request){
 if(managed&&!(fleetOwner&&['fleetInstall','fleetPanelPolicy','trustedHttps'].includes(request.op)))request={...request,node:route[2],nodeAdmin:fleetOwner}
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
  const stream=page==='Staff chat'?$('#deskStream'):null
  const chatStart=stream?.chatStart||0
  const version=stream?.chatVersion
  const s=await api(state?.personal?{op:'inbox',action:'read',ticket,seen:seenAlert}:{op:'state',page,...logRequest(),ticket,chatStart,seen:seenAlert,cursor,instance:state?.instance})
  if(ticket!==currentTicket||stream&&(!stream.isConnected||stream.chatVersion!==version))return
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
function duration(n){return Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m '+n%60+'s'}
function render(s,first){
 if(!game&&typeof s.myLanguage==='string'&&preferred!==s.myLanguage){
  preferred=s.myLanguage
  lang=preferred||s.locale||defaultLang;applyLocale()
 }
 serverLocale(s.locale)
 const restarted=!game&&state&&s.instance!==state.instance
 const switched=!game&&state&&s.who!==state.who
 if(restarted||switched){
  cursor=0;lines=[];frozen=null
  if($('#feed')){delete $('#feed').dataset.last;$('#feed').replaceChildren()}
  if(switched){cfgDraft=null;$('dialog').close()}
 }
 const modeChanged=state?.managerChoice!==s.managerChoice
 const changed=first||switched||JSON.stringify(state?.rights)!==JSON.stringify(s.rights)
 if(changed&&!first){cfgDraft=null;lines=[];cursor=0;frozen=null;$('#modal').replaceChildren();$('dialog').close()}
 if(s.staff){
  for(const k of ['groups','members','web'])if(!Array.isArray(s.staff[k]))s.staff[k]=[]
  for(const g of s.staff.groups)if(!Array.isArray(g.rights))g.rights=[]
 }
 for(const k of ['players','resources','bans','rights','times','logs','links','audit','broadcasts','events','samples'])if(!Array.isArray(s[k]))s[k]=[]
 state=s
 readQuota(s.github)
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
  const pages={Overview:'view',Monitor:'monitor',Players:'players',Reports:s.personal?'personal':'reports',Bans:modTabs().some(x=>x[2])?'view':'',Staff:'staff',Whitelist:accessTabs().some(x=>x[2])?'view':'',Resources:'resourceView',...(!game?{'Server.cfg':'cfg'}:{}),'Staff chat':'staffChat',Activity:'audit',Settings:'updates'}
  $('nav').innerHTML=(fleetOwner?button('vxBack','← VxAdmin'):'')+Object.entries(pages).filter(([k,r])=>can(r)||(k==='Settings'&&!s.personal)).map(([k])=>'<button data-page="'+k+'">'+icon(k)+esc(tr(pageTitle(k)))+'</button>').join('')
  $('#announce').hidden=!can('announce')
 }
 const top=$('#phase').parentElement
 if(!$('#quickInfo')){
  top.classList.add('topActions')
  top.insertAdjacentHTML('beforebegin','<div id="serverVitals"></div>')
  top.insertAdjacentHTML('afterbegin','<div id="quickInfo"></div>')
  top.append($('#announce'),$('#bell'),Object.assign(document.createElement('div'),{id:'powerIcons'}),$('#phase'))
 }
 const staff=asRows(s.onlineStaff)
 const lineIcon=path=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
 const clock=lineIcon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2')
 const people=lineIcon('M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7M18 14q4 1 4 6')
 setMarkup($('#serverVitals'),'<span>'+clock+esc(new Date(s.clock||Date.now()).toISOString().slice(11,16))+' UTC</span><span title="'+esc(tr('Players'))+'">'+people+(s.live?esc(s.count??s.players.length)+(s.max?' / '+esc(s.max):''):'—')+'</span>')
 setMarkup($('#quickInfo'),(can('staffOnline')?'<button data-op="staffOnline" title="'+esc(tr('Staff online'))+'">'+lineIcon('M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z')+staff.length+'</button>':''))
 const powerIcon=(op,title,path)=>'<button data-op="'+op+'" title="'+esc(tr(title))+'" aria-label="'+esc(tr(title))+'">'+lineIcon(path)+'</button>'
 setMarkup($('#powerIcons'),(can('restart')&&s.uptime?powerIcon('restart','Restart server','M3 4v6h6M3 10a9 9 0 1 1 1 7'):'')+(can('power')?(s.phase==='Offline'?powerIcon('start','Start server','M6 4v16l13-8Z'):powerIcon('stop','Stop server','M12 2v9M6 5a9 9 0 1 0 12 0')):''))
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
 badge('Staff chat',s.chatTime>0&&s.chatTime>lastChat?'●':'')
 const statBox=$('#stats')
 statBox.hidden=!!s.personal||page!=='Overview'
const worldVisible=!s.personal&&page==='Overview'
 const editWorld=worldVisible&&can('world')&&s.live&&s.world?.provider&&!s.world.blocked
 if(worldVisible)stats.push(['Time & weather',worldLabel(s.world),'world'])
 const layout=stats.map(x=>x[2]).join('/')+Boolean(editWorld)+folderAllowed(s)
 if(statBox.dataset.layout!==layout||changed){
  statBox.dataset.layout=layout
  statBox.style.setProperty('--cards',stats.length-1)
  statBox.innerHTML=stats.map(([k,v,i])=>i==='world'?
   '<article class="worldCard"><small>'+esc(tr(k).toUpperCase())+'</small>'+(editWorld?button('worldEdit','Edit'):'')+'<b></b></article>':
   i==='Resources'&&folderAllowed(s)?'<article class="localFolder"><div><small>'+esc(tr(k))+'</small>'+button('openResources','Open Local Resource Folder')+'</div><b></b></article>':'<article>'+icon(i)+'<small>'+esc(tr(k).toUpperCase())+'</small><b></b></article>').join('')
 }
 stats.forEach(([,v],i)=>{const el=statBox.children[i].querySelector('b');if(el.textContent!==String(v))el.textContent=v})
 if(worldVisible)statBox.lastElementChild.title=s.world?.blocked||s.world?.provider||'Waiting for bridge'

 if(s.logs.length){lines=lines.concat(s.logs).slice(-800);cursor=lines.at(-1).id}
 if(game){quick();if(compact){if(changed)$('#content').replaceChildren();return}}
 if(changed||modeChanged&&page==='Settings')show()
 else update()
}
let frozen=null
function versionRows(s,detail=false){
 if(!s.versions)return empty(tr("Waiting for version information"))
 return ['server','panel'].map(k=>{
  const v=s.versions[k],name=k==='server'?tr("VI:MP server"):'VxAdmin'
  if(!v)return ''
  if(v.kind==='pending'&&!game&&can('power')&&!s.maintenance?.locked&&s.phase==='Offline'&&v.label==='Start server'){
   return '<button class="versionRow pending" data-op="start"><span><b>VxAdmin</b></span><span class="versionStatus">'+esc(tr("Start server"))+' →</span></button>'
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
   (localOnly?'<code>&amp; &#39;.\\Start VxAdmin.bat&#39; network</code>':'')+'</div>')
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
 const labels={root:tr("Server folder"),exe:'vimp-server.exe',data:tr("Data folder"),cfg:'server.cfg',resources:tr("Resources folder"),target:'VxAdmin',metadata:'installed.json'}
 const entries=Object.entries(m.errors||{})
 return entries.length?entries.map(([k,v])=>'<p class="bad">'+esc(tr(labels[k]||k))+' · '+esc(systemMessage(v))+'</p>').join(''):("<p class=\"good\">"+esc(tr("Server and bridge files detected"))+"</p>")
}
function jumpToVersions(key){
 if(!can('updates'))return
 page='Settings'
 show()
 const target=(key==='paths'?$('#paths'):key==='server'||key==='panel'?$(key==='server'?'[data-op=serverUpdate]':'[data-op=selfUpdate]')?.closest('.card'):null)||$('#versions')||$('#readOnly')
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
function updateGate(markup){
 const gate=$('#gatePage')
 if(gate.lastMarkup===markup)return
 const preserve=page==='Whitelist'&&gate.lastQuery===query
 const offsets=preserve?Array.from(gate.querySelectorAll('.accessList'),el=>el.scrollTop):[]
 gate.lastQuery=query
 setMarkup(gate,markup)
 if(offsets.length)gate.querySelectorAll('.accessList').forEach((el,i)=>{el.scrollTop=offsets[i]||0})
}
function whitelistBoard(c,rules){
 const roster=asRows(c.roster),attempts=asRows(c.attempts)
 const matches=(...parts)=>parts.join(' ').toLowerCase().includes(query)
 const grant=(id,blocked=false)=>can('manualAccess')&&id?button('directGrant',blocked?'Replace block':'Grant whitelist','',id):''
 const assignments=blocked=>roster.filter(p=>(blocked?p.manual==='Blocked':p.manual==='Allowed'||p.roles&&p.manual!=='Blocked')&&matches(p.name,p.key,p.group,p.roles,p.manual,p.reason,p.staff)).map(p=>{
  const detail=[p.online?'Online':'Offline',p.group?'Staff · '+p.group:'',p.roles,p.verified?'Last verified '+when(p.verified):'',p.manual?p.manual+' by '+p.staff:'',p.reason].filter(Boolean).join(' · ')
  const actions=can('manualAccess')&&p.key?button('editGrant','Edit whitelist','',p.key):''
  return item(p.name+shortKey(p.key),detail,actions)
 })
 const attemptsHtml=attempts.filter(p=>p.time>=(state.clock||Date.now())-attemptHours*3600000&&['whitelist','missing','unlinked'].includes(p.kind)&&matches(p.name,p.key,tr(accessReason[p.kind]),when(p.time))).map(p=>{
  const row=roster.find(m=>m.key===p.key)
  const action=p.kind==='ban'?'<small>Check bans</small>':!p.key?'<small>No verified license</small>':row?.manual==='Allowed'?'<small class="gateOk">Granted</small>':grant(p.key,row?.manual==='Blocked')
  return item(p.name+shortKey(p.key),when(p.time)+' · '+tr(accessReason[p.kind]||p.kind),action+(can('manualAccess')&&p.attemptId?button('dismissAttempt','×','danger dismissAttempt',p.attemptId).replace('<button ','<button title="'+esc(tr('Dismiss attempt'))+'" aria-label="'+esc(tr('Dismiss attempt'))+'" '):''))
 })
 const tools=(can('whitelist')?button('saveWhitelist','Edit rules'):'')+(can('manualAccess')?button('accessAdd','Manual grant','primary'):'')
 const header='<section class="card"><div class="bar gateBar"><h2>'+esc(tr('Whitelist'))+' <span class="gateState '+(c.enabled?'enabled':'disabled')+'">'+esc(tr(c.enabled?'Enabled':'Disabled'))+'</span></h2><div class="gateActions">'+tools+'</div></div>'+(can('whitelist')?rules:'')+'</section>'
 const table=(name,items,placeholder)=>card(tr(name)+' · '+items.length,'<div class="accessList">'+(items.join('')||empty(tr(placeholder)))+'</div>',name==='Join attempts'?attemptRange():'')
 return '<div class="stack"><div class="gateColumns">'+header+(can('joinHistory')?table('Join attempts',attemptsHtml,'No matching attempts recorded yet.'):'')+'</div>'+((can('whitelist')||can('manualAccess'))?'<div class="gateColumns">'+table('Whitelisted Players',assignments(false),'No matching assignments.')+(assignments(true).length?table('Blocked players',assignments(true),'No matching assignments.'):'')+'</div>':'')+'</div>'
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
let logTab='All',logSeq=0
function logView(){
 const tabs=['All','Staff','Moderation','Access','Resources','Connections','Server']
 if(can('reports'))tabs.push('Reports')
 return card('Server logs','<div class="subtabs">'+tabs.map(k=>button('logTab',k,'',k)).join('')+'</div><div class="logFilters"><input id="search" type="search" maxlength="120" placeholder="'+esc(tr('Search'))+'"><label>'+esc(tr('From'))+'<input type="date" id="logFrom"></label><label>'+esc(tr('To'))+'<input type="date" id="logTo"></label></div><small id="logCount" class="pad"></small><div id="timeline"></div>',button('copyTimeline','Copy loaded logs'))
}
function reloadLogs(){
 const list=$('#timeline')
 if(!list)return
 for(const tab of document.querySelectorAll('[data-op=logTab]'))tab.setAttribute('aria-pressed',tab.dataset.key===logTab)
 list.rows=[];list.offset=0;list.loading=true;list.total=0;list.copyText='';list.innerHTML='';logSeq++;typingUntil=0;nextPoll=0;poll()
}
function logRequest(){
 const list=$('#timeline')
 if(page!=='Activity'||!list)return {}
 const from=$('#logFrom').value,to=$('#logTo').value,end=new Date(to+'T00:00:00')
 end.setDate(end.getDate()+1)
 return {category:logTab,search:query,from:from?+new Date(from+'T00:00:00'):0,to:to?+end:8640000000000000,offset:list.offset||0,requestKey:logSeq+'-'+(list.offset||0)}
}
function timeline(s){
 const list=$('#timeline')
 if(s.requestKey!==logRequest().requestKey)return
 if(list.offset&&!list.loading)return
 list.rows=(list.rows||[]).slice(0,list.offset).concat(asRows(s.timeline))
 list.loading=false;list.total=s.matches
 $('#logCount').textContent=list.rows.length+' / '+list.total
 const detail=a=>tr(accessReason[a.detail]||a.detail)
 list.copyText=list.rows.map(a=>[when(a.time),tr(a.kind),a.actor,detail(a)].join(' | ')).join('\n')
 setMarkup(list,list.rows.map(a=>'<details><summary><time>'+esc(when(a.time))+'</time><b class="type'+a.kind+'">'+esc(tr(a.kind))+'</b><strong>'+esc(a.actor)+'</strong><span>'+esc(detail(a))+'</span></summary><p>'+esc(a.actor+' · '+detail(a))+'</p></details>').join('')||empty(tr('No matching entries.')))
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
   return item('@'+r.name,r.id,allowed.includes(r.id)?'<small class="gateOk">'+esc(tr('Whitelist'))+'</small>':'')
  }).join('')
  const details=item(status,c.guild||tr('Connect a bot to load your server roles.'),actions)+
    (c.checked?row('Last role refresh',new Date(c.checked).toLocaleString()):'')+
    row('Player verification','VI:MP 0.3.8+ · Launcher → Settings → Discord account → Link Discord.')+
    (!game&&!c.connected?row('Bot setup','Create a bot in the Discord Developer Portal and invite it to your server. Administrator and Manage Roles are unnecessary.'):'')+
    (game?row('Bot token','Use the owner web panel to manage the bot token.'):'')+
    (c.connected&&!game?'<div class="pad">'+button('discordRemove','Disconnect bot','danger')+'</div>':'')
  return '<div class="gateColumns"><div class="stack">'+card(tr('Discord server'),details)+'</div>'+card(tr('Discord roles')+' · '+roles.length,roleRows||empty(tr('No roles loaded.')) )+'</div>'
 }
 if(page==='Whitelist'){
  const rules=allowed.map(id=>{
   const role=roles.find(r=>r.id===id)
   return '<div class="gateRole"><b>'+esc(role?'@'+role.name:tr('Missing role'))+'</b><code>'+esc(id)+'</code></div>'
  }).join('')+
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
 const guide=step('1 · Create a Discord bot','Sign in to the Developer Portal with an account that can manage your Discord server. Choose New Application, enter a name and create it. Open Bot to find the bot account. VxAdmin handles the requests for you.',true)+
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
  const picks=roles.map(r=>'<label><input type="checkbox" name="role'+esc(r.id)+'" '+(allowed.includes(r.id)?'checked':'')+'>'+esc(r.name)+' <code>'+esc(r.id)+'</code></label>').join('')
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
 const thread=card(chat?'Staff chat':'Conversation','<div id="deskHead"></div><div id="deskStream" role="log"></div><form id="deskForm" hidden><input name="text" autocomplete="off" maxlength="800" required><div class="row" id="deskButtons"></div></form>',chat?'<div class="row"><button type="button" id="chatLatest" hidden>↓ '+esc(tr('Latest messages'))+'</button><small>'+esc(tr('STAFF ONLY'))+'</small></div>':'')
 return chat?'<div class="staffConversation">'+thread+'</div>':'<div class="deskGrid">'+list+thread+'</div>'
}
function roster(t){
 const chip=(label,name,token)=>'<span><small>'+esc(tr(label))+'</small> '+esc(name)+(token?button('removeGuest','Remove','',token):'')+'</span>'
 return '<div class="roster">'+chip('Reporter',t.reporter)+chip('Claimed by',t.agent||tr('Unassigned'))+(t.participants||[]).map(g=>chip(g.scope==='staff'?'Added staff':'Added player',g.name,g.token)).join('')+'</div>'
}
function bubble(m){
 const date=new Date(m.time),today=date.toDateString()===new Date().toDateString()
 const short=date.toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 const stamp=(today?'':date.toLocaleDateString(lang,{day:'numeric',month:'short'})+' · ')+short
 const when='<time title="'+esc(date.toLocaleString(lang))+'">'+esc(stamp)+'</time>'
 if(m.kind==='event')return '<article class="deskMsg event"><span>'+esc(m.who)+' '+esc(m.text)+' · '+when+'</span></article>'
 if(m.removed)return '<article class="deskMsg removed'+(m.own?' own':'')+'"><p>'+esc(tr('Message removed'))+' '+when+'</p></article>'
 const role=m.kind==='note'?'Private note':page==='Staff chat'?'':m.kind==='player'?'Player':'Staff'
 const tone=Array.from(m.who).reduce((n,c)=>(31*n+c.codePointAt(0))%360,0)
 const author='<b title="'+esc(m.who)+'">'+esc(m.own?tr('You'):m.who)+'</b>'
 const badge=role?'<small>'+esc(tr(role))+'</small>':''
 const remove=can('owner')&&m.removeKey?'<button type="button" class="removeMessage" data-op="removeMessage" data-seq="'+(m.seq||0)+'" data-key="'+esc(m.removeKey)+'" title="'+esc(tr('Remove message'))+'" aria-label="'+esc(tr('Remove message'))+'">×</button>':''
 return '<article class="deskMsg tone'+(tone%6)+' '+esc(m.kind)+(m.own?' own':'')+'"><div>'+author+badge+when+remove+'</div><p>'+esc(m.text)+'</p></article>'
}
// Shift a 60-message window by 40, keeping overlap for a stable scroll anchor.
function staffStream(stream,rows){
 const latest=$('#chatLatest')
 const previous=stream.firstElementChild?.dataset.seq
 const moving=stream.shiftPending
 const pinned=!stream.chatStart||moving==='latest'
 const wasNearEnd=stream.scrollHeight-stream.scrollTop-stream.clientHeight<55
 const oldStart=Number(previous||0),start=rows[0]?.seq||0
 const anchor=stream.querySelector('[data-seq="'+Math.max(oldStart,start)+'"]')
 const offset=anchor?.getBoundingClientRect().top
 const html=rows.map(m=>'<div data-seq="'+m.seq+'">'+bubble(m)+'</div>').join('')
 setMarkup(stream,html||empty(tr('Start a conversation with your team.')))
 stream.shiftPending=''
 stream.chatStart=state.chatNewer||(!moving&&!wasNearEnd&&previous)?start:0
 latest.hidden=!state.chatNewer
 if(!previous||moving==='latest'||(!moving&&pinned&&wasNearEnd))stream.scrollTop=stream.scrollHeight
 else if(start!==oldStart){
  const next=stream.querySelector('[data-seq="'+Math.max(oldStart,start)+'"]')
  if(next&&offset!=null)stream.scrollTop+=next.getBoundingClientRect().top-offset
  else stream.scrollTop=0
 }
 const move=(to,kind)=>{
  if(stream.shiftPending&&kind!=='latest')return
  stream.chatStart=to;stream.shiftPending=kind
  stream.chatVersion=(stream.chatVersion||0)+1
  typingUntil=0;nextPoll=0
  poll()
 }
 latest.onclick=()=>move(0,'latest')
 stream.onscroll=()=>{
  if(stream.shiftPending||!start)return
  const bottom=stream.scrollHeight-stream.clientHeight-stream.scrollTop
  if(stream.scrollTop<=24&&state.chatOlder)move(Math.max(1,start-40),'older')
  else if(bottom<=24&&state.chatNewer)move(start+40,'newer')
  else{
   const desired=bottom>55||state.chatNewer?start:0
   if(desired!==stream.chatStart){
    stream.chatStart=desired;stream.chatVersion=(stream.chatVersion||0)+1
   }
  }
 }
}
function deskRender(){
 const chat=page==='Staff chat',d=state.desk,staff=!state.personal
 const head=$('#deskHead'),stream=$('#deskStream'),form=$('#deskForm')
 if(!form)return
 const selected=d?.selected?.id===ticket?d.selected:null
 if(!chat){
  document.querySelectorAll('.deskFilters button').forEach(b=>b.classList.toggle('primary',b.dataset.key===deskFilter))
  const rows=Array.isArray(d?.rows)?d.rows:[]
  const filtered=rows.filter(r=>deskFilter==='All'||(deskFilter==='Mine'?(r.mine||r.helper)&&r.status==='Claimed':deskFilter==='Closed'?r.status==='Closed':r.status!=='Closed'))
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
  if(t.canManage)actions+=button('inviteDesk','Add player','','player')+button('inviteDesk','Add staff','','staff')
  if(t.ref&&can('players'))actions+=button('profile','Player profile','',t.ref)
 }
 setMarkup(head,chat?'':!t?empty(ticket?'Loading report…':staff?'Select a report to read the conversation.':'Select a report or create a new one.'):
  '<div class="ticketHead"><strong>#'+t.id+' · '+esc(t.title)+'</strong><p>'+esc(t.status)+'</p>'+roster(t)+'<div class="row">'+actions+'</div></div>')
 const messages=chat?state.chat:t?.thread
 const nearEnd=stream.scrollHeight-stream.scrollTop-stream.clientHeight<55
 const key=chat?'chat':String(t?.id||0)
 if(form.dataset.channel!==key){form.reset();form.dataset.channel=key;stream.scrollTop=0}
 form.hidden=!chat&&(!t||closed)
 if(!chat){
  const html=(Array.isArray(messages)?messages:[]).map(bubble).join('')
  setMarkup(stream,html)
  if(stream.dataset.key!==key||nearEnd)stream.scrollTop=stream.scrollHeight
 }
 stream.dataset.key=key
 const reply=chat||!staff||t?.mine||t?.helper
 form.elements.text.placeholder=chat?tr('Message staff'):reply?'Write a reply':'Claim to reply, or leave a private note'
 setMarkup($('#deskButtons'),(reply?'<button class="primary" value="'+(chat?'chat':'reply')+'">'+(chat?esc(tr('Send')):'Reply')+'</button>':'')+(!chat&&staff?'<button value="note">Private note</button>':''))
 if(chat)staffStream(stream,asRows(messages))
 form.onsubmit=async e=>{
  e.preventDefault()
  const action=e.submitter?.value||(reply?(chat?'chat':'reply'):'note')
  if(!chat&&ticket!==t?.id)return
  const input=form.elements.text
  if(input.readOnly)return
  input.readOnly=true
  try{
   if(await deskSend(action,input.value)&&form.dataset.channel===key){
    input.value=''
    if(chat&&stream.isConnected){
     stream.chatStart=0;stream.shiftPending='latest';stream.chatVersion=(stream.chatVersion||0)+1
    }
   }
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
 if(op==='inviteDesk'||op==='removeGuest'){
  const t=state.desk?.selected
  if(!t?.canManage||t.id!==ticket)return
  if(op==='removeGuest'){
   const g=t.participants.find(g=>g.token===key)
   if(g)return modal('Remove participant','<p>'+esc(g.name)+' · #'+t.id+'</p>','Remove',()=>({op:'desk',action:'remove',ticket:t.id,token:key}))
   return
  }
  const staff=key==='staff',choices=(t.candidates||[]).filter(c=>c.scope===key).map(c=>[c.ref,'#'+c.id+' · '+c.name])
  if(!choices.length)return toast(staff?'No other report staff online.':'No other eligible players online.')
  return modal(staff?'Add staff':'Add player',selectStaff(staff?'Staff':'Player','ref',[['','Choose…'],...choices])+'<p>'+(staff?'This staff member can reply while the report is claimed.':'This player can read earlier public messages and reply. Private notes stay hidden.')+'</p>','Add',f=>({op:'desk',action:'add',ticket:t.id,scope:key,ref:f.ref}))
 }
 if(op==='createDesk'){
  return modal('New report','<label>Category<select name="category">'+categories.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label><label>Subject<input required name="title" maxlength="80"></label><label>What happened?<textarea required name="text" maxlength="800" rows="4" placeholder="Include relevant player IDs and location."></textarea></label><small>You, invited players and authorized staff can read your report. Up to three active reports.</small>','Submit report',f=>({op:'inbox',action:'create',...f}))
 }
 if(op==='changeDesk')return deskSend(key)
 if(op==='filterDesk')deskFilter=key
 ticket=op==='selectDesk'?Number(key):0
 typingUntil=0;deskRender();nextPoll=0;poll()
}

function policyControls(policy={},panel=false){
 const option=(value,label,current)=>'<option value="'+value+'" '+(value===current?'selected':'')+'>'+esc(tr(label))+'</option>'
 return '<div class="policyInputs"><label>'+esc(tr('Install updates'))+'<select name="timing">'+option('restart',panel?'On next panel restart':'On next server restart',policy.timing)+option('now','Update instantly',policy.timing)+'</select></label><label>'+esc(tr('Release channel'))+'<select name="channel">'+option('stable','Stable',policy.channel)+option('beta','Beta',policy.channel)+'</select></label><label class="policyAuto"><input type="checkbox" name="auto" '+(policy.auto?'checked':'')+'>'+esc(tr('Auto update'))+'</label></div>'
}
function policyValue(box){
 return {channel:box.querySelector('[name=channel]').value,timing:box.querySelector('[name=timing]').value,auto:box.querySelector('[name=auto]').checked}
}
function buildCard(target){
 const panel=target==='panel',m=state.maintenance
 const enabled=panel?can('updates')&&(!managed||fleetOwner):can('serverBuild')&&m.nativeWindows
 const settings=enabled&&!game&&(!panel||can('owner'))?policyControls(m[target+'Policy'],panel):''
 const actions=enabled?'<div class="row">'+button(panel?'panelCheck':'versions','Check for updates')+(!panel&&game?'':button(panel?'selfUpdate':'serverUpdate','Update now','primary'))+(!panel&&!game?button('serverVerify','Verify server files'):'')+'</div>':''
 return card(panel?'VxAdmin':'VI:MP server','<div class="buildUnit" data-unit="'+target+'">'+settings+'<div class="buildBadge"></div>'+actions+(settings?'<p>'+esc(tr(panel?'Shared panel updates require all games to stop. Reopen the launcher after installation.':'Instant updates restart a running server.'))+'</p>':'')+'</div>')
}
function wireBuild(){
 for(const box of document.querySelectorAll('[data-unit]')){
  const target=box.dataset.unit
  box.onchange=async()=>{
   const input=policyValue(box),prev=state.maintenance[target+'Policy']
   const restore=()=>{box.querySelector('.policyInputs').outerHTML=policyControls(prev,target==='panel')}
   if(input.auto&&!confirm(tr(target==='server'&&input.timing==='now'?'Automatic updates can disconnect players. Continue?':'Enable automatic updates?')))return restore()
   box.dataset.saving='1';update()
   const op=target==='panel'&&fleetOwner?'fleetPanelPolicy':target+'Policy'
   try{toast(await api({op,...input}));nextPoll=0;await poll()}catch(e){restore();toast(e.message)}
   finally{delete box.dataset.saving;update()}
  }
 }
}
function drawBuild(s){
 const m=s.maintenance
 if(!m)return
 for(const box of document.querySelectorAll('[data-unit]')){
  const panel=box.dataset.unit==='panel',policy=m[box.dataset.unit+'Policy']
  const status=panel?s.versions.panel:s.versions.server
  const badge=box.querySelector('.buildBadge')
  badge.dataset.kind=status.kind
  const tag=panel?m.consoleTag:m.serverTag
  const text=systemMessage(panel?m.consoleNote:m.serverNote)
  setMarkup(badge,'<strong>v'+esc(status.version||'—')+' · '+esc(tr(status.version?.includes('-beta.')?'Beta':'Stable'))+'</strong><span>'+esc(text||tr(status.label))+'</span>')
  const busy=!!(s.busy||m.checking||checkingBuild||m.installed||box.dataset.saving||(panel&&m.sharedChecking))
  for(const el of box.querySelectorAll('input,select,button'))el.disabled=busy
  gitButton(box.querySelector('[data-op=versions],[data-op=panelCheck]'),panel?'panel':'server','Check for updates',busy)
  const install=box.querySelector('.primary')
  if(install)install.disabled=busy||!tag||!!(panel&&managed&&!m.sharedDigest)
  if(!busy&&policy&&box.querySelector('.policyInputs')&&!box.contains(document.activeElement)&&JSON.stringify(policyValue(box))!==JSON.stringify({channel:policy.channel,timing:policy.timing,auto:policy.auto}))box.querySelector('.policyInputs').outerHTML=policyControls(policy,panel)
 }
}

function usageChoice(choice){
 if(!choice||game||!can('owner')||(!choice.origin&&!choice.enabled&&!choice.removing))return ''
 const enabled=choice.enabled
 return card('Usage reporting','<div class="pad">'+
 '<p>Optional · While online, send a random server ID, player count and VxAdmin version every five minutes to BIG MIGS at <strong>'+esc(choice.origin)+'</strong>. The collector sees the connection IP. Reports expire after 30 days.</p>'+
 '<label>Server name to share (optional)<input id="reportName" '+(choice.removing?'disabled':'')+' maxlength="64" placeholder="Leave blank to omit your server name" value="'+esc(choice.name)+'"></label>'+
 '<div class="row">'+(choice.removing?'Off · Removal pending':button('usageEnable',enabled?'Save reporting settings':'Enable reporting','primary')+(enabled?button('usageDisable','Stop sharing and remove history','danger'):''))+'</div></div>')
}
function languageSettings(){return card(tr('Language'),item(languageNames[languages.indexOf(lang)],'',button('myLanguage','Language')))}
function show(){
 if(page!=='Players')personRoster=null
 query='';frozen=null
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===mainPage(page)))
 $('#title').textContent=tr(pageTitle(mainPage(page)))
 $('#stats').hidden=page!=='Overview'||!!state.personal
 $('#content').dataset.page=page
 if(page==='Server.cfg'){
  if(game)$('#content').innerHTML='<section class="card cfgCover">'+icon('Server.cfg')+'<h2>'+esc(tr('Editor only available in web panel'))+'</h2></section>'
  else showConfig()
  return
 }
 let html=''
 if(page==='Players')html=playerWorkspace()
 else if(['Reports','Staff chat'].includes(page))html=deskLayout()
 else if(page==='Activity')html=logView()
 else if(page==='Whitelist')html='<div class="logFilters"><input id="search" type="search" placeholder="'+esc(tr('Search name, role or reason'))+'"></div><div id="gatePage"></div>'
 else if(['Discord','Messages'].includes(page))html='<div id="gatePage"></div>'
 else if(page==='Overview'){
  const consoleBox=card(tr("Live console"),logTools()+'<div id="feed"></div>'+(can('console')?("<form id=\"cmd\"><b>›</b><input aria-label=\""+esc(tr("VI:MP command"))+"\" placeholder=\"players, resources, refresh, ensure name…\" autocomplete=\"off\" required maxlength=\"512\"><button>"+esc(tr("Send"))+"</button></form>"):''),'<div class="row">'+button('pause',tr("Pause"))+button('copy',tr("Copy log"))+'</div>')
  html='<div class="grid"><div class="column">'+(can('logs')?consoleBox:can('players')?card(tr("Connected players"),'<div id="list"></div>'):'')+(can('monitor')?card(tr("Recent activity"),'<div id="recent"></div>',button('monitor',tr("View history"))):'')+'</div><div id="side" class="stack"></div></div>'
 }else if(page==='Staff'){
  const address=state.origin?.startsWith('https:')?item(staffAddress(),tr("Share this link with your staff."),button('staffUrl',tr("Copy staff URL"))):("<p class=\"pad\">"+esc(tr("Local access only. To invite remote staff, run setup and choose option 2."))+"</p>")
  html='<div class="staffGrid">'+card('Staff roles','<div id="groups"></div>',button('groupEdit','+ Group','primary'))+
   card('Web logins',address+'<div id="webUsers"></div>',button('webCreate','Grant access','primary'))+'</div>'+
   card('Current staff','<div id="members"></div>',button('memberEdit','Add staff member','primary'))
 }else if(page==='Monitor'){
  html='<div class="column">'+card(tr("Server history"),'<div id="charts"></div><p class="pad" id="sampleNote"></p>')+card(tr("Event history"),'<div id="events"></div>',("<div class=\"row\"><input id=\"search\" type=\"search\" placeholder=\""+esc(tr("Search events"))+"\"><select id=\"kind\"><option value=\"\">"+esc(tr("All events"))+"</option><option value=\"player\">"+esc(tr("Players"))+"</option>")+(can('resourceView')?("<option value=\"resource\">"+esc(tr("Resources"))+"</option>"):'')+("<option value=\"bridge\">"+esc(tr("Bridge"))+"</option></select></div>"))+'</div>'
 }else if(page==='Settings'&&!state.maintenance){
  html=languageSettings()
 }else if(page==='Settings'){
  const m=state.maintenance
  const hints=m.locked?tr("Your JDM launcher pins these folders. Changing them also requires moving the JDM installation."):tr("Stop VI:MP before saving. Select an existing paired installation of this build. The resources folder must belong to the data directory.")
  const remote=state.origin?.startsWith('https:')
  const access=remote?item(staffAddress(),'TCP '+(new URL(state.origin).port||443)+tr(" · Use separate staff accounts. Check provider and router rules if access fails."),button('staffUrl',tr("Copy staff URL"))):item(staffAddress(),tr("Local only. To enable staff HTTPS, stop the game and panel, then run \"Start VxAdmin.bat\" setup. Opening a firewall port alone will not work."))
  html='<div class="stack settings"><div class="settingsTop">'+languageSettings()+(can('updates')?card('Web access',access):'')+card('Update protection','<p class="pad">'+esc(tr('Local changes need review'))+'</p>')+'</div>'+
   '<div class="gitQuota"></div><div class="buildGrid" id="versions">'+buildCard('server')+buildCard('panel')+'</div>'+
   '<div id="usageChoice">'+usageChoice(state.usageChoice)+'</div>'+
   (state.managerChoice?card('VxServer Manager',item(tr(state.managerChoice==='scheduled'?'Restart panel':'Multiple servers'),tr(state.managerChoice==='scheduled'?'Type /exit, then reopen Start VxAdmin.bat.':'Keep this server and add more later.'),button('serverManager',state.managerChoice==='scheduled'?'Cancel':'Enable Server Manager'))):'')+
   (!managed&&can("updates")?card(tr("Server folders"),'<form class="pad" id="paths"><div id="diagnostics"></div><p>'+hints+'</p>'+field(tr("Server folder · vimp-server.exe"),'root','',m.root)+field(tr("Data folder · server.cfg"),'data','',m.data)+field(tr("Resources folder"),'resources','',m.resources)+(m.locked?'':("<button class=\"primary\">"+esc(tr("Save paths"))+"</button>"))+'</form>'):'')+'</div>'
 }else{
  const offline=page==='Bans'&&can('offlineBan')&&can('ban')
  const controls=page==='Resources'?button('onlyStopped',stoppedOnly?'Show all':'Show stopped only').replace('<button ','<button id="onlyStopped" aria-pressed="'+stoppedOnly+'" ')+(can('resourceCheck')?button('check','Refresh'):''):''
  const filter=page==='Jail'?tr('Search'):tr('Filter '+page.toLowerCase())
  html=(page==='Jail'?jailLocations():'')+card(page==='Jail'?'Jail history':page,'<div id="list" ></div>','<div class="row listTools">'+(page==='Bans'?button('refreshBans','Refresh'):'')+
   '<input id="search" type="search" placeholder="'+esc(filter)+'" aria-label="'+esc(filter)+'">'+(offline?button('offlineSearch','Offline players'):'')+controls+'</div>')
 }
 if(page==='Resources'&&!game)html=resourceTabs(false)+html
 if(mainPage(page)==='Whitelist')html=tabs(accessTabs(),page)+html
 if(mainPage(page)==='Bans')html=tabs(modTabs(),page)+html
 $('#content').innerHTML=html
 if(page==='Settings'&&!game&&state.trustedHttps){const box=document.createElement('div');box.id='trustedBox';const parent=$('#content .settings')||$('#content');parent.prepend(box)}
 if(page==='Resources'&&gitInfo)$('#list').insertAdjacentHTML('beforebegin','<div class="gitQuota"></div>')
 paintQuota()
 if(page==='Players')wireRoster()
 gamePickers($('#content'))
 if($('#sourceFilter'))for(const id of ['#sourceFilter','#logQuery','#severity'])$(id).oninput=()=>{
  const feed=$('#feed')
  const refresh=()=>{if(feed.isConnected){delete feed.dataset.last;refreshFeed(feed)}}
  clearTimeout(searchTimer)
  if(id==='#logQuery')searchTimer=setTimeout(refresh,90)
  else refresh()
 }
 if($('#kind'))$('#kind').onchange=update
 if($('#timeline')){
  for(const el of document.querySelectorAll('.logFilters input[type=date]'))el.onchange=reloadLogs
  $('#timeline').onscroll=e=>{
   const el=e.target
   if(!el.loading&&el.scrollTop+el.clientHeight>=el.scrollHeight-60&&el.rows?.length<el.total){
    el.loading=true;el.offset=el.rows.length;nextPoll=0;poll()
   }
  }
  reloadLogs()
 }
 if($('#versions'))wireBuild()
 if($('#paths')){
  for(const input of document.querySelectorAll('#paths input'))input.readOnly=state.maintenance.locked
  $('#paths').onsubmit=e=>{e.preventDefault();run({op:'paths',...Object.fromEntries(new FormData(e.target))})}
 }
 if($('#search'))$('#search').oninput=e=>{
  const input=e.target
  clearTimeout(searchTimer)
  searchTimer=setTimeout(()=>{if(input.isConnected){query=input.value.toLowerCase();if(page==='Activity')reloadLogs();else update()}},90)
 }
 if($('#cmd'))$('#cmd').onsubmit=async e=>{
  e.preventDefault();const input=$('#cmd input')
  if(await run({op:'console',text:input.value}))input.value=''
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
let personRoster,profileTarget=''
function openProfile(ref){
 if(!can('players'))return
 profileTarget=ref;page='Players';show()
}
function playerWorkspace(){
 personRoster={selected:profileTarget,offline:false,items:[],filter:'',seq:0,request:0,offset:0}
 profileTarget=''
 const archive=can('offlineBan')&&can('ban')
 return '<div class="playerSpace"><section id="inspector" class="card"></section><section class="card rosterPane"><div class="rosterHead"><div class="playerSearch">'+icon('SearchPlayers')+'<input id="playerFind" type="search" maxlength="80" placeholder="'+esc(tr('Search players or IDs'))+'" aria-label="'+esc(tr('Search players or IDs'))+'"></div>'+(archive?'<div class="playerSwitch">'+button('peopleLive','Online')+button('peoplePast','Offline')+'</div>':'')+'<small id="peopleCount"></small></div><div id="rosterList"></div></section></div>'
}
function wireRoster(){
 const r=personRoster
 $('#playerFind').oninput=e=>{
  r.filter=e.target.value.trim().toLowerCase()
  if(!r.offline)return drawRoster()
  clearTimeout(r.timer);r.request++
  r.timer=setTimeout(()=>{if(r===personRoster&&page==='Players')readPeople(0)},240)
 }
}
function rosterMode(offline){
 const r=personRoster
 if(r.offline===offline)return
 Object.assign(r,{offline,busy:false,loading:false,selected:'',data:null,items:[],filter:'',offset:0,seq:r.seq+1,request:r.request+1})
 clearTimeout(r.timer);$('#playerFind').value=''
 if(offline)readPeople(0);else drawRoster()
}
async function readPeople(offset){
 const r=personRoster,seq=++r.request
 if(!r.offline)return
 r.loading=true;r.items=[];drawRoster()
 try{
  const data=await api({op:'offlineSearch',query:r.filter,offset})
  if(seq!==r.request||r!==personRoster||page!=='Players')return
  r.items=asRows(data);r.offset=offset
 }catch(e){if(seq===r.request&&r===personRoster)toast(e.message)}
 finally{if(seq===r.request&&r===personRoster&&page==='Players'){r.loading=false;drawRoster()}}
}
function playerInitials(name){
 return esc(String(name||'?').trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]).join('').toUpperCase())
}
function drawRoster(){
 const r=personRoster,host=$('#inspector')
 if(!host||!r)return
 const rows=r.offline?r.items:state.players.filter(p=>(p.name+' #'+p.id).toLowerCase().includes(r.filter))
 const id=p=>r.offline?p.key:p.ref
 const chosen=rows.find(p=>id(p)===r.selected)||rows[0]
 const selected=chosen?id(chosen):''
 if(selected!==r.selected){r.selected=selected;r.seq++;r.data=null;r.busy=false}
 $('#peopleCount').textContent=r.loading?tr('Loading…'):rows.length+' · '+tr(r.offline?'Offline':'Online')
 for(const el of document.querySelectorAll('.rosterHead .playerSwitch button'))el.setAttribute('aria-pressed',String((el.dataset.op==='peoplePast')===r.offline))
 const list=rows.map(p=>'<button type="button" data-op="selectPerson" data-key="'+esc(id(p))+'" aria-pressed="'+(id(p)===selected)+'"><span class="personAvatar">'+playerInitials(p.name)+'</span><span>'+esc(p.name)+'</span>'+(p.onStaff?icon('Staff'):'')+'<small>'+esc(r.offline?'#'+p.key.slice(0,6):'#'+p.id)+'</small></button>').join('')
 const pagination=r.offline&&!r.loading?'<div class="row">'+(r.offset?button('peoplePrev','Previous'):'')+(rows.length===40?button('peopleNext','Next'):'')+'</div>':''
 setMarkup($('#rosterList'),(list||empty(tr(r.loading?'Loading…':'No matching players')))+pagination)
 if(!chosen){r.data=null;r.busy=false;setMarkup(host,empty(tr(r.loading?'Loading…':'No matching players')));return}
 if(!r.data){setMarkup(host,empty(tr('Loading…')));host.scrollTop=0}
 if(!r.busy&&(!r.data||Date.now()-r.loaded>9500))loadPerson(r,host)
}
async function loadPerson(r,host){
 const seq=++r.seq,ref=r.selected
 r.busy=true
 try{
  const p=await api(r.offline?{op:'profile',offlineKey:ref}:{op:'profile',ref})
  if(!host.isConnected||r!==personRoster||r.seq!==seq||!active||page!=='Players')return
  if((p.offlineKey||p.ref)!==ref)return
  r.data=p;r.loaded=Date.now()
  const scroll=host.scrollTop
  setMarkup(host,personView(p))
  host.scrollTop=scroll
 }catch(e){
  if(host.isConnected&&r.seq===seq){r.data=null;setMarkup(host,empty(e.message))}
 }finally{if(r.seq===seq)r.busy=false}
}
function personView(p){
 const offline=!!p.offlineKey,live=state.players.find(q=>q.ref===p.ref)||{}
 const t=k=>esc(tr(k)),missing=t('Unavailable')
 const fieldRow=(k,v)=>'<div><dt>'+t(k)+'</dt><dd>'+(v==null||v===''?'<span>'+missing+'</span>':esc(v))+'</dd></div>'
 const meter=(name,value,max,kind)=>{
  const known=Number.isFinite(value),limit=Number.isFinite(max)&&max>0
  return '<div class="playerMeter '+kind+'"><div>'+t(name)+'<b>'+(known?esc(value)+(limit?' / '+esc(max):''):missing)+'</b></div><progress max="'+(limit?max:1)+'" value="'+(known&&limit?value:0)+'"></progress></div>'
 }
 const btn=(op,label,glyph,cls='',key=p.ref)=>button(op,label,cls,key).replace('>', ' title="'+t(label)+'">'+icon(glyph))
 const group=(title,tools)=>tools?'<div class="personLine"><h3>'+t(title)+'</h3><div>'+tools+'</div></div>':''
 const badge=v=>'<span>'+esc(v)+'</span>'
 const intro=offline?tr(p.joined?'Last activity':'Attempted only')+' · '+when(p.seen):tr('Server ID')+' '+p.id+' · '+tr('Bucket')+' '+(p.bucket??'—')+' · '+tr('Ping')+' '+(p.ping==null?'—':p.ping+' ms')
 const header='<div class="playerHero"><div class="personAvatar">'+playerInitials(p.name)+'</div><div><h2>'+esc(p.name)+'</h2><p>'+esc(intro)+'</p><div class="personBadges">'+badge(tr(offline?'Offline':'Online'))+(p.group||live.onStaff?badge(p.group||tr('Staff')):'')+(p.sentence?badge(tr('Admin jail')+' · '+when(p.until)):'')+(p.banRef?badge(tr('Bans')):'')+'</div></div><div class="playerSwitch"><button aria-pressed="true" disabled>'+t('Overview')+'</button><button disabled title="'+missing+'">'+t('Inventory')+'</button></div></div>'
 const vitals=offline?'':'<div class="personVitals">'+meter('Health',p.health,p.maxHealth,'life')+meter('Armour',p.armour,p.maxArmour,'armour')+'</div>'
 const fields=fieldRow('Username',p.name)+fieldRow('Citizen ID',null)+fieldRow('Birthday',null)+fieldRow('Current job',null)+fieldRow('Current gang',null)+fieldRow('Phone number',null)+(offline?fieldRow('Last activity',when(p.seen)):fieldRow('Observed',duration(Math.max(0,Math.floor((p.clock-p.since)/1000)))))+(p.source?fieldRow('Staff role',p.group+' · '+tr(p.source)):'')+(p.access?fieldRow('Whitelist',tr(p.access)):'')
 const history=asRows(p.history)
 const record=(op,title,glyph)=>btn('caseView',title,glyph,'',op).replace('</button>','<small>'+history.filter(h=>h.op===op).length+'</small></button>')
 const records=(can('warnings')||can('audit')?record('warn','Warnings','Warning'):'')+(can('banView')||can('audit')?record('ban','Bans','Bans'):'')+(can('moderate')||can('audit')?record('note','Staff notes','Server.cfg')+(history.some(h=>h.op==='kick')?record('kick','Kick','Exit'):''):'')+(can('jailView')||can('audit')?record('jail','Admin jail','Lock'):'')+(p.notes?btn('newNote','Add note','Plus'):'')
 const details='<div class="personInfo"><section><h3>'+t('Character information')+'</h3><dl>'+fields+'</dl></section><section><h3>'+t('Money / Accounts')+'</h3><dl>'+fieldRow('Bank',null)+fieldRow('Cash',null)+fieldRow('Crypto',null)+'</dl><button disabled title="'+missing+'">'+icon('Activity')+t('Transactions')+'</button></section>'+(records?'<section class="personRecords"><h3>'+t('Staff notes')+'</h3>'+records+'</section>':'')+'</div>'
 const identity=(k,v)=>v?'<div class="personKey"><small>'+esc(k)+'</small><code>'+esc(v)+'</code>'+btn('copyProfile','Copy','Copy','',v)+'</div>':''
 const ids=identity(tr('License'),p.license)+identity('ACE',p.license?'identifier.'+p.license:'')+identity('Discord',p.discord)
 const tools=offline?{}:game?(String(p.id)!==String(state.selfId)?state.tools||{}:{}):Object.fromEntries(['teleport','bring','passenger','healPlayer','armourPlayer','revivePlayer'].map(k=>[k,can(k)&&(!['teleport','bring','passenger'].includes(k)||p.canMove)]))
 const moderation=(offline?(p.banRef?btn('pastRevoke','Revoke ban','Bans'):btn('pastBan','Ban','Bans','danger')):(can('moderate')?btn('message','Message','Messages')+btn('warn','Warn','Warning')+btn('kick','Kick','Exit','danger'):'')+(can('ban')?btn('ban','Ban','Bans','danger'):'')+(can('jail')&&!p.sentence?btn('jail','Admin jail','Lock'):''))+(can('jailTime')&&p.sentence?btn('jailTime','Adjust jail time','Schedule','',p.sentence):'')+(can('jailRelease')&&p.sentence?btn('jailRelease','Release player','Lock','',p.sentence):'')
 const move=(tools.teleport?btn('teleport','Teleport to player','Pin'):'')+(tools.bring?btn('bring','Bring to me','Players'):'')+(tools.passenger?btn('passenger','Teleport into vehicle','Car'):'')+(p.coords?btn('copyProfile','Copy coordinates','Copy','',p.coords):'')
 const access=offline?'':(can('manualAccess')?btn('accessAdd','Whitelist','Staff'):'')+(can('staff')&&live.member&&canAssign(live)?btn('memberEdit','Staff group','Players'):'')
 return header+vitals+details+group('Identifiers',ids)+group('Moderation',moderation)+group('Movement',move)+group('Health',(tools.healPlayer?btn('healPlayer','Heal player','Plus'):'')+(tools.revivePlayer?btn('revivePlayer','Revive','Activity'):'')+(tools.armourPlayer?btn('armourPlayer','Give armour','Staff'):''))+group('Access',access)
}
function personClick(op,key){
 const r=personRoster,p=r?.data
 if(op==='peopleLive'||op==='peoplePast')return rosterMode(op==='peoplePast')
 if(op==='peopleNext'||op==='peoplePrev')return readPeople(Math.max(0,r.offset+(op==='peopleNext'?40:-40)))
 if(op==='selectPerson'){
  if(r.selected===key&&r.data)return
  r.selected=key;r.seq++;r.data=null;r.busy=false;drawRoster();return
 }
 if(!p)return
 if(op==='newNote')return modal(tr('Add note')+' · '+p.name,area(tr('Private staff note'),'text').replace('<textarea','<textarea maxlength="240" required'),tr('Save note'),f=>({op:'playerNote',ref:p.ref,offlineKey:p.offlineKey,text:f.text}))
 if(op==='pastBan')return modal(tr('Ban')+' · '+p.name,area(tr('Reason'),'text')+field('Hours · 0 for permanent','hours','','0'),tr('Ban'),f=>({op:'offlineBan',key:p.offlineKey,...f}))
 if(op==='pastRevoke')return modal(tr('Revoke ban')+' · '+p.name,'<p>'+esc(p.banText)+'</p>',tr('Confirm'),()=>({op:'offlineRevoke',ref:p.banRef}))
 const title={warn:'Warnings',ban:'Bans',note:'Staff notes',jail:'Admin jail',kick:'Kick'}[key]
 const rows=asRows(p.history).filter(h=>h.op===key)
 modal(tr(title)+' · '+p.name,'<div class="caseRows">'+(rows.map(h=>'<article><small>'+esc(when(h.time))+' · '+esc(h.who)+'</small><p>'+esc(h.text)+'</p></article>').join('')||empty(tr('No entries yet.')))+'</div>','',()=>null)
 $('#modal footer .primary').remove();$('#modal [data-op=cancel]').textContent=tr('Close')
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

function playerRow(p,s){

 const details=(p.ping==null?tr("Connected"):p.ping+' ms')+(p.since?tr(" · observed ")+duration(Math.max(0,Math.floor((s.clock-p.since)/1000))):'')
 return '<div class="item playerEntry"><div><b>'+esc('#'+p.id+' · '+p.name)+'</b><p>'+esc(details)+'</p></div><div class="row">'+button('profile','View player','',p.ref)+'</div></div>'
}
function paintTrusted(){
 const box=$('#trustedBox'),h=state?.trustedHttps
 if(!box)return
 if(!h||game||(!h.available&&!h.trusted)){box.hidden=true;return}
 box.hidden=false
 const label=h.busy?'Checking certificate…':h.trusted?'Trusted certificate':'Self-signed certificate'
 const detail=h.problem||(h.trusted?'Valid until '+h.expires+(h.enabled?' · Automatic renewal':''):'Remove browser warnings at your public address.')
 const action=h.busy||!h.available?'':h.enabled?button('stopTrusted','Disable renewal')+(h.problem?button('enableTrusted','Retry'):''):button('enableTrusted','Enable trusted HTTPS','primary')
 setMarkup(box,card('Trusted HTTPS',item(label,detail,action),'<small>'+esc(h.origin)+'</small>'))
}
function trustedDialog(enable){
 const h=state.trustedHttps
 if(!h?.available||game)return
 const terms='<p>Use Let’s Encrypt for <strong>'+esc(h.origin)+'</strong>. This applies to the entire panel. Your public IP will appear in certificate transparency logs.</p>'+
 '<p>VxAdmin downloads the verified lego client and requests a Windows Firewall rule for TCP 80. Approve the prompt on the server PC and allow incoming TCP 80 at your provider. Keep VxAdmin running for renewals.</p>'+
 '<p>By enabling you accept the <a target="_blank" rel="noopener noreferrer" href="https://letsencrypt.org/repository/">Let’s Encrypt subscriber agreement</a>.</p>'
 modal('Trusted HTTPS',enable?terms:'<p>The current certificate stays active until you reopen VxAdmin. The launcher will then use the original certificate.</p>',enable?'Agree and enable':'Disable renewal',()=>({op:'trustedHttps',origin:h.origin,confirmed:true,enabled:enable}))
}
function update(){
 if(page==='Settings')paintTrusted()
 const reportBox=$('#usageChoice')
 if(reportBox&&state.usageChoice&&(!reportBox.children.length||!$('#reportName')||$('#reportName').disabled)&&!reportBox.contains(document.activeElement)){
  reportBox.innerHTML=usageChoice(state.usageChoice)
 }
 if(page==='Players'&&$('#inspector'))return drawRoster()
 if($("#deskForm"))return deskRender()
 if($("#timeline"))return timeline(state)
 const s=state,feed=$('#feed'),list=$('#list')
 if($('#gatePage')&&s.community)updateGate(page==='Whitelist'&&!s.community.entries&&!s.community.attempts?empty(tr('Loading…')):accessPages())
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
   const actions=(can('owner')?button('discordMap','Discord Role','',''+g.id):'')+(g.edit?button('groupEdit',tr("Edit"),'',g.id)+(used||g.discord?'':button('groupDelete',tr("Delete"),'danger',g.id)):'')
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
  if($('#diagnostics'))setMarkup($('#diagnostics'),diagnostics(s.maintenance))
  drawBuild(s)
 }
 const match=(...fields)=>fields.join(' ').toLowerCase().includes(query)
 if(feed&&!frozen&&feed.dataset.last!==String(cursor))refreshFeed(feed)
 if($('#side')){
  const power=(can('power')&&s.phase==='Offline'?button('start',tr("Start server"),'primary'):'')+(can('restart')&&s.uptime?button('restart',tr("Restart server")):'')+(can('power')&&s.phase!=='Offline'?button('stop',tr("Stop server"),'danger'):'')
  const t=new Date(s.clock||Date.now()).toISOString().slice(11,16),next=s.times.find(x=>x>t)||s.times[0]
  const timer=can('restart')&&s.live&&!s.countdown?button('countdown',tr("Restart with warning")):''
  const scheduled=can('scheduleView')?item(next?next+' UTC':tr("None scheduled"),tr("Daily restart · ")+t+tr(" UTC now"),can('schedule')?button('editSchedule','Edit schedule'):''):''
  const side=(power||timer?card(tr("Server controls"),'<div class="power">'+power+timer+'</div>'):'')+listingCard(s)+versionCard(s)+card(tr("Operations"),scheduled+item(s.live?tr("Connected"):tr("Disconnected"),tr("Game bridge")+(s.live?tr(" · syncing"):tr(" · check resource"))))
  if($('#side').dataset.view!==side){$('#side').innerHTML=side;$('#side').dataset.view=side}
 }
 if(!list)return
 let rows=[]
 if(page==='Overview')rows=s.players.filter(p=>match(p.name,p.id)).map(p=>playerRow(p,s))
 if(page==='Resources'){
  const check=$('[data-op=check]')
  if(check){
   check.title=tr('Refresh local resources')
   gitButton(check,'resources',checkingResources?'Checking…':'Refresh',checkingResources||s.busy)
  }
  rows=resourceRows(s,match)
 }
 if(page==='Jail'){
  drawJailLocations(s)
  rows=asRows(s.jails).filter(j=>match(j.name,j.who,j.reason,j.area)).map(j=>jailRow(j,s))
 }
 if(page==='Warnings')rows=asRows(s.warnings).filter(w=>match(w.name,w.who,w.text)).map(w=>item(w.name,when(w.time)+' · '+w.who+' · '+w.text,''))
 if(page==='Bans')rows=s.bans.filter(b=>match(b.name,b.text)).map(b=>item(b.name,b.text+' · '+(b.expires?new Date(b.expires).toLocaleString(lang):tr("Permanent")),can('ban')?button('unban',tr('Revoke'),'',b.ref):''))
 if(page==='Bans'&&can('banView'))rows=asRows(s.offlineBans).filter(b=>match(b.name,b.text,b.staff)).map(b=>item(b.name+' · Offline ban',b.text+' · '+b.staff+' · '+(b.expires?when(b.expires):tr('Permanent')),can('ban')&&can('offlineBan')?button('offlineRevoke','Revoke','',b.ref):'')).concat(rows)
 const html=rows.join('')||empty(page!=='Warnings'&&!s.live&&page!=='Activity'?tr("Waiting for the game bridge."):tr("No matching entries."))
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
  if(request.op==='trustedHttps'){state.trustedHttps=result;$('dialog').close();paintTrusted();return}
  if(page==='Players'&&personRoster){personRoster.loaded=0;personRoster.seq++;personRoster.busy=false;drawRoster()}
  if(b.isConnected)$('dialog').close()
  if(request.op==='fleetInstall'){
   $('#panelBuild').textContent=result
   return toast(result)
  }
  if(request.op==='desk'||request.op==='removeMessage'){typingUntil=0;nextPoll=0;setTimeout(()=>poll(),350);return}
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
 finally{e.target.inert=false;if(!$('#ez')||!b.isConnected){b.disabled=false;b.textContent=caption}}
}
let checkingBuild=false,checkingResources=false
async function run(a){
 try{const r=await api(a);toast(tr(r));poll();return true}catch(e){toast(e.message);return false}
}
$('#announce').onclick=()=>modal(tr("Server announcement"),area(tr("Message for all connected players"),'text'),tr("Broadcast"),f=>({op:'announce',...f}))
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.page){
  page=b.dataset.page
  if(page==='Whitelist')page=accessTabs().find(x=>x[2])[0]
  if(page==='Bans')page=modTabs().find(x=>x[2])[0]
  show();poll();return
 }
 const {op,key}=b.dataset
 if(op==='enableTrusted'||op==='stopTrusted')return trustedDialog(op==='enableTrusted')
 if(!op)return
 if(op==='usageEnable'||op==='usageDisable'){
   const el=$('#usageChoice')
   if(!el||game||!can('owner'))return
   try{
    b.disabled=true
    const choice=await api({op:'usageSave',enabled:op==='usageEnable',origin:state.usageChoice.origin,name:$('#reportName').value})
    if(el.isConnected){state.usageChoice=choice;el.innerHTML=usageChoice(choice);toast(tr('Done'))}
   }catch(e){toast(e.message)}finally{b.disabled=false}
   return
  }
 if(op==='resourceCommands')return resourceCommands(key)
 if(op.startsWith('lib')){libraryClick(op,key,b).catch(err=>{if($('dialog').open&&$('#problem'))$('#problem').textContent=err.message;else toast(err.message)});return}
 if(fleetOwner&&op==='vxBack'){location.href='/';return}
 if(op==='myLanguage')return document.querySelector('.languageButton').click()
 if(op==='attemptHours'){attemptHours=Number(key);setMarkup($('#gatePage'),accessPages());return}
 if(op==='dismissAttempt')return run({op,id:key})
 if(op==='openResources'&&folderAllowed(state))return run(fleetOwner?{op:'resourceFolder',folder:'resources',open:true}:{op,open:true})
 if(op==='toggleGroup'){
  if(collapsedGroups.has(key))collapsedGroups.delete(key);else collapsedGroups.add(key)
  update();return
 }
 if(op==='staffOnline'){
  modal(tr('Staff online'),asRows(state.onlineStaff).map(p=>item(p.name||p.role,[p.name&&p.role,p.game?'#'+p.id+' · '+tr('In game'):'',p.web?tr('Web panel'):''].filter(Boolean).join(' · '),'')).join('')||empty('—'),'',()=>null)
  $('#modal footer .primary').remove();$('#modal [data-op=cancel]').textContent=tr('Close');return
 }
 if(op==='onlyStopped'){stoppedOnly=!stoppedOnly;b.textContent=tr(stoppedOnly?'Show all':'Show stopped only');b.setAttribute('aria-pressed',stoppedOnly);update();return}
 if(op==='editGrant'){
  const p=state.community.roster.find(x=>x.key===key)
  if(!p)return
  const rev=state.community.revision
  return modal('Edit whitelist','<p>'+esc(p.name)+'</p>'+field('Reason','reason','',p.reason||'',false)+(p.manual?button('accessRemove','Revoke','danger',key):'')+'<label><input type="checkbox" name="allow" '+(p.manual==='Blocked'?'':'checked')+'> '+esc(tr('Allow'))+'</label>',tr('Save changes'),f=>({op:'accessAdd',known:key,allow:!!f.allow,reason:f.reason,revision:rev}))
 }
 if(op==='removeMessage'&&can('owner')){
  const number=page==='Staff chat'?0:ticket,seq=Number(b.dataset.seq)
  if(!seq&&!number)return
  const preview=b.closest('article').querySelector('p').textContent
  modal('Remove message','<p>'+esc(tr('Remove this message for everyone?'))+'</p><blockquote>'+esc(preview)+'</blockquote>',tr('Remove'),()=>({op,ticket:number,seq,key}))
  $('#modal .primary').className='primary removeConfirm'
  return
 }
 if(op==='readAlerts'||op==='openAlert')return handleAlert(op,key)
 if(['inviteDesk','removeGuest','createDesk','changeDesk','selectDesk','filterDesk'].includes(op))return deskClick(op,key)
 if(op==='editSchedule'&&can('schedule')){
  const instructions=tr("Enter one restart time per line in 24-hour format. Warnings go out 15, 10, 5, 3, 2 and 1 minute before each restart.")
  const rows=value=>value.split('\n').map(line=>line.trim()).filter(Boolean)
  return modal('Daily schedule · UTC','<p>'+esc(instructions)+'</p>'+
   area('Restart times · e.g. 04:00','times',state.times.join('\n'))+
   area('Announcements · one per line, e.g. 18:30 Welcome to the server','broadcasts',state.broadcasts.map(b=>b.time+' '+b.text).join('\n')),
   tr('Save schedule'),f=>({op:'schedule',times:rows(f.times),broadcasts:rows(f.broadcasts).map(line=>({time:line.slice(0,5),text:line.slice(5).trim()}))}))
 }
 if(op==='accessRemove'&&$('dialog').open)$('dialog').close()
 if(op==='directGrant')return grantKnown(key)
 if(op==='refreshBans'){typingUntil=0;nextPoll=0;return poll()}
 if(op==='offlineSearch')return offlineSearch()
 if(op==='offlineRevoke'){
  const record=asRows(state.offlineBans).find(x=>x.ref===key)
  if(record)return modal('Revoke ban · '+record.name,'<p>Normal whitelist checks will still apply.</p>','Revoke ban',()=>({op,ref:key}))
  return
 }
 if(op==='logTab'){logTab=key;reloadLogs();return}
 if(op==='copyTimeline'){
  const text=$('#timeline').copyText
  if(!text)return toast('No matching events')
  try{await navigator.clipboard.writeText(text);toast('Filtered logs copied')}
  catch{modal('Copy filtered logs','<textarea readonly rows="8">'+esc(text)+'</textarea>','Close',()=>null);$('#modal .primary').remove();$('#modal textarea').select()}
  return
 }
 if(op==='discordGuide')return discordGuide()
 if(['discordConnect','discordRemove','discordRefresh','discordMap','saveWhitelist','accessAdd','accessRemove','editMessage','insertTag','defaultText'].includes(op))return accessDialog(op,key)
 if(op==='jailEdit'||op==='exitEdit')return editPoint(op,key)
 if(op==='readPosition'){
  try{
   const pos=await (await nui('readPosition',{})).json()
   for(const k of ['x','y','z'])$('#modal').elements[k].value=pos[k].toFixed(3)
  }catch{toast(tr('Unavailable'))}
  return
 }
 if(op==='jailTime'||op==='jailRelease'){
  const edit=op==='jailTime'
  return modal(tr(edit?'Adjust jail time':'Release player'),(edit?'<label>'+tr('Minutes')+'<select name="sign"><option value="1">'+tr('Add time')+'</option><option value="-1">'+tr('Reduce time')+'</option></select></label>'+field('Minutes','minutes','','5'):'')+area(tr('Reason'),'text'),tr('Confirm'),f=>({op,id:key,text:f.text,minutes:String(Number(f.sign)*Math.abs(Number(f.minutes)))}))
 }
 if(op==='jailHistory'){
  const j=asRows(state.jails).find(x=>x.id===key)
  if(!j)return
  $('#modal').innerHTML='<h2>'+esc(j.name)+'</h2>'+item(j.who,when(j.time)+' · '+j.reason)+asRows(j.changes).map(c=>item(c.who+' · '+when(c.time),(c.release?tr('Release player'):((c.after-c.before)/60000)+' min')+' · '+c.reason)).join('')+button('cancel','Close')
  submit=null;$('dialog').showModal();return
 }
 if(op==='jail'){
  if(!asRows(state.areas).length)return toast(tr('Configure a jail location first'))
  if(!asRows(state.exits).length)return toast(tr('Configure an exit point first'))
  const choose=(label,k,rows)=>'<label>'+tr(label)+'<select name="'+k+'">'+rows.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')+'</select></label>'
  return modal(tr('Admin jail'),choose('Jail locations','area',state.areas)+choose('Exit point','exitId',state.exits)+field('Minutes','minutes','','10')+area(tr('Reason'),'text'),tr('Admin jail'),f=>({op,ref:key,...f}))
 }

 if(['peopleLive','peoplePast','peopleNext','peoplePrev','selectPerson','newNote','pastBan','pastRevoke','caseView'].includes(op))return personClick(op,key)
 if(op==='profile')return openProfile(key)
 if(op==='copyProfile'){
  try{await navigator.clipboard.writeText(key);toast(tr("Copied"))}
  catch{const range=document.createRange();if(!b.previousElementSibling){modal(tr('Copy coordinates'),'<code>'+esc(key)+'</code>','',()=>null);$('#modal footer .primary').remove();return}range.selectNodeContents(b.previousElementSibling);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);toast(tr("Press Ctrl+C to copy"))}
  return
 }
 if(op==='worldEdit')return worldEdit()
 if(op==='effect')return effect(b,key)
 if(op==='toolsMenu')return openTools(key)
 if(op==='toolCategory')return openTools(toolPage,key)
 if(op==='toolsBack')return toolsBack()
 if(op==='giveWeapon')return tool({op,item:key})
 if(op==='spawnCar')return tool({op,model:key})
 if(op==='utility')return tool({op:key})
 if(['healPlayer','armourPlayer','teleport','bring','passenger','revivePlayer'].includes(op)){
  const p=state.players.find(x=>x.ref===key)
  if(!p)return toast(tr("Player left"))
  const note={healPlayer:tr('Heal player'),armourPlayer:tr('Give armour'),teleport:tr("Move to this player on foot."),bring:tr("Move this player to you. They must be on foot."),passenger:tr("Join an available passenger seat in this player’s vehicle."),revivePlayer:tr("Send a revive request.")}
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
  const groups={'Players & moderation':'players staffOnline jailView jail jailEdit jailRelease jailTime healPlayer armourPlayer coords licenses moderate warnings banView ban offlineBan reports staffChat','Access & whitelist':'staff whitelist manualAccess joinHistory messages','Logs & server':'monitor audit logs console updates cfg power restart scheduleView schedule announce world','Resources':'resourceView resourceCheck resourceStart resourceRestart resourceStop resourceBrowse installResources resourceSetup resourceUpdates resourceFolder serverBuild','In-game tools':'noclip reviveSelf revivePlayer teleport bring passenger heal repair flip god stamina ammo noReload steadyCam refill giveWeapon wash spawnCar'}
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
  try{await navigator.clipboard.writeText(staffAddress());toast(tr("Staff URL copied"))}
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
 if(op==='versions'||op==='panelCheck'){
  if(checkingBuild)return
  checkingBuild=true
  for(const el of document.querySelectorAll('[data-op=versions],[data-op=panelCheck],[data-op=selfUpdate]'))el.disabled=true
  try{await run({op:'versions',target:op==='panelCheck'?'panel':'server'})}finally{checkingBuild=false;poll()}
  return
 }
 if(op==='serverUpdate'||op==='serverVerify')return reviewServerFiles(op==='serverVerify',state.maintenance.serverTag)
 if(op==='serverManager'&&state.managerChoice){
  const cancel=state.managerChoice==='scheduled'
  return modal('VxServer Manager','<p>'+esc(tr(cancel?'Cancel the switch to Server Manager?':'After restarting, sign in with this owner account. The game stays in place. Share the new Staff URL with staff.'))+'</p>',tr(cancel?'Confirm':'Enable Server Manager'),()=>({op:'serverManager',confirmed:true,cancel}))
 }
 if(op==='selfUpdate'){
  const {consoleTag:tag,commit,repo}=state.maintenance
  if(managed){
   const digest=state.maintenance.sharedDigest
   if(!fleetOwner||!digest||!tag)return
   return modal(tr('Install VxAdmin ')+tag+'?', '<p>'+esc(tr('Stop all managed games before updating. This updates the launcher, panel and VxAdmin on every enabled server.'))+'</p><p>BIGxMIGS/VxAdmin · '+esc(tag)+'</p>',tr('Install update'),()=>({op:'fleetInstall',id:'',channel:state.maintenance.panelPolicy.channel,tag,digest,confirmed:true}))
  }
  if(state.phase!=='Offline')return toast(tr("Stop VI:MP before updating VxAdmin."))
  return modal(tr("Install VxAdmin ")+tag+'?',("<p>"+esc(tr("Review the release on "))+"")+esc(repo)+'. This installs new code on your host.</p><p>'+esc(state.maintenance.locked?tr("Restart panel"):tr("Overview")+" → "+tr("Start server"))+' </p><pre>'+esc(commit)+'</pre>',tr("Install update"),()=>({op,tag,commit}))
 }
 if(op==='copy'){
  try{await navigator.clipboard.writeText(visibleLogs().map(l=>l.text).join('\n'));toast(tr("Log copied"))}catch{toast(tr("Clipboard unavailable"))}
  return
 }
 if(op==='check'){
  if(checkingResources||state.busy)return
  checkingResources=true;update()
  try{const ok=await run({op});if(ok&&gitInfo)gitInfo.resources=gitClock()+5000;nextPoll=Date.now()+1500;return ok}finally{checkingResources=false;if(state&&page==='Resources')update()}
 }
 if(['refresh','start'].includes(op))return run({op})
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
 modal((b.title||b.textContent)+(key?' · '+key:''),'<p>'+warning+'</p>',tr("Confirm"),()=>action)
})

function setMarkup(el,value){if(el.lastMarkup!==value){el.innerHTML=value;el.lastMarkup=value}}
function hasUpdate(link){
 if(!link?.latest||link.error)return false
 if(link.source==='bundle')return link.latest!==link.tag
 if(!link.tag)return false
 const parse=tag=>/^v?(\d+)\.(\d+)\.(\d+)(?:\+[^ ]+)?$/i.exec(tag)?.slice(1).map(Number)
 const next=parse(link.latest),current=parse(link.tag)
 if(!next||!current)return link.latest!==link.tag
 for(let i=0;i<3;i++)if(next[i]!==current[i])return next[i]>current[i]
 return false
}
let libraryData,libPending=false
const libSource=r=>r.source==='github'?'Approved':r.official?'Official':'Community'
const libLabel=r=>(r.source==='github'?'GitHub':'VI:MP')+' · '+tr(libSource(r))
const libWarning=()=>tr('Only install resources you trust. Scripts can run code on your server.')
function libDialog(title,body,actions=''){
 submit=()=>null
 $('#modal').innerHTML='<h2>'+esc(title)+'</h2>'+body+'<p class="bad" id="problem"></p><footer>'+button('cancel','Close')+actions+'</footer>'
 if(!$('dialog').open)$('dialog').showModal()
 $('dialog').scrollTop=0
}
function libOptions(){
 if(!can('installResources'))return ''
 return '<div class="libOptions"><label><input type="checkbox" id="libEnsure" checked> '+esc(tr('Add to server.cfg'))+'</label>'+(can('resourceStart')?'<label><input type="checkbox" id="libStart"> '+esc(tr('Start now if online'))+'</label>':'')+'</div>'
}
async function libOpen(refresh){
 $('#title').textContent=tr('Find New Resources')
 $('#content').innerHTML=resourceTabs(true)+card('Find New Resources',`<div class="libTop"><div class="libBar"><input type="search" id="libSearch" placeholder="${esc(tr('Search resources'))}" aria-label="${esc(tr('Search resources'))}"><select id="libFilter" aria-label="${esc(tr('Source'))}"><option value="">${esc(tr('All sources'))}</option><option value="Approved">${esc(tr('Approved'))}</option><option value="Official">${esc(tr('Official'))}</option><option value="Community">${esc(tr('Community'))}</option><option value="Installed">${esc(tr('Installed'))}</option></select>${can('owner')?button('libGit','From GitHub')+button('libZip','Upload ZIP'):''}</div><div class="libOptions"><label><input type="checkbox" id="hideInstalled" checked> ${esc(tr('Hide installed'))}</label></div>${libOptions()}<small id="libNotice">${esc(tr('Checking installed resources…'))}</small></div>`,'<div class="row">'+button('libRefresh','Refresh')+'</div>')+'<div id="libCards"></div>'
 const grid=$('#libCards')
 if(gitInfo)$('#content .bar').insertAdjacentHTML('afterend','<div class="gitQuota"></div>')
 $('[data-op=libRefresh]').disabled=true;paintQuota()
 try{
  const data=await api({op:'libList',refresh})
  if(!grid.isConnected)return
  readQuota(data.github)
  gitButton($('[data-op=libRefresh]'),'catalog','Refresh')
  libraryData=data
  $('#hideInstalled').onchange=$('#libSearch').oninput=libRender
  $('#libFilter').onchange=()=>{if($('#libFilter').value==='Installed')$('#hideInstalled').checked=false;libRender()}
  libRender()
 }catch(e){if(grid.isConnected){$('#libNotice').textContent=e.message;gitButton($('[data-op=libRefresh]'),'catalog','Refresh')}}
}
function libRender(){
 if(!$('#libCards')||!libraryData)return
 const installed=new Map(libraryData.installed.map(n=>[n.toLowerCase(),n]))
 const query=$('#libSearch').value.toLowerCase().trim(),filter=$('#libFilter').value
 const rank=r=>r.source==='github'?0:r.official?1:2
 const rows=libraryData.rows.filter(r=>(!$("#hideInstalled").checked||!installed.has(r.name.toLowerCase()))&&(filter&&filter!=='Installed'||r.source==='github'||!libraryData.rows.some(x=>x.source==='github'&&x.name===r.name))&&(filter==='Installed'?installed.has(r.name.toLowerCase()):(!filter||libSource(r)===filter))&&[r.name,r.title,r.summary,r.repo].join(' ').toLowerCase().includes(query)).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name))
 $('#libNotice').textContent=[rows.length+' '+tr('results'),libraryData.warning.split(' · ').map(tr).join(' · '),libWarning()].filter(Boolean).join('  ·  ')
 $('#libCards').innerHTML=rows.map(r=>{
  const name=installed.get(r.name.toLowerCase()),missing=(r.dependencies||[]).filter(d=>typeof d==='string'&&!installed.has(d.toLowerCase()))
  const cover=/^\/media\/[\w./-]+$/.test(r.cover)?'https://resources.vimp.app'+r.cover:/^https:\/\/raw\.githubusercontent\.com\/[\w./-]+$/.test(r.cover)?r.cover:''
  const action=name?'<b class="libInstalled">✓ '+esc(tr('Installed'))+'</b>'+(can('resourceSetup')?button('libConfig','Easy Setup','',name):''):missing.length||!can('installResources')?'':button('libInstall','Install','primary',r.id)
  return `<article class="card libItem"><div class="libArt"><b>${esc(r.title||r.name)}</b>${cover?'<img loading="lazy" alt="" referrerpolicy="no-referrer" src="'+esc(cover)+'">':''}</div>
  <div class="libText"><small>${esc(libLabel(r))} · ${esc(r.version||tr('Latest release'))}</small><h3>${esc(r.title||r.name)}</h3><code>${esc(r.repo||r.name)}</code><p>${esc(r.summary)}</p>${!name&&missing.length?'<span class="bad">'+esc(tr('Requires'))+' '+esc(missing.join(', '))+'</span>':''}</div><footer>${button('libInfo','More','',r.id)}${action}</footer></article>`
 }).join('')||'<p>'+esc(tr('No matching resources.'))+'</p>'
 for(const img of document.querySelectorAll('.libArt img')){img.onerror=()=>img.remove();if(img.complete&&!img.naturalWidth)img.remove()}
}
async function libUpload(file,b){
 if(!file?.size||file.size>25000000)throw Error(tr('Choose a ZIP up to 25 MB.'))
 const bytes=new Uint8Array(await file.arrayBuffer()),token=await api({op:'libUpload',size:file.size})
 let next=0,done=0
 const parts=Math.ceil(bytes.length/12000)
 await Promise.all(Array.from({length:4},async()=>{
  while(next<parts){
   const index=next++,data=btoa(String.fromCharCode(...bytes.subarray(index*12000,(index+1)*12000)))
   await api({op:'libPart',token,index,data})
   b.textContent=Math.floor(++done*100/parts)+'%'
  }
 }))
 return token
}
async function libraryClick(op,key,b){
 if(game||!(op==='libConfig'||op==='libSave'?can('resourceSetup'):can('resourceBrowse'))||libPending)return
 if(op==='libBack'){show();poll();return}
 if(op==='libBrowse'||op==='libRefresh')return libOpen(op==='libRefresh')
 const r=libraryData?.rows.find(x=>x.id===key)
 if(op==='libInfo'){
  libDialog(r.title||r.name,`<small>${esc(libLabel(r))} · ${esc(r.repo||r.name)} · ${esc(r.version||tr('Latest release'))}</small><p>${esc(r.summary)}</p><p>${esc(tr('Dependencies'))} · ${esc((r.dependencies||[]).join(', ')||tr('None listed'))}</p><pre id="libDoc">${esc(tr('Loading README…'))}</pre>`)
  const doc=$('#libDoc')
  try{doc.textContent=await api({op,id:key})||tr('No README available.')}catch(e){doc.textContent=e.message}
  return
 }
 if(op==='libZip'||op==='libGit'){
  const zip=op==='libZip'
  libDialog(zip?tr('Upload ZIP'):tr('Install from GitHub'),`<p>${zip?tr('Choose a ZIP containing one resource, up to 25 MB.'):tr('Uses the latest public release. The repository must contain a runnable resource.')} ${esc(libWarning())}</p>
   ${zip?'<label>'+esc(tr('ZIP file'))+'<input type="file" accept=".zip" id="libFile"></label>':''}
   <label>${esc(tr(zip?'GitHub URL for updates (optional)':'GitHub URL'))}<input id="libUrl" placeholder="https://github.com/owner/resource"></label>
   <label>${esc(tr('Resource name'))}<input id="libName" maxlength="80"></label>
   ${zip?'':'<label>'+esc(tr('Repository subfolder (optional)'))+'<input id="libFolder"></label>'}`,button('libImport','Install','primary',zip?'zip':'github'))
  const input=zip?$('#libFile'):$('#libUrl')
  input.oninput=()=>{$('#libName').value=zip?(input.files[0]?.name||'').replace(/\.zip$/i,'').replace(/-(main|master|v?\d+\.\d+\.\d+)$/i,''):(input.value.trim().match(/^(?:https:\/\/github\.com\/)?[^/]+\/([^/]+)/i)?.[1]||'').replace(/\.git$/,'')}
  return
 }
 const caption=b.textContent
 b.disabled=libPending=true;b.textContent=tr('Working…')
 try{
  if(op==='libConfig'){
   const {fields}=await api({op,name:key})
   const groups=new Map()
   for(const f of fields){
    const label=f.key.replace(/^(config|settings)\./i,'').replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2')
    const input=`<input data-setting="${esc(f.id)}" data-last="${esc(f.value)}" type="${f.kind==='bool'?'checkbox':f.kind}" step="any" value="${esc(f.value)}" ${f.value==='true'?'checked':''}>`
    groups.set(f.file,(groups.get(f.file)||'')+`<label title="${esc(f.key)}">${esc(label)}${input}</label>`+description(f.description))
   }
   libDialog(tr('Easy Setup')+' · '+key,fields.length?'<p>'+esc(tr('Only recognised simple settings are shown. Save creates a backup.'))+'</p>'+[...groups].map(([file,html])=>'<code>'+esc(file)+'</code><div class="libFields">'+html+'</div>').join(''):esc(tr('No supported settings found. Edit this resource’s configuration manually.')),fields.length?button('libSave','Save changes','primary',key):'')
   return
  }
  if(op==='libSave'){
   const changes=[...document.querySelectorAll('#modal [data-setting]')].map(el=>({id:el.dataset.setting,value:el.type==='checkbox'?String(el.checked):el.value,last:el.dataset.last})).filter(x=>x.value!==x.last).map(({id,value})=>({id,value}))
   if(JSON.stringify(changes).length>19000)throw Error(tr('Save fewer settings at once.'))
   if(!changes.length)throw Error(tr('No settings changed.'))
   toast(await api({op,name:key,changes}));$('dialog').close();return
  }
  const req={op:'libInstall',confirmed:true,ensure:$('#libEnsure').checked,start:!!$('#libStart')?.checked}
  if(op==='libImport'){
   Object.assign(req,{source:key,name:$('#libName').value.trim(),url:$('#libUrl').value.trim(),folder:$('#libFolder')?.value.trim()||''})
   if(!req.name)throw Error(tr('Enter the resource name.'))
   if(key==='zip')req.token=await libUpload($('#libFile').files[0],b)
  }else if(op==='libInstall'){
   if(r.source==='hub'&&!r.official&&!confirm(tr('Install this community resource?')+' '+r.name+'\n'+libWarning()))return
   Object.assign(req,{id:key,version:r.version||''})
  }else return
  const result=await api(req)
  libraryData?.installed.push(result.name);libRender();poll();if(!$('#libCards'))return toast(tr('Installed')+' '+result.name)
  libDialog(tr('Installed')+' · '+result.name,'<p>'+[result.linked?'Updater linked.':'Use Add Link to link a source.',result.added?'Added to server.cfg.':'Server.cfg unchanged.',result.queued?'Start requested.':'Resource was not started.'].map(x=>esc(tr(x))).join(' ')+'</p>',can('resourceSetup')?button('libConfig','Easy Setup','primary',result.name):'')
 }finally{libPending=b.disabled=false;b.textContent=caption}
}
const collapsedGroups=new Set()
let stoppedOnly=false
function scriptAction(op,label,key){
 const path=op==='resStop'?'M6 6l12 12M6 18L18 6':op==='resStart'?'M7 4l12 8-12 8z':'M20 10a8 8 0 1 0-.7 6M20 4v6h-6'
 return '<button type="button" data-op="'+op+'" data-key="'+esc(key)+'" class="scriptIcon" title="'+esc(tr(label))+'" aria-label="'+esc(tr(label)+' · '+key)+'"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg></button>'
}
async function resourceCommands(name){
 if(!can('resourceView'))return
 libDialog(tr('Commands')+' · '+name,'<div id="scriptInputs" role="status">'+esc(tr('Loading…'))+'</div>')
 const box=$('#scriptInputs')
 try{
  const data=await api({op:'resourceCommands',name})
  if(!box.isConnected||!$('dialog').open)return
  const commands=asRows(data.commands),keys=asRows(data.keys)
  const own=/^(VxAdmin|bm_console)$/i.test(name)
  const labels={...bindNames,Keybind:bindNames.panel,FullConsoleKey:bindNames.switch}
  const section=(title,list)=>'<h3>'+esc(tr(title))+' · '+list.length+'</h3>'+(list.length?list.join(''):'<p>'+esc(tr('None listed'))+'</p>')
  box.innerHTML=section('Commands',commands.map(cmd=>'<code>/'+esc(cmd)+'</code>'))+
   section('Keybinds',keys.map(k=>'<div><span>'+esc(own&&Object.hasOwn(labels,k.action)?tr(labels[k.action]):k.action)+'</span><kbd>'+esc(k.key)+'</kbd></div>'))+
   '<small>'+esc(tr('Script defaults only. Custom or dynamic bindings may differ.'))+'</small>'+
   (data.partial?'<small>'+esc(tr('Some entries could not be detected.'))+'</small>':'')
 }catch(e){box.textContent=e.message}
}

function resourceRows(s,match){
 const commandNames=new Set(asRows(s.commandNames))
 if(s.scanningCommands)nextPoll=Math.min(nextPoll,Date.now()+1000)
 const links=new Map(s.links.map(u=>[u.name,u])),all=new Map(s.resources.map(r=>[r.name,r]))
 for(const u of s.links)if(!all.has(u.name))all.set(u.name,{name:u.name,state:'Unavailable'})
 const groups=new Map(),counts=new Map()
 const prefix=name=>/^vxadmin$/i.test(name)?'bm_':name.match(/^[a-z0-9]+[_-]/i)?.[0].toLowerCase()||''
 for(const name of all.keys())counts.set(prefix(name),(counts.get(prefix(name))||0)+1)
 for(const [key,r] of [...all].sort(([a,r],[b,t])=>Number(r.state==='stopped')-Number(t.state==='stopped')||a.localeCompare(b))){
  if(stoppedOnly&&r.state!=='stopped'||!match(key,r.state,r.version,links.get(key)?.repo))continue
  const id=prefix(key)==='bm_'||counts.get(prefix(key))>1?prefix(key):''
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(r)
 }
 const columns=['Script Name','Running','Version','Update Needed','Configure','Commands','Auto Update','Restart','Stop']
 const visible=[true,true,true,can('resourceCheck'),!game&&can('resourceSetup'),can('resourceView'),!game&&can('resourceUpdates'),can('resourceRestart')||can('resourceStart'),can('resourceStop')]
 const row=(cells,tag)=>'<tr>'+cells.map((v,i)=>visible[i]?'<'+tag+' class="rc'+i+'">'+(v||'<span class="rBlank">—</span>')+'</'+tag+'>':'').join('')+'</tr>'
 const single=r=>{
  const key=r.name,u=links.get(key),running=r.state==='started',stopped=r.state==='stopped'
  const system=/^(vxadmin|vxconsole|bm_console|jdm_admin)$/i.test(key),version=r.version||(u?.source==='bundle'?u.tag?.slice(0,8):u?.tag)
  const control=!system&&s.live
  const update=hasUpdate(u)?(!game&&can('resourceUpdates')?button('preview','Update','primary',key):esc(tr('Update available'))):u?.error?'<span class="bad" title="'+esc(systemMessage(u.error))+'">'+esc(tr('Check failed'))+'</span>':u?.tag&&u.latest?'<span class="rGood">'+esc(tr('Up to date'))+'</span>':''
  const link=button('link',u?'Linked':'Add Link',u?'linkedSource':'',key).replace('<button ',checkingResources||s.busy?'<button disabled ':'<button ')
  return row(['<strong title="'+esc(key)+'">'+esc(key)+'</strong>','<span class="scriptState '+(running?'rGood':stopped?'rOff':'')+'">'+esc(tr(r.state))+'</span>',version?'<code title="'+esc(version)+'">'+esc(version)+'</code>':'',system?'':update,!system?button('libConfig','Edit','',key):'',commandNames.has(key)&&r.state!=='Unavailable'?button('resourceCommands','Commands','',key):'',system?'':link,
   control&&running&&can('resourceRestart')?scriptAction('resRestart','Restart script',key):control&&stopped&&can('resourceStart')?scriptAction('resStart','Start script',key):'',
   control&&running&&can('resourceStop')?scriptAction('resStop','Stop script',key):''],'td')
 }
 let html='<table class="scripts"><thead>'+row(columns.map(k=>esc(tr(k))),'th')+'</thead><tbody>'
 for(const [id,items] of [...groups].sort(([a],[b])=>a&&b?a.localeCompare(b):a?-1:1)){
  const closed=collapsedGroups.has(id)
  if(groups.size>1||id||closed)html+='<tr><td class="prefix" colspan="'+visible.filter(Boolean).length+'"><button type="button" data-op="toggleGroup" data-key="'+esc(id)+'" aria-expanded="'+!closed+'">'+(closed?'▸':'▾')+' '+esc(id.slice(0,-1)||tr('Other resources'))+' <small>'+items.length+'</small></button></td></tr>'
  if(!closed)html+=items.map(single).join('')
 }
 return [html+'</tbody></table>'+(!groups.size?empty(tr('No matching entries.')):'')]
}

async function releaseSettings(key){
 const u=state.links.find(x=>x.name===key)
 if(u){
  const controls=button('preview',tr("Review files"),'',key)+(u.backup?button('rollback',tr("Rollback"),'',key):'')+button('unlink',tr("Unlink"),'danger',key)
  const catalog=u.source==='catalog',bundle=u.source==='bundle'
  const url=catalog?'https://resources.vimp.app/'+key:'https://github.com/'+u.repo
  const short=v=>bundle?v?.slice(0,10):v
  const advanced=catalog||bundle?'':'<details><summary>'+esc(tr('Advanced options'))+'</summary>'+field('Installed tag','tag','',u.tag||'',false)+field('GitHub subfolder','folder','',u.folder||'',false)+'</details>'
  modal(tr("Updater · ")+key,field('Source URL','url','',url)+
   '<p>'+esc((short(u.tag)||tr("Unknown"))+' → '+short(u.latest))+(u.partial?' · '+u.partial+esc(tr(" skipped")):'')+'</p>'+
   (u.error?'<p class="bad">'+esc(systemMessage(u.error))+'</p>':'')+'<div class="row">'+controls+'</div>'+
   field('Additional protected paths · comma-separated','extra','shared/custom.lua, translations',(u.extra||[]).join(', '),false)+advanced+
   '<p>'+esc(tr('Configuration files stay locked. Save changes before reviewing files.'))+'</p>',tr('Save changes'),f=>{
    if(f.url.trim()===url&&((catalog||bundle)||(f.tag===(u.tag||'')&&f.folder===(u.folder||''))))return {op:'protect',name:key,extra:f.extra}
    return {op:'link',name:key,edit:true,original:u.repo,...f}
   })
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

// Easy Setup uses the ordinary revision-checked line editor and its backup policy.
function easySchema(version){
 const v=String(version||'').match(/^v?(\d+)\.(\d+)\.(\d+)/)
 const shared=v&&(+v[1]>0||+v[2]>3||+v[2]===3&&+v[3]>=9)
 const yes=['on','off'],density=['0','0.25','0.5','0.75','1']
 const groups=[]
 function group(name){groups.push({name,items:[]})}
 function ask(key,title,hint,choices=yes,range=null,requires=''){
  const cmd=key.startsWith('vimp_ui_')||['vimp_builtin_ui','voice_range'].includes(key)?'setr':'set'
  groups[groups.length-1].items.push({key,title,hint,choices,range,cmd,requires})
 }
 group('Basics')
 ask('sv_maxclients','How many people can join?','Player slots. Start small and increase as you test performance.',['8','16','32','64'],[1,1024])
 ask('sv_master','List this server publicly?','Unlisted servers still accept direct connections. This does not change firewall rules.',['1','0'])
 ask('vimp_pvp','Can players hurt each other?','Opt-in requires /pvp. Teams prevents friendly fire.',['on','opt-in','teams','off'])
 ask('vimp_jacking','Allow players to take occupied seats?','Off prevents pulling another player out of a vehicle.')
 ask('vimp_weapon_drops','Allow weapon drops?','Other players can pick up weapons left on the ground.')
 ask('voice_range','How far should voices carry?','Metres with the standard voice resource. Its microphone display is separate from the built-in UI.',['5','15','30'],[1,100])
 group('Population')
 if(shared){
  ask('vimp_worldsync','Share pedestrians and traffic?','Off leaves players and their vehicles. Turn this on to adjust street activity.')
  const pop=(key,title,hint,choices,range)=>ask(key,title,hint,choices,range,'vimp_worldsync')
  pop('vimp_npc_density','How busy should pavements be?','Share of normal pedestrian density. Zero removes people on foot.',density)
  pop('vimp_traffic_density','How busy should roads be?','Share of normal traffic density. Higher values add work for clients.',density)
  pop('vimp_npc_max','Pedestrians per player','Maximum number shared by one player, not a guaranteed spawn count.',['12','24','48'],[1,64])
  pop('vimp_traffic_max','Moving cars per player','Maximum shared by each player. Use density for empty roads.',['6','12','24'],[1,48])
  pop('vimp_parked_max','Parked cars per player','Maximum number of shared parked cars.',['8','16','32'],[1,48])
  pop('vimp_traffic_radius','How far away should traffic sync?','Metres around each player. A larger area can use more bandwidth.',['75','150','300'],[40,300])
  pop('vimp_npc_damage','Can shared pedestrians be hurt?','Off makes shared copies invulnerable.',yes)
 }else if(v&&+v[1]===0&&+v[2]===3&&+v[3]===8){
  ask('vimp_world_mode','Show local traffic and pedestrians?','Local lets each game generate its own population. This build lacks shared density controls.',['empty','local'])
 }
 ask('vimp_vehicle_keep','Keep unattended vehicles for how long?','Minutes after a driver leaves. Zero keeps them until shutdown.',['5','15','30','60','0'])
 group('Interface')
 ask('vimp_builtin_ui','Show the standard VI:MP interface?','Sets the default for the options below. Individual settings override it. Hiding chat also disables its command input.')
 for(const [id,title,hint] of [
  ['badge','Show ping and server IP?','Connection badge at the bottom left.'],
  ['players','Show the F3 player list?','Requires the playerlist resource.'],
  ['tags','Show player name tags?','Names above players. Requires playernames.'],
  ['blips','Show players on the map?','Requires playerblips.'],
  ['notices','Show VI:MP notices?','Messages at the top left.'],
  ['chat','Show built-in text chat?','Keep this on unless another resource handles chat and commands.'],
  ['drops','Label dropped weapons?','Hiding labels still allows pickups.']
 ])ask('vimp_ui_'+id,title,hint)
 group('Time and weather')
 ask('vimp_world','Share time and weather?','A custom time or weather script can override these settings.')
 ask('vimp_time','When should the day start?','Real follows the server clock. A set time enables day length below.',['real','06:00','12:00','18:00','off'],null,'vimp_world')
 ask('vimp_time_scale','How long should a game day last?','Only applies with a fixed start time. Zero freezes the clock.',['0','2000','4000','6000'],null,'vimp_world')
 ask('vimp_weather','What weather should players see?','Picking a single weather replaces any custom cycle.',['am_sunny','am_clouds','am_rain'],null,'vimp_world')
 group('Rates')
 ask('vimp_tick_hz','How often should the server send updates?','Snapshots per second. 20 is standard. Higher rates increase bandwidth.',['10','20','30','60'],[10,60])
 ask('vimp_relay_batch_ms','How long should movement updates be grouped?','Milliseconds. 10 is standard. Zero sends immediately and uses more packets.',['0','5','10','20'],[0,50])
 ask('vimp_range','How far away can players see each other?','Metres. Larger ranges can mean more network traffic.',['150','300','500'],[50,1000])
 ask('vimp_server_log','Save server console logs to disk?','Keeps a local history for troubleshooting. It can include player information.')
 return groups
}
function easyScan(lines,groups){
 const fields=groups.flatMap(g=>g.items),known=new Map(fields.map(q=>[q.key,q]))
 let lastExec=-1
 lines.forEach((line,i)=>{
  if(!line)return
  if(/^\s*exec\s/i.test(line))lastExec=i
  const parsed=cfgLine(line),q=known.get(parsed?.key)
  if(!q||parsed.off)return
  const m=line.match(/^\s*(?:(setr?|sets)\s+)?([\w.-]+)\s+(?:"([^"]*)"|([^\s"#;]+))\s*$/)
  if(!m||m[2]!==q.key||m[1]==='sets'||(!m[1]&&!q.key.startsWith('sv_'))){q.locked=true;return}
  ;(q.hits??=[]).push({index:i,value:m[3]??m[4],line,cmd:m[1]||''})
 })
 for(const q of fields){
  q.current=q.hits?.at(-1)
  if(q.hits?.some(h=>h.index<lastExec))q.locked=true
 }
 return {fields,lastExec,known}
}
function easyPlan(lines,groups,scan,answers){
 const remove=new Set(),out=[],edits=[]
 const prefix='# VxAdmin / '
 for(const g of groups){
  const block=[]
  for(const q of g.items){
   const chosen=answers.has(q.key),v=answers.get(q.key)
   if(q.locked||(!q.current&&!chosen))continue
   for(const h of q.hits||[])remove.add(h.index)
   const updated=chosen?q.cmd+' '+q.key+' '+v:q.current.line
   if(chosen&&(!q.current||q.current.value!==v||q.current.cmd!==q.cmd))edits.push({key:q.key,from:q.current?.value,to:v})
   block.push(updated)
  }
  if(block.length)out.push(prefix+g.name,...block)
 }
 lines.forEach((line,i)=>{if(i>scan.lastExec&&groups.some(g=>line===prefix+g.name))remove.add(i)})
 const result=lines.filter((_,i)=>!remove.has(i)).concat(out)
 const same=result.length===lines.length&&result.every((l,i)=>lines[i]===l)
 const changes=same?[]:[...[...remove].map(index=>({index,value:null})),...out.map(value=>({index:-1,value}))]
 return {changes,out,edits}
}

async function easyOpen(){
 if(cfgChanges().length)return toast(tr('Save or reload your manual edits before opening Easy Setup.'))
 const trigger=$('#cfgEasy')
 trigger.disabled=true
 try{
  const {lines,revision,build}=await api({op:'cfgRead'})
  if(!trigger.isConnected||cfgChanges().length||$('dialog').open)return
  if(cfgDraft?.revision!==revision){cfgDraft=null;await showConfig()}
  if(cfgDraft?.revision!==revision||cfgChanges().length||page!=='Server.cfg')return toast('File changed. Reopen Easy Setup.')
  const version=build||state.maintenance?.version||'',groups=easySchema(version),scan=easyScan(lines,groups),answers=new Map()
  const steps=[...groups.map(g=>g.name),'Review'],last=groups.length
  const count=scan.fields.filter(q=>q.current).length
  const t=s=>esc(tr(s))
  const value=q=>answers.get(q.key)??q.current?.value
  const disabled=q=>q.locked||q.requires&&(value(scan.known.get(q.requires))??(q.requires==='vimp_world'?'on':'off'))!=='on'
  const pretty=(q,v)=>{
   if(q.key==='vimp_time'&&v==='off')return 'Local clock'
   if(q.key==='sv_master')return v==='1'?'Public':'Unlisted'
   if(q.key.endsWith('_density'))return Math.round(Number(v)*100)+'%'
   if(q.key==='vimp_time_scale')return v==='0'?'Frozen':(+v*.024)+' min'
   return ({on:'Yes',off:'No',teams:'Teams','opt-in':'Opt-in',am_sunny:'Sunny',am_clouds:'Cloudy',am_rain:'Rain',real:'Real time',empty:'Empty',local:'Local'})[v]||v
  }
  let step=0
  function choices(){
   const valid=new Map()
   for(const [key,v] of answers){
    const q=scan.known.get(key)
    if(disabled(q))continue
    if(!q.choices.includes(v)&&!(q.range&&/^\d+$/.test(v)&&+v>=q.range[0]&&+v<=q.range[1]))throw Error(tr(q.title)+' · '+q.range.join(' – '))
    valid.set(key,v)
   }
   return valid
  }
  modal('Easy Setup','<div id="ez"><div class="ezMeta"></div><div id="ezSteps"></div><div id="ezBody"></div></div>',tr('Next'),()=>{
   choices()
   if(step!==last){step++;draw();return}
   const plan=easyPlan(lines,groups,scan,choices())
   if(!plan.changes.length||plan.changes.length>500)throw Error('Check the preview before saving.')
   if(cfgChanges().length||cfgDraft?.revision!==revision)throw Error('Reload server.cfg first.')
   return {op:'cfgSave',revision,changes:plan.changes}
  })
  const body=$('#ezBody'),stepsEl=$('#ezSteps'),form=$('#modal')
  const back=document.createElement('button')
  back.type='button';back.textContent=tr('Back')
  form.querySelector('footer .primary').before(back)
  back.onclick=()=>{if(step){step--;draw()}}
  function row(q){
   const v=value(q),picked=answers.has(q.key),locked=disabled(q)
   const reason=q.locked?'Custom syntax or an included file. Edit manually.':locked?tr('Enable this setting first')+' · '+q.requires:q.hint
   const info=q.current?tr('Line')+' '+(q.current.index+1)+' · '+q.current.value:tr('Not set')
   const buttons=q.choices.map(x=>'<button type="button" data-value="'+esc(x)+'" aria-pressed="'+(x===v)+'">'+t(pretty(q,x))+'</button>').join('')
   const input=q.range?'<input aria-label="'+t(q.title)+'" type="number" step="1" min="'+q.range[0]+'" max="'+q.range[1]+'" placeholder="'+q.range.join('–')+'" value="'+(/^\d+$/.test(v)?esc(v):'')+'">':''
   const comments=[]
   for(let i=(q.current?.index??0)-1;i>=0&&comments.length<4;i--){
    const m=lines[i]?.match(/^\s*#\s*(.+)$/)
    if(!m||/password|secret|token|credential|key\s*[:=]|https?:|^set\s/i.test(m[1]))break
    comments.unshift(m[1])
   }
   return '<fieldset data-ez="'+q.key+'" '+(locked?'disabled':'')+'><div><strong>'+t(q.title)+'</strong><small>'+t(reason)+'</small><code>'+q.key+' · '+esc(info)+'</code>'+description(comments.join(' '))+'</div><div class="ezChoices">'+buttons+input+'<button type="button" class="ezUndo" '+(picked?'':'hidden')+'>'+t('Undo')+'</button></div></fieldset>'
  }
  function meta(){
   $('#ez .ezMeta').textContent='VI:MP '+(version||'· '+tr('unknown version'))+'   /   '+count+' '+tr('settings found')+'   /   '+[...answers.keys()].filter(k=>!disabled(scan.known.get(k))).length+' '+tr('selected')
  }
  function draw(){
   meta()
   $('#problem').textContent=''
   stepsEl.innerHTML=steps.map((s,i)=>'<button type="button" data-step="'+i+'" aria-current="'+(i===step?'step':'false')+'">'+t(s)+'</button>').join('')
   back.hidden=!step
   const next=form.querySelector('footer .primary')
   next.disabled=false
   next.textContent=tr(step===last?'Apply':step===last-1?'Review':'Next')
   if(step<last){
    let help=step===0?'Only selected answers change values. Review also groups existing settings. Unset options use the game or resource defaults.':step===2?'Individual choices override the main switch. Keep chat enabled if you use slash commands.':''
    if(step===1&&!scan.known.has('vimp_worldsync'))help='Shared population controls need VI:MP 0.3.9-beta.1 or newer. Check the installed version in Settings.'
    body.innerHTML=(help?'<p>'+t(help)+'</p>':'')+groups[step].items.map(row).join('')
   }else{
    const plan=easyPlan(lines,groups,scan,choices())
    const duplicates=scan.fields.filter(q=>!q.locked&&q.hits?.length>1).map(q=>q.key)
    const locked=scan.fields.filter(q=>q.locked).map(q=>q.key)
    next.disabled=!plan.changes.length||plan.changes.length>500
    let summary=plan.changes.length?'Apply groups the settings below at the end of server.cfg. Other commands, comments and protected lines stay in their original order.':'Already organised. No changes to save.'
    if(plan.changes.length>500)summary='Over the 500-line edit limit. No changes will be saved.'
    body.innerHTML='<p>'+t(summary)+'</p>'+
     (scan.lastExec>=0?'<p>'+t('Included files were not scanned. New choices can override included settings.')+'</p>':'')+
     (locked.length?'<p>'+t('Left in place')+' · '+esc(locked.join(', '))+'</p>':'')+
     (duplicates.length?'<p>'+t('Duplicates combined using the last active value')+' · '+esc(duplicates.join(', '))+'</p>':'')+
     plan.edits.map(e=>'<div class="ezChange"><code>'+esc(e.key)+'</code><span>'+esc(e.from??tr('Not set'))+' → <b>'+esc(e.to)+'</b></span></div>').join('')+
     '<pre>'+esc(plan.out.join('\n'))+'</pre><p>'+t('A backup will be saved in private/cfg-backups before the file is replaced. Restart VI:MP separately to apply changes.')+'</p>'
   }
   body.scrollTop=0
  }
  stepsEl.onclick=e=>{
   const dest=e.target.closest('[data-step]')
   if(!dest)return
   try{choices();step=+dest.dataset.step;draw()}catch(err){$('#problem').textContent=err.message}
  }
  body.onclick=e=>{
   const b=e.target.closest('button')
   if(!b||b.matches(':disabled'))return
   const key=b.closest('fieldset').dataset.ez,scroll=body.scrollTop
   if(b.classList.contains('ezUndo'))answers.delete(key)
   else answers.set(key,b.dataset.value)
   draw();body.scrollTop=scroll
  }
  body.oninput=e=>{
   const field=e.target.closest('fieldset')
   if(!field)return
   const k=field.dataset.ez,v=e.target.value
   answers.set(k,v)
   field.querySelector('.ezUndo').hidden=false
   field.querySelectorAll('[data-value]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.value===v))
   meta()
  }
  draw()
 }catch(err){toast(systemMessage(err.message))}
 finally{trigger.disabled=false}
}

function cfgLine(text){
 const m=text?.match(/^\s*(#|\/\/)?\s*([\w.-]+)(?:\s+("[^"]*"|\S+))?(?:\s+("[^"]*"|\S+))?/)
 if(!m)return null
 const cmd=m[2].toLowerCase(),arg=(m[3]||'').replaceAll('"','')
 const key=/^set[rs]?$/.test(cmd)?arg:/^(ensure|start|stop|exec|add_ace|add_principal)$/.test(cmd)?[cmd==='start'?'ensure':cmd,arg,cmd==='add_ace'?m[4]:''].join(' ').trim():cmd
 return {key:key.toLowerCase(),off:!!m[1]}
}
function cfgOrder(){
 const rows=cfgDraft?.rows||[]
 let next=rows.filter(r=>r.index>=0).length
 const order=rows.filter(r=>r.index>=0||r.value?.trim()).map(r=>r.index>=0?r.index:next++)
 return order.some((v,i)=>i!==v)?order:[]
}
function cfgChanges(){
 if(cfgOrder().length)return [{move:true},...cfgEdits()]
 return cfgEdits()
}
function cfgEdits(){
 return cfgDraft?.rows.filter(r=>r.original!==r.value&&!(r.index<0&&!r.value?.trim()))||[]
}
window.addEventListener('beforeunload',e=>{if(cfgChanges().length){e.preventDefault();e.returnValue=''}})
async function showConfig(){
 const html=card('server.cfg',("<div class=\"cfgTools\"><input type=\"search\" id=\"cfgFind\" placeholder=\""+esc(tr("Find a line, setting or resource"))+"\" aria-label=\""+esc(tr("Search configuration"))+"\"><button id=\"cfgNew\">"+esc(tr("+ Line"))+"</button></div><div id=\"cfgLines\">"+esc(tr("Reading server.cfg…"))+"</div><div id=\"cfgFoot\"><span id=\"cfgCount\"></span><button id=\"cfgReview\" class=\"primary\" disabled>"+esc(tr("Review changes"))+"</button></div>"),("<div class=\"cfgActions\"><button id=\"cfgEasy\" class=\"primary\" disabled>"+esc(tr("Easy Setup"))+"</button><button id=\"cfgReload\">"+esc(tr("Reload"))+"</button></div>"))+
 card(tr("VI:MP options"),("<div class=\"cfgTools\"><input id=\"cfgSearch\" type=\"search\" placeholder=\""+esc(tr("Search options, e.g. ped amounts"))+"\" aria-label=\""+esc(tr("Search VI:MP options"))+"\"><select id=\"cfgCategory\" aria-label=\""+esc(tr("Categories"))+"\"></select><select id=\"cfgFilter\" aria-label=\""+esc(tr("Option status"))+"\"><option value=\"\">"+esc(tr("All"))+"</option><option value=\"Missing\">"+esc(tr("Missing"))+"</option><option value=\"Active\">"+esc(tr("Active"))+"</option><option value=\"Commented\">"+esc(tr("Commented"))+"</option></select></div><p id=\"cfgSource\">"+esc(tr("Checking installed build…"))+"</p><div id=\"cfgOptions\"></div>"),("<button id=\"cfgRefresh\">"+esc(tr("Refresh"))+"</button>"))
 $('#content').innerHTML='<div class="cfgGrid">'+html+("</div><p class=\"cfgNote\">"+esc(tr("Edits stay in this tab until you review and save. Sensitive and panel startup lines are locked. Command-line flags can override settings. Included files are separate. Saving never restarts VI:MP."))+"</p>")
 const list=$('#cfgLines'),catalog=$('#cfgOptions'),source=$('#cfgSource')
 let doc,options=[],timer,sequence=0,recent=null,loadingHistory=false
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
   options=data.options;recent=null
   source.innerHTML=(data.url?'<a target="_blank" rel="noopener noreferrer" href="'+esc(data.url)+'">'+esc(data.source)+'</a>':esc(data.source))+' · '+options.length+tr(" examples")
   if(!options.length)source.textContent=tr("No matching example available. Check VI:MP access and the installed version.")
   if(doc)renderOptions()
   if($('#cfgCategory').value==='@recent')readHistory(refresh)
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
 $('#cfgEasy').onclick=easyOpen;$('#cfgEasy').disabled=false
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
  const label=i+1
  const off=/^\s*(#|\/\/)/.test(value)
  el.innerHTML='<button type="button" class="grip" title="'+esc(tr('Reorder lines'))+'">⠿</button><small>'+label+'</small>'+(locked?'<span>'+esc(row.masked||tr("Protected"))+(""+esc(tr(" · edit on the host"))+"</span>"):deleted?'<del>'+esc(row.original||tr("New line"))+'</del>'+control('undo',tr("Undo")):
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
  const categories=$('#cfgCategory')
  setMarkup(categories,'<option value="">'+esc(tr('Categories'))+'</option><option value="@recent">'+esc(tr('New in recent releases'))+'</option>'+[...new Set(entries.map(e=>e.section))].map(k=>'<option value="'+esc(k)+'">'+esc(tr(k))+'</option>').join(''))
  const html=[]
  for(const [id,o] of entries.entries()){
   if(categories.value==='@recent'?!recent?.added?.[o.cmd]:categories.value&&o.section!==categories.value)continue
   const term=(o.key+' '+o.cmd+' '+tr(o.tip)+' '+o.tip+' '+o.section).toLowerCase()
   if(q&&!term.includes(q)&&!(ped&&/npc|pedestrian|vimp_world_mode|vimp_ped_/.test(term)))continue
   const hits=keys.get(cfgLine(o.cmd).key)||[],live=hits.filter(x=>!x.off)
   const status=live.length?'Active':hits.length?'Commented':'Missing'
   if(filter&&filter!==status)continue
   const hit=live[0]||hits[0],locked=o.locked||!!hit&&rows[hit.i].original===null
   const actions=locked?("<small>"+esc(tr("Host edit only"))+"</small>"):hit?control('find',tr("Find"))+control('toggle',hit.off?tr("Enable"):'# Disable')+control('delete',tr("Remove")):control('add',tr("+ Add"))
   html.push('<article data-option="'+id+'" data-hit="'+(hit?.i??'')+'"><div><b class="cfgStatus '+status+'">'+esc(tr(status))+(live.length>1?' × '+live.length:'')+'</b><small>'+esc(tr(o.section))+'</small>'+(categories.value==='@recent'?'<small class="releaseTag">'+esc(recent.added[o.cmd])+'</small>':'')+'</div><code>'+esc(hit&&!locked?rows[hit.i].value.trim():o.cmd)+'</code>'+optionHelp(tr(o.tip),id)+'<div>'+actions+control('copy',tr("Copy"))+'</div></article>')
  }
  catalog.entriesShown=entries
  const latest=categories.value==='@recent'
  categories.parentElement.classList.toggle('recentOptions',latest)
  const heading=latest&&recent?.added?'<div class="historyRange">'+esc(tr('New in recent releases'))+' · '+esc(recent.from)+' → '+esc(recent.tag)+'</div>':''
  catalog.innerHTML=heading+(html.join('')||empty(tr(latest&&!recent?.added?(loadingHistory?'Checking…':'Release history unavailable'):'No matching settings.')))
 }
 list.replaceChildren()
 rows.forEach((row,i)=>{row.el=null;drawRow(i)})
 updateCount();renderOptions()
 $('#cfgFind').oninput=filterLines
 $('#cfgSearch').oninput=()=>{clearTimeout(timer);timer=setTimeout(renderOptions,120)}
 async function readHistory(refresh=false){
  if($('#cfgCategory').value!=='@recent'||recent&&!refresh||loadingHistory||!options.length)return renderOptions()
  loadingHistory=true;renderOptions()
  try{recent=await api({op:'cfgOptions',history:true,refresh})}
  catch{recent=null}
  finally{loadingHistory=false;if(list.isConnected)renderOptions()}
 }
 $('#cfgCategory').onchange=()=>readHistory()
 $('#cfgFilter').onchange=renderOptions
 $('#cfgNew').onclick=()=>append('')
 list.onpointerdown=e=>{
  if(e.button!==0||!e.target.closest('.grip'))return
  e.preventDefault()
  $('#cfgFind').value='';filterLines()
  const from=+e.target.closest('.cfgLine').dataset.index,ghost=rows[from].el.cloneNode(true)
  ghost.classList.add('cfgGhost');ghost.style.width=list.clientWidth+'px';document.body.append(ghost)
  const mark=document.createElement('div');mark.className='cfgMark';document.body.append(mark)
  list.setPointerCapture(e.pointerId)
  let y=e.clientY,to=from,frame
  function paint(){
   if(!list.isConnected)return end()
   const rect=list.getBoundingClientRect(),x=rect.left+8
   list.scrollTop+=Math.min(24,Math.max(0,y-rect.bottom+38))-Math.min(24,Math.max(0,rect.top+38-y))
   const hit=document.elementFromPoint(x,Math.max(rect.top+1,Math.min(y,rect.bottom-2)))?.closest('.cfgLine')
   if(hit)to=+hit.dataset.index+(y>hit.getBoundingClientRect().top+hit.offsetHeight/2?1:0)
   else if(y>rect.top)to=rows.length
   const edge=(rows[to]||rows.at(-1)).el.getBoundingClientRect()
   Object.assign(mark.style,{top:(rows[to]?edge.top:edge.bottom)+'px',left:rect.left+'px',width:list.clientWidth+'px'})
   Object.assign(ghost.style,{top:y+12+'px',left:x+'px'})
   frame=requestAnimationFrame(paint)
  }
  function end(ev){
   cancelAnimationFrame(frame);ghost.remove();mark.remove()
   list.onpointermove=list.onlostpointercapture=list.onpointerup=list.onpointercancel=null
   if(ev?.type!=='pointerup')return
   rows.splice(to-(from<to?1:0),0,rows.splice(from,1)[0])
   rows.forEach((r,i)=>{list.append(r.el);drawRow(i)})
   updateCount();renderOptions()
  }
  list.onpointermove=ev=>y=ev.clientY
  list.onpointerup=list.onpointercancel=list.onlostpointercapture=end
  paint()
 }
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
  const help=e.target.closest('[data-help]')
  if(help){
   const open=help.getAttribute('aria-expanded')==='true'
   const top=help.getBoundingClientRect().top
   for(const b of catalog.querySelectorAll('[data-help][aria-expanded=true]')){
    b.setAttribute('aria-expanded','false');b.nextElementSibling.hidden=true
   }
   if(!open){help.setAttribute('aria-expanded','true');help.nextElementSibling.hidden=false}
   catalog.scrollTop+=help.getBoundingClientRect().top-top
   return
  }
  const action=e.target.dataset.cfg
  if(!action)return
  const {option,hit}=e.target.closest('article').dataset,o=catalog.entriesShown[option],i=Number(hit)
  if(action==='copy')return copy(hit!==''&&!o.locked&&rows[i]?.value?rows[i].value.trim():o.cmd)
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
  const order=cfgOrder(),changes=cfgEdits().map(({index,value})=>({index,value}))
  const summary=pending.map(r=>r.move?'<p>'+esc(tr('Reorder lines'))+'</p>':'<section><small>'+(r.index<0?tr("New line"):tr("Line ")+(r.index+1))+'</small>'+(r.index<0?'':'<code class="bad">− '+esc(r.original)+'</code>')+(r.value===null?'':'<code class="running">+ '+esc(r.value)+'</code>')+'</section>').join('')
  modal(tr("Review server.cfg"),("<p>"+esc(tr("A backup will be saved in private/cfg-backups before the file is replaced. Restart VI:MP separately to apply changes."))+"</p><div id=\"cfgDiff\">")+summary+'</div>',tr("Save server.cfg"),()=>({op:'cfgSave',revision:doc.revision,changes,order}))
 }
}

// Kept inside the UI so older updaters with a fixed file list also install the alert.
const bundledAlert='data:audio/wav;base64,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RwA1ACYAFgADAPH/4P/M/7f/o/+P/3v/Z/9Y/0v/Pf8z/y3/K/8t/y//Nv9A/0v/Wf9n/3n/iv+d/7P/xv/Z/+//BAAZAC0ARABcAHIAigCfALMAxgDTAN4A5gDpAOsA6QDlANwA0QDFALQAogCPAHsAZwBRADwAJgAOAPf/3v/F/6z/k/96/2D/Sv82/yP/F/8M/wb/Av8A/wb/Cv8U/yT/M/9E/1n/b/+G/5v/tP/O/+f/AgAdADkAVQBvAIsAowC6ANIA5wD3AAMBCwEQAREBCwEEAfwA7gDdAMoAsgCbAIEAZQBKAC8AFQD6/93/wv+m/4v/cP9U/zr/Jf8S/wP/9v7v/u3+7v7z/v3+Cv8a/y3/Q/9e/3T/i/+o/8L/2//3/xIALABGAGMAgACZALMAzQDhAPEA/gAHAQsBCQEEAfsA7gDdAMsAtwChAIgAcQBZAD4AIwANAPb/3P/E/6z/lP99/2b/Uf89/yz/H/8V/w3/B/8L/xP/HP8q/zr/S/9f/3T/i/+h/7f/0P/m//3/FAAoAD0AUABmAHsAjQChALMAxQDTANoA4QDjAN8A2gDTAMUAuACqAJkAhgBzAGIATgA5ACYAFQACAO7/3f/K/7n/qP+V/4X/c/9k/1j/S/9C/zn/N/83/zf/Pv9E/0v/V/9j/2//ff+L/5j/qf+4/8f/1v/m//j/CAAdADEARQBbAHEAhgCaAKoAuQDFAMwA0gDUAM8AywDHAMAAugCxAKkAoACSAIUAdwBmAFYAQwAuABcA+//g/8X/qf+O/3P/X/9L/zr/MP8i/xv/Gf8W/xn/G/8g/yj/MP87/0v/XP9t/4P/l/+s/8f/5P///xkAOABWAHUAkgCpAMEA1ADjAO4A9AD2APcA9QDvAOUA1wDKALsAqQCXAIIAbQBWAD4AJgAIAOv/zv+u/5D/b/9T/zz/KP8Z/wz/Bv8D/wT/C/8T/x3/Kv86/0r/W/9v/4P/mP+w/8j/4v/+/xwAOgBVAHMAkACsAMQA1QDnAPYA/gADAQAB/ADzAOkA2wDKALsApgCSAH8AZQBPADkAIAAIAO//1/++/6X/if9u/1j/Qf8s/xz/Ef8H/wP/Bf8J/xL/Hf8u/z3/T/9k/3b/iP+d/7D/w//X/+z//v8VAC0AQwBcAHYAjQCgALUAxgDRANgA2wDbANgA0gDLAL8AtgCoAJkAjgCAAHEAZABXAEUANAAkABAA/P/p/9T/vf+o/5T/gP9t/1//Uv9K/0b/Q/9G/0b/SP9P/1X/Xv9o/3H/ff+H/5H/nv+t/7z/zP/f//L/BwAeADcATABjAHkAigCbAKgAsAC0ALgAuAC1ALQArgCpAKIAmACSAIQAeABrAFsATgA8ACgAFQD9/+f/z/+6/6L/i/95/2j/Wv9P/0n/Q/89/0H/R/9M/1b/X/9s/3v/iP+a/6n/uf/M/97/8v8GABkAMQBGAFwAdQCJAJwArAC5AMAAwgDDAL8AtwCqAJ0AkQCBAHAAYABPAD8ALAAdAA0A+P/p/9b/wP+t/5n/hv91/2P/V/9Q/0v/Sf9L/1D/XP9n/3P/hP+Q/6H/sv+//9L/4f/y/wMAEwAlADIAPwBNAFoAZwB0AH4AhgCNAJIAlgCWAJIAjQCGAHwAcABkAFYASQA7AC0AIAARAAYA/v/1/+z/5f/g/9j/0f/J/7//t/+t/6b/oP+Z/5b/kv+U/5f/m/+l/6v/sf+6/7//xf/K/8//1f/V/9n/3f/d/+D/6P/v//f/AAAKABQAHQAnADEAOwA/AEYATgBSAFUAVwBbAF0AXgBgAGIAYgBjAGQAYwBjAGIAXgBaAFQASwA/ADIAJQAWAAcA9P/j/9T/xf+0/6j/oP+T/43/if+B/37/e/94/3P/cv9y/3L/df96/4L/jP+Z/6f/uP/N/+L/9v8NACIANQBHAFkAZwBzAIEAiwCSAJsAoQCiAKYApgCjAKEAmACQAIYAdgBqAFoARwAyAB0ACQDz/93/xf+y/5//iv99/2//ZP9c/1f/V/9W/1n/YP9m/3D/ef+F/5P/oP+u/73/zf/e//H/BQAaADIARwBaAGwAeACGAJIAlwCdAJ0AmwCVAI0AhwB8AHMAaABcAFEARgA3ACkAHAAHAPn/6//c/8z/u/+u/6D/lv+P/4f/g/+C/4H/gf+F/4r/kv+b/6T/rv+7/8b/0f/b/+b/8P/6/wEACgASABoAIwArADQAPABEAE0AUwBXAFoAWgBZAFgAUwBNAEYAQAA7ADYAMAAqACkAJgAlACIAIQAhABwAGAARAAwABQD6//X/7f/j/9//2f/T/83/yf/G/8P/wf+8/7r/t/+2/7X/sf+v/63/rf+q/6j/qv+q/67/s/+5/8L/zP/Z/+b/9/8DABMAIgAuADgAQgBNAFQAXABiAGcAbQB1AH4AhQCLAJEAlgCWAJMAkgCJAIEAcQBfAE4ANwAjAA0A+f/n/9X/xP+1/6b/lv+I/3v/cP9k/1r/Uv9K/0X/Qf9C/0j/Tf9Z/2b/dP+H/5v/r//J/+T/+/8TAC4ARgBcAHAAhACTAKAAqgCzALoAwADBAMAAwQC/ALoAsQCoAJsAjQB6AGUATQAyABYA9v/Z/77/pP+K/3b/Zv9U/0z/Rv9A/zz/Ov87/zr/Pv9C/0n/Uf9a/2r/fP+P/6f/vv/a//X/EgAxAEsAZwB7AI4ApACzAL4AxwDNANMA1gDUANAAzwDGALsAswCkAJUAhQByAF4ASgA0ABoAAwDn/8z/tf+a/4P/bf9X/0n/Pf8y/y3/Kf8q/y//Mv87/0P/TP9W/1//b/9+/4v/nP+t/77/1v/t/wYAIAA3AFAAZAB1AIoAlgChAKwArwCzALQAtQCzAK4ArQCmAJ4AmQCOAIMAeQBrAF0AUABAAC4AHAAKAPj/4v/T/8X/sv+l/5j/jv+H/37/fv9+/37/gP+D/4f/jv+R/5T/mf+c/5//o/+s/7T/vP/K/9f/5v/5/wgAGAAnAC8AOABBAEUARABDAEIAQQBCAEIAQABCAEMAQwBFAEYASABGAEEAOgA0ACkAHwAVAAgAAAD2/+//6f/l/+L/3v/g/9z/2f/b/9n/2f/Y/9f/1//V/9X/1v/T/9P/1v/U/9f/2//g/+b/7v/3/wAABgAQABgAGwAgACQAJgAnACUAKAAoACgAKwAoAC8ANQA4AD8APwBCAEIAPgA6ADQAKwAfABMABwD9//L/7P/m/97/2f/W/9P/zv/I/8P/vv+1/7H/q/+l/6H/mv+Z/5b/lv+b/6D/pv+v/7v/xf/Q/+D/7f/6/wgAGAAkAC0AOgBEAE0AVgBeAGkAbwB3AH0AhgCOAJEAlwCYAJgAlQCNAIMAdABmAFMAPwAsABoABgD1/+f/1//N/7//sv+r/53/kv+H/3r/b/9l/17/WP9T/1H/Vf9a/2T/b/9+/4//n/+0/8j/2f/s//7/DwAgADAAQABOAFkAaABzAH8AigCQAJkAnACfAKEAnQCZAJQAigB+AG8AXgBLADUAIAAMAPj/4//T/8L/tv+p/6L/nf+W/4//iP+E/4D/ff95/3n/eP95/37/hf+R/6H/s//F/9n/7/8DABgALAA7AEcAVABfAGgAbgBzAHcAfQCBAIcAiQCKAIsAhwCGAH8AeABsAF0AUQA/AC0AGAAFAPH/3//M/7v/rv+f/5b/jf+G/4L/fP95/3j/d/94/3n/ev96/3v/f/+F/4z/lf+i/6//vP/N/+L/9f8IABcAKQA6AEQATwBYAF0AZABqAG8AdAB3AHwAgQCFAIoAiwCMAI0AigCDAHwAcABkAFcASQA4ACUAGQAKAPz/8v/m/97/1f/K/8T/u/+y/6v/oP+X/5D/iP+B/3r/dP9w/23/bv9x/3v/g/+M/5v/qP+2/8T/0v/f/+z/+/8FABAAGgAmADAAPABIAFAAXwBrAHQAggCKAI8AlgCWAJMAjwCJAHwAbABfAFIAQQAuACIAFAAIAP//8P/n/93/zv/E/7b/rP+j/5X/jP+D/3v/d/90/3X/e/+B/4r/lf+j/7L/wf/U/+T/8/8DABAAHQAsADsARgBOAFgAYgBpAHEAeAB8AIAAhACHAIgAhQCDAHgAbgBiAE4AQAAsABUABADx/9//0v/D/7n/sf+o/6H/mv+S/43/h/+A/3r/dP9x/23/bP9v/3X/e/+F/5P/o/+2/8f/3P/w////DwAgAC0AOgBJAFEAXABnAHAAeQCAAIgAkACVAJsAoQClAKUApACeAJYAjQB/AHEAYQBPADsAKQAYAAYA9v/l/9f/yv+//7P/qP+f/5H/iP99/3D/Zv9d/1X/TP9J/0j/S/9P/1f/ZP9y/4L/k/+l/7f/yv/c/+7///8PAB4ALgBAAE0AXwBwAHwAiwCdAKoAsgC/AMUAxgDIAMMAvgC2AKoAmwCHAHUAYQBMADcAIwAPAPr/6v/W/8H/sP+g/43/fP9t/1z/Tv9B/zn/MP8t/yv/Lv84/0T/Uf9j/3n/jP+k/7z/0f/r/wQAGQAwAEIAVgBqAHwAjQCeAK0AvQDIANEA2QDaANoA1ADOAMIArwCeAIgAcQBXADsAIAAIAPD/1v++/6f/kv9+/2v/XP9M/0H/Nv8t/yr/J/8m/yn/L/84/0L/Uv9i/3b/j/+n/8D/3//+/xkANABOAGgAfACSAKMAsAC9AMMAywDSANMA0wDUANQAzADFALsArQCgAI0AeQBhAEIAKAAMAPL/2v/B/6z/mP+G/3X/Zf9d/1T/TP9F/0H/P/9A/0b/Rv9K/1T/XP9m/3P/hP+X/6n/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5v/n/+j/6P/o/+z/7v/x//f//P8EAA0AFAAbACIAKAAtAC8AMgAzADMAMAAsACoAJwAjAB4AGgAXABYAEQALAAcAAwD///n/8f/o/9//2P/R/8r/xv/C/77/u/++/8L/w//I/8v/0f/Y/9n/4v/r//D/9//8/wIACgAQABcAHgAjACoAMQA4AD8ARABGAEcASwBIAEYAQwA9ADgAMQAoAB8AFQAOAAgA///7//b/8P/t/+n/4//f/9v/1//S/8r/yP/E/7//wP/A/8b/y//N/9X/3P/i/+r/7v/1//z/AQAIAAwADAANABIAEgATABoAGgAfACIAIAAnACoAJwAoACYAIwAgABoAFwATAA0ACQAFAAAA/v/6//n/+v/4//j/+v/5//r//v/+//7/AAD9//n/+f/2//j/+f/3//r/+v/7/wAAAAADAAMABQAHAAUABwADAP3/+//3//L/8P/v/+r/6v/t/+3/8P/1//b/+v/7//v/+v/4//r/+P/5//r/+v/9/wAAAwAIAA0ADwAVABgAGQAfAB4AHQAgABsAGAAZABMADwANAAoABwAEAAAAAAD///n/+v/3//L/9v/y/+//8P/q/+n/6f/j/+H/4f/g/+P/6P/o/+7/9f/3//3/BQAIAA0AEQASABUAFgAYABgAGQAdACAAHwAhACUAJwAmACUAIwAhAB8AGgATAA0ABAD7//b/8P/q/+X/4P/c/9r/1v/V/9X/0f/Q/9D/zv/S/9X/1f/W/9n/2//e/+T/6P/u//X/+/8DAAsAEgAaAB8AJgAsAC4AMwA3ADgAOAA3ADgANgAyADEALwAsACsAKAAkACEAHAAWAA8ACAACAPr/8f/n/+H/2v/U/9D/y//O/8//zf/O/9D/0//V/9P/2P/b/9r/3v/i/+b/6P/t//H/9/8AAAMACwARABUAHAAhACMAJAAnACYAJgAoACcAKAAlAB8AIAAdABkAGgAVABIADgANAAoABQACAPv/+f/1//D/7f/o/+b/5f/f/+H/4v/h/+X/5v/o/+7/7//x//T/9P/0//X/9P/3//r/+v/6//7/AwAFAAgADAARABUAFQAYABkAGAAVABIAEwATABMAEQAMAAwADgAMAAwACwAKAAsACgAIAAUAAwAAAP3/+v/2//P/8v/y//D/7v/t/+3/7f/u/+3/7v/s/+z/7f/t/+//7f/s/+3/7//u//D/9P/z//P/+P/7//7/AgAFAAoADAAPABMAEgARABIAEgASABQAFAAVABkAGQAZABwAHQAeAB8AHAAaABoAFwARAA0ACgAEAP///v/5//f/9P/z//L/7f/u/+n/5v/k/+D/4f/e/9z/2v/a/9r/3P/g/+H/4f/j/+f/6P/s//P/9f/8/wEABAAKAA0AEQAXABkAGwAfACAAIgAnACYAJAAmACoALAAuAC0AKQAoACMAHwAaABYAEAAIAAMA/P/0//D/6//n/+T/4v/f/9v/2//Y/9P/zv/P/87/zv/P/87/z//U/9b/2//k/+j/7f/2//7/BQANABIAFwAcACAAJgArADEANQA2ADoAPQA/AD4APQA/ADsAOAA3ADAALAAmAB0AFwASAAkA/v/1/+r/4//Z/9H/z//J/8T/wv+9/7z/vP+2/7X/tv+2/7n/u//A/8T/yf/Q/9f/4v/r//f/AgANABUAHgAoADAANgA8AEEAQwBHAEsAUABSAFEAUgBSAFEATABIAEMAOgAzACsAIgAZABAABgD+//T/6f/e/9b/0P/J/8H/uv+2/7P/rv+v/7H/rv+w/7f/uf+9/8H/xP/M/9T/2f/g/+r/8v/7/wUADQAYACQAKQAwADkAPgA/AEAAQgBDAD8APAA/AD0AOQA5ADcAMgAtACgAIwAcABUADQAGAP3/9P/u/+n/4P/Z/9b/0f/P/87/zf/O/83/zv/O/87/0f/V/9b/2f/f/+H/5//s//H/9v/6/wEABAALABAAFAAcACIAKAAsACwALAAsACwALAArACgAJwAkACEAHQAZABoAFQAUABIADQAHAAIA///4//L/6//m/+P/3f/a/9v/1//T/9f/2P/Z/9r/2//d/+D/4P/g/+T/5//q/+3/8//3//z/AQAGAAsADwAVABUAGwAgACAAJAAlACcAKQArACoAJwAmACYAIgAeAB4AGgAXABUAEQAMAAsABwABAP//+//2//P/7v/l/+H/3P/a/9n/1f/V/9X/1//a/9r/2//f/+H/4P/j/+f/5//q/+//8//2//v/AAAFAAkADgASABYAGgAeACAAIgAlACYAJQAkACQAJAAlACIAHQAfABwAFwAWABIADAAKAAUAAgD+//j/9//y//H/8P/s/+v/5//j/+P/4v/g/9//4v/i/+P/5v/n/+3/7//z//b/9v/7//z/AQADAAUABwAIAAwADQARABMAFQAZABkAGAAZABkAFwAXABMAEgAQAAoADAALAAUAAwAEAAAA//////j/+P/4//P/8//z//D/7v/t/+3/7P/t/+z/7f/u/+3/7v/u//D/9f/1//n//P/7//3/AQABAAEAAgAEAAUABgAHAAgACAAMAA0ADQASABMAEwAVABcAGgAXABQAFAASABIAEgASABEADwAOAA0ADQANAAgABwAFAAAAAAD9//n/9v/2//L/7v/s/+f/6P/o/+f/5//l/+f/5//m/+f/5//m/+j/7P/t//H/8//0//n/+f/9/wIABAAHAAcADgATABUAGwAeAB8AIAAkACcAJwAkACAAHwAeABkAFwATABIADwAJAAYAAgD///r/9f/z/+7/5//j/+D/2//Z/9j/1P/U/9T/1v/a/9r/3f/i/+f/6//v//T/+f8BAAUADAASABYAHQAhACYAKAArAC4AMgAzADIANQAzADMAMAAtACsAJQAgABkAEQAKAAEA+v/z/+v/4//c/9j/0v/N/8z/yf/G/8f/w//C/8L/xP/G/8j/z//T/9r/4v/q//P//P8IAA4AFgAgACUAKwAwADQAOQA9AD4APwA/AD4APQA7ADgANQAxACsAJAAfABkADwAGAP//9f/u/+f/3f/W/9L/yv/I/8P/vv+//8H/wf/F/8r/zv/U/9n/4f/m/+r/8P/2//3/CAAQABQAHAAjACoAMQA4AD4APwBAAEMAQAA/ADsANgAxACkAIgAaABQADgAHAAEA+P/z/+z/5v/g/9j/0f/M/8X/wf++/7r/u/+7/73/wP/F/8r/zv/W/9v/5P/t//T//f8DAAsAEwAYAB4AIwAoAC0ALwAzADYANwA5ADkAOAA4ADYANgAxACwAKAAkAB4AFwARAAkAAQD6//T/7//q/+j/5v/i/+L/4P/e/97/3f/c/9v/3f/e/93/4P/i/+P/5v/o/+3/8f/0//b/+/8AAAMABQAGAAcACgAMAAwADQALAAsACgALAA4ADAAMAAwACwAOAA0ADAAMAA0ADQAMAA0ADgANAA0ADAAMAAsACQALAAsADQAQAA0ADgAOAA0ADAAIAAYAAwD///v/+P/z/+//7v/n/+b/5v/h/+D/4P/e/97/3//e/9//3v/f/9//3//k/+b/6f/x//X/+v8AAAgADgAWABwAIgAoACwAMAAzADUAOgA6ADgANQA0ADUAMgAuACoAJwAkAB4AGAARAAgAAQD2/+//5//b/9X/zP/E/8D/u/+2/7P/tP+y/7P/uP+6/77/xP/J/83/0f/Y/9//5//w//j/AAAKABcAIgAsADMAOgBCAEkAUABSAFQAUgBSAFMATQBJAEYAPwA5ADQALgAnACAAGQAPAAYA/v/0/+v/4v/a/9L/yv/D/77/uf+1/7X/s/+z/7X/tv+6/7//xf/L/9H/2P/d/+b/7f/z//v/AAAIAA4AFgAdACEAJwAuADQANwA8AD4APwA/AD8APgA4ADQALgAoACIAHQAZABQAEAAMAAcAAwD///v/9//y/+z/5f/f/9v/1//U/9H/zf/N/8z/z//T/9P/1//b/9//4//n/+v/7f/w//T/9v/6//3/AQAHAAsAEAATABgAHgAiACUAJwAqACwALAAuAC0AKgAoACYAIgAfABwAGQAVABQAFAAOAAsACgAHAAQAAAD8//j/8v/s/+b/5f/e/9r/2P/S/9L/0//S/9T/1v/a/9r/3P/h/+D/3//j/+X/5//r/+3/8f/3//r/AgAHAAsAEgAVABsAIQAmACgAJwAqAC4ALgAsACsAKAAmACYAJQAiACIAIAAZABkAGAATABIADgAKAAQAAAD8//T/8P/r/+b/4f/d/9v/2f/a/9j/2f/b/9r/3v/h/+D/4f/h/+D/5f/o/+f/6//v//P/+P/9/wUACAAPABQAGAAcAB4AIQAfACAAIAAeACAAIAAeAB4AHwAfAB4AHgAZABkAFwARAA4ACQAFAAAA+//3//L/7v/p/+T/4v/g/93/2f/Z/9n/2//Z/9n/3P/c/+D/4v/h/+f/6P/o/+7/8P/y//b/+/8BAAcADwAWABoAHgAkACUAKgAtAC8AMQAwADEAMAAqACoAKwAsACcAJQAiAB0AHAAYABQADwAIAAEA+//2/+3/5f/g/9n/0//P/83/yv/J/8f/w//F/8f/x//J/83/0P/T/9j/2//f/+P/6v/v//P//P8BAAsAFAAaACIAKAAtADMAOQA7AD4APwA9AD8APAA6ADYAMgAyAC0AKgAnACIAHwAYABMADgAGAP7/9v/u/+b/4f/Z/9P/z//K/8r/yP/H/8n/x//J/83/z//T/9X/2v/e/+D/5P/q//D/9P/6/wEABQANABIAFwAeACEAJQArACsALwAyADEAMAAtACsAKgAiAB4AHwAXABMAEwAPAA0ACgAGAAMA///6//X/8f/q/+b/4P/c/9v/1//V/9T/0//Z/9r/3P/i/+X/6f/r/+3/8f/z//X/+//7//z/AgAGAAkADQASABYAGQAcAB8AIQAkACUAJwAmACYAJwAgACAAHwAYABkAFAASABIACwANAAoABQAGAAAA///9//b/8//x/+z/6P/k/+H/3v/b/9r/2f/a/9r/2//a/93/4P/g/+T/6P/n/+j/7v/s/+7/8f/z//f//P8BAAYADAARABQAGgAhACIAJgAoACcAJgAmACYAJgAmACcAJwAlACYAJQAiACAAHwAcABYAEgARAAsABgABAPv/9//w/+3/6P/i/+H/3P/Z/9r/2f/Y/9n/2f/Z/9r/2P/b/97/4f/j/+D/4v/o/+r/7P/v//j//f8EAAkADQATABgAGwAeACEAIQAiAB8AHwAhAB8AIQAgACAAIAAdAB8AHwAZABkAFgARAA8ACgAFAAAA/f/5//X/8f/t/+z/5//k/+X/5P/l/+f/5//m/+f/6v/q/+v/7f/u/+3/7v/u/+3/8f/z//f/+//+/wQACQAMABIAFAAVABkAGgAbABoAGgAZABgAGAAXABkAGQAZABwAHgAeABsAGAAXABMADQAKAAYA/f/5//T/7v/r/+n/5v/i/+D/4f/f/9v/3P/c/9z/2v/V/9b/1v/V/9f/2P/a/9z/4P/m/+n/8f/3////BwALABQAGQAfACUAKgArAC4AMwAxADUANgA2ADcANgA2ADgAOgA4ADYAMQAuACkAIwAaABAABwD8//P/6v/j/93/2f/R/83/y//H/8n/x//D/8H/w//C/8D/wf/B/8T/yP/M/9D/1v/e/+b/7v/5/wEACgATABoAIwAoAC4AMQAzADgANwA3ADgAOQA5ADYAOAA0ADMAMwAtACsAJgAfABgAFAAMAAMA+//y/+z/5v/d/9r/2P/U/9X/1f/U/9T/1v/b/9n/3P/g/+H/4//i/+b/6f/p/+3/8f/2//r/AwAHAA4AEwAVABkAGgAfACAAHgAcABkAGQAXABMAFAAQAAwADQAMAAsADQAMAAsACgAGAAYABAD/////+v/5//b/8v/z//L/9P/z//X/+f/4//3////+/wAAAQD///3/+v/5//X/9P/y/+//7v/t/+7/8//0//T/9//2//f/+v/8//v/+v/7//z/+//6//z///8CAAcACwARABYAGAAeACIAJQAnACUAJQAmACUAIwAgAB4AHAAXABQAEQAOAAgABQADAP//+f/0/+7/5//h/9r/0//O/8b/w//B/7v/vf+8/77/w//G/83/1P/c/+X/6//0//z/AgAJAA4AFwAgACcALQA1AD4AQwBKAFAAVQBZAFgAVwBXAFQATgBGAEAANAAqAB8AEQAKAPz/8//r/+H/2f/O/8b/vv+4/7L/rv+o/6L/oP+c/53/nP+g/6X/qv+z/73/yf/W/+X/8/8DAAoAFQAkACwANwA/AEUASwBQAFMAVwBbAFwAXQBeAF0AXQBaAFUATQBFADkALAAiABUABwD7/+z/4v/Y/87/yf/D/77/uP+1/7X/s/+v/6//rf+x/7T/s/+4/77/xP/J/9L/2//l/+z/9v8DAAwAFQAeACgAMAA1ADkAPgBCAEAAQABBAEAAPwA8ADgANgA3ADUAMwAuACgAJAAdABcAEQAIAAAA+P/y/+z/5P/f/9z/2v/Y/9j/2v/Z/9r/2v/a/9r/2f/Y/9T/0v/T/9P/1v/Y/9v/3//j/+j/7f/z//j//f8BAAQABgAIAAwADQANABEAEgATABYAGQAbACEAJAAlACkALQAxADQANAAyADIALwAsACkAJwAjAB4AGwAXABQAEQAOAAoABgACAP3/+v/1/+3/5//g/9r/1f/N/8j/w//A/73/vP+9/77/wv/C/8n/zv/P/9X/2v/f/+T/5//t//P/9////wQADQAVABsAJQAsADQAOgBBAEUARwBJAEkARwBFAEQAPgA4ADUAMAArACcAIQAbABYADwAHAAEA+P/w/+f/4P/X/8//yv/D/77/vP+2/7f/t/+2/7v/v//F/8r/0v/Y/97/5v/p/+//9v/8/wQACQAQABcAHwAmACsAMgA5AD4AQgBFAEcASABEAEIAQAA9ADcAMAAqACIAHAAVAA8ABwABAPz/9f/u/+j/4f/a/9P/zP/E/8D/uf+2/7L/rv+u/7D/tP+4/7z/w//L/9H/2//i/+r/8v/5/wEACgASABcAHQAkACsAMwA5AEAARgBOAFAAVABYAFYAWABWAFAASwBGAD8ANwAwACkAIAAXAA4ACAD8//T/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OAA3ADQAMAAsACgAIwAgABkAFQARAAkABQD///f/8f/p/+L/2//W/8//y//I/8X/wv/E/8b/x//L/8//0//c/+L/5f/q/+7/9v/7////BAAHAA8AFAAXAB8AJAAoAC0AMQA0ADgANwA5ADcAMgAyAC4AKQAkAB4AGAAUAA8ACwAIAAMA/P/4//X/8f/u/+v/5f/i/+D/2//Z/9j/1P/V/9j/2v/a/93/4v/k/+n/7f/w//P/+P/8////AAACAAYABgAGAAgACgALAAwADgATABIAEwATABYAGgAUABQAFQATABAACwALAAgABgAGAAIA/v/+//7/AAAAAAAAAAAAAAEAAQAAAAIA/v/5//r/+v/8//r/+f/6//r/+v/8////AAAAAP////8AAP3/+f/7//n/+f/3//P/8//y//T/+v/6//r/+/8AAAEA/v8AAAMABgAHAAUABgAGAAUABQAFAAYABwAGAAUABgAJAAwADQANAA0ADQAJAAUABwAFAAEAAAD///z/+//7//v/+v/7//v/9//7//r/9P/1//X/8//y//X/8//y//L/9P/1//P/+f/6//3/AQABAAYABgALAAwADAAQABIAEgARABMAEwATABMAEgATABQAEwASABQAEwASABIADwANAAgABgABAPv/+P/2//L/7v/s/+j/5v/o/+f/4v/i/+L/4P/h/+L/4v/i/+H/4v/i/+X/5//q/+7/8//5//z/AgAHAAsADwAUABkAHAAeAB8AIgAnACcAIgAkACUAJAAkACQAJQAiACQAIgAfABoAFwASAAwACAAEAP//+v/1/+z/6v/n/+L/3v/a/93/2v/U/9X/1v/U/9X/1v/V/9b/2//d/9z/4P/m/+r/7//1//v///8FAA0AEwAVABwAHwAiACUAJgAmACgALAAqACkAJgAkACUAIwAjACEAHwAdABgAFAANAAgAAgD+//j/8v/u/+n/5P/g/9z/2v/c/9z/2f/Y/9v/2//c/9v/3v/h/+H/5v/n/+z/7v/y//n//P8DAAYADAATABkAHQAfACUAJgArAC0ALAAsACgAJQAlACQAIAAeABoAFwAWABIAEAALAAQA///7//f/8P/q/+b/4f/c/9f/1P/V/8//zv/O/9L/1v/U/9j/3P/g/+P/5v/p/+3/8f/1//v///8CAAkADwATABoAHgAjACcAKwAvADIAMwAyADIAMQAyADAAKwAqACUAIQAeABoAFgARAA0ACQAEAP//+v/y/+3/6P/h/9//2v/V/9T/z//N/83/zf/P/87/zv/T/9b/2v/e/+D/4//n/+3/8P/z//j//P8AAAYACwARABgAGwAfACUAJgAqACwAKgAqACsALAApACMAJAAhAB8AHQAZABkAFAATAA8ADAAKAAMAAAD8//f/8//u/+n/6P/j/+H/4//f/93/2//c/+L/4v/j/+D/5P/o/+f/5//o/+z/7f/w//T/9//5//z/AgAGAAsADQAQABYAGAAbAB4AHQAeAB8AHgAfAB0AHQAeABoAGQAaABYAEgATABIADgALAAkABQACAP7/+v/3//H/6//m/+P/4f/d/9z/3P/b/9z/3P/d/9z/2//e/+D/4f/g/+P/5//n/+v/8f/1//z/BQAHAA0AEwAXAB4AIgAlACkAKwAvADEAMQAxADAAMQAyADIALgAtACoAJgAlAB8AGgAXABEACQAFAAAA+P/w/+r/5v/d/9j/0//N/8j/x//J/8X/wf/E/8n/yP/I/8j/y//O/9L/1f/b/+P/5v/s//b//f8GAA4AFQAcACIAKgAvADUANwA5AD4APwA/AD4APQA4ADcANwAyAC8ALAAmACEAHgAWAA4ACAD///j/8P/n/+P/3//X/9P/z//O/8v/yP/I/8j/zP/P/87/0f/V/9f/2//g/+b/6f/u//X/+/8DAAkADgAXAB4AIQAoACsALgAyADIAMQAyADEALgAsACkAJwAjACAAHAAWABMADQAHAAIA+//2//H/6//l/+D/3f/W/9T/0P/O/87/zv/O/8//1P/W/9j/3f/g/+P/5v/q/+//9v/6//z/BAAMABEAFgAbAB8AJAApAC0ALwAxADEAMgAwAC8ALwAuACsAJgAlACEAHAAZABQAEAANAAsABgABAPv/9f/x/+3/6P/l/+D/3v/c/9v/1//V/9f/1//b/9r/2f/c/9//4P/i/+P/5//o/+r/7v/v//L/9f/4//z///8BAAcACwAPABEAEwAYABkAGgAaAB8AHwAdAB8AHwAgAB4AHwAgAB4AIAAgACAAHwAaABsAGgAUABMADQAKAAcABAAAAPr/+P/1//P/8P/s/+z/6P/n/+T/4f/g/9z/2v/Z/9n/2f/a/9n/2f/c/+D/5P/o/+3/8P/3//3//v8FAAkACwAQABMAGAAZABwAIQAhACUAJwAnACkALAApACYAJwAiAB8AHAAYABIADAAJAAEA+//0//H/7f/o/+T/4P/c/9v/2v/V/9H/0//T/9P/1P/V/9j/2v/e/+P/6f/u//b///8FAAsAEQAaACAAIgApACwAMQAzADcAOQA5ADoAOQA4ADMAMgAxACkAJgAhABsAFgAOAAcA/v/1/+//5f/f/9n/0P/N/8n/xP/C/8L/vf+7/73/wv/B/8D/yP/M/8//1P/b/+D/5//v//X///8FAA8AFwAdACkALAAzADgAOQA9AD4AQABAAD8APwA8ADkAOQAyAC4AKQAlACAAGQAWABEACAABAPr/9P/v/+b/4P/d/9v/1v/T/9T/1P/U/9P/1v/U/9b/2//b/+D/4v/l/+n/7P/s//H/+P/8////AgAGAA0ADgASABIAFAAYABkAGAAWABgAGAASABEAEgATABQADgANAA4ADAANAAkABQAHAAYAAgAAAAAA/v/7//v//P/5//n/+//6//n/+f/7//r/+v/7//r/+v/8//b/8v/0//T/9P/0//T/9P/z//f/+v/6//n/+f///wAA//8BAP//AwAFAAMABQAIAAwADQAMAA4AEQATABIAFAAYABgAGQAbABkAFAAUABAADAANAAkABwAFAAEAAAD5//b/9f/x/+7/6v/p/+X/4f/j/9z/2//a/9j/2//b/9r/2v/e/+L/5f/p/+v/8v/3//r///8FAAkADgAUABgAGwAhACQAKQAsAC0AMwAxADIAMwAxADIAMAAtACoAJQAiAB4AFwAQAAoABQD+//r/9P/s/+j/4//f/9n/1f/R/9D/zP/H/8n/yP/I/8f/yv/O/9H/1f/b/+L/6f/t//H/+////wYADQASABoAHgAiACsALAAvADIAMAA2ADkANwA3ADQAMwAwACoAJwAhABoAGQAQAAkAAwD7//f/8v/s/+j/4v/e/9j/1P/S/8//zv/O/8//zf/N/83/0P/U/9j/2//f/+b/7P/x//j/AAAFAAkAEQAWABsAIAAkACcAKwAqAC0AMwAyADEAMQAyADIALQArACsAJQAeABsAFwAQAAkAAwD8//f/8v/s/+n/5v/g/9v/2v/X/9X/0f/O/8//zf/O/87/zv/P/9T/1//a/9//5P/r/+//8//8/wMABwANABIAGAAcAB8AIwAnACwAKwAvADMAMgAzADIAMwAwACsAKwApACUAIQAcABYAEwANAAUA/v/4//T/7v/o/+T/4P/d/9v/1f/U/9T/z//P/8//z//N/9H/1f/W/9n/3f/i/+b/6f/x//f//f8DAAoAEAAUABgAHAAiACUAJQApACwAKwAtAC4ALAArACsAKwAnACMAIQAdABcAEwAQAAkABQAAAPr/8//t/+n/5v/i/9//3P/a/9r/2v/W/9X/2f/b/9r/2v/a/9//4f/j/+r/7f/y//j/+/8AAAYACwAQABIAFgAbAB4AIAAfAB8AJAAmACIAHgAfACEAIQAeABkAGAATAA8ADgAMAAcAAwAAAPv/9//y//D/6//n/+j/6f/n/+b/5v/m/+f/5//n/+f/6//u/+3/8P/w//H/9f/5//r//v8AAAIABgAJAA4ADQAOABIAEwAUABIAEgAUAA8ADQAPAA4ADgANAAwADgAMAAYABgAGAAQACAAFAAAAAAABAAEA/P/5//r/+v/5//j/+v/5//n/+v/7//v/+v/4//r/+f/5//r/9v/0//T/9P/z//L/9P/z//b/+f/6//v/+v/7//v/+f///wMAAQABAAEAAgAFAAgABgAIAAwACwAQABQAEwAUABQAFAAYABcAEwAUABQAFAASAA8ADgAMAAkABwAHAAMAAQD9//r/+f/1//P/7f/r/+n/5//m/+D/4P/i/+H/4P/g/+T/5//m/+v/7P/v//P/9P/4//z///8CAAQACAALAA4AFQAXABcAHAAhACAAIAAeACAAIAAfACAAGwAZABcAFQATAAwACgAGAAEA///8//j/9//z/+//7v/q/+f/5//l/+b/5P/h/+P/5f/m/+f/6f/t/+//8f/2//r//f/+/wEABQAHAAsACwAMABAAEAAQABIAEgASABEAEAASABQAFAATABEADAALAAoACAAEAAAAAAD8//r/+//2//T/8//0//X/8f/v/+3/7f/u/+3/7v/v//T/9f/x//T/9//5//r/+f/7/////////wUABgAFAAcABwAIAAoADQAJAAoACwAMAAwABwAGAAUABQAEAAUABQAGAAkABwAIAAgABgAHAAMAAQAEAAEAAAAAAAAA/////wEAAAD///7//f/+/wAA///6//n/+f/5//j/+f/4//n/9//0//T/8v/y//H/8v/y//L/9f/z//T/8//z//f/8//3//v/+f/8//n//v8BAP//BgAJAAkADAANAA8ADwANABIAEgAQABMAEwATABUAEwATABMAEQASABMADQAPABAACQAHAAUAAgAAAPv/+//6//X/9v/1//H/7//u/+3/7v/u/+r/6f/m/+f/7f/s/+7/7v/v//P/8v/2//j/9//+////AgAFAAYADAAJAA0AEgAQABIAFAASABMAEgAQABEAEwASABMAFAAQABAADQAKAAkABQACAP///P/6//b/9v/y/+//7v/s/+7/7v/u/+7/7v/t/+7/7//v/+7/8f/0//T/+P/4//v///8AAAMABQAJAAwAEQASABIAFQAYABgAGQAaABkAGQAXABgAFgASABQAEgANAA0ACQAHAAQAAgAAAP3/+//3//T/7//u/+r/6P/o/+j/6f/m/+f/5//n/+j/5//q/+7/6//u//T/8v/1//v//P/8//7/AgADAAkADAAMABIAEgAUABgAGAAZABkAGAAYABcAFAATABMAEwAOAA4ADwAKAAgABwAFAAMAAQACAAAA/P/7//r/+v/4//X/8//z//T/8f/x//L/8//z//P/+P/3//n/+f/5//n/+f/5//j/+f/5//n/+v/6//r//f8AAP//AAACAAEA/////wEAAgADAAAA/f8AAAAAAAABAAIABQAFAAYACQAKAAgACAALAAsADQAOAA4ADAALAA4ACQAGAAYABgAFAAMAAgAAAAEA/v/8//v/+f/3//X/9P/z//T/8P/t/+7/6//t/+//7//y//H/9//5//n//v/9/wEABQAFAAcADAAOAA8AFAAUABUAGAAYABoAGQAYABsAGQAXABYAFQASAA0ACQADAAEA/f/5//X/8v/t/+f/6P/k/+H/4f/e/9v/3P/c/9r/3P/d/9//3//h/+b/6v/v//H/+f/9/wMACgANABMAFwAdAB8AIgAmACUAKQArACsAKwArACoAJwAmACcAJAAeABwAGAASAA0ACgADAP7/+f/x/+z/6f/m/+P/3//a/9j/2v/a/9r/2//a/9r/2v/c/+D/4f/m/+n/6//w//T/+P/8/wAABQAIAA0AEwAUABcAGQAaAB4AHgAfAB0AHAAdABwAGgAWABUAFQATAA4ADQANAAcABgAEAP///v/8//n/9//1//P/8P/t/+3/7P/t/+//8P/x//L/8v/y//L/8//0//X/+P/4//j/+v/5//j//f////7///8EAAcACAAJAAkACAAGAAkACQAJAA0ACgAKAA4ADAAMAA0ADQAPAA4ADQAOAA0ADQALAAgABwAFAAMAAQD+//r/+P/6//n/9f/0//P/8f/1//b/9P/0//D/7f/u/+7/7v/u/+z/7f/s/+//8v/z//j/+f/7////BQAKAAgACwAOAA0ADgAQABIAEwAWABcAFwAYABcAGgAdABkAGAAbABkAEwATABAADQAKAAYAAwD9//r/9//x/+//7v/q/+n/5//m/+T/4v/k/+L/4f/h/+H/3//h/+b/5v/q/+v/7//2//r/AAAEAAkACwAQABYAFgAYABsAGgAYABkAGQAZABsAHAAdABsAGgAZABgAFAASABEADAAJAAQA/v/7//j/8//v/+7/6//o/+j/5f/l/+f/6P/n/+f/5//p/+z/7f/u/+3/8P/z//T/+P/5//z/AgADAAUACgAPABIAEgATABQAEwAUABYAEwASABIADwANAA0ADgAQAA4ADQAMAAsADQAGAAQABQABAAEA/P/5//j/9f/0//P/9P/z//T/9P/0//X/8//0//T/8v/z//P/8//y//T/8//z//T/8//2//j/+f/6//3//////wMABQAFAAcABwAJAAwADQANAAsADgASABYAFgAUABoAGQAZABoAGQAXABQAEwAQABAADQAKAAQA/v/7//v/+v/2//P/8//x/+3/7P/p/+b/5f/g/9//3//f/9//3v/f/+H/5P/o/+z/8f/1//j//f8BAAUACgANAA8AFAAUABcAGwAcACEAIgAjACUAKQAoACUAJwAkACAAHwAcABgAEwANAAgABAD///n/9v/x/+z/6f/l/+T/4f/g/+H/3v/g/+D/3v/g/+D/4f/g/+P/6P/r//D/9f/6//7/BgALAAwAEQATABsAGwAaABoAGAAbABoAGAAZABoAGgAZABkAFwAUABAADgANAAgAAwD+//r/9//w/+3/6//m/+X/5//l/+T/4//k/+T/5v/q/+v/7v/y//L/9f/3//n//v///wMABgAHAAkADAAPABAAFAAXABkAGwAaABgAFQAVABEAEAAQAAoACAAGAAIAAwADAAEAAQD+//z/+f/6//v/9f/0//X/9f/0//T/9f/0//L/8v/4//r//P/+//z//f/9//7//v//////AAAAAP3/AAAAAP7//////wAAAQAAAAAA//8AAAAA//8AAP7//v/+/wAAAQABAAEAAQAAAAEABQAGAAgACwAMAA0ACwAJAAoADQANAA0ADwANAAwACwAHAAcABgAFAAQABQAFAAIAAQD9//n/9v/0//H/7f/u/+3/6P/o/+j/5//m/+n/7v/t/+7/8P/x//P/9P/2//v/+f/+/wAA//8FAAkADQAOABAAEgAVABkAFwAXABgAGAAYABcAGAAWABIADgAOAA4ACAAFAAMAAAABAPz/+f/4//P/8//z/+//7P/u/+z/6P/o/+j/5//o/+z/7P/u//L/9P/6//3//f///wIABwAGAAYACgALAA0ADAANAA4AEQAVABMAEwAUABMAEwAPAAsACwAGAAQABQABAAEA/f/6//r/+v/2//L/9P/z//P/8v/y//H/8P/0//L/8f/y//H/9f/3//j/+f/5//z//v///wEAAgAGAAgABgAFAAcACAAGAAYABAAFAAcACQAHAAcACAAHAAgACAAJAAgABgAGAAYABAABAAEAAAAAAAEA/////wMAAgD///////8BAAAAAAAAAP3//P/9/wAAAgD///r/+v/6//n/+f/6//z//P/7//r/+f/4//r/+v/5//j/9//5//n/+f/7//r/+/8BAAAAAAABAP//BAAEAAQAAwADAAQAAwAFAAcABwAGAAcABwAHAAkACAAHAAgACAAHAAYACAADAAAAAgD//wAA///7//v/+v/7//r/+P/6//n//f8AAAEAAAD+////AAD///7////8//r/+f/7////AAAAAP//AAABAAAA//8AAAAAAAABAAEAAAAAAAAA/////wMAAQABAAQAAgAGAAkACAAGAAcACAAHAAgACAAHAAYABgAEAP////8CAAAA//8BAP///v8AAP7//v/9//r/+v/4//j/8//x//P/8P/x//L/8v/0//P/9v/8//r/+v/7//r//v//////AwAFAAYACQAJAAkADAAPAA8ADwAQABIAFQAUABMAEgAPAA4ADgAMAAcABQADAAAAAQD7//n//P/3//T/8//z//T/8v/x/+7/7P/t/+//7f/u//D/8P/1//b/9v/4//r///8BAAIABgAEAAkADgAKAA0ADQALABEAEgAQABAAEgASABAADwALAAoACgAKAAgABwAGAAIAAAABAP//+P/6//r/9P/1//X/9f/2//b/9P/y//P/9f/2//n/+v/6//v/+//9//r//f8BAAEAAQD//wEAAgAFAAcABAAEAAUABQAFAAQAAQABAP///v8BAAAAAAAAAP7//////wEAAQABAAIAAQAAAAEAAQD+/wAAAgAHAAcABQAHAAYACgALAAsADQANAA4ADgALAA4ADQAJAAcABgAHAAIA//8AAPz/+f/6//X/8//z//L/8//0//P/7f/s/+3/7//u/+z/7//0//X/9P/z//r/+v/8/wIAAAADAAcACAAKAA0ADgANAA0AEAATABMAEwATABMAFgASAA4ADwAOAAsABwAHAAAA//8AAPr/+//2//L/8//0//H/7f/u/+z/7f/s/+3/8f/y//P/9P/3//z/+//9/wEAAQADAAYABQAHAAwADQALABEAEwARABMAFQAVABMAEgAPAAsADQALAAUABgAFAAAA///+//z/+v/5//r/9v/z//T/8//v/+//7f/s/+7/7f/u//D/8v/z//T/9f/0//r//P/8//7/AAABAAAAAAADAAYABQAGAAYAAwAEAAQABwAMAAwACwALAAsACwAMAA4ADQALAAwADAAMAAgABgAIAAgACAAIAAgABgAGAAgABgAFAAYABAABAAEAAQD9//n/+f/4//X/8v/y//D/8f/v/+v/7f/t/+z/6//t/+7/7f/t/+7/7v/u//L/8//z//n/+v/8/wAAAgAGAAgADQAPABIAEwAWABoAGQAYABcAGAAaABgAFwAZABkAGAAVABMAEgAOAAoABwAEAAEA/v/5//X/8f/v/+z/5//l/+f/5P/g/+H/4P/h/+j/6P/n/+j/6v/u/+//8v/1//n//f8CAAUACAAKAA0AFQAXABkAGgAdAB4AHgAfAB4AHwAfABsAGgAUABMAEQALAAkABgAEAAEA/f/6//b/8//w/+3/6f/o/+T/4f/h/+H/4P/g/+H/4f/l/+j/6v/w//H/9P/2//v//////wQABgAJAAsADwASABIAGQAZABcAGwAdAB0AIAAdABgAGgAYABMAFAAQAAwADgAHAAUAAQD//wEA+//7//v/+f/2//P/8//1//L/8P/v/+3/7f/u/+//7v/t/+3/8f/0//T/9P/0//n/+//4//j/+f/5//j/+f/6//r/AQAAAP7/AwABAAQACQAGAAgADAAMAAwADAAMAAwACwALAA0ADAAMABAAEgASABMAEwATABIADwANAAsACgAIAAYAAgABAP//9//5//f/8v/x/+//7v/t/+3/7v/r/+j/5//n/+f/5//p/+f/6f/t/+z/8P/z//X/+f/7/wMABwAIAA4AEQAUABYAGAAXABgAGAAXABkAGAAZABkAFQAZABkAEwAUABEADgAKAAUAAgD9//j/8v/x/+v/6P/n/+H/4v/i/+D/4v/i/+D/4f/h/+T/5//p/+z/7f/z//f/+P/9/wIABgALAA8AEgAWABwAHgAfACMAJgAkACUAJQAkACIAHgAeABsAFgATAA4ADAAJAAUAAwD///z/+P/z//D/6f/m/+T/4v/f/9v/2v/b/9r/2//g/9//4v/n/+r/7//w//P/9v/6//z/AAACAAUABgAIAA4AEwAVABgAGQAZABkAGQAcABoAGQAbABsAGAARABIADwAOAA0ABgAHAAUAAQADAAEA/P/7//v/+v/3//P/9P/y//D/8v/x/+7/7P/v//P/9P/z//P/9f/6//r/+f/6//r/+//5//n/+f/6/////v/9////AAACAAQABQAEAAYACgAMAAwADAAJAAoADAALAA0ACwALAAwACgAMAA0ACgALAAwABwAFAAQABwADAP7/AgD8//r/+//1//T/8//y//L/7v/t/+3/7f/u/+//8f/w//D/8P/u/+//8P/x//P/9f/2//v///8CAAYACQANABEAFAAVABgAGgAZABoAGQAYAB4AHgAcAB8AHAAZABcAGAAWABIAEgAMAAkABAD+//z/+P/0/+7/7P/n/+f/4//e/9//4P/h/9//3//j/+H/4v/i/+H/5v/m/+r/7v/v//X/+f/6/wAABgALABEAFAAXABwAGwAfACEAIAAgACAAIAAfAB8AHQAcABwAGQAZABUAEQARAA0ACwAFAAMA///6//n/8v/t/+z/6P/n/+f/5v/n/+j/6P/l/+f/6P/o/+v/7v/w//D/8v/0//b/+f/8/wAAAgAGAAkADQAOAA8AEwAUABcAGgAaABoAGAAZABsAGQAVABIAEwATABAADgAMAAsACwALAAYABAAAAPv/+f/1//H/7f/t/+j/5f/m/+T/5f/l/+f/6P/n/+X/6v/t/+v/8P/t/+7/8v/z//j/+f/8/wAABAAKAAoADwATABIAFwAaABkAGgAZAB0AIQAgAB8AHAAaABsAGgAZABgAFAAUAA4ADAAOAAkABgABAP3/+f/z/+7/7//s/+f/5//j/+D/4//g/+D/4v/h/+T/4f/j/+r/6f/m/+j/6//r//D/8//3//z/AAADAAcADAAQABIAFgAYABkAGwAZABwAHwAfACAAHQAZABwAGAAZABsAFQAWABIADgAMAAkABQABAP7//P/3//P/8P/v/+7/5//n/+j/5//o/+f/5v/l/+f/6f/q/+v/6//t//H/8P/w//f/9//7//7/AgAFAAgACwAPABQAEwATABIAEwATABEAEwATABMAFQAUABQAFAAWABUAEAARAA4ACQAJAAQAAQAAAPv/+//4//P/8//x/+z/7P/t/+z/7f/t/+3/6//r/+r/6v/t/+3/6//r/+7/8f/w//L/9//5//7///8DAAYABgAMAA4ADAANABQAFAATABIAEwAUABUAGwAcABkAGQAaABsAGAATABIAEgAOAAsABwABAAAA/f/5//j/9P/x//L/7v/q/+z/7f/q/+f/5//m/+b/5v/l/+X/5f/n/+b/6v/t//H/9v/0//r//f///wQACAAMAA4ADwATABYAFQAVABgAGgAYABkAGQAZABoAGAAaABoAGAAUABMAEAAJAAcABAABAP///P/3//b/9P/x/+3/7f/u/+v/6P/l/+X/5//l/+b/5//m/+j/5//r/+//8P/z//b/+v/+/wIABQAGAAgACwALAAwAEQAUABMAEgATABQAFgAUABMAFAATABMAEgASABEADQAMAAoABgADAAAA///4//j/+P/z//P/9f/0//P/8//z//P/9P/y//L/8//0//L/8v/z//P/9f/3//n/+f/7////AAABAAYACAAHAAcABgAGAAcACAAGAAYABwAGAAcABwAGAAwADgAMAAkABwAHAAcABgAHAAIA/////wAAAQD9//r/+f/7//r/+f/6//n/+v/6//n/+v/5//n/+v/6//r/+f/4//j/+f/5//n/+v/6//r//v8AAAAAAAD//////v///wAA//8BAAAAAwAGAAUACAAHAAkADQANAA0ADQANAA0ADAANAAgABAADAAEABQAEAAAAAAD//wEAAQD+//7//f/6//n/+v/4//P/8f/y//H/8f/u/+7/8v/y//P/9P/0//X/9P/3//r/+//6//v/////////AAAAAAMABgAIAAsADQANAA8AFAAUABIAFAAVABQAFQAVABEADQANAAsACQAHAAYABwAHAAcABwACAP//AQD7//n/+v/z//H/8f/t/+z/7P/r/+z/7v/u/+v/6//s/+3/8//0//P/8//1//j/+f/5//r//f8AAAAAAwAGAAUACgAMAA0AEgAUABQAFAATABMAEgATABMAEgAQABEAEQAOAA4ADgALAAkABwAHAAUAAQAAAP//+//5//P/8//y/+z/7v/v/+7/7f/v//D/7//u/+7/7//w//H/9P/1//T/9v/3//r/+//9/wAAAQAHAAoACwAMAA0AEQATABEAEQARAA8AEAASAA8ADwARABEADwALAAsACwALAAcABgAFAAEA///8//r/+P/0//H/7v/t/+7/7P/q/+r/6//t/+7/8v/y//H/8f/2//b/9v/8//z//P//////BAAGAAgADAANABAAEQAPABQAFgAVABYAFwAWABEADQAOAAsACQAKAAUABAAFAAAA//////z/+v/4//T/8//y//D/7//s/+n/6f/p/+j/6//t/+7/8v/1//X/9//6//n//P8AAAAA//8CAAQABQAIAAsACwAMAA0AEQATABEAEgATABIAEAAOAAsADAAMAAYABgAIAAAA//8CAAAA+//8//z/+//6//v/+v/6//j/9//1//P/8//1//T/9f/6//r/+v/6//j/+v/+/wAAAQABAAEAAgACAP///v8AAP7//f/+/wAAAAAAAAAA////////AQD//wEAAAAAAAIAAAACAAIAAAD///////8AAAEABAAGAAUABwAHAAcABgAFAAUABQAFAAMAAQAAAAEA///9//7//v/7//v/+f/5//r/+v/3//T/9f/0//T/9P/z//X/9f/2//b/9v/6//v/+////wAAAgAJAAoABwALAA0ADAANAAwADwAUABIAEwASABAAEwATABEAEgARAA4ADAAJAAcAAgD///7/+//6//b/8v/u/+7/7f/s/+v/6P/o/+j/6f/o/+j/7P/v/+//7v/y//b/9f/4//v//v8DAAcACgANABAAFAAUABYAGQAZABgAGAAbABkAFwAYABkAFgATABQAEgANAAwACgAIAAQAAAD+//v/9P/y//H/6//r/+r/5//m/+X/5v/n/+b/5v/r/+v/6//v//L/8//y//j/+v/7//////8DAAcABgAKAA8ADgARABMAEgATABQAEwASABIAEwAUABAADQANAAwADAAIAAgACQAGAAMAAgABAAEA/f/5//n/+P/2//T/9f/y//H/8v/z//T/8//0//T/9//6//n/+f/5//r/+//6//3//f/8////AAABAAEAAgACAAYABgAGAAgABwAHAAYAAwAHAAYABQAIAAUABAAGAAYABgAGAAcABwAFAAUACQAHAAYABgACAAIAAQD9/////v/6//r/+v/4//v/+P/4//b/8f/z//L/8f/y//L/8//0//X/8//z//b/+P/5//n//P//////AgACAAUACAAHAAwADgANAA4ADwASABIAEwAUABMAEwASABEAEwAUAA4ACgANAAsABwAGAAIAAQD9//r/+v/1//X/8//t/+3/7v/s/+n/5v/n/+f/5f/o/+7/7f/t//H/8P/0//P/9P/6//v///8CAAQABwAKAAsADwATABQAFQAXABgAGQAYABgAGAAYABcAFgATABIAEwARAA0ACgAIAAUABAAAAPz/+//6//T/9P/y/+7/7f/s/+z/5f/l/+f/5//p/+n/7P/t/+3/7f/u//P/9v/2//j/+f/8//7/AAAHAAgACgANAAwADgASABQAEQASABQAEQATABMAEQAUABUAEgAPAA0ADAAKAAkABwAFAAMAAQACAP3/+v/7//b/8//y//L/8P/u/+3/6f/q/+z/6v/s/+3/7P/u//H/8//y//L/9P/3//n/+f/+//7//v8GAAYABgAMAA4ADQAPABAAEwASABIAFQAUABQAFQAUABIAFQAVAA8ADQANAAwACQAGAAcAAwABAP7/+v/8//j/8//z//D/7f/t/+3/7P/s/+r/6v/s/+v/7P/t/+3/7//s/+//8//y//b/9//6/wAA/v8BAAQABgALAA0ADgASABUAFAAVABoAGgAZABgAGAAXABQAFAAUABQAEwAOAA4ACgAGAAgAAgABAP7/+f/5//P/8v/0/+7/7P/t/+z/7P/s/+v/7P/t/+z/7P/t/+z/7//y//L/8//0//r/+v/8/wIAAgAGAAYABgALAAwADgAPABAAEwAUABUAFQAUABUAFQATAA4ADQAPAA0ADAAKAAkACgAIAAUAAQAAAP///f/6//r/+v/0//P/8//z//T/9P/1//L/8v/0//L/8v/z//P/9P/0//f//P/6//j/+f/9/wIAAQD//wEABQAGAAUABgAGAAoADwANAA4ADAANAA8ADgAQAA8ADgAMAAwADQALAAwACQAGAAkABgAFAAMAAQACAP7/+//6//n/+f/0//H/8//0//P/8//y/+v/6//u/+3/7f/u/+v/6//w//P/9P/z//T/+v/7//7//////wYABgAHAAwADQANABAAEgATABIAEgAYABoAGQAZABgAGQAWABIAEwASAAwADAAJAAcABQABAP//+//5//T/8//x/+3/7v/q/+j/6f/n/+f/5v/m/+j/5v/n/+f/6//v/+z/8v/z//X/+v/+/wEABAAIAA0ADwAQABIAEwAYABoAGgAdABoAGAAZABoAGgAXABkAFwASABMAEAAMAAYAAgABAP///f/4//L/9P/v/+v/7f/o/+X/5//m/+T/5v/o/+j/5v/m/+n/7v/u//H/8//1//j//f///wIACAAKAAsACwATABUAFQAaABoAGwAbABoAGAAZAB0AGQASABUAFAAOAA4ADAAIAAcAAQD///r/+P/3//P/9P/v/+3/6//s/+n/5v/m/+n/6//q/+z/7P/s/+3/9P/0//L/9f/6//n/+/8BAP//BAAIAAkADAANAA8AEAATABMAEgASABMAEwATABIADQAMAA4ADgAOAA8ACgAIAAcABAADAAEAAAABAPz/+v/5//f/+f/3//T/9P/0//T/8v/z//P/9P/0//T/+P/5//n/+f/4//n/+v/5//j/9//7//7/////////AwAEAAcACAAIAAcABwAJAAgABwAHAAcABwAJAAgABwAIAAQABgAIAAYABQAGAAYABQAGAAYABQABAP//AgABAP///////wAA+v/4//n/+v/5//j/+v/7//n/9v/y//L/9P/z//T/9f/z//j//P/7//v//P/+/wIAAQAAAAMACAAIAAcACQAHAAYACwANAAwADAALAAwADQAMAAoACwANAA0ADAAMAAYABAAHAAMA//8BAAAA+v/4//r/9//y//X/9P/v/+7/7f/s/+3/7v/u/+3/7P/u/+//8v/1//P/+f/8//v/AAACAAUABQAGAAwADQANABIAEwASABMAFAAWABcAFgAZABoAEwARABMAEAAOAAwABgAHAAYAAQD7//r/+P/1//X/7//t/+7/7P/s/+j/6P/p/+j/6f/n/+j/7P/u/+3/8P/0//X/+v/7//7/AgADAAkACwALABAAEgARABEAGAAaABcAGAAZABkAGQAVABMAEgATABEACwAMAAkABgADAP7/+v/5//T/9P/1/+3/8P/v/+v/6v/o/+j/6P/n/+3/7v/s/+z/7//x//P/8//0//n//P/9/wEABQAFAAkACwALABAAEgARABMAEwATABMAEQATABUAEwAVABMADgAMAAsACgAGAAYABAAAAAAA/f/5//j/9v/0//L/8//v/+v/7f/s/+3/7v/s/+7/8f/y//P/9P/0//T/+P/6//n/+f/8/wIAAgADAAcACQAHAAcADAALAAwADgAMAA4ADwAOAAwACwAMAAwADAAIAAcABwAGAAYABQAGAAYAAQABAAEA//8BAPz/+v/6//j/+f/5//r/+f/3//r/+f/6//r/+f/8//3/+//4//n/+//6//v/+v/6//r/+f/9/wEAAAAAAAEAAAADAAYACAAHAAUABgAEAAQACAAGAAYADAANAAsACwAMAAwADAAMAA0ADAAGAAUABwAHAAUAAAD//wAA/v/7//z/+v/3//r/+P/1//X/9P/0//T/8//y/+7/7f/v//P/8//y//X/9P/2//r/+f/5//7/AAD//wUACQAFAAYACgANAA4ADQARABMAEQATABMAEgASABIAEgASAA8ADQAMAAsACQAIAAcA////////+f/7//n/9f/0//L/8v/u/+3/7f/s/+7/7P/t/+//7v/u/+7/7v/y//T/8//3//r//P8BAAIAAwAEAAcADAAPAA4ADwAUABMAFQAUABMAFAATABIAEgATABMAEgAPAA0ACwAHAAcABAAAAP//+//6//r/9v/y//P/8v/v/+3/6//t/+z/6//s/+z/7P/r/+//8v/y//H/9f/7//n//f///wAABgAGAAkADgANAA8ADwAPABMAEgARABQAFAASABIAEQAOAAwADAANAAsABwAHAAUAAQABAAEA/P/5//v/9//z//T/8v/z//L/8f/1//T/8//z//T/8v/x//X/9f/0//P/+P/9//v/+////wAAAQADAAUABwAIAAcACgAOAA8ADwANAA4ADAAMAAwACwAOAAwACwAMAAoACgAHAAcABQAEAAcAAgAAAAAA//////z/+P/7//r/+P/4//n/+P/4//r/+//7//j/9f/1//T/9P/5//v/+//7//v/+v/7//v//P8AAAAAAAABAAIAAgAAAAIABwAHAAYABgAIAAcABAAHAAgABgAGAAUABgAHAAUABgAIAAQABAAHAAUAAwAAAP7/////////AAABAP/////7//j/+v/6//v/+//5//v/+//7//v/+v/6//r/+v/6//r/+//8//7/AgABAAAAAgAAAAEAAAACAAcABgAIAAgABgAIAAgABwAGAAYACAAGAAYABwAGAAUABAAHAAUAAAD/////AAD///7/AQD+//n/+P/6//v/+v/6//v/+//4//f/+v/7//r/+f/4//n/+v/5//n/+v/7/wAAAQD//wEAAgD//wEABwAGAAYABQAGAAYABgALAA0ADAAMAAsADAAMAAsABgAFAAgABwAFAAQABgADAP//AQABAAAAAQD7//j/+v/6//r/+//3//P/9P/1//L/8v/x//P/9v/0//P/8//2//v/+//6//z/+v/6/wAAAgABAAAAAgAHAAUABQAIAAkACwAOAA8ADwANAAwADQANAA0ADAANAAwADAAKAAYABgAGAAUAAwABAAEA//////7/+f/5//r/+P/0//L/8//0//T/9P/0//P/8v/0//X/9P/2//n/+v/5//r/+//9/wEAAQAAAAUABwAFAAgACgAMAAwADAAOAAwADQANAAwADQAMAAsADAAJAAYABQAGAAcAAgD//wAA///8//n/+f/5//v/9v/y//X/9P/0//X/9f/0//T/9f/1//f/+f/3//r/+//7/wEAAgABAAEAAgAIAAcABQAGAAYADAAOAAwADAALAA0ADAALAAwACAAGAAYABQAFAAYABgACAAEAAAD//wEA///7//r/+P/5//r/+f/6//r/+v/5//r/+//5//n/+v/7//z//P/8//7/AAABAAEAAQABAAAA//8AAAIABAAFAAYACAAHAAYABgAHAAcABgAGAAYABgAFAAMAAQABAAEAAAAAAP//AAAAAAAAAAD//wEAAQAAAAAA//8AAAAAAAAAAAAA//8AAAEA//8AAAEAAAD+/wEAAAAAAAEAAAABAP//AAACAAAA//8AAP///v8BAAEAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAA/v8AAAEAAQAGAAcABgAGAAUABQAGAAgABwAFAAQABAABAAAAAAD//wAA///9/wAA///6//v/+f/6//n/+P/6//r/+f/5//r/+v/6//v//P/7//j/+v/+/////////wAABQAHAAUABgAGAAcABgAHAA0ADAAMAA0ADAAMAAsABwAGAAYABgAHAAgABgABAAAA///8//n/+P/4//n/9//z//T/9f/1//T/9P/0//P/8//z//L/9P/4//n/+v/8//z//v//////AAAEAAYABgAEAAgADAANAA4ADAALAAsADAALAAsADQAMAAkABgAFAAUABgAHAAMAAQACAAIAAAD8//r/+v/5//r/+f/1//X/9P/0//T/9//7//r/+v/7//n/+v/7//r//v8AAP//AAABAAAAAgAGAAUACAAIAAcABwAFAAQABgAGAAQABQAHAAcABgADAAAAAAD///7///8AAAAA//8AAP7/+f/4//j/+v/7//v/+v/6//n/+f/6//r/+//+/wEAAAABAAIAAAD+////AQABAAIAAQD///7///8BAAEAAQABAAEAAAAAAAAAAAD+////AAD//wEAAQAAAAAAAAAAAP//AAAAAAAA//8AAAEAAQABAAEAAAAAAAEA//8AAAAA//8AAP//AAD///v/+//6//r/+//4//f/+f/6//v/+//7//v/+v/6//v/+//6//n/+v/5//v//P/+/wEAAQAGAAcABQAGAAUABwALAA0ADAAMAA0ACwAMAA0ADAAMAA0ACgAKAAoACAAGAAcABgABAAEAAgD9//j/+f/6//b/9P/0//X/9v/z//P/9P/z//P/9f/2//T/8//0//T/9v/6//v/+////wIAAgADAAMABAAHAAsADAANAA4ADQAMAAsADAAOAA8ADgAOAAwADQANAAkABwAHAAYABQACAAAAAAD9//r/+//9//r/9P/z//T/9f/1//X/8//z//P/9f/5//r/+P/6//r/+v/7////AQAAAAEAAgAFAAcABQAEAAUABwAMAA0ADAAMAAsADQAJAAYABwAHAAgACAAHAAUAAwACAAIAAAABAAEA/v/9//z//P/7//n/+f/7//r/9f/0//P/9P/4//j/+P/4//r/+P/2//j/+f/5//r//f/+/wAAAAD/////AQAGAAcABQAFAAQABQAFAAUABgAEAAQABgAHAAcABwAHAAcABgAHAAcABQAGAAYABQAGAAMAAAAAAAAA///+//z/+v/4//j/+f/7//z//P/9//z/+v/6//r/+f/6//r/+P/6//r/+P/5//r/+//5//v//v///wEAAAADAAgABwAHAAgABwAFAAUABQAGAAgABwAHAAcABwAGAAYABgAFAAUABwAGAAQABAABAAAAAQAAAP///v/7//n/+f/8//r/+f/5//r/+//7//v/+f/6//r/+f/5//r/+//6//n/+/8AAAAA//8AAAEA//8BAAgABgAFAAUABQAGAAUABwAHAAYABwAGAAcABwAEAAQABgAGAAQAAAAAAAEAAAABAAIAAQD//////f/6//v/+//7//r/+f/6//r/+v/6//r/+v/6//r/+f/3//3///8BAAAA//8CAAAAAgAAAP7/AAD//wIACAAIAAcABgAHAAcACAAIAAYABwAHAAgACgAJAAcABwAHAAYABAAFAAMAAAAAAAAAAQAAAP//AAD///7/+//7//v/+P/5//v/+f/4//j/+P/6//v//P/6//n/+v/4//n/+v/7//v//v////7/AAD//wIAAQACAAgACAAGAAUABgAGAAUABgAFAAYABwAIAAcABgAFAAQABQAGAAUABQAFAAEAAQD//wEAAQAAAP//+//4//j/+v/6//n/+v/5//n/+v/7//v/+f/6//v/+//5//r/+//7/wAAAQABAAAA//8AAAAAAAD+/wQABgAFAAUAAwAFAAUABQAGAAYABgAGAAYABgAHAAgABQAFAAMAAAAAAP//AQABAAAAAQAAAP///f/7//v/+f/6//v/+f/5//n/+P/6//v/+f/4//n//P/6//v/AAAAAP//AAAAAP///////wAAAQABAAEABQAGAAYABwAFAAUABQAGAAYABQAFAAYABgAHAAcABgAEAAEAAQABAAAAAAD//////P/5//v/+//6//v//P/7//n/+v/6//n/+f/5//j/+P/6//n/+v/6//r/AAAAAAEAAwABAP//AgAGAAYABgAGAAUABQAHAAcABgAGAAUABgAHAAYABgAGAAYABAAEAAYAAwD+//3//v/+/////v/8//r/+v/5//r//P/6//v/+v/5//r/+//8//z/+//6//v/+//7//z///8AAAAA//8AAAEAAAAAAAMABwAIAAgACAAHAAUABQAGAAYABQAGAAUABAAFAAUAAwAAAP////8BAAMAAgAAAAAAAAAAAAAA///+//v//v8AAP//AQAAAAAAAQABAAAAAAACAAAA//8AAAAAAAABAAIAAAD/////AAABAAAAAAAAAP////8BAAEAAAAAAAAA/v8AAAAA//8AAAEA//////////8CAAIAAAAAAAIAAwACAAIAAgACAAAAAAAAAAEAAAD+//3//f///wEAAAABAAAAAAAAAP3/AAD9//r/+v/5//r/+v/7//z/+f/7/wEAAgABAP////8AAAAA//8AAAEAAgABAAEABQAIAAkACAAHAAgABwAEAAUABgAEAAYABwAGAAUAAgABAAEA////////AQD9//n/+f/4//j/+f/6//r/+f/4//r//f/8//v/+//6//r/+v/6//3/AAAAAAEAAAACAAQABgAHAAYACAAFAAUABgAGAAYABgAHAAYABgAHAAcABwAHAAgABwABAP/////+//7/+f/7//v/+f/5//f/9//4//f/+P/7//r/+v/7//r/+v/6//v/+//6////AQADAAEAAAAGAAgABwAGAAcACAAIAAcABwAFAAQABAAFAAUABAAGAAYABgACAP/////+/wAAAAD+//r/+f/7//r/+v/5//n/+v/6//r/+P/7//v/+v/6//v/+//+/wAAAQACAAAAAQAAAAEABQAGAAUABQAHAAgABwAHAAcABQAHAAYABQAHAAkABwAEAAEA//8AAAAAAQABAP//AAABAAAAAQD//wAAAAAAAAAAAAD9//v/AAABAAAAAQABAAIAAgABAAAA/v8AAAAA/v8AAAEAAQAAAAAA///+//7/AAD//wAAAQD//wAA//8AAP///v////////8AAP////8AAP//AAAAAAEAAAACAAYABgAFAAYABQAGAAcABgAHAAYABQAFAAUACAADAP//AQABAAEA///+/wAAAAD9//v/+v/4//j/+P/4//n/+f/5//v/+//6//r/+//5//j/+f/7/wEAAgACAAEAAAD//wMABgAGAAcABwAHAAYABgAFAAYABwAHAAcABwAGAAcABgAFAAUAAQAAAP///v8AAP3/+v/6//r/+f/6//n/+f/5//n/+//5//n/+v/5//r/+v/6//n//v8CAAEAAQABAAAAAwAHAAYABQAGAAYABQAEAAYABwAFAAUABwAHAAYABAAFAAQAAQD+//7//v8AAP/////9//v/+//6//r/+v/5//v/+f/4//n/9//4//n/+v8BAAEA/////wAA///+////AQABAAEAAgABAAAAAAAAAAEAAAD//wAAAAAAAAAA//8AAP//AAABAAAA////////AQAAAP///////wAAAAABAAEAAAAAAAEAAQAAAP//AAACAAIAAwACAAAAAAABAAEAAAABAAEAAAAAAAMAAwACAP7/+f/5//r/+v/6//r/+v/5//n/+f/5//j/+f/6//r/+//6//z//////wAAAQABAAAAAgAGAAYABgAGAAUABgAHAAcABwAIAAgABwAGAAYABQAGAAcABgADAAAAAAAAAP//AAAAAAEA/v/5//r/+//6//r/+f/5//n/+P/5//r/+v/6//n/+v////////8AAP///v/+//////8BAAUABQAEAAYABwAGAAUABAAGAAYABgAHAAcABgADAP//AQABAAEAAgABAAEAAQD///v/+f/5//r/+//8//r/+f/6//r/+//7//n/+f/4//r///8AAP///v/+////AAABAAAAAAADAAcABgAFAAYABgAFAAYABgAGAAcABwAHAAYABQABAP////8AAAEAAQAAAAAAAgACAAIAAAAAAAEAAAAAAAAAAAABAAAA//8BAP/////+//7/AAAAAAAAAAD/////AAAAAAAA///+//7//v8AAAAAAAAAAAAAAAAAAP//AAAAAP///////wEAAgABAAEAAgACAP///f///wEAAAAAAAEAAQAAAAAAAQAAAAAAAAAAAAIAAQAAAAEAAQAAAAEAAQD//wAAAAAAAAAAAAD//wAAAQAAAP///f///wAA//8AAP////8AAAAA/v/+//7///////7///8AAAAA///+//////8AAAEAAQABAAEA//8AAAEAAAABAAAAAQABAAEAAAAAAP///////wAAAQAAAAAA//8BAAEAAQABAAAAAQAAAAAA//8AAAAAAAAAAP////8AAAAA////////AAAAAP//AQACAAEAAQAAAAAAAgACAP//AAAAAP7///8AAAAA/////wAA///+//////8AAAAA//8AAAEAAAAAAP//AAAAAAAAAQD//wAAAAAAAAAAAAD/////AAAAAAEAAAD//wAAAAD///////8AAAAAAAAAAAAAAAAAAP////8BAAEAAQAAAP////8AAAAA//////////8AAAAAAAAAAAAAAQAAAAAAAAAAAAEAAAABAAEAAAAAAAAAAAAAAAAA//8AAAAAAAD/////AQAAAAIAAgD//wAA//////////8AAAAAAQABAAAA//8BAAEAAAAAAAAAAQAAAAAAAAD//wAAAAD+/wAAAgAAAP////8AAAAAAAAAAAAAAAAAAAAA/////wAAAQABAAEAAQAAAP//AQACAAEAAAD///3//////wAAAQD///////8AAAAAAAAAAP////8AAAAA//8AAAAAAAAAAAAAAAD/////AAD+////AQD+//////8AAP///////wAAAQABAAEA//8AAAEA/////wAA//8AAAAAAAD/////AAABAAEAAAD///v/+P/4//j/+f/5//v/+v/8/wAA/////wEAAQD//wAAAAAAAAEAAAACAAUABQAGAAcABwAHAAYABQAGAAgABwAHAAYABwAGAAcABAAAAAAA//8AAAAAAAABAAEA/v/7//z/+v/6//n/+f/7//z/+v/6//n/+P/5//r/+v/+/wEAAAD/////////////////////AwAFAAYABwAIAAcABQAGAAYABwAGAAIA///+////AAD//wAAAAABAAAAAAABAAAA//8AAP7/+v/7//v/+f/5//r//P8BAAEAAQABAAAAAAAAAP///v///wAA///+//7/AQABAAMABwAFAAYABQAGAAQAAAD//wAAAQD/////AAABAAEAAQACAAIAAgAAAPn/+f/6//z/+//8//r/+f/6//r//f8AAAAAAAAAAAAA//8AAAAAAAAAAAAA/////wAAAAAFAAcABgAGAAUABgAEAAEAAAAAAAAA//8AAAEAAAAAAAAAAAABAAEAAQD/////AAAAAAAAAQABAAAAAQACAAEAAAAAAAAA//8AAAAAAAABAAAAAAABAAEAAQAAAAAAAAAAAAAAAAABAP///v8AAAAAAAD//////////wAAAAAAAP//////////AAAAAAAAAAD/////AAD///7///8BAAEA/////wAAAgABAAAA///+////AQABAAAAAQABAAAAAgAAAP//AAD//wAAAAAAAAEAAQD9//r/+v/6//r/+v/6//j//P///wAAAAAAAAAAAAAAAAAAAQAAAAAAAgACAAAABAAGAAUABQAGAAcABwAHAAgABwAFAAYAAwAAAAIAAgACAAEAAgABAAEAAQABAAEA/v/7//3//P/8//z//P/7//v/+//6//r/+v/5//n//f///wAAAQD/////AAABAAIAAQABAAMABQAEAAQABAAFAAYABQAEAAUABQAFAAYABgAGAAYAAgD+//7//v/+//3//v8AAP////8AAAAA/v/8//r/+v/5//n/+f/4//j/+f/6//r/+f/5//z/AAAAAAEAAgABAAEAAAAAAAAA/////wEAAQAAAAEAAAABAAEAAQAAAAAAAAD//wAAAQAAAAEAAAD+//7//v/+//7/AAAAAAAAAAAAAAIAAgAAAP/////+////AAAAAAEA////////AAABAP//AAAAAP//AAAAAP//AAAAAP///v/+//7///8AAAAA/////wAAAgABAAEAAQD/////AAAAAAEAAAAAAAAAAAABAAAA/////wAAAQABAAAA////////AAAAAAEAAAAAAP//////////AAAAAAEAAQABAAIAAwACAAEAAAAAAP/////+//7//f/+/////f/9////AwAEAAUABgAFAAUABQAFAAUABAAEAAIA///+//7/////////AAAAAAEAAQABAAEAAQD+//3//P/8//v/+v/6//r/+v/7//v//P/8//3/AQABAAEAAAD//wAAAAAAAP///v/+////AAAAAP//AAAAAAAAAQAAAAAAAAABAAIAAgACAAIAAQAAAP///v8AAAAAAAABAAEAAQABAAIAAQAAAAAA//8AAAEAAgACAAEA///+//7///8AAAAA/////////////wAA/////wAAAAD//wAAAAABAAEAAQABAAEAAgACAAIAAAD//wAAAAABAAIAAgACAAIAAgABAAAA//8AAAAAAAABAAEAAAAAAAAAAAD///////8AAP////8AAP///v/+//////8AAAEAAAABAAEAAAAAAAAA/v/+//////8AAAAAAAAAAAAAAgADAAIAAAAAAAAAAAD//wEAAAAAAP////8AAAAAAQACAAIAAQAAAAAA///9//7///////////8AAAEAAQAAAP/////+////////////AAD+//v/+v/6//3//v///wAAAAABAAEAAgAAAP///v/+/wAAAQABAAEA/////wAA///+//7///8BAAQAAwADAAQAAwABAAEAAQD/////AQAAAP///v///wAA//////7//v///wEAAQABAAEAAAD//////v/+/////////wAAAAAAAAAAAAABAAIAAQABAAEAAgACAAIAAAD///////8AAAAA/////wAAAAAAAAIAAQABAAIAAgACAAMAAgABAAEAAAAAAAAA//8AAAAA//8AAAAA//8AAAAAAAAAAAAA/v/9//7//v///////v///wAAAAD//////v/+/wEABAAGAAcABgAGAAYABQAFAAYABQAGAAgACAAJAAYAAwACAAEAAQAAAAAAAAAAAAAAAQABAP3/+//6//r/+v/5//n/+f/7//v//P/7//j/+P/4//n/+v/9//////8AAAAAAAABAAAA//8AAAAAAAAEAAYABwAGAAUABgAGAAYABgAGAAYABgAFAAMAAgABAAAA////////////////AAABAAAA//8BAAAAAAD///////////////////7//v/9//7///8AAP//AAD///7/AQABAP////8AAAEAAQABAAEAAgABAAIAAQAAAAEAAQABAAAAAQABAAEAAQAAAAAAAQAAAP////8AAAEAAQAAAP///////////////wAAAAABAAEAAAAAAAAAAAD+///////+/wEAAQAAAAEAAwACAAEAAgABAAAAAQAAAP7//v//////AAAAAP7//f/+//3//f///wAA///+////AQABAAAA//8BAAUABgAGAAcABgAFAAUAAwABAAIAAQABAAEAAgACAAEA/////wAAAAD///v/+//9//z/+v/5//v/+v/6//r/+f/6//r/+P/4//3////+//7//////wEAAgABAAQABAAFAAQABgAGAAUABAAEAAQABAAFAAUABgAHAAYABgAGAAMAAQABAP//AAAAAP///P/7//z/+//7//n/+f/7//v/+v/6//z/+//7//n/+P/6//r/+f/7//7///8BAAEAAAABAAQABgAGAAcACAAJAAgACAAJAAgACAAHAAYABgAHAAUABQAEAAQAAgACAAIAAAAAAAAA///+//z/+v/6//r/+//5//f/9//4//n/+f/5//n/+f/5//n//f////7////+////AQACAAIAAQAAAAAAAgAFAAUABgAGAAcABgAHAAYABAADAAIAAgACAAIAAgABAAAA///////////+//7/AAAAAP////8AAAAAAQAAAAAAAQAAAAAAAgACAAEAAAAAAP//AAABAAIAAgABAAEAAwAEAAIAAQD/////AAAAAP////////7//f/+/////////wAAAQABAAIAAQABAAUABgAFAAUABAAEAAQABQACAAEAAgABAAEAAAD//wAAAQAAAP//AAABAAAA///9//v/+v/6//r/+f/5//r/+v/5//n/+v/6//r/+v/6//3/AAD////////+//7/AAAAAAAAAQAEAAYABgAGAAYABwAJAAcABgAIAAgACAAIAAkACAAIAAUAAAABAAEAAAAAAAAAAAAAAAEA/P/6//v/+//7//v/+v/5//n/+//7//r/+v/6//n/+f/6//7/AAAAAAEAAAABAAEAAgACAAIABAAEAAYABgAHAAgACAAHAAUABQAFAAUABAADAAQAAwAAAP//AAABAAAAAAD/////AAAAAP///P/6//n/+P/5//n/+f/5//r/+v/6//r/+//+/////////wAA/////wAA//8BAAEA//8AAAAAAgAEAAQABwAIAAgACAAGAAUABQAEAAAAAAABAAAAAQAAAP///////wAA//8AAAIAAAAAAAEAAAD/////////////AAAAAAAAAAAAAAAA/v/+////AAABAAAAAAABAAAAAAAAAP////8BAAAAAAAAAAAAAAABAAMAAQD//wAAAAAAAAAAAQABAAEAAQAAAAAA//8AAAAA/v//////AAAAAAAAAQABAAAAAQABAAAAAAAAAP////8AAAAAAQAAAAAAAAD+/wEAAgABAAEAAQD//wAAAAD//wAAAAAAAAEAAQAAAAAAAAD//wAAAQAAAAAAAAD//wAAAAD//wAAAQAEAAYAAwABAAAAAAAAAP/////+////AAD//wAAAAD/////AAAAAP//AAAAAAAA/v/7//r/+v/7//n/+P/6//v//v8AAP//AAAAAAEAAwACAAAAAAAAAAIAAgAAAAEAAQAEAAYABQAGAAYABgAGAAYABgAHAAcABwAGAAMAAAABAAAA//8AAAAA//////////////7/+//5//j/+f/6//n/+f/6//v/+v/5//n/+f/6//v/+//7//7/AAAAAAAAAQACAAEAAQABAAEABAAIAAgABwAHAAYABgAGAAYABwAFAAUABQAGAAUABgAHAAUABQABAP//AQD//wAAAAD+/wAA///7//n/+f/6//r/+v/6//v/+v/6//r/+v/6//r/+f/6//r/+//8/wEAAgACAAEA//8AAAAAAAABAAUABwAHAAcABgAHAAYABgAFAAUABQAGAAYABgAGAAYABQACAAEAAAAAAAEA//8AAAEAAAABAP7/+v/7//v/+//5//j/+P/5//r/+v/6//r/+//7//v///8AAAAA//8AAAEAAQAAAP////8BAAQABgAGAAYABgAGAAYABQAGAAYABgAGAAcABQAFAAUAAQAAAAAA//8AAAAAAAAAAAAAAAAAAPv/+f/5//n/+v/7//r/+f/5//n/+f/7//r/+f/6//r//v8BAAAA///+//////8AAAAAAAABAAIABAAFAAYABwAGAAYABwAGAAYABwAGAAUABgAGAAcABwADAAAAAAD//wEAAQAAAP///v///wAA///8//r/+v/5//n/+v/6//n/+v/5//n/+//7//r/+v/5//3///8AAAEAAQABAAEAAQACAAAAAAABAAIABQAGAAYABgAGAAgABgAGAAYABgAGAAcABgAGAAYAAwABAP////////////8AAAIAAgABAP//AAD9//v/+v/4//j/+f/6//r/+v/6//z/+v/7/////////wAAAAAAAAIAAAAAAAAA/////////////wAA//8EAAcABgAHAAYABgAHAAMAAQABAAEAAQABAP//AAABAAAAAQACAAEAAAAAAAAAAAD/////AAAAAAAA///+//7//v///wAAAAAAAAAAAAD////////+//7//v8AAAAAAAABAAIAAwADAAIAAQD//////////wAA///////////+/wAAAAACAAUABgAHAAUABAAEAAEAAQAAAP7///8AAAAAAAD//wAAAAAAAAAAAAAAAAAAAQD+//r/+//5//j/+f/5//j/+f/6//j/+f/6//v/+//6//7/AAD//wAAAAD//wAA///+////AgAGAAcACAAIAAkACQAIAAcABgAGAAcABwAFAAYABgAFAAUAAQAAAAAA/////wAAAQACAP7/+v/6//v/+v/6//n/+P/5//r/+//8//z/+//7//v/+//8////AAD//wAAAQABAAEAAAADAAYABwAGAAUABQAFAAYABgAEAAUABAADAAIAAwAFAAYABQABAAEAAgABAAEAAAD+/////f/6//n/+v/7//r/+//8//z//P/6//n/+f/5//r/+f/6//v//v8AAP//AAAAAAAAAQABAAEAAwAGAAUABAAGAAUABQAGAAUABwAHAAcABwAHAAcABgAEAAEAAQABAAAAAQAAAAAA///9//7//f/+//////8BAAAA/////////////wAAAAAAAAAAAAABAAIAAAAAAAAA/v/+/////////////////////v////////8AAAAA//////////8AAP///v8CAAUABAAFAAYABgAGAAYABQAFAAMAAAAAAAAAAAAAAP7//P/+/wAA//8AAAAAAQABAAAA/v/7//z/+//6//r/+v/7//r//P/9//7//v/9//v//f8AAAEAAAAAAP////8AAP//AAAAAAEABQAEAAQABQAGAAcABwAGAAYABgAEAAMABQAFAAUABAABAAEAAAAAAAAAAAABAP/////7//f/+f/6//n/+f/5//r/+v/4//j/+P/4//n/+v/5//r//v/+//7/AAAAAAEAAAAAAAMABgAFAAUABAAEAAQABAAEAAcACAAHAAYABgAFAAUABwAFAAMAAgABAAAAAAABAAAA/v/7//v/+v/7//3//P/6//n/+v/5//r/+v/5//n/+f/6//r//P///wAAAAD///////8AAAAAAQAEAAcABgAGAAcABwAHAAYABwAIAAYABgAGAAYABQAGAAMA//8AAAAAAAAAAAAAAQD//////////////f/+//7////+//n/+v/7//v//v8AAAEAAAAAAAEAAAAAAP//////////AAAAAAEAAQABAAIAAAAAAP//AAAAAAAAAAAAAAAAAAABAAEAAAACAAIAAQABAAEAAgABAAAAAAAAAAAAAAAAAAAAAAABAAEAAAABAAEAAQABAAAA//8AAAEAAAD///7//v8AAAAAAAD/////AAAAAAAAAgABAAEAAQABAAEAAAAAAP////////////8AAAAAAAACAAIAAQAAAAAAAAD//wAAAQABAAAAAQABAAEA///+//7///8AAAIAAQAAAAAAAAAAAAAA/////////P/4//j/+f/7//3//////wAAAAAAAAAAAQABAAEAAAAAAP////8AAAEAAQABAAIAAwACAAUABwAHAAcABgAFAAQABAADAAAAAAAAAAAAAQABAAIAAQAAAAEAAQABAAAA/////wAAAQAAAAAA/f/6//v/+//6//r//P///wAA/////wAAAAAAAAAAAAAAAP///////////////wAAAQAAAP////8AAAAAAQABAAIAAgAAAAAAAQABAAAA////////AAABAAEAAQAAAAAAAgAAAP///////wAA/////wAAAAD//wAAAAD///////////7/AAAAAAAA///+//7///8AAAIAAAD//wAAAQAAAP//////////AAAAAAAAAAABAAIAAQAAAAEAAQD/////AAAAAAAA///+//////8BAAIAAQAAAAEAAQAAAAEAAAD8//v/+//7//v//P/9/wAAAAAAAAEAAQD//////////wAAAAAAAAAAAAAAAAAAAAD//wAABQAHAAcABwAGAAUABgAFAAYABgABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAA///7//r/+v/5//r/+v/6//r/+f/7/////////wAAAAAAAAAAAAABAAAAAAAAAAEAAQD/////AAABAAAAAAAAAAAA//8AAAEAAQAAAAEAAQD/////AAABAAEAAQABAAEAAAAAAAAA//8AAAAAAAD///7//v//////AQACAAAA//8AAAEAAQAAAAAAAAD/////AAAAAP//AAAAAP7///////////8AAAEAAQABAAEAAQABAAAAAQAAAAEAAQAAAAAAAQABAAEAAQAAAAEA/////wAAAAAAAAAA/////wEAAAAAAAAA/////wEAAAAAAAEAAAD//////v/+///////+/////////wAAAQAAAAAAAAAAAP////8AAAAAAAAAAAAAAQAAAAIABQAGAAYABwAGAAYABwAEAAIAAgAAAAAAAQAAAAAAAAAAAAEAAQAAAAAAAQAAAP///v////3/+v/5//j/+P/4//n/+f/5//n//P8AAP////////////8BAAEAAQACAAEAAAAAAAEAAQABAP//BAAIAAgACAAIAAcABwAHAAYABQABAAAAAAD/////AAABAAEA/////wAAAAD///////8AAAAAAAAAAPz/+v/5//n/+f/5//n/+f/8/wEAAQADAAIAAAABAAAAAQACAAEAAAAAAAAAAAAAAAAAAAAAAAAAAwAGAAYABwAHAAcABgAGAAEA/f/+//7///8AAP////8AAAAAAAAAAAAA//8AAP////8AAAAA/v/6//n/+P/4//n/+f/6//v/AAACAAEAAQD//wAAAQD+//3///8AAAAAAQABAP//AAAAAP//AAACAAYABwAGAAYABwAHAAYABAAAAP7//////wAAAAABAAEAAAAAAAAAAAD//wAAAQACAAMAAgABAAAA/v/8//z/+v/6//n/+//+////AQABAAEAAAABAAIAAQACAAEAAAAAAAAA//////7//v/+/////////wAAAAAAAAAAAAAAAP///v/9////AAD//wAAAAD//wAAAQABAAEAAAD//wAAAAABAAEAAAABAAAAAAAAAAAAAQAAAAAAAAD//wAAAAD////////+//7////+//7/AAAAAAEAAQAAAAAAAAAAAAAAAQD///7/AAD+//////8AAAAA//////////8BAAEAAAAAAAAAAAAAAAAAAAAAAAEAAQAAAAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAD/////AAAAAAEAAAAAAAAA/////wAA////////AAAAAP7//v/+//3///8AAP//AAAAAAAAAAAAAAEAAQAAAP7///8AAAAAAAAAAAAA//8BAAEA//8AAAEAAQABAAAA///+//3/+v/7//z/+//7//v/+//9/wAA/////wAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQADAAYABgAGAAYABQAFAAUABAAAAAEAAgD/////AAABAAAAAAD/////AAAAAP///////wAA///8//v/+//7//v//P/6//z//v/8//7/////////////////AAABAAAAAAAAAAAAAAD///7//v///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAEAAQABAAIAAgABAAEAAwACAAAAAAABAAEAAAAAAAAA//8AAAAAAAAAAAAA//8AAAEAAAABAAAA/////wAAAAABAAAAAAABAAEAAQACAAAAAAABAP//AAD///7///////3//v////7//v/+//////8BAAAA/v////////////7//v/+//////8AAAAA/////wAAAAD//wAAAAAAAAAAAAABAAEAAAAAAAEAAQACAAIAAQABAAEAAQAAAAAAAAD/////AAAAAAAAAAABAAAAAAAAAAEAAAD//wAA//////////////////8AAAAA//8AAAAAAAAAAP//AAD/////AAABAAEAAQABAAAAAQACAAEAAQABAAAAAAAAAAAAAAABAAAAAAABAAAAAQACAAEAAgABAAAAAQD///7//v///////v/+//7//v/+////AAAAAAAAAQAAAP//AAABAAAAAAD///7//v///////v8AAAAA/v8AAP////8AAAIAAQABAAEAAAAAAAAAAAD///////////7///8AAAAAAQABAAEAAQABAAIAAwACAAIAAgAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAA/////wAA////////////////AAAAAAAAAAAAAAAA//8AAAAA//8AAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAAAAAAAAAD///////8AAAAA////////////////AAD/////AAAAAAAA////////AAAAAAAAAAAAAAAAAAABAAAAAAAAAP////8AAAAAAAAAAAEAAQAAAAEAAQAAAAEAAQAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAA//////////////////////////////////////////////////8AAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAA//////////////////////////////////////////////////8AAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////AAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAD//////////////////////////////////////////////////wAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='
let alertContext,alertBuffer,stopAlert,alertSequence=0,blockedAlert
function unlockAlert(){
 if(!alertContext&&window.AudioContext)try{alertContext=new AudioContext()}catch{}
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
let preferBuffer=false
try{preferBuffer=localStorage.getItem('vx.playBuffer')==='true'}catch{}
async function playAlert(volume,file,finished){
 const level=Math.max(0,Math.min(1,Number(volume??0.45)))
 const seq=++alertSequence
 blockedAlert=null
 stopAlert?.();stopAlert=null
 if(!level)return
 const custom=typeof file==='string'&&/^[a-zA-Z0-9_-]{1,60}\.(?:wav|mp3)$/i.test(file)
 const routes=preferBuffer?['Web Audio','WAV']:['WAV','Web Audio']
 if(custom)routes.unshift('Custom')
 for(const mode of routes){
  if(seq!==alertSequence)return
  try{
   if(mode==='Web Audio'){
    if(!alertContext||alertContext.state==='closed'){
     alertContext=new AudioContext()
     alertBuffer=null
    }
    const ctx=alertContext
    if(ctx.state==='suspended')await Promise.race([ctx.resume(),new Promise(done=>setTimeout(done,300))])
    if(seq!==alertSequence)return
    if(ctx.state!=='running'){blockedAlert={volume:level,file,until:Date.now()+4000};continue}
    if(!alertBuffer){
     // The bundled recording is mono PCM16 WAV with a 44-byte header.
     const bytes=Uint8Array.from(atob(bundledAlert.split(',')[1]),c=>c.charCodeAt(0))
     const wav=new DataView(bytes.buffer)
     const buffer=ctx.createBuffer(1,wav.getUint32(40,true)/2,wav.getUint32(24,true))
     const samples=buffer.getChannelData(0)
     for(let i=0;i<samples.length;i++)samples[i]=wav.getInt16(44+2*i,true)/32768
     alertBuffer=buffer
    }
    const src=ctx.createBufferSource(),gain=ctx.createGain()
    src.buffer=alertBuffer;gain.gain.value=level
    src.connect(gain);gain.connect(ctx.destination)
    const release=()=>{
     src.onended=null;src.disconnect();gain.disconnect()
     if(seq===alertSequence)stopAlert=null
    }
    src.onended=()=>{release();if(seq===alertSequence)finished?.(mode)}
    stopAlert=()=>{try{src.stop()}catch{}release()}
    src.start()
   }else{
    const clip=new Audio()
    clip.volume=level
    const release=()=>{
     clip.onended=null;clip.onerror=null
     if(seq===alertSequence)stopAlert=null
    }
    clip.onended=()=>{release();if(seq===alertSequence)finished?.(mode)}
    clip.onerror=release
    stopAlert=()=>{release();clip.pause()}
    clip.src=mode==='Custom'?file:bundledAlert
    let timer
    try{
     await Promise.race([clip.play(),new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Playback timeout')),2000)})])
    }finally{clearTimeout(timer)}
   }
   if(seq===alertSequence){blockedAlert=null;return mode}
  }catch(e){
   if(seq!==alertSequence)return
   stopAlert?.();stopAlert=null
   if(e.name==='NotAllowedError')blockedAlert={volume:level,file,until:Date.now()+4000}
  }
 }
}

/*
Weapon identifiers adapted from ViceHook menu/weaponlist.h via VI:MP Trainer.
Vehicle identifiers adapted from ViceHook menu/spawnlist.h f08ca1f via VI:MP Trainer, regrouped by model name.

MIT License

Copyright (c) 2026 Ethan Aldrich

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


Weather identifiers adapted from Kerosene via vimp-timeweather 1.0.0.

MIT License

Copyright (c) 2026 ACDevkit and the Kerosene contributors (https://github.com/ACDevkit/Kerosene, https://kerosene.gg)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

async function reviewServerFiles(repair,tag,node){
 const request=data=>node?{op:'fleetServerBuild',id:node.id,request:data}:data
 const title=tr('Verify server files')+(node?' · '+node.name:'')
 modal(title,'<p>'+esc(tr('Checking…'))+'</p>','',()=>null)
 const wait=$('#modal footer .primary')
 wait.hidden=true
 try{
  const plan=await api(request({op:'serverVerify',repair,tag}))
  if(!wait.isConnected||!$('dialog').open)return
  const files=plan.changes,locked=plan.protected
  const labels={local:'Local changes',removed:'Removed locally',update:'Update',missing:'Missing'}
  const conflict=f=>['local','removed'].includes(f.status)
  const changes=files.map((f,i)=>'<label><code>'+esc(f.file)+'</code><span>'+esc(tr(labels[f.status]))+'</span>'+(conflict(f)?'<select name="file'+i+'"><option value="">'+esc(tr('Keep'))+'</option><option value="replace">'+esc(tr('Replace'))+'</option></select>':'')+'</label>').join('')
  const info='<p>'+esc(plan.tag)+' · '+plan.same+' '+esc(tr('Verified'))+' · '+files.length+' '+esc(tr('Changes'))+'</p>'
  const protectedList='<details class="desc"><summary>'+esc(tr('Protected'))+' · '+locked.length+'</summary>'+locked.map(x=>'<code>'+esc(x)+'</code>').join('<br>')+'</details>'
  const warning=files.length&&plan.cycle?'<p class="bad">'+esc(tr('All players will disconnect.'))+'</p>':''
  modal(title,info+warning+'<div class="fileReview">'+changes+protectedList+'</div>',tr(repair?'Repair server files':'Update now'),f=>{
   const replace=files.filter((row,i)=>conflict(row)&&f['file'+i]==='replace').map(row=>row.file)
   if(!repair&&files.some(row=>conflict(row)&&/^(cs\/|vimp-server\.exe$)|\.(dll|exe)$/i.test(row.file)&&!replace.includes(row.file)))throw Error(tr('Core files must match. Cancel to keep your build.'))
   return request({op:'serverUpdate',tag:plan.tag,cycle:plan.cycle,review:plan.review,repair,replace})
  })
  const go=$('#modal footer .primary')
  $('#modal [data-op=cancel]').textContent=tr('Close')
  if(!files.length)go.remove()
  else{
   const choices=[...$('#modal').querySelectorAll('select')]
   const refresh=()=>go.disabled=files.every(conflict)&&!choices.some(el=>el.value==='replace')
   for(const el of choices)el.onchange=refresh
   refresh()
  }
 }catch(e){if(wait.isConnected)$('#problem').textContent=systemMessage(e.message)}
}
