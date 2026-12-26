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
 // Fallback snapshot of published tags. Normal version checks refresh this list.
 static volatile string[] GuideTags="v0.3.10-beta.2 v0.3.10-beta.1 v0.3.9 v0.3.9-beta.3 v0.3.9-beta.2 v0.3.9-beta.1 v0.3.8 v0.3.8-beta.2 v0.3.8-beta.1 v0.3.7 v0.3.7-beta.2 v0.3.7-beta.1 v0.3.6 v0.3.6-beta.6 v0.3.6-beta.5 v0.3.6-beta.4 v0.3.6-beta.3 v0.3.6-beta.2 v0.3.6-beta.1 v0.3.5 v0.3.5-beta.9 v0.3.5-beta.8 v0.3.5-beta.7 v0.3.5-beta.6 v0.3.5-beta.4 v0.3.5-beta.3 v0.3.5-beta.2 v0.3.5-beta.1 v0.3.4 v0.3.4-beta.3".Split(' ');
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
 // Managed servers are separate assemblies in the same AppDomain. Share only
 // public metadata and counters, never accounts, update plans or local files.
 static string GitPrivate(){return WorkerMode()?P(Home,"private"):Priv;}
 static volatile Dictionary<string,object> gitShared;
 static Dictionary<string,object> GitShared(){
  if(gitShared!=null)return gitShared;
  string id=String.Intern("VxAdmin.github.1."+Hash(Path.GetFullPath(GitPrivate())));
  lock(id){
   var domain=AppDomain.CurrentDomain;
   var shared=domain.GetData(id) as Dictionary<string,object>;
   if(shared==null){
    shared=new Dictionary<string,object>();
    shared["cache"]=new Dictionary<string,Tuple<long,byte[]>>();
    shared["locks"]=Enumerable.Range(0,32).Select(i=>new object()).ToArray();
    var stats=new Dictionary<string,long>();
    foreach(var k in new[]{"limit","remaining","reset","retry","api","publishers","library","panel","beta"})stats[k]=0;
    var calls=new List<long>();var scans=new List<long>();
    shared["calls"]=calls;shared["scans"]=scans;
    try{
     var saved=Read(Safe(P(GitPrivate(),"github-quota.json")));
     foreach(var t in saved.A("calls"))calls.Add(Convert.ToInt64(t));
     foreach(var t in saved.A("scans"))scans.Add(Convert.ToInt64(t));
     foreach(var k in new[]{"limit","remaining","reset","retry"})stats[k]=saved.N(k);
    }catch{}
    shared["stats"]=stats;
    domain.SetData(id,shared);
   }
   return gitShared=shared;
  }
 }
 static Dictionary<string,long> GitStats(){return (Dictionary<string,long>)GitShared()["stats"];}
 // One rolling installation-wide budget. Reserve before sending, including
 // failed requests. All callers hold the same stats lock across worker assemblies.
 const int ApiBudget=48,ScanBudget=3;
 static List<long> GitWindow(string name,long interval){
  var calls=(List<long>)GitShared()[name];
  long cutoff=Now()-interval;
  calls.RemoveAll(t=>t<=cutoff);
  return calls;
 }
 static void SaveQuota(Dictionary<string,long> q){
  Save(P(GitPrivate(),"github-quota.json"),O("limit",q["limit"],"remaining",q["remaining"],"reset",q["reset"],"retry",q["retry"],
    "calls",GitShared()["calls"],"scans",GitShared()["scans"]));
 }
 static long GitPause(Dictionary<string,long> q){
  var calls=GitWindow("calls",3600000);
  long local=calls.Count>=ApiBudget?calls[0]+3600000:0;
  return Math.Max(local,Math.Max(q["retry"],q["remaining"]<=5?q["reset"]:0));
 }
 static void GitHeaders(WebHeaderCollection h,int status){
  long limit,left,reset,delay;
  var q=GitStats();long now=Now();
  lock(q){
   if(long.TryParse(h["X-RateLimit-Limit"],out limit)&&long.TryParse(h["X-RateLimit-Remaining"],out left)
    &&long.TryParse(h["X-RateLimit-Reset"],out reset)&&limit>0&&left>=0&&left<=limit&&reset>now/1000&&reset<=now/1000+86400){
    if(q["reset"]<=now||left<=q["remaining"]){
     q["limit"]=limit;q["remaining"]=left;q["reset"]=reset*1000;
    }
   }
   if(status==429||status==403){
    if(long.TryParse(h["Retry-After"],out delay)&&delay>0)q["retry"]=Math.Max(q["retry"],now+Math.Min(86400,delay)*1000);
    else if(status==429)q["retry"]=Math.Max(q["retry"],now+60000);
   }
   try{SaveQuota(q);}catch{}
  }
 }
 static string GitWait(long until){return "GitHub API paused until "+DateTimeOffset.FromUnixTimeMilliseconds(until).UtcDateTime.ToString("HH:mm:ss")+" UTC";}
 static void GitCount(Uri uri){
  if(uri.Host!="api.github.com"&&uri.Host!="raw.githubusercontent.com")return;
  var q=GitStats();
  lock(q){
   if(uri.Host=="api.github.com"){
    long now=Now(),pause=GitPause(q);
    var scans=GitWindow("scans",300000);
    if(scanningResources&&scans.Count>=ScanBudget)pause=Math.Max(pause,scans[0]+300000);
    if(pause>now){
     if(scanningResources)throw new ScanDeferred();
     throw new Notice(GitWait(pause));
    }
    GitWindow("calls",3600000).Add(now);
    if(scanningResources)scans.Add(now);
    if(q["reset"]>now)q["remaining"]--;
    try{SaveQuota(q);}catch{throw new Notice("Cannot save GitHub request budget");}
    q["api"]++;
    if(uri.AbsolutePath=="/users/BIGxMIGS/repos")q["publishers"]++;
   }else if(uri.Host=="raw.githubusercontent.com"&&uri.AbsolutePath=="/BIGxMIGS/VxAdmin/main/library.json")q["library"]++;
  }
 }
 sealed class ScanDeferred:Exception{}
 [ThreadStatic] static bool scanningResources;
 static long NextResourceCheck,GitResources,GitServer,GitLibrary=0;
 static void GitCheck(string scope){
  var q=GitStats();lock(q){
   long now=Now(),until=now+(scope=="resources"?5000:60000);
   long last=scope=="resources"?GitResources:scope=="server"?GitServer:q[scope];
   Must(last<=now,"Refresh available in "+Math.Max(1,(last-now+999)/1000)+"s");
   if(scope=="resources")GitResources=until;
   else if(scope=="server")GitServer=until;
   else q[scope]=until;
  }
 }
 static D GitStatus(){
  var q=GitStats();lock(q){
   long now=Now();
   return O("clock",now,"limit",q["reset"]>now?q["limit"]:0,"remaining",q["remaining"],"reset",q["reset"],"retry",GitPause(q),
    "hour",GitWindow("calls",3600000).Count,"budget",ApiBudget,"api",q["api"],"publishers",q["publishers"],"library",q["library"],"resources",GitResources,"catalog",GitLibrary,"nextScan",NextResourceCheck,
    "server",GitServer,"panel",q["panel"],"beta",q["beta"]);
  }
 }
 static byte[] GitCached(string key,int seconds,Func<byte[]> load,bool persist=false){
  var data=GitShared();var cache=(Dictionary<string,Tuple<long,byte[]>>)data["cache"];
  var locks=(object[])data["locks"];
  lock(locks[(key.GetHashCode()&Int32.MaxValue)%locks.Length]){
   Tuple<long,byte[]> hit;
   lock(cache)if(cache.TryGetValue(key,out hit)&&hit.Item1>Now())return hit.Item2;
   string file=persist?P(GitPrivate(),"github-"+Hash(key)+".cache"):null;
   long until=0;byte[] bytes=null;
   if(persist)try{
    var info=new FileInfo(Safe(file));
    if(info.Exists&&info.Length<=4000000){
     until=new DateTimeOffset(info.LastWriteTimeUtc).ToUnixTimeMilliseconds()+seconds*1000;
     if(until>Now()&&until<=Now()+seconds*1000){
      var saved=File.ReadAllBytes(file);if(Parse(U.GetString(saved)) is L)bytes=saved;
     }
    }
   }catch{}
   if(bytes==null){
    bytes=load();until=Now()+seconds*1000;
    if(bytes.Length>32000000)return bytes;
    if(persist)try{Write(file,bytes);}catch{}
   }
   lock(cache){
    if(cache.Count>=256||cache.Values.Sum(v=>(long)v.Item2.Length)+bytes.Length>32000000){
     foreach(var k in cache.Where(x=>x.Value.Item1<=Now()).Select(x=>x.Key).ToArray())cache.Remove(k);
     while(cache.Count>0&&(cache.Count>=256||cache.Values.Sum(v=>(long)v.Item2.Length)+bytes.Length>32000000))
      cache.Remove(cache.OrderBy(x=>x.Value.Item1).First().Key);
    }
    cache[key]=Tuple.Create(until,bytes);
   }
   return bytes;
  }
 }
 static object GitMetadata(string url,int size,int seconds,bool persist=false){
  var bytes=GitCached(url,seconds,()=>{
   byte[] raw=Download(url,size);
   var parsed=Parse(U.GetString(raw));
   Must(persist?parsed is L:parsed is D||parsed is L,"Invalid GitHub response");
   return raw;
  },persist);
  return Parse(U.GetString(bytes));
 }
 static bool GitHost(Uri u){return u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo==""&&(u.Host=="resources.vimp.app"||u.Host=="codeload.github.com"||u.Host=="github.com"||u.Host=="api.github.com"||u.Host.EndsWith(".githubusercontent.com",StringComparison.Ordinal));}
 static HttpWebResponse GitRequest(string url){
  var u=new Uri(url);Must(GitHost(u),"Unexpected release host");
  var req=(HttpWebRequest)WebRequest.Create(u);req.AllowAutoRedirect=false;req.UserAgent="vxadmin-windows/"+Version;req.Timeout=25000;req.ReadWriteTimeout=25000;
  req.AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate;
  GitCount(u);
  try{
   var response=(HttpWebResponse)req.GetResponse();
   if(u.Host=="api.github.com")GitHeaders(response.Headers,(int)response.StatusCode);
   return response;
  }
  catch(WebException e){using(var r=e.Response as HttpWebResponse){if(r!=null){
   if(u.Host=="api.github.com"){
    GitHeaders(r.Headers,(int)r.StatusCode);
    var quota=GitStatus();if(quota.N("retry")>Now())throw new Notice(GitWait(quota.N("retry")));
   }
   throw new Notice("GitHub HTTP "+(int)r.StatusCode+(r.StatusCode==HttpStatusCode.Forbidden?" · check API quota or repository access":""));}throw new Notice("GitHub unavailable. Check the connection.");}}
 }
 static byte[] Download(string url,int size){
  for(int i=0;i<4;i++)using(var r=GitRequest(url)){
   if((int)r.StatusCode>=300){url=new Uri(r.ResponseUri,r.Headers["Location"]).AbsoluteUri;continue;}
   Must(r.ContentLength<=size,"Release too large");using(var stream=r.GetResponseStream())return Bounded(stream,size);
  }
  throw new Notice("Unexpected release redirect");
 }
 static object Api(string repo,string path){return GitMetadata("https://api.github.com/repos/"+repo+"/"+path,16000000,path=="readme"?300:60);}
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
    foreach(var item in list)RememberGameAsset(item);
    var known=list.Where(x=>!x.B("draft")&&Regex.IsMatch(x.S("tag_name"),TagPattern)).Select(x=>x.S("tag_name")).ToArray();
    if(known.Length>0)GuideTags=known;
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
// The installed version selects a reference archive, never a local trust manifest.
 sealed class GameFile {
  public string Name,Path,Before,After,Status;
  public byte[] Content;
 }
 static string DiskDigest(string path){
  Safe(path);Must(!Directory.Exists(path),"Expected file: "+Path.GetFileName(path));
  if(!File.Exists(path))return "";
  using(var stream=File.OpenRead(path))using(var sha=SHA256.Create())return Hex(sha.ComputeHash(stream));
 }
 // Cache metadata only. Always verify the package bytes against GitHub's digest.
 static readonly Dictionary<string,D> GameAssets=new Dictionary<string,D>();
 static void RememberGameAsset(D item){
  var tag=item.S("tag_name");
  if(item.B("draft")||!Regex.IsMatch(tag,TagPattern)||!tag.StartsWith("v"))return;
  var file="VI-MP-server-"+tag+"-win64.zip";
  if(!item.Rows("assets").Any(a=>a.S("name")==file&&Regex.IsMatch(a.S("digest"),"^sha256:[a-f0-9]{64}$")))return;
  GameAssets[tag]=Release(item,file).Set("expires",Now()+21600000);
 }
 static D GameAsset(string version){
  Must(Regex.IsMatch(version,TagPattern),"Unknown installed version");
  var tag="v"+version.TrimStart('v');
  D cached;
  if(GameAssets.TryGetValue(tag,out cached)&&cached.N("expires")>Now())return cached;
  var r=(D)Api("VI-MP/VI-MP","releases/tags/"+tag);
  RememberGameAsset(r);
  Must(!r.B("draft")&&r.S("tag_name")==tag,"Unexpected server version");
  return Release(r,"VI-MP-server-"+tag+"-win64.zip");
 }
 static Dictionary<string,byte[]> GameArchive(D asset){
  var name="VI-MP-server-"+asset.S("tag")+"-win64";
  Must(asset.S("name")==name+".zip","Unsupported Windows package");
  var files=new Dictionary<string,byte[]>(StringComparer.OrdinalIgnoreCase);
  long total=0;
  using(var zip=new ZipArchive(new MemoryStream(Archive("VI-MP/VI-MP",asset,140000000)),ZipArchiveMode.Read)){
   foreach(var e in zip.Entries){
    if(e.FullName.EndsWith("/"))continue;
    Must(e.FullName.StartsWith(name+"/",StringComparison.Ordinal),"Unexpected archive root");
    string file=e.FullName.Substring(name.Length+1);
    Must(file.Length<230&&file.Split('/').All(x=>Regex.IsMatch(x,@"\A[a-zA-Z0-9_@.\[\]()+ -]+\z")&&!Regex.IsMatch(x,@"(?i)[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)"))&&!files.ContainsKey(file),"Unsafe or duplicate package path");
    Must(files.Count<5000&&e.Length<=134217728&&(total+=e.Length)<=280000000,"Package too large");
    using(var stream=e.Open()){
     var data=Bounded(stream,134217728);Must(data.LongLength==e.Length,"Incomplete package");files.Add(file,data);
    }
   }
  }
  byte[] exe;
  Must(files.TryGetValue("vimp-server.exe",out exe)&&exe.Length>=1048576&&exe[0]==77&&exe[1]==90,"Invalid VI:MP executable");
  if(files.Keys.Any(k=>k.StartsWith("cs/",StringComparison.OrdinalIgnoreCase)))
   foreach(var suffix in new[]{".dll",".deps.json",".runtimeconfig.json"})
    Must(files.ContainsKey("cs/CitizenFX.Core.Server"+suffix),"Incomplete C# runtime");
  return files;
 }
 static bool GameProtected(string name){
  if(Regex.IsMatch(name,@"(?i)^(private|server-updates|servers|VxAdmin Files|VI-MP)(/|$)|(^|/)(VxAdmin|VxConsole|bm_console|jdm_admin|bridge\.json|\.git|\.env[^/]*|data|logs?|cache|storage|database|secrets?|credentials?|backups?)(/|$)|\.(cfg|ini|sqlite\d?|sql|db|pem|pfx|key|toml|ya?ml)$"))return true;
  if(!name.StartsWith("cs/",StringComparison.OrdinalIgnoreCase)&&Regex.IsMatch(name,@"(?i)config|settings|\.env|secret|credential"))return true;
  var path=name.Split('/');
  if(path.Length>=4&&name.StartsWith("server/resources/",StringComparison.OrdinalIgnoreCase)){
   var rel=String.Join("/",path.Skip(3));
   if(Regex.IsMatch(rel,@"(?i)(^|/)(locales?|cfg)(/|\.|$)"))return true;
   lock(Gate)foreach(var link in State.Rows("links").Where(x=>String.Equals(x.S("name"),path[2],StringComparison.OrdinalIgnoreCase)))
    if(link.A("extra").OfType<string>().Any(x=>(rel+"/").StartsWith(x.TrimEnd('/')+"/",StringComparison.OrdinalIgnoreCase)))return true;
  }
  return false;
 }
 static List<GameFile> GameDiff(Dictionary<string,byte[]> target,Dictionary<string,byte[]> previous,bool repair){
  var result=new List<GameFile>();var paths=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  foreach(var pair in target.OrderBy(x=>x.Key,StringComparer.Ordinal)){
   var name=pair.Key;bool server=name.StartsWith("server/",StringComparison.OrdinalIgnoreCase);
   var dest=Safe(server?P(Data,name.Substring(7)):P(Root,name));
   Must(paths.Add(dest),"Package destinations overlap");
   if(GameProtected(name)||!server&&!String.Equals(Data,Root,StringComparison.OrdinalIgnoreCase)&&dest.StartsWith(Data.TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase)){
    result.Add(new GameFile{Name=name,Status="protected"});continue;
   }
   var before=DiskDigest(dest);var after=Hash(pair.Value);byte[] old;
   bool known=previous.TryGetValue(name,out old);
   string status=before==after?"same":before==""?(repair||!known?"missing":"removed"):known&&before==Hash(old)?"update":"local";
   result.Add(new GameFile{Name=name,Status=status,Before=before,After=after,Content=pair.Value,Path=dest});
  }
  return result;
 }
 static void CommitGame(List<GameFile> files,string metadata,string metaBefore,string version){
  Must(!Running()&&Retry==0,"Stop the server before writing");
  string dir=Folder(P(Root,"server-updates","backup-"+Id()));
  var changed=new List<GameFile>();
  var meta=U.GetBytes(Json(O("version",version,"hash",files.Single(f=>f.Name=="vimp-server.exe").After)));
  var writes=files.Where(f=>f.Status!="protected"&&f.Status!="keep"&&f.Status!="same").ToList();
  if(files.Single(f=>f.Name=="vimp-server.exe").Status!="keep")writes.Add(new GameFile{Name="installed.json",Path=metadata,Before=metaBefore,After=Hash(meta),Content=meta});
  Save(P(dir,"changes.json"),writes.Select(f=>O("file",f.Name,"before",f.Before,"after",f.After)).ToArray());
  try{
   foreach(var f in writes){
    Must(DiskDigest(f.Path)==f.Before,"File changed since review: "+f.Name);
    Folder(Path.GetDirectoryName(f.Path));
    var tmp=f.Path+"."+Id()+".tmp";var backup=P(dir,"original",f.Name);
    try{
     using(var stream=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){stream.Write(f.Content,0,f.Content.Length);stream.Flush(true);}
     if(f.Before=="")File.Move(tmp,f.Path);
     else{
      Folder(Path.GetDirectoryName(backup));
      File.Replace(tmp,f.Path,backup);
     }
     changed.Add(f);
     Must(f.Before==""||DiskDigest(backup)==f.Before,"File changed during installation: "+f.Name);
    }finally{if(File.Exists(tmp))File.Delete(tmp);}
   }
   foreach(var f in files.Concat(writes.Where(x=>x.Path==metadata))){
    if(f.Status!="protected")Must(DiskDigest(f.Path)==(f.Status=="keep"?f.Before:f.After),"Verification failed: "+f.Name);
   }
   C["detectedVersion"]=version;CatalogUntil=0;Guide=null;
  }catch{
   bool complete=true;
   changed.Reverse();
   foreach(var f in changed)try{
    if(DiskDigest(f.Path)!=f.After){complete=false;continue;}
    if(f.Before=="")File.Delete(f.Path);else Write(f.Path,File.ReadAllBytes(Safe(P(dir,"original",f.Name))));
   }catch{complete=false;}
   Must(complete,"Rollback incomplete. Keep VI:MP stopped and inspect "+dir);
   throw;
  }
 }
 static object GamePackage(D a,bool preview,bool automatic){
  Must(Maintenance().B("nativeWindows"),"Windows native server required");
  bool repair=a.B("repair"),running=Running();long started=Started;
  string current=InstalledVersion(),metadata=Safe(P(Root,"server-updates","installed.json")),metaBefore=DiskDigest(metadata);
  Must(current!="","Unknown installed version");
  var asset=repair?GameAsset(current):ServerRelease;
  var tag=asset.S("tag");
  Must(tag!=""&&(repair||tag==a.S("tag")&&Number(tag)>Number(current)),"Check for updates again");
  var target=GameArchive(asset);
  var previous=repair?target:GameArchive(GameAsset(current));
  var files=GameDiff(target,previous,repair);
  var changes=files.Where(f=>f.Status!="same"&&f.Status!="protected").ToArray();
  var review=Hash(Json(new object[]{Root,Data,current,tag,metaBefore,started,running,repair,files.Select(f=>new[]{f.Name,f.Before,f.After,f.Status}).ToArray()}));
  if(preview)return O("review",review,"tag",tag,"cycle",running,"repair",repair,"same",files.Count(f=>f.Status=="same"),
   "protected",files.Where(f=>f.Status=="protected").Select(f=>f.Name).ToArray(),"changes",changes.Select(f=>O("file",f.Name,"status",f.Status)).ToArray());
  var conflicts=changes.Where(f=>f.Status=="local"||f.Status=="removed").ToArray();
  if(automatic&&conflicts.Length>0){
   ServerNote="Local changes need review";Log("VI:MP update paused: "+conflicts.Length+" local changes need review.");return ServerNote;
  }
  Must(automatic||a.S("review")==review&&a.B("cycle")==running,"Files or server changed. Verify again.");
  var replace=new HashSet<string>(a.A("replace").OfType<string>());
  foreach(var f in conflicts)if(!replace.Contains(f.Name)){
   Must(repair||!Regex.IsMatch(f.Name,@"(?i)^cs/|^vimp-server\.exe$|\.(dll|exe)$"),"Core files must match. Cancel to keep your build.");
   f.Status="keep";
  }
  Must(changes.Any(f=>f.Status!="keep"),"No files selected");
  Must(Running()==running&&Started==started&&Retry==0&&DiskDigest(metadata)==metaBefore&&InstalledVersion()==current,"Server changed. Verify again.");
  if(running)Stop(false,true);
  CommitGame(files,metadata,metaBefore,tag.Substring(1));
  if(!repair){ServerRelease=new D();ServerNote="Up to date · "+tag;}
  if(running)Start(true);
  return (repair?"Repaired ":"Installed ")+tag+" · "+changes.Count(f=>f.Status!="keep")+" files · "+changes.Count(f=>f.Status=="keep")+" kept";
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
  Audit("scheduler",GamePackage(O("tag",tag),false,true).ToString());
 }
 static void ApplyPanelAuto(bool immediate){
  if(WorkerMode()||!State.B("panelAuto")||Pending||Closing||Running()||Retry!=0||Manager!=""||PanelRelease.S("tag")==""||(State.S("panelTiming")=="now")!=immediate)return;
  Self(PanelRelease);Audit("scheduler","Installed VxAdmin "+PanelRelease.S("tag"));
 }
 // Independent schedules. A local rescan or a detected game version change
 // must never start a round of GitHub resource requests.
 static void ScheduleChecks(long now){
  if(Busy||Pending||Stopping||Closing||now-Started<=2200||now<NextCheck&&now<NextResourceCheck)return;
  lock(Gate){
   if(Busy||Pending||Stopping||Closing)return;
   bool builds=now>=NextCheck,resources=now>=NextResourceCheck&&(Due==0||Due-now>60000);
   if(!builds&&!resources)return;
   if(builds)NextCheck=now+21600000;
   if(resources)NextResourceCheck=now+300000;
   Busy=true;
   Background(()=>AutoCheck(builds,resources));
  }
 }
 static void AutoCheck(bool builds,bool resources){
  try{
   if(builds){CheckVersions();ApplyServerAuto(true);ApplyPanelAuto(true);}
   if(resources&&!Pending&&!Closing){
    scanningResources=true;
    PollLinks();
   }
  }finally{scanningResources=false;lock(Gate){Busy=false;}}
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
   if(op=="versions"){
    string target=a.S("target");Must(target=="panel"||target=="server","Select an update target");
    GitCheck(target);
    CheckVersions(target);return "Version check complete";
   }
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
   else if(op=="serverVerify")return GamePackage(a,true,false);
   else if(op=="serverUpdate")result=GamePackage(a,false,false);
   else if(op=="check"){
    GitCheck("resources");
    lock(Gate){CatalogUntil=0;if(Live())Job("refresh",new D(),who);else Inventory();}
    result="Resources refreshed";
   }
   else result=ResourceAction(a);
   if(!(new[]{"preview","compare","discover"}.Contains(op)))Audit(who,op+" "+a.S("name")+" "+result);
   return result;
  }catch(Exception e){if(!(e is Notice))Log("Maintenance: "+e.Message);throw;}
  finally{lock(Gate){Busy=false;}}
 }

}
