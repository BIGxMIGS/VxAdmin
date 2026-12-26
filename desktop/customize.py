panel=panel.replace("Listed but local only. Run the network command.","Listed but local only. Check the TCP and UDP endpoints in server.cfg.").replace("Type /exit, then reopen Start VxAdmin.bat.","Close and reopen Start VxAdmin.exe.")
panel=cut(panel,"   (localOnly?'<code>&amp;", "+'</div>')","   ''")
lang={}
for line in Path('language.txt').read_text(encoding='utf8').splitlines():
 if not line:continue
 k,*v=line.split('|')
 assert len(v)==8,line
 lang[k]=v
(gen/'translations.json').write_text(json.dumps(lang),encoding='utf8')
def localize(src):
 return replace(src,"function tr(s){","Object.assign(dictionary,"+json.dumps(lang,ensure_ascii=False)+")\nfunction tr(s){")
panel=replace(panel,r"""result.origin?.startsWith('https:')?result.origin+'/\n':tr("Local panel only\n")""",r"""result.staffUrl?result.staffUrl+'\n':tr("Local panel only\n")""")
panel=replace(panel,'map(g=>[g.id,g.name])','map(g=>[g.id,g.name+(g.id==="owner"?" · "+tr("This PC only"):"")])')
panel=localize(panel)
panel=replace(panel,"(fleetOwner?button('vxBack'","(fleetOwner&&s.desktop?.manager?button('vxBack'")
panel=replace(panel,"function buildCard(target){",Path('owner.js').read_text(encoding='utf8')+"\nfunction buildCard(target){")
panel=replace(panel,"if(install)install.disabled=","if(install)install.hidden=!tag;if(install)install.disabled=")
panel=replace(panel,"function drawBuild(s){","function drawBuild(s){\n desktopPaint(s)")
panel=replace(panel,"if(fleetOwner&&op==='vxBack')","if(fleetOwner&&op.startsWith('owner'))return ownerAction(op)\n if(fleetOwner&&op==='vxBack')")
panel=replace(panel,"}else if(page==='Settings'&&!state.maintenance){","""}else if(page==='Settings'&&fleetOwner&&state.desktop&&state.maintenance){
  html='<div class="stack settings">'+ownerSetup(state.desktop)+'<div class="buildGrid" id="versions">'+buildCard('server')+card('VxAdmin','<div id="desktopBuild">'+desktopUnit(state.desktop)+'</div>')+'</div>'+languageSettings()+'</div>'
 }else if(page==='Settings'&&!state.maintenance){""")
panel=replace(panel,"if(page==='Settings'&&!game&&state.trustedHttps)","if(page==='Settings'&&!game&&!state.desktop&&state.trustedHttps)")
panel=replace(panel,"if(request.op==='trustedHttps'){state.trustedHttps","if(request.op==='deskSave'){ $('dialog').close();toast(result);nextPoll=0;await poll();return }\n  if(request.op==='trustedHttps'){state.trustedHttps")
panel=replace(panel,"if(op==='staffUrl'&&state.origin?.startsWith('https:'))","if(op==='staffUrl'&&state.origin?.startsWith('https:'))")
