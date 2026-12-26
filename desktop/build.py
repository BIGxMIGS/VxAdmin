from pathlib import Path
import hashlib,os,json,subprocess,zipfile,sys
os.chdir(Path(__file__).resolve().parent)
class Sources:
 def __init__(self):self.files=json.loads(Path('sources.json').read_text())
 def namelist(self):return self.files.keys()
 def read(self,f):
  data=(Path('..')/f).read_bytes().replace(b'\r\n',b'\n')
  return data.replace(b'\n',b'\r\n') if self.files[f] else data
z=Sources()
base='VxAdmin/VxAdmin Files/'
def read(f):return z.read(base+f).decode('utf-8-sig').replace('\r\n','\n')
hooks=json.loads(read('Manager/Integration.json'))['hooks']
def replace(s,a,b):
 assert a in s,a
 return s.replace(a,b)
def cut(s,a,b,x):
 i=s.index(a)
 return s[:i]+x+s[s.index(b,i):]
gen=Path('gen')
gen.mkdir(exist_ok=True)
import re
version=re.search(r'const string Version="([0-9.]+)"',read('Manager/Core.cs')).group(1)
(gen/'AssemblyVersion.cs').write_text('[assembly:System.Reflection.AssemblyVersion("'+version+'.0")]')
panel=read('resource/VxAdmin/ui/app.js').replace("const enabled=panel?can('updates')&&(!managed||fleetOwner):","const enabled=panel?false:").replace('stop the game and panel, then run \\"Start VxAdmin.bat\\" setup','open HTTPS and staff access in VxAdmin Desktop')
panel=panel.replace('To invite remote staff, run setup and choose option 2.','To invite staff, choose HTTPS and staff access in VxAdmin Desktop.')
panel=panel.replace("button('vxBack','← VxAdmin')","button('vxBack','← Server Manager')")
panel=panel.replace("buildCard('panel')","card('VxAdmin',item('Desktop preview','Update the EXE on the host to update every enabled server.'))")
exec(Path("customize.py").read_text(encoding="utf8"))
(gen/'panel.js').write_text(panel,encoding='utf8')
with zipfile.ZipFile(gen/'assets.zip','w',8) as out:
 for f in z.namelist():
  if f.startswith(base+'resource/') or f==base+'permissions.cfg':out.writestr(f[len(base):],panel.encode("utf8") if f.endswith("/ui/app.js") else z.read(f)+Path("settings.css").read_bytes() if f.endswith("/ui/style.css") else z.read(f))
