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
 const string BundleHash="9be541b26ac27169b5a64f6b1ac30f39db9c9a3b6f6df6c15fbbb9ad275acfba";
 static string ServerDirectory(){return Folder(P(Path.GetDirectoryName(Path.GetDirectoryName(Home)),"servers"));}
 static string RecordPath(string id){Must(HexId(id,32),"Unknown server");return Safe(P(FleetRoot(),id,"node.json"));}
 static D Record(string id){var file=RecordPath(id);Must(File.Exists(file),"Server not found");var n=Read(file);Must(n.S("id")==id,"Invalid server record");return n;}
 static D Latest(bool manager,string channel){
  Must(channel=="stable"||channel=="beta","Choose stable or beta");
  if(!manager)return O("tag","v0.2.17","digest",BundleHash,"name","VxConsole.zip","bundled",true,"channel",channel);
  string repo=ServerRepo;
  var rows=channel=="stable"?new L{Api(repo,"releases/latest")}:(L)Api(repo,"releases?per_page=60");
  var releases=rows.OfType<D>().Where(r=>!r.B("draft")&&r.Rows("assets").Any(a=>a.S("name")=="VxAdmin.zip")&&Regex.IsMatch(r.S("tag_name"),@"\Av\d{1,6}\.\d{1,6}\.\d{1,6}(-beta\.\d{1,6})?\z")&&(channel=="beta"||(!r.B("prerelease")&&!r.S("tag_name").Contains("-"))));
  var latest=releases.OrderByDescending(r=>Number(r.S("tag_name"))).FirstOrDefault();
  Must(latest!=null,"No compatible releases available");
  var asset=latest.Rows("assets").SingleOrDefault(r=>r.S("name")== "VxAdmin.zip");
  Must(asset!=null&&Regex.IsMatch(asset.S("digest"),@"\Asha256:[a-fA-F0-9]{64}\z"),"Missing verified release ZIP");
  return O("tag",latest.S("tag_name"),"name",asset.S("name"),"digest",asset.S("digest").Substring(7).ToLowerInvariant(),"channel",channel);
 }
 static string ConsoleHome(D pin){Must(HexId(pin.S("digest"),64),"Invalid console package");return Safe(P(Priv,"versions",pin.S("digest")));}
 static IEnumerable<string> ConsoleFiles(){return ManagerFiles.Concat(ResourceFiles.Select(f=>"resource/VxConsole/"+f));}
 static readonly object PackageLock=new object();
 static D Prepared;
 static long PreparedAt;
 static D ConsoleBuild(string channel,D release){
  lock(PackageLock){
   if(release==null&&channel=="stable"&&Prepared!=null&&Now()-PreparedAt<300000)return Prepared;
   var built=PrepareBuild(channel,release);
   if(release==null&&channel=="stable"){Prepared=built;PreparedAt=Now();}
   return built;
  }
 }
 static D PrepareBuild(string channel,D release){
  if(release==null)release=Latest(false,channel);
  var root=ConsoleHome(release);
  var packed=Safe(P(root,"source.zip"));
  var bytes=File.Exists(packed)?File.ReadAllBytes(packed):release.S("digest")==BundleHash?File.ReadAllBytes(P(Home,"VxConsole.zip")):Archive(Repo,release,12000000);
  Must(Hash(bytes)==release.S("digest"),"VxConsole checksum mismatch");
  using(var archive=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   foreach(var f in ConsoleFiles()){
    var content=Entry(archive,"VxConsole Files/"+f,2500000);
    var file=Safe(P(root,f));Folder(Path.GetDirectoryName(file));
    if(f=="Core.cs")Must(U.GetString(content).Contains("Version=\""+release.S("tag").Substring(1)+"\""),"VxConsole version mismatch");
    if(f.EndsWith("/fxmanifest.lua"))Must(U.GetString(content).Contains("version '"+release.S("tag").Substring(1)+"'"),"Bridge version mismatch");
    if(!File.Exists(file))Write(file,content);
    else Must(Hash(File.ReadAllBytes(file))==Hash(content),"Console cache changed. Restore its verified files.");
   }
  }
  if(!File.Exists(packed))Write(packed,bytes);
  if(NativeHost==""){
   var target=Folder(P(root,"docker-template"));
   foreach(var f in ResourceFiles){
    string dst=Safe(P(target,f));Folder(Path.GetDirectoryName(dst));
    byte[] data=File.ReadAllBytes(P(root,"resource","VxConsole",f));
    if(f=="server.lua"){
     var script=U.GetString(data).Replace("http://127.0.0.1:","http://host.docker.internal:");
     Must(script.Contains("http://host.docker.internal:"),"Unsupported Docker bridge");
     data=U.GetBytes(script);
    }
    if(!File.Exists(dst))Write(dst,data);else Must(Hash(File.ReadAllBytes(dst))==Hash(data),"Changed Docker template");
   }
  }
  lock(WorkerBuildLock)CompileConsole(release);
  return release;
 }
 static readonly Dictionary<string,byte[]> Compiled=new Dictionary<string,byte[]>();
 static byte[] CompileConsole(D pin){
  string dir=ConsoleHome(pin),digest=pin.S("digest");
  if(Compiled.ContainsKey(digest))return Compiled[digest];
  var bytes=File.ReadAllBytes(Safe(P(dir,"source.zip")));
  Must(Hash(bytes)==digest,"Invalid VxConsole archive");
  var code=new List<string>();var hooks=Read(P(Home,"Integration.json")).Rows("hooks");
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   foreach(string f in ManagerFiles.Where(f=>f.EndsWith(".cs"))){
    var s=U.GetString(Entry(zip,"VxConsole Files/"+f,2500000)).TrimStart('\uFEFF').Replace("\r\n","\n");
    foreach(var h in hooks.Where(h=>h.S("file")==f)){
     Must(s.Contains(h.S("match")),"Incompatible VxConsole integration in "+f+". Keep your current version.");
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
     throw new Notice("VxConsole failed its compatibility check.");
    }
    return Compiled[digest]=File.ReadAllBytes(opts.OutputAssembly);
   }finally{if(File.Exists(opts.OutputAssembly))File.Delete(opts.OutputAssembly);}
  }
 }
 static bool ManagedAsset(string route,out byte[] output,out string type){
  output=null;type="application/json; charset=utf-8";
  var m=Regex.Match(route,@"\A/(manage|server)/([a-f0-9]{32})/(app\.js|style\.css|index\.html)?\z");
  if(!m.Success)return false;
  string id=m.Groups[2].Value;bool admin=m.Groups[1].Value=="manage";
  var node=Record(id);var file=m.Groups[3].Value;if(file=="")file="index.html";
  var path=Safe(P(ConsoleHome(node.Obj("console")),"resource","VxConsole","ui",file));
  type=file=="style.css"?"text/css":file=="app.js"?"application/javascript":"text/html; charset=utf-8";
  if(file=="style.css"){output=U.GetBytes(File.ReadAllText(path,U)+"\n"+Read(P(Home,"Integration.json")).S("easyCss"));return true;}
  if(file!="app.js"){output=file=="index.html"?U.GetBytes(File.ReadAllText(path,U).Replace("<html lang=\"en\">","<html lang=\""+Locale+"\">")):File.ReadAllBytes(path);return true;}
  string script=File.ReadAllText(path,U);
  // Scope both normal requests and retryable staff writes to this one console.
  string pre="const vxId='"+id+"',vxAdmin="+(admin?"true":"false")+@";
const vxFetch=(url,opts)=>window.fetch(url,{...opts,body:JSON.stringify({...JSON.parse(opts.body),node:vxId,nodeAdmin:vxAdmin})});
document.addEventListener('click',event=>{
 const op=event.target.closest('button')?.dataset.op
 if(op==='vxBack'||op==='selfUpdate'||op==='vxEdit'||op==='vxOpen'){
  event.preventDefault();event.stopImmediatePropagation()
  if(!vxAdmin)return
  if(op==='vxOpen'){vxFetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'resourceFolder',folder:'server',open:true})}).then(r=>r.json()).then(j=>toast(j.error||j.data));return}
  location.href=op==='vxBack'?'/':'/#'+(op==='vxEdit'?'locations':'console')+'-'+vxId
 }
},true);
";
  script=script.Replace("\r\n","\n");
  foreach(var h in Read(P(Home,"Integration.json")).Rows("languageUI"))script=script.Replace(h.S("match"),h.S("replacement"));
  script=script.Replace("fetch('/api'","vxFetch('/api'").Replace("state.origin+'/'","state.origin+'/server/'+vxId+'/'")
   .Replace("$('nav').innerHTML=Object.entries(pages)","$('nav').innerHTML=(vxAdmin?button('vxBack','← VxAdmin')+button('selfUpdate','VxConsole updates'):'')+Object.entries(pages)")
   .Replace("if($('#paths')){","if($('#paths')){$('#paths').closest('.card').hidden=true;")
   .Replace("button('selfUpdate',tr(\"Update console\"))","(vxAdmin?button('selfUpdate','VxConsole updates'):'')")
   .Replace("button('serverUpdate',tr(\"Update server\"))","button('serverUpdate','Managed by VxAdmin')")
   .Replace("$('[data-op=selfUpdate]').disabled=!m.consoleTag||m.checking||s.busy||m.installed","document.querySelectorAll('[data-op=selfUpdate]').forEach(b=>{b.disabled=!vxAdmin});document.querySelectorAll('[data-op=serverUpdate]').forEach(b=>b.disabled=true)")
   .Replace("const controls=page==='Resources'?","const controls=page==='Resources'?(vxAdmin?button('vxEdit','Edit locations')+(state.localExplorer?button('vxOpen','Open Resources'):''):'')+");
  output=U.GetBytes(pre+script);return true;
 }
 static void Retire(D node){
  string id=node.S("id");
  lock(FleetLock){
   if(Workers.ContainsKey(id)){
    Must(CallNode(id,O("action","retire")).B("ok"),"Stop this server first");Workers.Remove(id);
   }else Must(false,"Cannot verify process status. Resolve the server error first.");
  }
 }
 static string InstalledSource(D node,string f){
  var dir=ConsoleHome(node.Obj("console"));
  return node.B("native")?P(dir,"resource","VxConsole",f):P(dir,"docker-template",f);
 }
 static void ReplaceServer(D old,D next,bool upgrade){
  string id=old.S("id"),file=RecordPath(id),target=Safe(P(next.S("data"),"resources","VxConsole"));
  var backup=Folder(P(Priv,"backups",id,Id()));
  var changed=new List<string>();
  Must(Read(Safe(P(target,"bridge.json"))).S("key")==Read(P(FleetRoot(),id,"private","config.json")).S("key"),"Choose the folder paired with this server");
  var files=ResourceFiles.Where(f=>f!="config.lua").ToArray();
  if(upgrade)foreach(var f in files){
   var dest=Safe(P(target,f));var copy=P(backup,f);
   Must(File.Exists(dest)&&Hash(File.ReadAllBytes(dest))==Hash(File.ReadAllBytes(InstalledSource(old,f))),"Local console edits detected. Restore "+f+" before updating.");
   Folder(Path.GetDirectoryName(copy));File.Copy(dest,copy);
  }
  File.Copy(file,P(backup,"node.json"));
  next.Set("bridgePort",NextPort(42121));Retire(old);
  try{
   if(upgrade)foreach(var f in files){
    Write(P(target,f),File.ReadAllBytes(InstalledSource(next,f)));changed.Add(f);
   }
   Save(file,next);StartWorker(next);
  }catch{
   foreach(var f in changed)Write(P(target,f),File.ReadAllBytes(P(backup,f)));
   old.Set("bridgePort",NextPort(42121));Save(file,old);StartWorker(old);throw;
  }
 }
 static string InstallManager(D release){
  var bytes=Archive(ServerRepo,release,24000000);
  var backup=Folder(P(Priv,"manager-backups",Id()));var files=new Dictionary<string,byte[]>();
  var install=Path.GetDirectoryName(Path.GetDirectoryName(Home));
  var allow=new[]{"Start VxAdmin.bat","VxAdmin Files/Start.ps1","VxAdmin Files/Manager/Distribution.cs","VxAdmin Files/Manager/Locations.cs","VxAdmin Files/Manager/Integration.json","VxAdmin Files/Manager/Managed.txt","VxAdmin Files/Manager/VxConsole.zip"}.Concat(ConsoleFiles().Select(x=>"VxAdmin Files/Manager/"+x));
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   foreach(string f in allow){
    var data=Entry(zip,"VxAdmin/"+f,13000000);
    if(f=="VxAdmin Files/Manager/Core.cs")Must(U.GetString(data).Contains("Version=\""+release.S("tag").Substring(1)+"\""),"VxAdmin version mismatch");
    if(f=="VxAdmin Files/Manager/VxConsole.zip")Must(bytes.Length>0&&U.GetString(Entry(zip,"VxAdmin/VxAdmin Files/Manager/Distribution.cs",2000000)).Contains("BundleHash=\""+Hash(data)+"\""),"Bundled console checksum mismatch");
    files.Add(f,data);
    var copy=P(backup,f);Folder(Path.GetDirectoryName(copy));File.Copy(Safe(P(install,f)),copy);
   }
  }
  var done=new List<string>();
  try{
   foreach(var f in files.Keys){Write(P(install,f),files[f]);done.Add(f);}
   Pending=true;
  }catch{foreach(var f in done)Write(P(install,f),File.ReadAllBytes(P(backup,f)));throw;}
  return "Installed "+release.S("tag")+". Type /exit and reopen VxAdmin. Server files were left untouched.";
 }
}
