if(op==='fleetStaff'){
  if(!n.staffReady)return modal('Set up staff access','<p>Choose Direct HTTPS or Cloudflare in the desktop launcher. This sets the address for this host. Reopen VxAdmin, then enable staff web separately on each server you want to share.</p>','Open launcher setup',()=>({op:'fleetStaffSetup',id}))
  return modal('Staff web · '+n.name,'<p>'+(n.staffWeb?'Disable staff access for this game and invalidate staff web sessions?':'Allow staff with a login for this game to use its restricted web panel?')+'</p><p>Owner access stays local. F11 and other servers are unchanged.</p>',n.staffWeb?'Disable staff web':'Enable staff web',()=>({op:'fleetStaffSwitch',id,enable:!n.staffWeb,confirmed:true}))
 }
