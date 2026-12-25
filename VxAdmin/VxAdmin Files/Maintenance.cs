using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Net.Security;
using System.Net.Http;
using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Diagnostics;
using System.Linq;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Web.Script.Serialization;
using System.Globalization;
using System.Security.AccessControl;
using System.Security.Principal;
using L=System.Collections.Generic.List<object>;
using Map=System.Collections.Generic.Dictionary<string,string>;
public static partial class BM {

 static D ServerRelease=new D(),PanelRelease=new D();
 static string ServerNote="Checking GitHub…",PanelNote="Checking GitHub…";
 static long CheckedAt;
 static bool CheckingVersions;
 const string TagPattern=@"^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-beta\.(\d{1,6}))?$";
 static string Channel(){
  if(State.S("serverChannel")!="")return State.S("serverChannel")=="beta"?"beta":"stable";
  if(Manager!=""&&File.Exists(P(Data,"server.cfg"))){
   var m=Regex.Matches(File.ReadAllText(P(Data,"server.cfg")),@"(?im)^\s*set\s+jdm_server_update_channel\s+""?(beta|stable)");
   if(m.Count>0)return m[m.Count-1].Groups[1].Value.ToLowerInvariant();
  }
  return C.S("channel")=="beta"?"beta":"stable";
 }
 static System.Version Number(string tag){
  var m=Regex.Match(tag,TagPattern);Must(m.Success,"Unknown version");
  return new System.Version(int.Parse(m.Groups[1].Value),int.Parse(m.Groups[2].Value),int.Parse(m.Groups[3].Value),m.Groups[4].Success?int.Parse(m.Groups[4].Value):Int32.MaxValue);
 }
 static string InstalledVersion(){
  var v=C.S("detectedVersion");string meta=P(Root,"server-updates","installed.json");
  if(File.Exists(meta))try{v=Read(Safe(meta)).S("version");}catch{return "";}
  return Regex.IsMatch(v,TagPattern)?v.TrimStart('v'):"";
 }
 static D Badge(string version,string issue,string note,string latest,bool pending){
  string kind=issue!=""?"missing":pending?"pending":CheckingVersions?"checking":latest!=""?"update":note.StartsWith("Up to date")?"current":"unknown";
  string label=issue!=""?issue:pending?(Manager==""?"Start server":"Restart panel"):CheckingVersions?"Checking…":latest!=""?"Update available":kind=="current"?"Up to date":version==""?"Version unknown":"Check unavailable";
  return O("kind",kind,"label",label,"version",version,"latest",latest);
 }
 static bool WorkerMode(){return false;}
 static string PanelChannel(){return State.S("panelChannel")=="beta"?"beta":"stable";}
 static D UpdatePolicy(string target){
  return O("channel",target=="server"?Channel():PanelChannel(),"auto",State.B(target+"Auto"),"timing",State.S(target+"Timing")=="now"?"now":"restart");
 }
 static void SavePolicy(D a,string target){
  Must(a.S("channel")=="stable"||a.S("channel")=="beta","Invalid channel");
  Must(a.S("timing")=="now"||a.S("timing")=="restart","Invalid timing");
  lock(Gate){
   State.Set(target+"Channel",a.S("channel")).Set(target+"Timing",a.S("timing")).Set(target+"Auto",a.B("auto"));
   Save(StateFile,State);
  }
 }
 static D Maintenance(){
  var errors=new D();string version=InstalledVersion(),resources=P(Data,"resources");
  if(!Directory.Exists(Root))errors["root"]="Not found";
  if(!File.Exists(Exe))errors["exe"]="Not found";
  if(!Directory.Exists(Data))errors["data"]="Not found";
  if(!File.Exists(P(Data,"server.cfg")))errors["cfg"]="Not found";
  if(!Directory.Exists(resources))errors["resources"]="Not found";
  string server=errors.ContainsKey("exe")?"Server file not found":errors.ContainsKey("cfg")?"Check server.cfg":errors.Count>0?"Resources folder not found":"";
  foreach(var f in ResourceFiles)if(!File.Exists(P(Target,f)))errors[f]="Missing";
  try{var b=Read(P(Target,"bridge.json"));if(b.S("key")!=Key||b.S("origin")!=Origin||b.N("port")!=C.N("bridgePort"))errors["bridge.json"]="Pairing mismatch";}catch{errors["bridge.json"]="Check pairing";}
  string panel=errors.ContainsKey("bridge.json")?"Check bridge.json":ResourceFiles.Any(k=>errors.ContainsKey(k))?"Resource files missing":"";
  var st=server==""?ServerRelease.S("tag"):"";var pt=panel==""?PanelRelease.S("tag"):"";
  var summary=O("server",Badge(version,server,ServerNote,st,false),"panel",Badge(Version,panel,PanelNote,pt,Pending),"updatedAt",CheckedAt);
  return O("serverPolicy",UpdatePolicy("server"),"panelPolicy",UpdatePolicy("panel"),"running",Running(),"nativeWindows",Manager==""&&Environment.OSVersion.Platform==PlatformID.Win32NT,"root",Root,"data",Data,"resources",resources,"target",Target,"version",version,"channel",Channel(),"current",Version,"locked",Manager!="","checking",CheckingVersions,"installed",Pending,"summary",summary,"errors",errors,"serverTag",st,"consoleTag",pt,"serverNote",server==""?ServerNote:server,"consoleNote",panel==""?PanelNote:panel,"commit",PanelRelease.S("commit"),"repo",Repo,"updatedAt",CheckedAt);
 }
 static byte[] Bounded(Stream stream,int max){
  using(var ms=new MemoryStream()){
   byte[] b=new byte[65536];int n;while((n=stream.Read(b,0,b.Length))>0){Must(ms.Length+n<=max,"Download exceeds size limit");ms.Write(b,0,n);}return ms.ToArray();
  }
 }
 static bool GitHost(Uri u){return u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo==""&&(u.Host=="resources.vimp.app"||u.Host=="codeload.github.com"||u.Host=="github.com"||u.Host=="api.github.com"||u.Host.EndsWith(".githubusercontent.com",StringComparison.Ordinal));}
 static HttpWebResponse GitRequest(string url){
  var u=new Uri(url);Must(GitHost(u),"Unexpected release host");
  var req=(HttpWebRequest)WebRequest.Create(u);req.AllowAutoRedirect=false;req.UserAgent="vxadmin-windows/"+Version;req.Timeout=25000;req.ReadWriteTimeout=25000;
  req.AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate;
  try{return (HttpWebResponse)req.GetResponse();}
  catch(WebException e){using(var r=e.Response as HttpWebResponse){if(r!=null)throw new Notice("GitHub HTTP "+(int)r.StatusCode+(r.StatusCode==HttpStatusCode.Forbidden?" · check API quota or repository access":""));throw new Notice("GitHub unavailable. Check the connection.");}}
 }
 static byte[] Download(string url,int size){
  for(int i=0;i<4;i++)using(var r=GitRequest(url)){
   if((int)r.StatusCode>=300){url=new Uri(r.ResponseUri,r.Headers["Location"]).AbsoluteUri;continue;}
   Must(r.ContentLength<=size,"Release too large");using(var stream=r.GetResponseStream())return Bounded(stream,size);
  }
  throw new Notice("Unexpected release redirect");
 }
 static object Api(string repo,string path){return Parse(U.GetString(Download("https://api.github.com/repos/"+repo+"/"+path,16000000)));}
 static D Release(D r,string name){
  var asset=r.Rows("assets").FirstOrDefault(x=>x.S("name")==name);
  Must(asset!=null&&Regex.IsMatch(asset.S("digest"),"^sha256:[a-f0-9]{64}$"),"Verified Windows ZIP unavailable");
  return O("tag",r.S("tag_name"),"digest",asset.S("digest").Substring(7),"name",name);
 }
 static void CheckVersions(string target=""){
  CheckingVersions=true;
  try{
   if(target!="panel")try{ServerRelease=new D();
    var list=((L)Api("VI-MP/VI-MP","releases?per_page=30")).Cast<D>();
    var r=list.Where(x=>!x.B("draft")&&Regex.IsMatch(x.S("tag_name"),TagPattern)&&x.S("tag_name").StartsWith("v")&&(Channel()=="beta"||!x.B("prerelease")&&!x.S("tag_name").Contains("-"))).OrderByDescending(x=>Number(x.S("tag_name"))).FirstOrDefault();
    Must(r!=null,"No eligible VI:MP version");string v=InstalledVersion(),tag=r.S("tag_name");
    if(v=="")ServerNote="Start VI:MP to detect its version.";
    else if(Number(tag)<=Number(v))ServerNote="Up to date · "+tag;
    else{
     string name="VI-MP-server-"+tag+"-win64.zip";
     if(!r.Rows("assets").Any(x=>x.S("name")==name))name="VI-MP-"+tag+"-windows-x64.zip";
     ServerRelease=Release(r,name);ServerNote="Update available · "+tag;
    }
   }catch(Exception e){ServerNote=e.Message;}
   if(target!="server"&&!WorkerMode())try{
    PanelRelease=new D();
    var r=PanelChannel()=="beta"?((L)Api(Repo,"releases?per_page=60")).OfType<D>()
     .Where(x=>!x.B("draft")&&Regex.IsMatch(x.S("tag_name"),TagPattern)&&x.Rows("assets").Any(y=>y.S("name")=="VxAdmin.zip"))
     .OrderByDescending(x=>Number(x.S("tag_name"))).FirstOrDefault():(D)Api(Repo,"releases/latest");
    Must(r!=null&&!r.B("draft"),"Invalid console release");
    var tag=r.S("tag_name");Must(Regex.IsMatch(tag,TagPattern)&&(PanelChannel()=="beta"||!r.B("prerelease")&&!tag.Contains("-")),"Invalid console release");
    if(Number(tag)<=Number(Version))PanelNote="Up to date · "+tag;
    else{
     var asset=Release(r,"VxAdmin.zip");
     var commit=((D)Api(Repo,"commits/"+tag)).S("sha");Must(Regex.IsMatch(commit,"^[0-9a-f]{40}$"),"Invalid release commit");
     PanelRelease=asset.Set("commit",commit);PanelNote="Update available · "+tag;
    }
   }catch(Exception e){PanelNote=e.Message.Contains("404")?"No published VxAdmin release yet":e.Message;}
   CheckedAt=Now();
  }finally{CheckingVersions=false;}
 }
 static byte[] Archive(string repo,D rel,int max){
  var bytes=Download("https://github.com/"+repo+"/releases/download/"+rel.S("tag")+"/"+rel.S("name"),max);
  Must(Hash(bytes)==rel.S("digest"),"GitHub release verification failed");return bytes;
 }
 static void Paths(D a){
  Must(Manager==""&&!Running()&&Retry==0,"Stop VI:MP or use the external manager");
  string root=Safe(a.S("root")),data=Safe(a.S("data")),resources=Safe(a.S("resources"));
  Must(resources==P(data,"resources")&&File.Exists(Safe(P(data,"server.cfg"))),"Check the data and resource paths");
  string exe=Safe(P(root,"vimp-server.exe"));
  Must(Hash(File.ReadAllBytes(Exe))==Hash(File.ReadAllBytes(exe)),"Choose a copy of this build");
  string target=Safe(P(resources,Target.Substring(P(Data,"resources").Length+1)));
  Must(Read(Safe(P(target,"bridge.json"))).S("key")==Key,"Choose the paired installation");
  var next=(D)Parse(Json(C));int i=next.A("args").IndexOf("--cfg");Must(i>=0&&i+1<next.A("args").Count,"Check startup arguments");
  next.A("args")[i+1]=P(data,"server.cfg");next.Set("root",root).Set("cwd",data).Set("exe",exe).Set("target",target);
  Must(!Home.StartsWith(resources+"\\",StringComparison.OrdinalIgnoreCase),"Manager must stay outside resources");
  Backup(Config);Save(Config,next);C=next;Resolve();ServerRelease=new D();ServerNote="Check for updates";Plans.Clear();CatalogUntil=0;Guide=null;
 }
 static byte[] Entry(ZipArchive zip,string name,int max){
  var entries=zip.Entries.Where(e=>e.FullName.Replace('\\','/')==name).ToArray();
  Must(entries.Length==1&&entries[0].Length>0&&entries[0].Length<=max,"Missing or invalid release file: "+name);
  using(var s=entries[0].Open())return Bounded(s,max);
 }
 // PowerShell Get-FileHash emits uppercase hex. VxAdmin writes lowercase.
 // Accept either representation, never missing or malformed hashes in an existing record.
 static void CheckBuildMetadata(string path,string digest){
  if(!File.Exists(path))return;
  string recorded=Read(path).S("hash");
  Must(Regex.IsMatch(recorded,@"\A[0-9a-fA-F]{64}\z")&&String.Equals(recorded,digest,StringComparison.OrdinalIgnoreCase),
   "The server executable does not match server-updates/installed.json. Verify the installed build before updating.");
 }
 static void ReplaceServer(byte[] bytes,string tag,string before,Dictionary<string,byte[]> runtime){
  Must(!Running()&&Retry==0&&Hash(File.ReadAllBytes(Safe(Exe)))==before,"Server changed during download");
  string dir=Folder(P(Root,"server-updates")),backup=P(dir,"server-before-"+Id()+".bak"),metadata=Safe(P(dir,"installed.json"));
  CheckBuildMetadata(metadata,before);
  var saved=new Dictionary<string,string>();
  File.Copy(Exe,backup);
  try{
   foreach(var pair in runtime){
    var dest=Safe(P(Root,"cs",pair.Key));
    Folder(Path.GetDirectoryName(dest));
    var copy=File.Exists(dest)?backup+"."+pair.Key:null;
    if(copy!=null)File.Copy(dest,copy);
    saved[dest]=copy;Write(dest,pair.Value);
    Must(Hash(File.ReadAllBytes(dest))==Hash(pair.Value),"Runtime verification failed");
   }
   Write(Exe,bytes);
   string digest=Hash(bytes);Must(Hash(File.ReadAllBytes(Exe))==digest,"Executable verification failed");
   if(File.Exists(metadata))File.Copy(metadata,backup+".json");
   Save(metadata,O("version",tag.Substring(1),"hash",digest));C["detectedVersion"]=tag.Substring(1);
  }catch{
   Write(Exe,File.ReadAllBytes(backup));
   foreach(var pair in saved)if(pair.Value==null)File.Delete(pair.Key);else Write(pair.Key,File.ReadAllBytes(pair.Value));
   throw;
  }
 }
 static void UpdateServer(D a){
  Must(Maintenance().B("nativeWindows"),"Windows native server required");
  string tag=a.S("tag");Must(tag!=""&&Maintenance().S("serverTag")==tag,"Review server version first");
  var running=Running();var start=Started;Must(running==a.B("cycle")&&Retry==0,"Server status changed");
  string before=Hash(File.ReadAllBytes(Safe(Exe)));
  string metadata=Safe(P(Root,"server-updates","installed.json"));
  CheckBuildMetadata(metadata,before);
  var bytes=Archive("VI-MP/VI-MP",ServerRelease,140000000);
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   string name=ServerRelease.S("name");var exe=Entry(zip,name.Substring(0,name.Length-4)+"/vimp-server.exe",134217728);
   Must(exe.Length>=1048576&&exe[0]==77&&exe[1]==90,"Unexpected VI:MP executable");
   Must(Running()==running&&Started==start&&Retry==0&&Hash(File.ReadAllBytes(Safe(Exe)))==before,"Server changed before update");
   CheckBuildMetadata(metadata,before);
   var runtime=new Dictionary<string,byte[]>();
   string prefix=name.Substring(0,name.Length-4)+"/cs/";
   foreach(string suffix in new[]{".dll",".deps.json",".runtimeconfig.json",".pdb"}){
    var file="CitizenFX.Core.Server"+suffix;
    if(zip.GetEntry(prefix+file)!=null)runtime.Add(file,Entry(zip,prefix+file,32000000));
   }
   Must(runtime.Count==0||runtime.ContainsKey("CitizenFX.Core.Server.dll")&&runtime.ContainsKey("CitizenFX.Core.Server.runtimeconfig.json")&&runtime.ContainsKey("CitizenFX.Core.Server.deps.json"),"Incomplete runtime");
   if(running)Stop(false,true);
   try{ReplaceServer(exe,tag,before,runtime);}catch{if(running)Start(true);throw;}
   ServerRelease=new D();ServerNote="Up to date · "+tag;
   if(running)Start(true);
  }
 }
 static readonly string[] ManagerFiles={"Start.ps1","Core.cs","Access.cs","Host.cs","Panel.cs","Maintenance.cs","Resources.cs","Editor.cs","permissions.cfg","README.md"};
 // Only distribution files belong here. Server data and private directories are never release destinations.
 static IEnumerable<string> BuildPaths(){
  yield return "Start VxAdmin.bat";
  yield return "README.md";
  const string root="VxAdmin Files/";
  foreach(var name in new[]{"Core.cs","Access.cs","Host.cs","Panel.cs","Maintenance.cs","Resources.cs","Editor.cs","permissions.cfg","README.md"}){
   yield return root+name;
   if(name!="Maintenance.cs")yield return root+"Manager/"+name;
  }
  yield return root+"Start.ps1";
  foreach(var name in ResourceFiles)yield return root+"resource/VxAdmin/"+name;
  foreach(var name in new[]{"Distribution.cs","Locations.cs","Integration.json","Managed.txt","ui/app.js","ui/index.html","ui/style.css"})if(name!="Maintenance.cs")yield return root+"Manager/"+name;
 }
 static byte[] BridgeBytes(string name,byte[] data,bool native){
  if(native||name!="server.lua")return data;
  var lua=U.GetString(data);
  Must(lua.Contains("http://127.0.0.1:"),"Unsupported container bridge");
  return U.GetBytes(lua.Replace("http://127.0.0.1:","http://host.docker.internal:"));
 }
 static bool ResourceEnabled(string data){
  bool enabled=false;
  foreach(var line in File.ReadLines(Safe(P(data,"server.cfg")),U)){
   var m=Regex.Match(line,@"(?i)^[ \t]*(ensure|start|restart|stop)[ \t]+(?:""VxAdmin""|'VxAdmin'|VxAdmin)(?=[ \t#;]|$)");
   if(m.Success)enabled=!m.Groups[1].Value.Equals("stop",StringComparison.OrdinalIgnoreCase);
  }
  return enabled;
 }
 static void UpdateBuild(string install,byte[] bytes,string tag,Dictionary<string,bool> targets,Func<bool> ready,Dictionary<string,string> deferred=null){
  var files=new Dictionary<string,byte[]>(StringComparer.OrdinalIgnoreCase);
  var original=new Dictionary<string,byte[]>(StringComparer.OrdinalIgnoreCase);
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   foreach(var rel in BuildPaths()){
    var data=Entry(zip,"VxAdmin/"+rel,3000000);
    if(rel.EndsWith("/Core.cs"))Must(U.GetString(data).Contains("Version=\""+tag.Substring(1)+"\""),"VxAdmin version mismatch");
    if(rel.EndsWith("/fxmanifest.lua"))Must(U.GetString(data).Contains("version '"+tag.Substring(1)+"'"),"Bridge version mismatch");
    files.Add(Safe(P(install,rel)),data);
   }
  }
  foreach(var target in targets){
   foreach(var name in ResourceFiles.Where(n=>n!="config.lua")){
    string source=Safe(P(install,"VxAdmin Files","resource","VxAdmin",name)),dest=Safe(P(target.Key,name));
    var expected=BridgeBytes(name,File.ReadAllBytes(source),target.Value);
    var current=File.Exists(dest)?File.ReadAllBytes(dest):null;
    string prior;
    Must(current!=null&&(current.SequenceEqual(expected)||(deferred!=null&&deferred.TryGetValue(dest,out prior)&&Hash(current)==prior)),"Local VxAdmin changes detected in "+dest+". Review before updating.");
    original.Add(dest,current);
    files.Add(dest,BridgeBytes(name,files[source],target.Value));
   }
  }
  Must(ready(),"Stop all games and wait for maintenance first.");
  var dir=Folder(P(Priv,"build-backups",Id()));
  var index=new D();
  foreach(var item in files){
   string dest=item.Key;
   if(!File.Exists(dest)){
    Must(dest.StartsWith(Safe(P(install,"VxAdmin Files","Manager","ui"))+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase),"Missing VxAdmin file: "+dest);
    original.Add(dest,null);continue;
   }
   var old=File.ReadAllBytes(dest);
   if(original.ContainsKey(dest))Must(old.SequenceEqual(original[dest]),"Resource changed during update");
   original[dest]=old;
   var key=(index.Count+1).ToString();
   Write(P(dir,key),old);index[key]=dest;
  }
  Save(P(dir,"paths.json"),index);
  var changed=new List<string>();
  try{
   foreach(var item in files){
    if(original[item.Key]==null){
     Folder(Path.GetDirectoryName(item.Key));
     using(var created=new FileStream(item.Key,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
      changed.Add(item.Key);created.Write(item.Value,0,item.Value.Length);created.Flush(true);
     }
     continue;
    }
    if(original[item.Key].SequenceEqual(item.Value))continue;
    Must(File.ReadAllBytes(item.Key).SequenceEqual(original[item.Key]),"Files changed during update");
    Write(item.Key,item.Value);changed.Add(item.Key);
   }
   Must(ready(),"Server state changed during update");
   Pending=true;
  }catch{
   foreach(var dest in changed.AsEnumerable().Reverse())if(original[dest]==null)File.Delete(dest);else Write(dest,original[dest]);
   throw;
  }
 }

 static void Self(D a){
  Must(!C.B("dockerOnly"),"Use VxAdmin updates on the Servers page.");
  string tag=a.S("tag");
  Must(!Running()&&Retry==0&&tag!=""&&Maintenance().S("consoleTag")==tag&&a.S("commit")==PanelRelease.S("commit"),"Stop VI:MP and review the latest release");
  Must(Read(Safe(P(Target,"bridge.json"))).S("key")==Key,"Check bridge pairing");
  UpdateBuild(Path.GetDirectoryName(Home),Archive(Repo,PanelRelease,24000000),tag,
    new Dictionary<string,bool>{{Target,true}},()=>!Running()&&Retry==0);
 }
 static void ApplyServerAuto(bool immediate){
  if(!State.B("serverAuto")||Manager!=""||Closing||Pending||ServerRelease.S("tag")==""||(State.S("serverTiming")=="now")!=immediate)return;
  var tag=ServerRelease.S("tag");
  UpdateServer(O("tag",tag,"cycle",Running()));Audit("scheduler","Installed VI:MP "+tag);
 }
 static void ApplyPanelAuto(bool immediate){
  if(WorkerMode()||!State.B("panelAuto")||Pending||Closing||Running()||Retry!=0||Manager!=""||PanelRelease.S("tag")==""||(State.S("panelTiming")=="now")!=immediate)return;
  Self(PanelRelease);Audit("scheduler","Installed VxAdmin "+PanelRelease.S("tag"));
 }
 static void AutoCheck(){
  lock(Gate){if(Busy||Stopping||Pending)return;Busy=true;}
  try{CheckVersions();ApplyServerAuto(true);ApplyPanelAuto(true);if(!Pending)PollLinks();}finally{lock(Gate){Busy=false;}}
 }
 static readonly object OptionsLock=new object();
 static object UpdateAction(string who,D a){
  string op=a.S("op");
  if(op=="cfgOptions"){lock(OptionsLock)return Options(a.B("refresh"));}
  lock(Gate){Must(!Busy&&!Stopping&&!Pending,"Wait for maintenance or restart the updated panel");Busy=true;}
  try{
   object result="Done";
   if(op=="cfgRead"||op=="cfgSave"){var r=Editor(a);if(op=="cfgSave")Audit(who,"Saved server.cfg · backup "+r.S("backup"));return r;}

   if(Manager!="")MonitorManager();
   if(op=="versions"){CheckVersions(a.S("target"));return "Version check complete";}
   if(op=="serverPolicy"||op=="panelPolicy"){
    bool panel=op=="panelPolicy";
    Must(panel?!WorkerMode():Maintenance().B("nativeWindows"),"Use the server manager");
    SavePolicy(a,panel?"panel":"server");CheckVersions(panel?"panel":"server");
    Audit(who,op+" "+a.S("channel")+" "+a.S("timing")+" "+a.B("auto"));
    if(panel)ApplyPanelAuto(true);else ApplyServerAuto(true);
    return "Settings saved";
   }
   if(op=="serverChannel"){
    Must(a.S("channel")=="stable"||a.S("channel")=="beta","Invalid channel");lock(Gate){State["serverChannel"]=a.S("channel");Save(StateFile,State);}CheckVersions();result="Channel saved";
   }else if(op=="paths"){Paths(a);result="Paths saved";}
   else if(op=="selfUpdate"){Must(!WorkerMode());Self(a);result="Installed "+a.S("tag")+" · "+T(Manager==""?"Start server":"Restart panel");}
   else if(op=="serverUpdate"){UpdateServer(a);result="Installed VI:MP "+a.S("tag");}
   else if(op=="check"){
    lock(Gate){CatalogUntil=0;if(Live())Job("refresh",new D(),who);}
    PollLinks();result="Checked releases";
   }
   else result=ResourceAction(a);
   if(!(new[]{"preview","compare","discover"}.Contains(op)))Audit(who,op+" "+a.S("name")+" "+result);
   return result;
  }catch(Exception e){if(!(e is Notice))Log("Maintenance: "+e.Message);throw;}
  finally{lock(Gate){Busy=false;}}
 }

}
