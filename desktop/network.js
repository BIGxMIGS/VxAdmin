if(op==='fleetNetwork'){
  const data=await api({op})
  modal('Firewall and ports','<p>Enabled inbound Windows rules and local TCP / UDP sockets. Server names match configured ports. A match does not prove ownership or internet access. Review old rules before making changes in Windows Firewall.</p><p class="bad">'+esc(data.warning)+'</p><div class="row"><select id="netMode"><option value="vx">VxAdmin and games</option><option value="review">Review old rules</option><option value="Rule">All inbound rules</option><option value="Socket">All sockets</option></select><input type="search" placeholder="Search name or port" id="netQuery"></div><p id="netTotal"></p><div id="netRows"></div>','Close',()=>{$('dialog').close()})
  $('#modal [data-op=cancel]').hidden=true
  const render=()=>{
   const mode=$('#netMode').value,q=$('#netQuery').value.toLowerCase()
   const rows=data.rows.filter(r=>(mode==='vx'?r.server||r.vx:mode==='review'?r.review:r.kind===mode)&&[r.name,r.server,r.proto,r.port,r.program,r.status].join(' ').toLowerCase().includes(q)).sort((a,b)=>Number(!!b.review)-Number(!!a.review)||parseInt(a.port)-parseInt(b.port))
   $('#netTotal').textContent=rows.length+' results · Reopen to refresh'
   $('#netRows').innerHTML=rows.map(r=>'<article><strong>'+esc(r.proto+' '+r.port)+'</strong><div><b>'+esc(r.server||'No configured match')+'</b><br>'+esc(r.name+(r.program?' · '+r.program:''))+'</div><span class="'+(r.review?'bad':'')+'">'+(r.review?'Review · ':'')+esc(r.status)+'</span></article>').join('')||'<p>No matches</p>'
   $('#netRows').scrollTop=0
  }
  $('#netMode').onchange=render
  $('#netQuery').oninput=render
  render()
  return
 }
