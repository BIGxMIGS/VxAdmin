from pathlib import Path
import subprocess,zipfile,re
src=Path('../desktop/gen')
out=Path('fleet/VxAdmin Files')
out.mkdir(parents=True,exist_ok=True)
gen=Path('generated');gen.mkdir(exist_ok=True)
with zipfile.ZipFile(src/'assets.zip') as z:z.extractall(out)
def edit(s,a,b):
 assert a in s,a
 return s.replace(a,b)
for f in (src/'worker').glob('*.cs'):
 s=f.read_text(encoding='utf-8-sig')
 if f.name=='Core.cs':
  s=edit(s,'const string Version="0.4.2", Repo=', 'static string Version="0.4.2"; const string Repo=')
 if f.name=='Managed.cs':
  s=edit(s,'Background(()=>{while(!Closing){try{Tick();}', 'if(!UnixHost)Background(()=>{while(!Closing){try{Tick();}')
  s=edit(s,'var node=init.Obj("node");','if(!UnixHost&&init.S("sharedVersion")!="")Version=init.S("sharedVersion");var node=init.Obj("node");')
  s=edit(s,'new L{Account("Fleet owner",Token(),"owner")}','UnixHost?new L():new L{Account("Fleet owner",Token(),"owner")}')
  s=edit(s,'Write(P(Priv,"desktop-owner.bin"),System.Security.Cryptography.ProtectedData.Protect(U.GetBytes(pass),null,System.Security.Cryptography.DataProtectionScope.CurrentUser));','if(!UnixHost)Write(P(Priv,"desktop-owner.bin"),System.Security.Cryptography.ProtectedData.Protect(U.GetBytes(pass),null,System.Security.Cryptography.DataProtectionScope.CurrentUser));else Write(P(Priv,"first-login.txt"),U.GetBytes("Username: owner\\nPassword: "+pass+"\\n"));')
  s=edit(s,'if(fresh||ResourceEnabled(Data))Install(fresh);' ,'if(!UnixHost){if(fresh||ResourceEnabled(Data))Install(fresh);}else{if(fresh||ResourceEnabled(Data)||!File.Exists(P(Target,"bridge.json")))Install(fresh||!File.Exists(P(Priv,"paired")));Write(P(Priv,"paired"),new byte[0]);}')
 if f.name=='Access.cs':
  s=edit(s,"server.ExclusiveAddressUse=true;", "if(!UnixHost)server.ExclusiveAddressUse=true;else server.Server.SetSocketOption(SocketOptionLevel.Socket,SocketOptionName.ReuseAddress,true);")
  s=edit(s,'static void Handle(TcpClient client,bool bridge){','static void Handle(TcpClient client,bool bridge){\n  if(UnixHost){HostSession=!bridge;StaffGeneration="";}')
  s=edit(s,'bool ownerLocal=(op==','bool ownerLocal=!UnixHost&&(op==')
  s=edit(s,'string route=req[1]=="/"?"/index.html":req[1];','string route=UnixHost?WebAsset(req[1]):(req[1]=="/"?"/index.html":req[1]);')
  s=edit(s,'if(op=="state")session["panelSeen"]=Now();','if(op=="state")session["panelSeen"]=Now();if(UnixHost&&op=="linuxInfo"){Must(Primary&&HostSession&&user.S("role")=="owner"&&user.S("name")=="owner");return O("data",FleetSnapshot().Set("locale",Locale).Set("myLanguage",user.S("language")).Set("sessionExpires",expires));}')
  s=edit(s,'var cookie=HostSession?', '''Must(!UnixHost||!new[]{"paths","selfUpdate","serverVerify","serverUpdate","serverPolicy","serverChannel","panelPolicy","serverManager","trustedHttps","usageSave","openResources"}.Contains(a.S("op")),"Unavailable on Debian");
  var cookie=HostSession?''')
  s=edit(s,'bool ownerLocal=!UnixHost','if(UnixHost&&op=="linuxFleet"){Must(HostSession&&user.S("role")=="owner"&&user.S("name")=="owner"&&Primary);return O("data",FleetRequest(a));} bool ownerLocal=!UnixHost')
  s=edit(s,'((D)result)["localOwner"]=ownerLocal;', 'if(UnixHost)((D)result)["linuxHost"]=true;if(UnixHost&&Primary&&HostSession&&user.S("role")=="owner"&&user.S("name")=="owner")((D)result)["linuxFleet"]=FleetSnapshot();((D)result)["localOwner"]=ownerLocal;')
  s=s.replace('ProtectedMemory.Unprotect(copy,MemoryProtectionScope.SameProcess);','if(UnixHost)copy=ReceiptCipher(copy,previous.Nonce,false);else ProtectedMemory.Unprotect(copy,MemoryProtectionScope.SameProcess);').replace('ProtectedMemory.Protect(bytes,MemoryProtectionScope.SameProcess);','byte[] nonce=Guid.NewGuid().ToByteArray();if(UnixHost)bytes=ReceiptCipher(bytes,nonce,true);else ProtectedMemory.Protect(bytes,MemoryProtectionScope.SameProcess);').replace('sealed class StaffReceipt {','sealed class StaffReceipt {public byte[] Nonce;').replace('new StaffReceipt{Digest=', 'new StaffReceipt{Nonce=nonce,Digest=')
 if f.name=='Panel.cs':
  s=edit(s,'var op=Valid(a.S("op"),24);Action<string> need=', 'var op=Valid(a.S("op"),24);Must(!UnixHost||!new[]{"paths","selfUpdate","serverVerify","serverUpdate","serverPolicy","serverChannel","panelPolicy","serverManager","trustedHttps","usageSave","openResources"}.Contains(op),"Use the local manager");Action<string> need=')
 if f.name=='Host.cs':
  s=edit(s,'if(!update&&Manager==""&&State.B("serverAuto")','if(UnixHost)ApplyStagedGame();if(!UnixHost&&!update&&Manager==""&&State.B("serverAuto")')
 if f.name=='Maintenance.cs':
  s=edit(s,'var candidate=Release(r,"VI-MP-server-"+tag+"-win64.zip");','var candidate=Release(r,"VI-MP-server-"+tag+(!UnixHost?"-win64.zip":"-linux-"+(Environment.GetEnvironmentVariable("VX_ARCH")=="arm64"?"arm64":"x64") +".tar.gz"));')
  s=edit(s,'if(!State.B("serverAuto")','if(UnixHost||!State.B("serverAuto")')
 if f.name=='Editor.cs':
  s=edit(s,'try{GameDownload(GameAsset(tag));}', 'if(UnixHost)return "";try{GameDownload(GameAsset(tag));}')
 (gen/f.name).write_text(s,encoding='utf-8-sig')
with zipfile.ZipFile(src/'web.zip') as z:
 for name in ('app.js','style.css','index.html'):
  f=out/'manager'/name
  f.parent.mkdir(exist_ok=True)
  f.write_bytes(z.read('/'+name))
(out/'adapter.js').write_bytes(Path('adapter.js').read_bytes())
for app in [out/'resource/VxAdmin/ui/app.js',out/'manager/app.js',out/'adapter.js']:
 subprocess.run(['node','--check',str(app)],check=True)
exec(next(l for l in Path('../desktop/build.py').read_text(encoding='utf8').splitlines() if l.startswith('csc=')))
subprocess.run([a.replace('/platform:x64','/platform:anycpu') for a in csc]+['/target:exe','/main:BM.Linux','/out:'+str(out/'VxAdmin.dll'),'Fleet.cs','Manager.cs']+list(map(str,gen.glob('*.cs'))),check=True)
