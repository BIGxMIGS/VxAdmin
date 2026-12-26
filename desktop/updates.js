function paintBuild(){
 const box=$('#fleetBuild'),d=state?.desktop||{}
 if(!box)return
 setMarkup(box,'<small>VxAdmin</small><div class="buildVersion" data-kind="'+(d.newer?'update':d.label==='Up to date'?'current':'unknown')+'"><b>v'+esc(d.version||vsVersion)+'</b><span>'+esc(tr(d.label||'Checking…'))+(d.newer?' · '+esc(d.latest):'')+'</span></div>'+(d.error?'<div class="deskError">'+esc(tr(d.error))+'</div>':'')+'<div class="deskTools">'+button('fleetCheckBuild','Check for updates')+(d.newer?button('fleetApplyDesktop','Update now','primary'):'')+'</div>')
 box.querySelector('button').disabled=!!d.busy
}
async function checkBuild(force=false){
 if(force){try{state.desktop=await api({op:'deskCheck'})}catch(e){toast(e.message)}}
 paintBuild()
}
async function applyDesktop(){
 const d=state.desktop
 if(!d?.newer||!confirm(tr('Update VxAdmin and restart the launcher?')+' '+d.latest))return
 try{state.desktop=await api({op:'deskUpdate',confirmed:true,tag:d.latest});paintBuild();toast(tr('Updating…'))}catch(e){toast(e.message)}
}
