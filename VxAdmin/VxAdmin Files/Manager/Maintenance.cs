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
  if(Manager!=""&&!DockerNode&&File.Exists(P(Data,"server.cfg"))){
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
  return O("root",Root,"data",Data,"resources",resources,"target",Target,"version",version,"channel",Channel(),"current",Version,"locked",Manager!="","checking",CheckingVersions,"installed",Pending,"summary",summary,"errors",errors,"serverTag",st,"consoleTag",pt,"serverNote",server==""?ServerNote:server,"consoleNote",panel==""?PanelNote:panel,"commit",PanelRelease.S("commit"),"repo",Repo,"updatedAt",CheckedAt);
 }
 static byte[] Bounded(Stream stream,int max){
  using(var ms=new MemoryStream()){
   byte[] b=new byte[65536];int n;while((n=stream.Read(b,0,b.Length))>0){Must(ms.Length+n<=max,"Download exceeds size limit");ms.Write(b,0,n);}return ms.ToArray();
  }
 }
 static bool GitHost(Uri u){return u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo==""&&(u.Host=="codeload.github.com"||u.Host=="github.com"||u.Host=="api.github.com"||u.Host.EndsWith(".githubusercontent.com",StringComparison.Ordinal));}
 static HttpWebResponse GitRequest(string url){
  var u=new Uri(url);Must(GitHost(u),"Unexpected release host");
  var req=(HttpWebRequest)WebRequest.Create(u);req.AllowAutoRedirect=false;req.UserAgent="vxconsole-windows/"+Version;req.Timeout=25000;req.ReadWriteTimeout=25000;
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
 static void CheckVersions(){
  CheckingVersions=true;
  try{
   ServerRelease=new D();PanelRelease=new D();
   try{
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
   try{
    var r=(D)Api(Repo,"releases/latest");var tag=r.S("tag_name");
    Must(!r.B("draft")&&!r.B("prerelease")&&Regex.IsMatch(tag,@"^v\d+\.\d+\.\d+$"),"Invalid console release");
    if(Number(tag)<=Number(Version))PanelNote="Up to date · "+tag;
    else{
     var asset=Release(r,"VxConsole.zip");
     var commit=((D)Api(Repo,"commits/"+tag)).S("sha");Must(Regex.IsMatch(commit,"^[0-9a-f]{40}$"),"Invalid release commit");
     PanelRelease=asset.Set("commit",commit);PanelNote="Update available · "+tag;
    }
   }catch(Exception e){PanelNote=e.Message;}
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
 // PowerShell Get-FileHash emits uppercase hex. VxConsole writes lowercase.
 // Accept either representation, never missing or malformed hashes in an existing record.
 static void CheckBuildMetadata(string path,string digest){
  if(!File.Exists(path))return;
  string recorded=Read(path).S("hash");
  Must(Regex.IsMatch(recorded,@"\A[0-9a-fA-F]{64}\z")&&String.Equals(recorded,digest,StringComparison.OrdinalIgnoreCase),
   "The server executable does not match server-updates/installed.json. Verify the installed build before updating.");
 }
 static void ReplaceServer(byte[] bytes,string tag,string before){
  Must(!Running()&&Retry==0&&Hash(File.ReadAllBytes(Safe(Exe)))==before,"Server changed during download");
  string dir=Folder(P(Root,"server-updates")),backup=P(dir,"server-before-"+Id()+".bak"),metadata=Safe(P(dir,"installed.json"));
  CheckBuildMetadata(metadata,before);
  File.Copy(Exe,backup);Write(Exe,bytes);
  try{
   string digest=Hash(bytes);Must(Hash(File.ReadAllBytes(Exe))==digest,"Executable verification failed");
   if(File.Exists(metadata))File.Copy(metadata,backup+".json");
   Save(metadata,O("version",tag.Substring(1),"hash",digest));C["detectedVersion"]=tag.Substring(1);
  }catch{Write(Exe,File.ReadAllBytes(backup));throw;}
 }
 static void UpdateServer(D a){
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
   if(running)Stop(false,true);
   ReplaceServer(exe,tag,before);ServerRelease=new D();ServerNote="Installed "+tag;
   if(running)Start(true);
  }
 }
 static readonly string[] ManagerFiles={"Core.cs","Access.cs","Host.cs","Panel.cs","Maintenance.cs","Resources.cs","Editor.cs","permissions.cfg","README.md"};
 static void Self(D a){
  Must(!FleetEnabled||Provision=="","Wait for Docker provisioning to finish.");
  string tag=a.S("tag");
  Must(!Running()&&Retry==0&&tag!=""&&Maintenance().S("consoleTag")==tag&&a.S("commit")==PanelRelease.S("commit"),"Stop VI:MP and review the latest release");
  Must(Read(Safe(P(Target,"bridge.json"))).S("key")==Key,"Check bridge pairing");
  var files=new Dictionary<string,byte[]>();
  using(var zip=new ZipArchive(new MemoryStream(Archive(Repo,PanelRelease,12000000)),ZipArchiveMode.Read)){
   foreach(var f in ManagerFiles.Concat(ResourceFiles.Select(x=>"resource/VxConsole/"+x))){
    var b=Entry(zip,"VxConsole Files/"+f,2000000);files[Safe(P(Home,LegacyLayout?f.Replace("resource/VxConsole/","resource/bm_console/"):f))]=b;
    if(f.StartsWith("resource/")&&!f.EndsWith("/config.lua"))files[Safe(P(Target,f.Substring("resource/VxConsole/".Length)))]=b;
   }
  }
  // Normalize both sides of the ZIP-to-Windows lookup before creating backups.
  byte[] core,manifest;
  Must(files.TryGetValue(Safe(P(Home,"Core.cs")),out core),"Missing panel code in release");
  Must(files.TryGetValue(Safe(P(Home,"resource",LegacyLayout?"bm_console":"VxConsole","fxmanifest.lua")),out manifest),"Missing resource manifest in release");
  Must(U.GetString(core).Contains("Version=\""+tag.Substring(1)+"\"")&&U.GetString(manifest).Contains("version '"+tag.Substring(1)+"'"),"Version mismatch");
  string dir=Folder(P(Priv,"self-backups",Id()));var backups=new Map();
  foreach(var item in files){
   var dest=item.Key;var backup=P(dir,(dest.StartsWith(Home+"\\",StringComparison.OrdinalIgnoreCase)?"manager\\"+dest.Substring(Home.Length+1):"resource\\"+dest.Substring(Target.Length+1)));
   Folder(Path.GetDirectoryName(backup));File.Copy(dest,backup);backups.Add(dest,backup);
  }
  var changed=new List<string>();
  try{
   foreach(var item in files){Must(!Running()&&Hash(File.ReadAllBytes(item.Key))==Hash(File.ReadAllBytes(backups[item.Key])),"Local files changed");Write(item.Key,item.Value);changed.Add(item.Key);}
   Pending=true;
  }catch{foreach(var f in changed)Write(f,File.ReadAllBytes(backups[f]));throw;}
 }
 static void AutoCheck(){
  lock(Gate){if(Busy||Stopping||Pending)return;Busy=true;}
  try{if(!DockerNode)CheckVersions();PollLinks();}finally{lock(Gate){Busy=false;}}
 }
 static object UpdateAction(string who,D a){
  string op=a.S("op");
  lock(Gate){Must(!Busy&&!Stopping&&!Pending,"Wait for maintenance or restart the updated panel");Busy=true;}
  try{
   object result="Done";
   if(op=="cfgRead"||op=="cfgSave"){var r=Editor(a);if(op=="cfgSave")Audit(who,"Saved server.cfg · backup "+r.S("backup"));return r;}
   if(op=="cfgOptions")return Options(a.B("refresh"));
   if(Manager!=""){if(DockerNode){lock(Power)MonitorManager();}else MonitorManager();}
   if(op=="versions"){CheckVersions();return "Version check complete";}
   if(op=="serverChannel"){
    Must(a.S("channel")=="stable"||a.S("channel")=="beta","Invalid channel");lock(Gate){State["serverChannel"]=a.S("channel");Save(StateFile,State);}CheckVersions();result="Channel saved";
   }else if(op=="paths"){Paths(a);result="Paths saved";}
   else if(op=="selfUpdate"){Self(a);result="Installed "+a.S("tag")+" · "+T(Manager==""?"Start server":"Restart panel");}
   else if(op=="serverUpdate"){UpdateServer(a);result="Installed VI:MP "+a.S("tag");}
   else if(op=="check"){PollLinks();result="Checked releases";}
   else result=ResourceAction(a);
   if(!(new[]{"preview","compare","discover"}.Contains(op)))Audit(who,op+" "+a.S("name")+" "+result);
   return result;
  }catch(Exception e){if(!(e is Notice))Log("Maintenance: "+e.Message);throw;}
  finally{lock(Gate){Busy=false;}}
 }

}