with zipfile.ZipFile(gen/'web.zip','w',8) as web:
 for asset in ['index.html','app.js','style.css']:
  src=read('Manager/ui/'+asset)
  if asset=='index.html':
   src=cut(src,'<div class="firstLogin">','</div>','<div class="firstLogin">Copy the local owner password from VxAdmin Desktop on this PC.')
  if asset=='style.css':
   src+="""
#fleetBuild .deskTools{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
#fleetBuild .deskTools button{padding:5px 10px;font-size:12px}
#fleetBuild .buildVersion[data-kind=update]{color:#ff707e}
#fleetBuild .buildVersion[data-kind=current]{color:#54e0be}
#fleetBuild .deskError{color:#ff707e;font-size:13px;overflow-wrap:anywhere}

dialog:has(.vsPath){width:min(980px,95vw);max-width:95vw}.vsPath{display:flex!important;gap:8px}.vsPath input{min-width:0;flex:1}
dialog:has(#netRows){width:min(870px,95vw);max-width:95vw}
#netRows{max-height:43vh;overflow:auto}
#netRows article{display:grid;grid-template-columns:1fr 3fr 1.5fr;gap:12px;padding:12px;border-top:1px solid #253442;overflow-wrap:anywhere;color:#acbdcd}
#netRows b{color:#ebf4fa}
#netRows strong{color:#54ddc0}
"""
  if asset=='app.js':
   src=replace(src,"+button('fleetCreate','+ '","+button('fleetNetwork','Firewall and ports')+button('fleetCreate','+ '")
   src=replace(src," if(op==='fleetPage'",Path('network.js').read_text(encoding='utf8')+"\n if(op==='fleetPage'")
   src=cut(src,'function paintBuild(){','async function locationDialog(n)',Path('updates.js').read_text(encoding="utf8")+"\n")
   src=replace(src," if(op==='fleetCheckBuild')"," if(op==='fleetApplyDesktop')return applyDesktop()\n if(op==='fleetCheckBuild')")
   src=src.replace("button('fleetManager','Release channel')","''").replace("return updateDialog()","return").replace("if(!h||game||(!h.available&&!h.trusted)){box.hidden=true;return}",'''if(!h||game){box.hidden=true;return}
 if(!h.available&&!h.trusted){box.hidden=false;setMarkup(box,card('Staff access',item(h.tunnel?'Cloudflare Access':'HTTPS setup',h.tunnel?'Cloudflare manages the staff certificate.':'Open VxAdmin Desktop and choose HTTPS and staff access to set up a public address.')));return}''')
   src=src.replace("+button('fleetLink','Staff URL','',n.id)","+(n.staffWeb?button('fleetLink','Staff URL','',n.id):'')")
   src=src.replace("'<p>'+esc(tr('Start'))+'</p>'","'<p>Public access lists this game and requests Windows Firewall rules for its TCP and UDP port.</p>'")
   src=cut(src,"const serverRoute=game?", "const serverUrl=", "const serverRoute=null,nodeScope={}\n")

   src=replace(src," if(op==='fleetOpen')",Path('staff.js').read_text(encoding='utf8')+"\n if(op==='fleetOpen')")
   src=replace(src,"  (n.firewallNote?", "  (n.external||n.error?'':item('Staff web',n.staffWeb?'Enabled':'Off',button('fleetStaff',!n.staffReady?'Set up':n.staffWeb?'Disable':'Enable','',n.id)))+\n  (n.firewallNote?")
   src=replace(src,"n.public?'All interfaces'","n.public?(n.gameIP||tr('All interfaces'))")
   src=replace(src,"selectStaff('Who can connect?','access'", """selectStaff('VI:MP release','channel',[['stable',tr('Stable')],['beta',tr('Beta')]],'stable')+
   selectStaff(tr('Who can join the game?'),'access'""")
   src=replace(src,"[['local','Only this computer (recommended for testing)'],['public','Other players over the internet']]","[['local',tr('This PC only')],['public',tr('Public server')+' · '+(state.gameIPv4||tr('Check unavailable'))]]")
   src=replace(src,"'<p>Public access lists this game and requests Windows Firewall rules for its TCP and UDP port.</p>'","'<p>'+esc(tr('Requests a public listing and Windows Firewall access for the game port (TCP and UDP).'))+' '+esc(tr('The owner panel stays on this PC. Staff web access is separate.'))+'</p>'")
   src=replace(src,"gameFirewall:f.access","gameIP:state.gameIPv4,gameFirewall:f.access")
   src=localize(src).replace("item('Staff web',n.staffWeb?'Enabled':'Off'","item(tr('Staff web'),tr(n.staffWeb?'Enabled':'Off')").replace('go.disabled=!n.build?.latest','go.hidden=!n.build?.latest;go.disabled=!n.build?.latest').replace("Open VxAdmin Desktop","Open Start VxAdmin.exe")
   src=src.replace("button('vsCopy','Copy','',k)","button('vsCopy','Copy','',k)+button('vsOpen','Open folder','',k)").replace("if(b.dataset.op==='vsCopy')","if(b.dataset.op==='vsOpen'){await api({op:'deskOpen',node:n.id,nodeAdmin:true,key:k});return}if(b.dataset.op==='vsCopy')")
   src=src.replace("const input=k=>$('#modal [name='+k+']')","$('#modal [data-op=cancel]').textContent=tr('Close');const input=k=>$('#modal [name='+k+']')")
   write_js=gen/'manager.js';write_js.write_text(src,encoding='utf8')
  web.writestr('/'+asset,src.encode('utf8'))
known={k:set(v) for k,v in json.loads(Path("stock.json").read_text()).items()}
with zipfile.ZipFile(gen/'assets.zip') as bundle:
 for name in bundle.namelist():
  known.setdefault("VxAdmin Files/"+name,set()).add(hashlib.sha256(bundle.read(name)).hexdigest())
