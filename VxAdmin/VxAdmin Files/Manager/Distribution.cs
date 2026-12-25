using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Linq;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using L=System.Collections.Generic.List<object>;
public static partial class BM {
 const string ServerRepo="BIGxMIGS/VxAdmin";
 static string ServerDirectory(){return Folder(P(Path.GetDirectoryName(Path.GetDirectoryName(Home)),"servers"));}
 static string RecordPath(string id){Must(HexId(id,32),"Unknown server");return Safe(P(FleetRoot(),id,"node.json"));}
 static D Record(string id){var file=RecordPath(id);Must(File.Exists(file),"Server not found");var n=Read(file);Must(n.S("id")==id,"Invalid server record");return n;}
 static D LatestBuild(string channel){
  Must(channel=="stable"||channel=="beta","Choose stable or beta");
  string repo=ServerRepo;
  var rows=channel=="stable"?new L{Api(repo,"releases/latest")}:(L)Api(repo,"releases?per_page=60");
  var releases=rows.OfType<D>().Where(r=>!r.B("draft")&&r.Rows("assets").Any(a=>a.S("name")=="VxAdmin.zip")&&Regex.IsMatch(r.S("tag_name"),@"\Av\d{1,6}\.\d{1,6}\.\d{1,6}(-beta\.\d{1,6})?\z")&&(channel=="beta"||(!r.B("prerelease")&&!r.S("tag_name").Contains("-"))));
  var latest=releases.OrderByDescending(r=>Number(r.S("tag_name"))).FirstOrDefault();
  Must(latest!=null,"No compatible releases available");
  var asset=latest.Rows("assets").SingleOrDefault(r=>r.S("name")== "VxAdmin.zip");
  Must(asset!=null&&Regex.IsMatch(asset.S("digest"),@"\Asha256:[a-fA-F0-9]{64}\z"),"Missing verified release ZIP");
  return O("tag",latest.S("tag_name"),"name",asset.S("name"),"digest",asset.S("digest").Substring(7).ToLowerInvariant(),"channel",channel);
 }
 static string ContainerTemplate(D node){
  if(node.B("native"))return "";
  var folder=Folder(P(Priv,"templates",Version));
  foreach(var f in ResourceFiles){
   var file=Safe(P(folder,f));Folder(Path.GetDirectoryName(file));
   Write(file,BridgeBytes(f,File.ReadAllBytes(P(AppResource(),f)),false));
  }
  return folder;
 }
 static byte[] WorkerCode;
 static byte[] CompileWorker(){
  if(WorkerCode!=null)return WorkerCode;
  var code=new List<string>();var hooks=Read(P(Home,"Integration.json")).Rows("hooks");
  {
   foreach(string f in ManagerFiles.Where(f=>f.EndsWith(".cs"))){
    var s=File.ReadAllText(Safe(P(AppRoot(),f)),U).Replace("\r\n","\n");
    foreach(var h in hooks.Where(h=>h.S("file")==f)){
     Must(s.Contains(h.S("match")),"Incompatible VxAdmin integration in "+f+". Keep your current version.");
     s=s.Replace(h.S("match"),h.S("replacement"));
    }
    code.Add(s);
   }
  }
  code.Add(File.ReadAllText(P(Home,"Managed.txt"),U));
  var opts=new System.CodeDom.Compiler.CompilerParameters(new[]{"System.dll","System.Core.dll","System.Web.Extensions.dll","System.Net.Http.dll","System.IO.Compression.dll","System.Security.dll","System.Xml.dll"});
  opts.TempFiles=new System.CodeDom.Compiler.TempFileCollection(Priv,false);opts.OutputAssembly=P(Priv,"console-"+Id()+".dll");
  using(var c=System.CodeDom.Compiler.CodeDomProvider.CreateProvider("CSharp")){
   try{
    var result=c.CompileAssemblyFromSource(opts,code.ToArray());
    if(result.Errors.HasErrors){
     foreach(System.CodeDom.Compiler.CompilerError error in result.Errors)if(!error.IsWarning)Console.WriteLine(error.ErrorNumber+" "+error.Line+" "+error.ErrorText);
     throw new Notice("VxAdmin failed its compatibility check.");
    }
    return WorkerCode=File.ReadAllBytes(opts.OutputAssembly);
   }finally{if(File.Exists(opts.OutputAssembly))File.Delete(opts.OutputAssembly);}
  }
 }
 static bool ManagedAsset(string route,out byte[] output,out string type){
  output=null;type="application/json; charset=utf-8";
  var m=Regex.Match(route,@"\A/(manage|server)/([a-f0-9]{32})/(app\.js|style\.css|index\.html)?\z");
  if(!m.Success)return false;
  string id=m.Groups[2].Value;
  Record(id);var file=m.Groups[3].Value;if(file=="")file="index.html";
  var path=Safe(P(AppRoot(),"resource","VxAdmin","ui",file));
  type=file=="style.css"?"text/css":file=="app.js"?"application/javascript":"text/html; charset=utf-8";
  output=file=="index.html"?U.GetBytes(File.ReadAllText(path,U).Replace("<html lang=\"en\">","<html lang=\""+Locale+"\">")):File.ReadAllBytes(path);
  return true;
 }
 static void Retire(D node){
  string id=node.S("id");
  lock(FleetLock){
   if(Workers.ContainsKey(id)){
    Must(CallNode(id,O("action","retire")).B("ok"),"Stop this server first");Workers.Remove(id);
   }else Must(false,"Cannot verify process status. Resolve the server error first.");
  }
 }
 static void ReplaceServer(D old,D next){
  string id=old.S("id"),file=RecordPath(id),target=Safe(P(next.S("data"),"resources","VxAdmin"));
  var backup=Folder(P(Priv,"backups",id,Id()));

  Must(Read(Safe(P(target,"bridge.json"))).S("key")==Read(P(FleetRoot(),id,"private","config.json")).S("key"),"Choose the folder paired with this server");
  File.Copy(file,P(backup,"node.json"));
  next.Set("bridgePort",NextPort(42121));Retire(old);
  try{
   Save(file,next);StartWorker(next);
  }catch{
   old.Set("bridgePort",NextPort(42121));Save(file,old);StartWorker(old);throw;
  }
 }
static string AppRoot(){return Path.GetDirectoryName(Home);}
 static string AppResource(){return P(AppRoot(),"resource","VxAdmin");}
 static string Pair(D node){
  var key=Read(Safe(P(FleetRoot(),node.S("id"),"private","config.json"))).S("key");
  Must(key.Length>=32,"Missing VxAdmin pairing");
  return key;
 }
 static void UpgradeResource(D node){
  if(!node.ContainsKey("console"))return;
  string id=node.S("id"),data=Safe(node.S("data")),file=RecordPath(id);
  string old=Safe(P(data,"resources","VxConsole")),dest=Safe(P(data,"resources","VxAdmin")),cfg=Safe(P(data,"server.cfg"));
  Must(!Directory.Exists(dest)&&Read(Safe(P(old,"bridge.json"))).S("key")==Pair(node),"Check existing VxAdmin resource pairing before migration.");
  if(node.B("native")){
   string exe=Safe(P(node.S("root"),UnixHost?"vimp-server":"vimp-server.exe"));
   foreach(var proc in Process.GetProcessesByName("vimp-server"))using(proc){
    try{Must(!String.Equals(proc.MainModule.FileName,exe,StringComparison.OrdinalIgnoreCase),"Stop the existing game before migration.");}
    catch(InvalidOperationException){}
   }
  }else Must(!InspectContainer(node.S("cid"),id).Obj("State").B("Running"),"Stop the container first.");
  string digest=node.Obj("console").S("digest");
  Must(HexId(digest,64),"Invalid legacy package");
  var archive=File.ReadAllBytes(Safe(P(Priv,"versions",digest,"source.zip")));
  Must(Hash(archive)==digest,"Check legacy package backup");
  using(var zip=new ZipArchive(new MemoryStream(archive),ZipArchiveMode.Read)){
   foreach(var rel in ResourceFiles.Where(f=>f!="config.lua")){
    var expected=BridgeBytes(rel,Entry(zip,"VxConsole Files/resource/VxConsole/"+rel,3000000),node.B("native"));
    Must(File.ReadAllBytes(Safe(P(old,rel))).SequenceEqual(expected),"Local changes in "+rel+". Review before migrating.");
   }
  }
  var original=File.ReadAllBytes(cfg);
  var text=U.GetString(original);
  var updated=Regex.Replace(text,@"(?im)^(\uFEFF?[ \t]*(?:(?:ensure|start|stop|restart)[ \t]+[""']?|add_ace[ \t]+(?:resource\.|[^ \t\r\n]+[ \t]+)|#[ \t]*))VxConsole\b","${1}VxAdmin");
  Must(Regex.IsMatch(updated,@"(?im)^[ \t]*(?:ensure|start)[ \t]+[""']?VxAdmin\b"),"Check the existing startup entry in server.cfg.");
  var backup=Folder(P(Priv,"migration-backups",id,Id()));
  foreach(var rel in ResourceFiles.Concat(new[]{"bridge.json"})){
   var copy=P(backup,"resource",rel);Folder(Path.GetDirectoryName(copy));File.Copy(Safe(P(old,rel)),copy);
  }
  File.Copy(cfg,P(backup,"server.cfg"));File.Copy(file,P(backup,"node.json"));
  Must(File.ReadAllBytes(cfg).SequenceEqual(original),"server.cfg changed during migration");
  Directory.Move(old,dest);
  try{
   foreach(var rel in ResourceFiles.Where(f=>f!="config.lua"))
    Write(P(dest,rel),BridgeBytes(rel,File.ReadAllBytes(Safe(P(AppResource(),rel))),node.B("native")));
   Write(cfg,U.GetBytes(updated));
   if(node.B("managedRules"))node.Set("legacyRules",true);
   node.Remove("console");node.Remove("channel");Save(file,node);
  }catch{
   Write(cfg,original);
   foreach(var rel in ResourceFiles)Write(P(dest,rel),File.ReadAllBytes(P(backup,"resource",rel)));
   Directory.Move(dest,old);throw;
  }
 }
 static string InstallManager(D release){
  var bytes=Archive(ServerRepo,release,24000000);
  var targets=new Dictionary<string,bool>(StringComparer.OrdinalIgnoreCase);
  var nodes=NodeFiles().Select(Read).ToArray();
  var deferred=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
  var enabled=nodes.ToDictionary(n=>n.S("id"),n=>ResourceEnabled(n.S("data")));
  foreach(var n in nodes){
   string id=n.S("id"),record=Safe(P(FleetRoot(),id,"private","deferred-resource.json"));
   if(!enabled[id]){
    // Keep trusted template fingerprints for a later update after re-enabling.
    // Never treat the contents of a disabled game folder as trusted originals.
    if(!File.Exists(record)){
     var hashes=new D();
     foreach(var name in ResourceFiles.Where(f=>f!="config.lua"))
      hashes[name]=Hash(BridgeBytes(name,File.ReadAllBytes(Safe(P(AppResource(),name))),n.B("native")));
     Save(record,hashes);
    }
    continue;
   }
   string target=Safe(P(n.S("data"),"resources","VxAdmin"));
   if(File.Exists(record)){
    var hashes=Read(record);
    foreach(var name in ResourceFiles.Where(f=>f!="config.lua"))deferred[Safe(P(target,name))]=hashes.S(name);
   }
   Must(Read(Safe(P(target,"bridge.json"))).S("key")==Pair(n),"Check managed server pairing");
   targets.Add(target,n.B("native"));
  }
  UpdateBuild(Path.GetDirectoryName(AppRoot()),bytes,release.S("tag"),targets,()=>nodes.All(n=>{
   var status=CallNode(n.S("id"),O("action","summary"));
   return !status.B("running")&&!status.B("busy")&&ResourceEnabled(n.S("data"))==enabled[n.S("id")];
  }),deferred);
  foreach(var n in nodes.Where(n=>enabled[n.S("id")])){
   var record=Safe(P(FleetRoot(),n.S("id"),"private","deferred-resource.json"));
   if(File.Exists(record))try{File.Delete(record);}catch(IOException){Log("Deferred resource record needs cleanup");}
  }
  return "Installed VxAdmin "+release.S("tag")+" on "+targets.Count+" enabled server(s). Type /exit and reopen Start VxAdmin.bat.";
 }

}
