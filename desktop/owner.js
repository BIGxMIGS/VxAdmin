function ownerSetup(d){
 const section=(heading,hint,tools)=>item(tr(heading),tr(hint),tools)
 const staff=d.staff?button('staffUrl','Copy staff URL')+button('ownerStaff','Remove staff access','danger'):button('ownerStaff','Add staff access')
 return card(tr('Server setup'),'<div id="ownerOptions">'+
 section('Staff web access','Optional. Staff already have F11. Enable web access only for out-of-game moderation.',staff)+
 (d.manager?'':section('Server Manager','Manage multiple servers on this PC.',button('ownerManager','Add Server Manager')))+
 section('Server folder locations','Server files · server.cfg · resources',button('ownerFolders','Edit locations'))+'</div>')
}
function desktopUnit(d){
 return '<div class="buildUnit"><div class="buildBadge" data-kind="'+(d.newer?'update':d.latest?'current':'unknown')+'"><strong>VxAdmin v'+esc(d.version)+'</strong><span>'+esc(tr(d.label))+(d.newer?' · '+esc(d.latest):'')+'</span></div>'+(d.error?'<p class="bad">'+esc(tr(d.error))+'</p>':'')+'<p>'+esc(tr('One launcher updates all enabled panels and F11 resources.'))+'</p><div class="row">'+button('ownerCheck','Check for updates')+(d.newer?button('ownerDownload','Update now','primary'):'')+button('ownerVerify','Verify files')+'</div></div>'
}
function desktopPaint(s){
 if(!s.desktop||!$('#desktopBuild'))return
 setMarkup($('#desktopBuild'),desktopUnit(s.desktop))
 const el=$('#ownerOptions')
 if(el&&el.dataset.mode!==String(s.desktop.staff)+s.desktop.manager){
  const temp=document.createElement('div');temp.innerHTML=ownerSetup(s.desktop)
  setMarkup(el,temp.querySelector('#ownerOptions').innerHTML)
  el.dataset.mode=String(s.desktop.staff)+s.desktop.manager
 }
}
async function ownerAction(op){
 const d=state.desktop
 if(!d||!fleetOwner)return
 if(op==='ownerManager'){
  if(!confirm(tr('Manage multiple servers on this PC.')))return
  await api({op:'deskManager',confirmed:true});location.href='/';return
 }
 if(op==='ownerStaff'){
  if(!confirm(tr(d.staff?'Remove staff access':d.ready?'Add staff access':'Continue in the launcher to set up HTTPS.')+'?'))return
  toast(await api({op:'deskStaff',enable:!d.staff,confirmed:true}));nextPoll=0;await poll();return
 }
 if(op==='ownerCheck'){toast(tr((await api({op:'deskCheck'})).label));nextPoll=0;await poll();return}
 if(op==='ownerVerify'){toast(tr(await api({op:'deskVerify'})));return}
 if(op==='ownerDownload'){
  if(!confirm(tr('Update VxAdmin and restart the launcher?')+' '+d.latest))return
  try{await api({op:'deskUpdate',tag:d.latest,confirmed:true});toast(tr('Updating…'));await poll()}catch(e){toast(e.message)}
  return
 }
 if(op!=='ownerFolders')return
 const r=await api({op:'deskFolders'})
 const rows=[['root','Server files'],['data','Server folder · server.cfg'],['resources','Resources folder']]
 modal('Server folder locations','<p>'+esc(tr('Stop the game before saving. Files stay where they are.'))+'</p>'+rows.map(([k,t])=>'<label>'+esc(tr(t))+'<span class="deskPath"><input readonly name="'+k+'" value="'+esc(r[k])+'"><button type="button" data-open="'+k+'">'+esc(tr('Open folder'))+'</button><button type="button" data-pick="'+k+'">'+esc(tr('Browse…'))+'</button></span></label>').join(''),tr('Save'),f=>({op:'deskSave',root:f.root,data:f.data,confirmed:true}))
 $('#modal [data-op=cancel]').textContent=tr('Close')
 const input=k=>$('#modal [name='+k+']')
 for(const b of document.querySelectorAll('.deskPath button'))b.onclick=async e=>{
  e.preventDefault();e.stopPropagation()
  try{
   if(b.dataset.open)return await api({op:'deskOpen',key:b.dataset.open})
   const k=b.dataset.pick,p=await api({op:'deskBrowse'})
   if(!p||!b.isConnected)return
   if(k==='resources'&&!/\\resources$/i.test(p))throw Error(tr('Select the resources folder.'))
   if(k==='root')input(k).value=p
   const data=k==='resources'?p.slice(0,-10):k==='root'?p+'\\server':p
   input('data').value=data;input('resources').value=data+'\\resources'
  }catch(e){if($('#problem'))$('#problem').textContent=e.message}
 }
}
