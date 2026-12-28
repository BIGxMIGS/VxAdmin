// Loaded only by the native launcher in the web view. Both UIs come from the shared archive.
(()=>{
 const manager=typeof fleetRefresh==='function'
 const original=api
 const send=(action,id='',opts={})=>original({op:'linuxFleet',action,id,...opts})
 let info
 const status=r=>r.error||r.pending&&'Staged · v'+r.pending||r.newer&&'Update available'||r.latest&&'Up to date'||'Check for updates'
 const policy=r=>({channel:r.channel||'stable',auto:r.mode!=='off',timing:r.mode==='now'?'now':'restart'})
 const save=(id,a)=>send('policy',id,{mode:a.auto?a.timing:'off',channel:a.channel})
 const build=r=>({kind:r.newer?'update':r.latest?'current':'unknown',label:status(r),version:r.version,latest:r.newer?r.latest:''})
 const row=r=>({...r,native:true,port:r.ports.join(', '),phase:r.failed?'Offline':r.online?'Online':r.running?'Starting':'Stopped',policy:policy(r),build:build(r),error:''})
 const overview=async()=>{
  const data=await original({op:'linuxInfo'})
  info=data
  return data
 }
 async function after(action,id,request){
  const result=action==='policy'?await save(id,request):await send(action,id)
  await new Promise(r=>setTimeout(r,550))
  await overview()
  return result
 }
 function desktop(f){return {...f.panel,label:status(f.panel),manager:f.multi}}
 api=async r=>{
  if(r.op==='state'){
   if(manager){
    const f=await overview()
    if(!f.multi){location.replace('/panel/');return}
    return {rights:['owner'],who:'owner',phase:'Local',live:true,dockerOnly:true,fleet:true,nativeHost:'Linux',instance:'manager',locale:f.locale,myLanguage:f.myLanguage,sessionExpires:f.sessionExpires,desktop:desktop(f)}
   }
   const s=await original(r)
   if(!s.linuxFleet)info=null
   if(s.linuxFleet){
    info=s.linuxFleet
    s.desktop=desktop(info)
    const n=info.nodes[0]
    if(s.maintenance&&n){
     Object.assign(s.maintenance,{nativeWindows:true,serverPolicy:policy(n),serverTag:n.newer?n.latest:'',serverNote:status(n)})
     s.versions.server=build(n)
    }
   }
   return s
  }
  if(r.op==='logout')info=null
  if(!info)return original(r)
  const id=info.nodes[0].id
  switch(r.op){
   case 'fleetList':{
    const f=await overview()
    state.desktop=desktop(f)
    return {standalone:false,items:f.nodes.map(row),controller:f.panel.version,result:f.message||'Open Server panel to manage a game.'}
   }
   case 'fleetCreate':return send('add','',{name:r.name,port:0,channel:r.channel,public:r.access==='public'})
   case 'fleetPower':return send(r.verb,r.id)
   case 'fleetServerBuild':{
    const q=r.request
    await after(q.op==='serverPolicy'?'policy':q.op==='versions'?'check':'apply',r.id,q)
    toast(info.message)
    return row(info.nodes.find(n=>n.id===r.id))
   }
   case 'deskManager':await after('enable','');location.replace('/manager/');return true
   case 'deskCheck':await after('check','panel');return desktop(info)
   case 'deskUpdate':return send('apply','panel')
   case 'serverPolicy':return save(id,r)
   case 'versions':return send('check',id)
  }
  return original(r)
 }
 function panelTiming(){
  const r=info.panel
  return '<select aria-label="VxAdmin automatic updates" id="panelTiming">'+[['off','Manual updates'],['restart','On next panel restart'],['now','Update instantly']].map(([k,v])=>'<option value="'+k+'" '+(r.mode===k?'selected':'')+'>'+esc(tr(v))+'</option>').join('')+'</select>'
 }
 document.addEventListener('change',e=>{
  if(e.target.id!=='panelTiming')return
  const mode=e.target.value
  if(mode==='now'&&!confirm('Updates can restart every running server. Continue?')){e.target.value=info.panel.mode;return}
  send('policy','panel',{mode}).then(toast).catch(e=>toast(e.message))
 },true)
 if(manager){
  const oldCard=serverCard,oldClick=fleetClick,oldBuild=paintBuild
  paintBuild=()=>{
   oldBuild()
   const box=$('#fleetBuild')
   if(page==='Settings'&&box&&!$('#panelTiming'))box.insertAdjacentHTML('beforeend',panelTiming())
  }
  serverCard=n=>{
   const wrap=document.createElement('div')
   wrap.innerHTML=oldCard(n)
   const staff=wrap.querySelector('[data-op=fleetStaff]')
   if(staff)(staff.closest('.item')||staff.parentElement).remove()
   const bar=wrap.querySelector('.vsFolders')
   if(bar)bar.innerHTML=button('fleetPath','Server folder','',n.id)+button('fleetGameBuild','VI:MP Server Config','',n.id)
   if(n.public&&bar)bar.insertAdjacentHTML('beforeend',button('fleetFirewall','Check firewall','',n.id))
   const del=wrap.querySelector('[data-op=fleetDelete]')
   if(del){
    if(n.id===info.nodes[0].id||n.running||n.busy||n.retry)del.remove()
    else del.textContent=tr('Remove')
   }
   const version=wrap.querySelector('.nodeBuild')
   if(version)version.firstChild.textContent='VI:MP v'+(n.version||'—')+' · '+tr(n.channel==='beta'?'Beta':'Stable')
   return wrap.innerHTML
  }
  fleetClick=async(op,key)=>{
   const n=info.nodes.find(x=>x.id===key)
   if(op==='fleetFirewall')return send('firewall',key).then(toast)
   if(op==='fleetOpen'){location.href=n===info.nodes[0]?'/panel/':'http://127.0.0.1:'+Number(n.panelPort)+'/panel/';return}
   if(op==='fleetPath'||op==='fleetNetwork'){
    const rows=(n?[n]:info.nodes).map(x=>'<p><b>'+esc(x.name)+'</b> · TCP/UDP '+esc(x.ports.join(', '))+' · Panel '+Number(x.panelPort)+' · Bridge '+Number(x.bridgePort)+'</p><p>'+esc(x.firewallNote||'')+'</p><code>'+esc(x.folder)+'</code>').join('')
    return modal('Configured ports and folders',rows+'<p>VxAdmin checks the host firewall. Your provider or router may also need to allow the game port.</p>','Close',()=>{$('dialog').close()})
   }
   if(op==='fleetDelete'){
    if(confirm('Remove this stopped server from the list and keep its files?'))toast(await send('remove',key))
    return
   }
   if(op==='fleetCreate'){
    let n=7788
    while(info.nodes.some(x=>[...x.ports,x.panelPort,x.bridgePort].includes(n)))n++
    return modal('Create a VI:MP server',field('Server name','name','My server')+channelPicker()+selectStaff('Who can join the game?','access',[['local',tr('This PC only')],['public',tr('Public server')]],'local')+'<p>We pick a free port and open it for public games. Keep the launcher open for any Linux password prompt.</p>','Create and start',f=>({op,...f}))
   }
   if(op==='fleetGameBuild'){
    nodeBuild(fleetItems.find(x=>x.id===key))
    $('#modal [data-op=nodeVerify]').remove()
    $('#modal footer .primary').onclick=e=>{e.preventDefault();e.stopPropagation();if(confirm('Update this game and restart it if running?'))send('apply',key).then(toast);$('dialog').close()}
    return
   }
   return oldClick(op,key)
  }
 }else{
  const showBase=show,baseUnit=desktopUnit
  ownerSetup=d=>card('Server setup','<div id="ownerOptions">'+item('Server Manager','Manage multiple servers on this PC.',button('ownerManager',d.manager?'Server Manager':'Add Server Manager'))+item('Server folder',esc(info.nodes[0].folder))+item('Game access',info.nodes[0].firewallNote||'',info.nodes[0].public?button('networkRetry','Check firewall'):'')+'</div>')
  desktopUnit=d=>baseUnit(d).replace(button('ownerVerify','Verify files'),'')+panelTiming()
  show=()=>{
   if(page==='Settings'&&state.maintenance){const saved=state.maintenance;state.maintenance=null;try{showBase()}finally{state.maintenance=saved}}else showBase()
   if(page!=='Settings')return
   if(!info||!state.maintenance){$('#content').innerHTML=languageSettings();return}
   $('#content').innerHTML='<div class="stack settings">'+ownerSetup(state.desktop)+'<div class="buildGrid" id="versions">'+buildCard('server')+card('VxAdmin','<div id="desktopBuild">'+desktopUnit(state.desktop)+'</div>')+'</div>'+languageSettings()+'</div>'
   $('#content [data-op=serverVerify]')?.remove()
   wireBuild();drawBuild(state)
  }
  document.addEventListener('click',e=>{
   const op=e.target.closest('button')?.dataset.op
   if(info&&op==='networkRetry'){e.stopImmediatePropagation();send('firewall',info.nodes[0].id).then(toast);return}
   if(!info||!['ownerManager','ownerDownload','ownerCheck','serverUpdate'].includes(op))return
   e.stopImmediatePropagation()
   if(op==='ownerManager'){
    if(info.multi)location.href='/manager/'
    else if(confirm('Enable Server Manager?'))api({op:'deskManager'}).catch(e=>toast(e.message))
    return
   }
   if(op!=='ownerCheck'&&!confirm('Update now? Running servers may restart.'))return
   send(op==='ownerCheck'?'check':'apply',op==='serverUpdate'?info.nodes[0].id:'panel').then(toast).catch(e=>toast(e.message))
  },true)
 }
})()