(gen/'stock.json').write_text(json.dumps({k:sorted(v) for k,v in known.items()}))
csc=[r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe','/nologo','/optimize+','/platform:x64','/r:Microsoft.CSharp.dll,System.Web.Extensions.dll,System.Net.Http.dll,System.IO.Compression.dll,System.Security.dll,System.Xml.dll,System.Core.dll,System.Drawing.dll,System.Windows.Forms.dll']
for worker in (True,False):
 path=gen/('worker' if worker else 'desktop')
 path.mkdir(exist_ok=True)
 files=[]
 for n in ('Access Core Host Maintenance Panel Editor Resources '+('Managed' if worker else 'Distribution Locations')).split():
  f=n+'.cs'
  s=read('Manager/Managed.txt' if n=='Managed' else ('' if worker or n=='Maintenance' else 'Manager/')+f)
  if n=='Maintenance':s=cut(s,' const string DefaultUsageOrigin=', ' static string ReportName(', ' static string ReportingOrigin(string root){return "";}\n')
  if worker:
   for h in hooks:
    if f==h['file']:s=replace(s,h['match'],h['replacement'])
   if n=='Managed':
    s=replace(s,'if(NativeNode)C.Set("args"', '''if(fresh){
     string pass=Token().Substring(0,28);
     C.A("accounts").Add(Account("owner",pass,"owner"));
     Write(P(Priv,"desktop-owner.bin"),System.Security.Cryptography.ProtectedData.Protect(U.GetBytes(pass),null,System.Security.Cryptography.DataProtectionScope.CurrentUser));
    }
    C.Set("existingServer",node.B("attached"));
    if(NativeNode&&(fresh||C.A("args").Count==0))C.Set("args"''')
    s=replace(s,'var a=req.Obj("request");string extra="";','StaffGeneration=req.S("generation");HostSession=req.B("hostUI");var a=req.Obj("request");string extra="";')
   if n=='Access':
    s=replace(s,'static string Login(D a,','[ThreadStatic] static string StaffGeneration;[ThreadStatic] static bool HostSession;\n static string Login(D a,')
    s=replace(s,'Checking++;user=User(name);','Checking++;user=User(name);if(!HostSession&&user!=null&&user.S("role")=="owner")user=null;')
    s=replace(s,'if(!ok)throw new HttpFailure(401','if(!ok||(!HostSession&&user.S("role")=="owner"))throw new HttpFailure(401')
    s=replace(s,'next.Add(O("id",Hash(raw),','next.Add(O("generation",StaffGeneration,"localSession",HostSession,"id",Hash(raw),')
    s=replace(s,'if(session==null)throw','if(session==null||session.B("localSession")!=HostSession||(!HostSession&&session.S("generation")!=StaffGeneration))throw')
    s=replace(s,'granted=WebRights(user);','''if(!HostSession)Must(user.S("role")!="owner","Host sign-in only");
   granted=WebRights(user);
   if(!HostSession)granted=StaffLimit(granted);''')
    s=replace(s,'var cookie=(Origin.StartsWith("https://")?', 'var cookie=HostSession?"vxlocal-"+DockerId:(Origin.StartsWith("https://")?')
    s=replace(s,'(Origin.StartsWith("https://")?"; Secure":"")','(!HostSession?"; Secure":"")')
    s=replace(s,'if(op=="serverManager")return O("data",PlanManager(user,a));','if(op=="serverManager")throw new Notice("Desktop only");')
   if n=='Panel':
    s=replace(s,'rights=ace.Concat(new[]{"view","players","monitor"}).Distinct().ToArray();','rights=StaffLimit(ace.Concat(new[]{"view","players","monitor"}).ToArray());')
    s=replace(s,'if(page=="Settings"&&!game&&can("owner"))state["usageChoice"]=ReportChoice();','')
    s=replace(s,'static string[] WebRights(D user){return Rights(Group(user.S("role")));}', '''static string[] StaffLimit(string[] rights){
   if(rights==null)return null;return rights.Intersect("view players monitor reports staffChat staffOnline warnings banView ban offlineBan moderate announce healPlayer armourPlayer revivePlayer teleport bring passenger jailView jail jailTime jailRelease world resourceView scheduleView open noclip reviveSelf heal god ammo noReload steadyCam stamina repair wash flip spawnCar giveWeapon refill coords".Split(' ')).ToArray();
  }
  static string[] WebRights(D user){var r=Rights(Group(user.S("role")));return user.S("role")=="owner"?r:StaffLimit(r);}''')
    s=replace(s,'Capabilities.Where(k=>k.Key!="open"', 'Capabilities.Where(k=>StaffLimit(new[]{k.Key}).Length>0&&k.Key!="open"')
    s=replace(s,'"rights",g.A("rights"),','"rights",StaffLimit(g.A("rights").OfType<string>().ToArray()),')
    s=replace(s,'static string[] Assigned(string id){','static string[] Assigned(string id){return StaffLimit(GameRights(id));}\n static string[] GameRights(string id){')
  else:
   if n=='Access':
    original=s[s.index(' static object Web'):]
    original=replace(original,'static object Web(','static object ManagerWeb(')

    original=replace(original,'bool secure=Origin.StartsWith("https://",StringComparison.OrdinalIgnoreCase);','bool secure=false;')
    original=replace(original,'SaveOwnerLogin(name,password);','') if 'SaveOwnerLogin(name,password);' in original else original
    original=original.replace('ChangeHttps(a)','PersistHttps(a)').replace('HttpsStatus()','WebHttpsStatus()')
    original=replace(original,'if(op=="resourceFolder")','if(op=="fleetNetwork"){Must(node==""&&Controller(user));return O("data",NetworkView());}if(op=="resourceFolder")')
    original=replace(original,'if(op=="fleetNetwork")','if(op=="fleetStaffSetup"||op=="fleetStaffSwitch"){Must(node==""&&Controller(user));return StaffWeb(a);}if(op=="fleetNetwork")')
    original=replace(original,'var op=a.S("op");','var op=a.S("op");Must(!"fleetInstall fleetPanelPolicy fleetUpdates selfUpdate usageSave paths panelPolicy serverManager".Split(\' \').Contains(op),"Use the desktop preview package");')
    s=s[:s.index(' static object Web(string ip,Map h,D a,ref string extra){')]+'''
 static object Web(string ip,Map h,D a,ref string extra,bool local=false){
  string id=a.S("node"),op=a.S("op");
  if(Installing)Must(op=="state"||op=="fleetList"||op=="logout","Restarting VxAdmin");
  if(local&&(id==""||a.B("nodeAdmin")))return ManagerWeb(ip,h,a,ref extra);
  Must(HexId(id,32)&&!a.B("nodeAdmin")&&!op.StartsWith("fleet",StringComparison.OrdinalIgnoreCase),"Desktop only");
  Must(!"usageSave trustedHttps serverManager panelPolicy selfUpdate paths".Split(' ').Contains(op),"Desktop only");
  if(!local)Must("state login logout myLanguage profile playerNote desk offlineSearch offlineBan offlineRevoke healPlayer armourPlayer teleport bring passenger revivePlayer jail jailRelease jailTime world announce message warn kick ban unban".Split(' ').Contains(op),"Host only");
  return ForwardWeb(id,false,"",ip,h,a,ref extra,local);
 }
}
'''
    s=s.rstrip()[:-1]+original
    s=replace(s,'if(user.S("role")=="owner"&&!DockerNode){','if(user.S("role")=="owner"&&!DockerOnly&&!DockerNode){')
    s=replace(s,'const int PanelPort=40120','const int PanelPort=40124').replace('40120','40124')
    s=cut(s,'  if(Url.Scheme=="https")Tls=Certificate',' static void Serve(','''  if(C.B("direct"))Tls=Certificate(Url.Host);
  Serve(new TcpListener(IPAddress.Loopback,OwnerPort),false,resume);
  if(C.B("direct")||C.B("tunnel"))Serve(new TcpListener(C.B("direct")?IPAddress.Any:IPAddress.Loopback,PanelPort),false,resume);
 }
''')
    s=replace(s,'if(!bridge&&req[0]=="GET"&&ManagedAsset','if(!bridge&&req[0]=="GET"&&!local)Must(route.StartsWith("/server/",StringComparison.Ordinal)&&route.Length>=41&&StaffKey(route.Substring(8,32))!="");if(!bridge&&req[0]=="GET"&&ManagedAsset')
    s=replace(s,'if(!bridge&&FleetEnabled)LoadFleet();','')
    s=replace(s,'if(!bridge&&Tls!=null)', 'bool local=((IPEndPoint)client.Client.LocalEndPoint).Port==OwnerPort;\n   if(!bridge&&!local&&Tls!=null)')
    s=cut(s,'     else Must(Header(h,"host")==Url.Authority','     string route=', '''     else {
      if(local)Must(!h.ContainsKey("x-forwarded-for")&&!h.ContainsKey("forwarded")&&!h.ContainsKey("cf-connecting-ip")&&!h.ContainsKey("cf-access-jwt-assertion"),"Open locally");
      if(!local&&C.B("acme")&&C.B("localCertificate"))Must(Issued&&Tls.NotAfter>DateTime.Now,"Waiting for a trusted certificate");
      Must(Header(h,"host")== (local?OwnerAuthority:Url.Authority),"Wrong panel host");
      if(!local&&C.B("tunnel"))Must(Header(h,"Cf-Access-Jwt-Assertion")!="","Cloudflare Access required");
     }
''')
    s=replace(s,'==Url.Scheme+"://"+Header','==(local?"http":"https")+"://"+Header')
    s=replace(s,'Json(bridge?Bridge(route,a):Web(ip,h,a,ref extra)','Json(bridge?Bridge(route,a):Web(ip,h,a,ref extra,local)')
   if n=='Host':
    s=replace(s,'  var reply=CallNode(id,O("action","web",','''  string generation=admin||local?"":StaffKey(id);
  if(!local&&!admin)Must(generation!="","Staff web disabled");
  var reply=CallNode(id,O("action","web","generation",generation,"hostUI",local,''')
    s=replace(s,'var row=O("firewallNote",','var row=O("staffReady",issue==""&&(C.B("direct")||C.B("tunnel")),"staffWeb",StaffKey(id)!="","firewallNote",')
    s=replace(s,'  var response=reply.Obj("result");','  var response=reply.Obj("result");if(response.Obj("data").ContainsKey("password")){var login=response.Obj("data");login["origin"]="";if(!login.B("localOwner")&&StaffKey(id)!="")login["staffUrl"]=Origin+"/server/"+id+"/";}if(req.S("op")=="state"){var status=response.Obj("data");if(!admin&&!local)status.Remove("commandNames");if(admin&&StaffKey(id)=="")status.Set("origin","http://"+OwnerAuthority);var d=DesktopStatus();status.Obj("versions").Set("panel",d.Set("kind",d.B("newer")?"update":d.S("latest")!=""?"current":"unknown"));}')
    s=replace(s,'if(port==Url.Port||port==C.N("bridgePort"))','if(port==OwnerPort||port==PanelPort||C!=null&&port==C.N("bridgePort"))')
    s=replace(s,'static object ForwardWeb(string id,bool admin,string session,string ip,Map h,D a,ref string extra)','static object ForwardWeb(string id,bool admin,string session,string ip,Map h,D a,ref string extra,bool local=false)')

    s=replace(s,'if(req.S("op")=="state"&&response.Obj("data").ContainsKey("versions"))SharedStatus(response.Obj("data"),admin);','')
   if n=='Distribution':
    s=replace(s,'File.ReadAllText(path,U).Replace', '''Regex.Replace(File.ReadAllText(path,U),@"<div class=""firstLogin"">.*?</div>",m.Groups[1].Value=="manage"?"<div class='firstLogin'>Use the owner login from VxAdmin Desktop on this PC.</div>":"<div class='firstLogin'>Use the staff login for this server. Contact your server owner for access.</div>").Replace''')
    s=cut(s,' static byte[] CompileWorker(){',' static bool ManagedAsset',' static byte[] CompileWorker(){return WorkerCode??(WorkerCode=Embedded("worker"));}\n')

   if n=='Core':
    a=read('Core.cs')
    s=s.split('// Older launchers')[0].rstrip()[:-1]+a[a.index('static string ExistingData('):a.index('static void AttachExisting(')]+'}\n'
  if worker and n=="Managed" and "test" in sys.argv:s=replace(s,'NextResourceCheck=NextCheck=Now()+5000;', 'NextResourceCheck=NextCheck=Now()+3600000;')
  if not worker and n=='Access':
   s=replace(s,'string id=a.S("node"),op=a.S("op");','string id=a.S("node"),op=a.S("op");if(!local)Must(!accessPending,"Staff access is changing. Reopen VxAdmin.");')

   s=replace(s,'Path.GetFullPath(C!=null&&C.B("attachedRule")','Path.GetFullPath(C!=null&&C.S("originalRuleHome")!=""?C.S("originalRuleHome"):C!=null&&C.B("attachedRule")')
   s=replace(s,'O("trustedHttps",WebHttpsStatus(),"myLanguage",','O("desktop",DesktopStatus(),"gameIPv4",GameIPv4(),"trustedHttps",WebHttpsStatus(),"myLanguage",')
   s=replace(s,'if(op=="fleetStaffSetup"','if(op.StartsWith("desk",StringComparison.Ordinal)&&op!="desk")return DesktopAction(a,user);if(op=="fleetStaffSetup"')
   s=replace(s,'var op=a.S("op");Must(!"fleetInstall','var op=a.S("op");if(!Multiple())Must(!op.StartsWith("fleet",StringComparison.OrdinalIgnoreCase)&&(node!=""||op=="login"||op=="logout"),"Enable Server Manager in Settings first.");Must(!"fleetInstall')
   s=replace(s,'if(!bridge&&req[0]=="GET"&&!local)Must(', 'if(!bridge&&local&&req[0]=="GET"&&route=="/index.html"&&Landing()!="/"){code=302;extra="Location: "+Landing()+"\\r\\n";output=new byte[0];type="text/plain";}else {if(!bridge&&req[0]=="GET"&&!local)Must(')
   s=replace(s,'output=U.GetBytes(Json(bridge?Bridge(route,a):Web(ip,h,a,ref extra,local)));','output=U.GetBytes(Json(bridge?Bridge(route,a):Web(ip,h,a,ref extra,local)));}')
  if not worker:s=s.replace('ExpireReceipts();ManagerAuto();','ExpireReceipts();')
  if worker and n=='Panel':
   s=replace(s,'"role",g.S("name"),"origin",Origin','"role",g.S("name"),"localOwner",role=="owner","origin",Origin')
   s=replace(s,'r.All(k=>k is string&&Capabilities.ContainsKey((string)k))','r.All(k=>k is string&&Capabilities.ContainsKey((string)k)&&StaffLimit(new[]{(string)k}).Length==1)')
  if not worker and n=='Locations':s=replace(s,'Must(Directory.Exists(data)&&File.Exists(Safe(P(data,"server.cfg")))', '''Must(Directory.Exists(Safe(P(data,"resources")))&&File.Exists(Safe(P(data,"resources","VxAdmin","bridge.json")))&&Equal(Read(Safe(P(data,"resources","VxAdmin","bridge.json"))).S("key"),Pair(n)),"Select this server's paired resources folder.");
    Must(Directory.Exists(data)&&File.Exists(Safe(P(data,"server.cfg")))''')
  if not worker and n=='Locations':
   s=replace(s,'Must(String.Equals(Hash(File.ReadAllBytes(exe)),expected','''if(expected==""&&File.Exists(Safe(P(n.S("root"),"vimp-server.exe"))))expected=Hash(File.ReadAllBytes(Safe(P(n.S("root"),"vimp-server.exe"))));
    Must(String.Equals(Hash(File.ReadAllBytes(exe)),expected''')
   s=replace(s,'next.Set("root",root).Set("data",data);','if(n.S("root")==root&&n.S("data")==data)return "Locations verified.";next.Set("gameHash",expected).Set("root",root).Set("data",data);')
  if not worker and n=='Host':
   s=cut(s,"static void WindowsPackage(", '  string prefix="VI-MP-server-"+tag+"-win64/',r"""static void WindowsPackage(string root,out string version,bool beta=false){
  var release=GameRelease(beta);string tag=release.S("tag_name");
  Must(!release.B("draft")&&(beta||!release.B("prerelease"))&&Regex.IsMatch(tag,beta?@"^v\d{1,6}\.\d{1,6}\.\d{1,6}-beta\.\d{1,6}$":@"^v\d{1,6}\.\d{1,6}\.\d{1,6}$"),"Unexpected VI:MP release");
""")
   s=replace(s,'bool publish,bool firewall){','bool publish,bool firewall,bool beta=false){').replace('WindowsPackage(root,out version);','WindowsPackage(root,out version,beta);').replace('ProvisionServer(name,port,cpu,ram,publish,true);','ProvisionServer(name,port,cpu,ram,publish,true,a.S("channel")=="beta");')
   s=replace(s,'bool firewall,bool beta=false){','bool firewall,bool beta=false,string gameIP=""){')
   s=replace(s,'bool publish=a.S("access")=="public";','bool publish=a.S("access")=="public";var gameIP=GameAddress(publish,a.S("gameIP"));')
   s=replace(s,'publish,true,a.S("channel")=="beta");','publish,true,a.S("channel")=="beta",gameIP);')
   s=replace(s,'(native&&!publish?"127.0.0.1:":"0.0.0.0:")+port','(native?GameAddress(publish,gameIP):"0.0.0.0")+":"+port')
   start=s.index('  Must(text.Contains("endpoint_add_udp',s.index("static void ProvisionServer("))
   end=s.index("  Write(cfg,U.GetBytes(text));",start)
   block=s[start:end]
   s=s[:start]+"  text=NewGameConfig(text,name,native,publish,gameIP,port);\n"+s[end:]
   s=s.replace(" static void ProvisionServer("," static string NewGameConfig(string text,string name,bool native,bool publish,string gameIP,int port){\n"+block+"  return text;\n }\n static void ProvisionServer(")
   s=replace(s,'var node=O("root",root,"data",data,"initial",root','var node=O("gameIP",gameIP,"root",root,"data",data,"initial",root')
   s=replace(s,'var row=O("staffReady",','var row=O("gameIP",node.S("gameIP"),"staffReady",')
   s=replace(s,'Save(P(baseDir,"node.json"),node.Set("native",true)','Save(P(baseDir,"node.json"),node.Set("channel",beta?"beta":"stable").Set("native",true)')
   s=replace(s,'  ApplyFirstUsage(baseDir,name);','  ApplyFirstUsage(baseDir,name);').replace('  StartWorker(node);\n  lock(FleetLock){Must(!Closing','  StartWorker(node);AuthorizeFirst(id);\n  lock(FleetLock){Must(!Closing')
   s=replace(s,'if(admin&&StaffKey(id)=="")','if(admin)status.Set("who","owner").Set("desktop",DesktopStatus().Set("manager",Multiple()).Set("staff",StaffKey(id)!="").Set("ready",ReadyWeb()));if(admin&&StaffKey(id)=="")')
   s=replace(s,'if(admin&&req.S("op")=="versions"&&req.S("target")=="panel")RefreshSharedRelease(true);','')
  if worker and n=='Managed':
   s=replace(s,'if(NativeNode&&(fresh||C.A("args").Count==0))C.Set("args",new L{"--cfg",P(Data,"server.cfg")}).Set("recover",true);',"""if(NativeNode){
     var args=C.A("args");var cfg=P(Data,"server.cfg");
     if(args.Count==0)C.Set("args",new L{"--cfg",cfg}).Set("recover",true);
     else{
      var at=args.IndexOf("--cfg");
      Must(at==args.LastIndexOf("--cfg")&&at+1<args.Count,"Check VI:MP --cfg arguments.");
      if(at<0){args.Add("--cfg");args.Add(cfg);}else args[at+1]=cfg;
     }
    }""")
   s=replace(s,'  if(fresh||ResourceEnabled(Data))Install(fresh);','')
   s=replace(s,'Serve(BridgeListener,true,false);','Serve(BridgeListener,true,false);try{if(fresh||ResourceEnabled(Data))Install(fresh);}catch{Closing=true;ReleasePorts();throw;}')
   s=replace(s,'C.Set("existingServer",node.B("attached"));','C.Set("existingServer",node.B("attached"));if(fresh)C.Set("channel",node.S("channel"));')
  (path/f).write_text(s,encoding='utf-8-sig')
  files.append(str(path/f))
 if worker:args=['/target:library','/out:gen/worker.dll']
 else:
  files+=['Desktop.cs','Upgrade.cs','Launcher.cs','NetworkView.cs','Review.cs','StaffWeb.cs','Owner.cs','Welcome.cs','Storage.cs','Updater.cs',str(gen/'AssemblyVersion.cs')]
  test='test' in sys.argv
  args=['/resource:gen/translations.json,translations','/resource:gen/web.zip,web','/resource:gen/stock.json,stock','/resource:gen/worker.dll,worker','/resource:gen/assets.zip,assets']+(['/target:exe','/main:BM.Test','/out:gen/test.exe','Test.cs'] if test else ['/target:winexe','/main:BM','/out:Start VxAdmin.exe','/win32icon:vx.ico'])
 if not worker and test:
  temp=[]
  for file in files:
   dst=gen/('test-'+Path(file).name)
   dst.write_text(Path(file).read_text(encoding='utf-8-sig').replace('OwnerPort=40125','OwnerPort=49125').replace('OwnerAuthority="127.0.0.1:40125','OwnerAuthority="127.0.0.1:49125').replace('PanelPort=40124','PanelPort=49124'),encoding='utf-8-sig')
   temp.append(str(dst))
  files=temp
 subprocess.run(csc+args+files,check=True)
