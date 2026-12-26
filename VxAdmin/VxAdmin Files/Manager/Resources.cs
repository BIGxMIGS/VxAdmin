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

 static IEnumerable<string> FindDirs(string root){
  foreach(string dir in Directory.GetDirectories(Safe(root))){
   if((File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)continue;
   if(Regex.IsMatch(Path.GetFileName(dir),@"^\[.+\]$")){foreach(var nested in FindDirs(dir))yield return nested;}
   else yield return dir;
  }
 }
 static string ResourcesRoot(){return Safe(P(Data,"resources"));}
 static string ResourceDir(string name){
  Must(Regex.IsMatch(name,@"^[a-zA-Z0-9_-][\w.-]{0,99}$")&&!OwnResource(name),"Check the resource name");
  var hits=FindDirs(ResourcesRoot()).Where(x=>Path.GetFileName(x)==name).ToArray();
  Must(hits.Length==1,"Expected one installed resource with this name");return Safe(hits[0]);
 }
 static string Small(string file){return File.Exists(Safe(file))&&new FileInfo(file).Length<500000?File.ReadAllText(file):"";}
 static D Metadata(string dir){
  string text=Small(P(dir,"fxmanifest.lua"))+"\n"+Small(P(dir,"__resource.lua"));
  var info=new D();try{info=(D)Parse(Small(P(dir,"vimp-resource.json")))??new D();}catch{}
  var v=Regex.Match(text,@"(?im)^\s*version\s*\(?\s*['""]([^'""]+)").Groups[1].Value;
  var url=Regex.Match(text,@"(?im)^\s*(?:repository|homepage|url)\s*\(?\s*['""]([^'""]+)").Groups[1].Value;
  string repo=new[]{url,info.S("repository"),info.Obj("repository").S("url"),info.S("homepage")}.FirstOrDefault(x=>Regex.IsMatch(x,@"^https://github.com/[\w.-]+/[\w.-]+(?:/releases)?/?$"));
  return O("version",v!=""?v:info.S("version"),"url",repo??"");
 }
 static L Catalog=new L();static long CatalogUntil;
 static L Inventory(){
  if(Now()<CatalogUntil)return Catalog;
  var rows=new L();try{foreach(var dir in FindDirs(ResourcesRoot())){
   var version=Metadata(dir).S("version");rows.Add(O("name",Path.GetFileName(dir),"version",version,"state","Unavailable"));
  }}catch{}CatalogUntil=Now()+10000;Catalog=rows;return rows;
 }
 static bool Relative(string file){
  return file.Length<230&&file.Split('/').All(p=>Regex.IsMatch(p,@"^[a-zA-Z0-9_@.\[\]()+ -]+$")&&!Regex.IsMatch(p,@"(?i)[. ]$|^(\.git|con|prn|aux|nul|com\d|lpt\d)(\.|$)"));
 }
 static L Extra(string text){
  var items=text.Split(',').Select(s=>s.Trim().Replace('\\','/').TrimEnd('/')).Where(s=>s!="").ToArray();
  Must(items.All(Relative),"Use relative protected paths");return items.Cast<object>().ToList();
 }
 static bool Locked(string file,D link){
  return Regex.IsMatch(file,@"(?i)config|settings|secret|credential|\.env|(^|/)(cfg|web-private|data|database|locales?|logs?|storage)(/|\.|$)|\.(cfg|ini|toml|ya?ml|sql|db|sqlite3?|pem|key)$")||
   link.A("extra").Cast<string>().Any(p=>(file+"/").StartsWith(p+"/",StringComparison.OrdinalIgnoreCase));
 }
 static string Blob(byte[] bytes){
  using(var h=SHA1.Create()){
   var pre=U.GetBytes("blob "+bytes.Length+"\0");h.TransformBlock(pre,0,pre.Length,pre,0);h.TransformFinalBlock(bytes,0,bytes.Length);return Hex(h.Hash);
  }
 }
 static Map Scan(string root){
  var result=new Map();var dirs=new Stack<string>();dirs.Push(Safe(root));long total=0;
  while(dirs.Count>0){
   foreach(var f in Directory.GetFileSystemEntries(dirs.Pop())){
    Safe(f);var name=f.Substring(root.Length+1).Replace('\\','/');Must(Relative(name),"Unsupported local path: "+name);
    if(Directory.Exists(f)){dirs.Push(f);continue;}
    total+=new FileInfo(f).Length;Must(total<=536870912&&result.Count<10000,"Resource exceeds local review limit");
    result.Add(name,Blob(File.ReadAllBytes(f)));
   }
  }
  return result;
 }
 static bool Same(Map a,Map b){return a.Count==b.Count&&a.All(p=>Header(b,p.Key)==p.Value);}
 static string Latest(string repo){
  return U.GetString(GitCached("tag:"+repo,60,()=>U.GetBytes(LatestTag(repo))));
 }
 static string LatestTag(string repo){
  Must(Regex.IsMatch(repo,@"^[\w-][\w.-]*/[\w-][\w.-]*$"),"Invalid repository");
  string url="https://github.com/"+repo+"/releases/",tag="";
  using(var r=GitRequest(url+"latest")){
   var location=r.Headers["Location"]??"";
   if(location.StartsWith(url+"tag/",StringComparison.OrdinalIgnoreCase))tag=Uri.UnescapeDataString(location.Substring(url.Length+4));
  }
  if(tag=="")tag=((D)Parse(U.GetString(Download("https://api.github.com/repos/"+repo+"/releases/latest",16000000)))).S("tag_name");
  Must(ValidTag(tag),"Invalid release tag");return tag;
 }
 static bool ValidTag(string tag){return Regex.IsMatch(tag,@"^[a-zA-Z0-9_-][\w.+-]{0,119}$");}
 sealed class Tree {
  public Map Files=new Map();public string Commit;
  public Dictionary<string,byte[]> Bytes=new Dictionary<string,byte[]>();
 }
 static Tree FetchTree(D link,string tag,string dir,bool detect){
  Must(ValidTag(tag)&&Regex.IsMatch(link.S("repo"),@"^[\w-][\w.-]*/[\w-][\w.-]*$"),"Invalid release");
  string repo=link.S("repo");
  var raw=Download("https://codeload.github.com/"+repo+"/zip/refs/tags/"+Uri.EscapeDataString(tag),64000000);
  var tree=new Tree();Must(raw.Length>62,"Empty archive");
  tree.Commit=Encoding.ASCII.GetString(raw,raw.Length-40,40);
  Must(Regex.IsMatch(tree.Commit,@"^[a-f0-9]{40}$"),"GitHub archive missing commit information");
  using(var zip=new ZipArchive(new MemoryStream(raw),ZipArchiveMode.Read)){
   Must(zip.Entries.Count>0&&zip.Entries.Count<=15000,"Invalid archive size");
   string prefix=zip.Entries[0].FullName.Split('/')[0]+"/",folder=link.S("folder");
   string local=dir.Substring(ResourcesRoot().Length+1).Replace('\\','/')+"/";
   var candidates=new List<string>{folder};
   if(detect){
    if(folder=="")candidates.AddRange(new[]{link.S("name")+"/",local,"resources/"+local});
    else if(folder==local||folder=="resources/"+local)candidates.Add("");
   }
   folder=candidates.FirstOrDefault(p=>new[]{"fxmanifest.lua","__resource.lua","vimp-resource.json"}.Any(f=>zip.GetEntry(prefix+p+f)!=null));
   Must(folder!=null,"No manifest. Select the resource subfolder inside GitHub.");
   if(detect)link["folder"]=folder;
   var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);long total=0;
   foreach(var e in zip.Entries){
    if(!e.FullName.StartsWith(prefix+folder,StringComparison.Ordinal)||e.FullName.EndsWith("/"))continue;
    string f=e.FullName.Substring(prefix.Length+folder.Length);
    total+=e.Length;Must(Relative(f)&&names.Add(f)&&((e.ExternalAttributes>>16)&0xf000)!=0xa000&&e.Length<=10000000&&total<=64000000,"Unsafe, duplicate or oversized release entry: "+Cut(f,100));
    byte[] bytes;using(var stream=e.Open())bytes=Bounded(stream,10000000);
    tree.Bytes.Add(f,bytes);tree.Files.Add(f,Blob(bytes));
   }
  }
  return tree;
 }
 static void PollLinks(){
  foreach(var link in State.Rows("links").OrderBy(x=>x.N("checked")).Take(24).ToArray()){
   try{string tag=Latest(link.S("repo"));lock(Gate)link.Set("latest",tag).Set("checked",Now()).Set("error","");}
   catch(ScanDeferred){break;}
   catch(Exception e){lock(Gate)link.Set("error",e.Message).Set("checked",Now());}
  }
  lock(Gate)if(State.A("links").Count>0)Save(StateFile,State);
 }
 sealed class Plan{
  public string Id,Dir,Tag;
  public long Expires;
  public Map Before;
  public Tree Next;
  public List<D> Rows=new List<D>();
 }
 static Dictionary<string,Plan> Plans=new Dictionary<string,Plan>();
 static Map Baseline(D link){
  var map=new Map();foreach(var item in link.A("files").OfType<L>())if(item.Count==2)map.Add((string)item[0],(string)item[1]);return map;
 }
 static D Review(D link,string dir){
  string name=link.S("name"),tag=Latest(link.S("repo"));var next=FetchTree(link,tag,dir,false);
  var old=Baseline(link);
  if(old.Count==0&&link.S("tag")!="")old=tag==link.S("tag")?next.Files:FetchTree(link,link.S("tag"),dir,false).Files;
  var local=Scan(dir);var plan=new Plan{Id=Id(),Dir=dir,Tag=tag,Expires=Now()+1800000,Before=local,Next=next};
  var names=local.Keys.Union(next.Files.Keys).ToList();
  Must(names.Distinct(StringComparer.OrdinalIgnoreCase).Count()==names.Count,"Filename case conflict");
  foreach(string f in names){
   string l=Header(local,f),n=Header(next.Files,f),o=Header(old,f);bool locked=Locked(f,link);
   if(!locked&&l!=""&&l!=n&&Regex.IsMatch(f,@"(?i)\.(lua|[mc]?js|ts|jsx|tsx|json|css|html?|md|txt|xml|svg|vue|scss|sh|bat|ps1|csv)$")&&new FileInfo(P(dir,f)).Length<=10000000){
    try{
     string text=U.GetString(File.ReadAllBytes(P(dir,f))).Replace("\r\n","\n");var alternatives=new[]{Blob(U.GetBytes(text)),Blob(U.GetBytes(text.Replace("\n","\r\n")))};
     if(alternatives.Contains(n))l=n;else if(alternatives.Contains(o))l=o;
    }catch(DecoderFallbackException){}
   }
   if(l==n)continue;
   string kind=locked?"keep":l==""?"add":n==""?(o==l?"remove":"keep"):l!=o?"conflict":"replace";
   plan.Rows.Add(O("file",f,"kind",kind,"locked",kind=="keep"));
  }
  Plans.Clear();Plans[name]=plan;
  lock(Gate){link.Set("latest",tag).Set("checked",Now()).Set("error","");Save(StateFile,State);}
  return O("id",plan.Id,"rows",plan.Rows,"name",name,"tag",tag,"commit",next.Commit,"baseline",old.Count>0);
 }
 static D CompareBytes(byte[] a,byte[] b){
  var result=O("local",a.Length,"release",b.Length);
  if(a.Length+b.Length>1200000||a.Contains((byte)0)||b.Contains((byte)0))return result;
  var left=Encoding.UTF8.GetString(a).Replace("\r\n","\n").Split('\n');var right=Encoding.UTF8.GetString(b).Replace("\r\n","\n").Split('\n');
  var rows=new L();int i=0,j=0,total=0;
  while((i<left.Length||j<right.Length)&&rows.Count<300&&total<60000){
   if(i<left.Length&&j<right.Length&&left[i]==right[j]){i++;j++;continue;}
   bool add=j<right.Length&&(i==left.Length||Array.IndexOf(right,left[i],j,Math.Min(12,right.Length-j))>=0);
   string text=Cut(add?right[j++]:left[i++],500);total+=text.Length;rows.Add(new object[]{add?"+":"-",add?j:i,text});
  }
  return result.Set("rows",rows).Set("truncated",i<left.Length||j<right.Length);
 }
 static void CopyOne(string from,string to,string name){
  var dest=Safe(P(to,name));Folder(Path.GetDirectoryName(dest));File.Copy(Safe(P(from,name)),dest);
 }
 static string ApplyFiles(D a,D link,string dir,Plan plan){
  bool rollback=a.S("op")=="rollback";
  var current=Scan(dir);var selected=new HashSet<string>();
  D meta;
  string backupRoot=Folder(P(Data,".vimp-backups")),id=Id(),backup=P(backupRoot,id),stage=backup+".stage";
  string src="";Map restored=null;
  if(rollback){
   Must(!Running()&&Retry==0,"Stop VI:MP first");
   var prev=link.Obj("previous");Must(Regex.IsMatch(prev.S("id"),"^[0-9a-f-]{32,36}$"),"No backup available");
   src=Safe(P(backupRoot,prev.S("id")));restored=Scan(src);
   meta=O("tag",prev.S("tag"),"files",prev.Get("files"),"partial",prev.N("partial"));
  }else{
   Must(Same(current,plan.Before),"Local files changed. Review again.");
   foreach(var index in a.A("selected")){
    Must(index is int&&(int)index>=0&&(int)index<plan.Rows.Count,"Invalid selection");
    var row=plan.Rows[(int)index];string f=row.S("file");
    Must(!row.B("locked")&&!Locked(f,link)&&selected.Add(f),"Protected or duplicate file");
   }
   Must(selected.Count>0,"Select at least one change");
   var baseline=new Map(plan.Next.Files);
   foreach(var row in plan.Rows.Where(r=>r.S("kind")=="remove"&&!selected.Contains(r.S("file"))))baseline[row.S("file")]=current[row.S("file")];
   meta=O("tag",plan.Tag,"files",baseline.Select(k=>(object)new L{k.Key,k.Value}).ToList(),"partial",plan.Rows.Count(r=>!r.B("locked"))-selected.Count);
  }
  var cycle=!rollback&&a.B("cycle");long started=Started;
  Must(Running()==cycle&&Retry==0&&(!cycle||Live()),"Server status changed. Review again.");
  Folder(stage);
  try{
   foreach(string f in current.Keys)if(rollback?Locked(f,link):!selected.Contains(f))CopyOne(dir,stage,f);
   if(rollback){
    foreach(string f in restored.Keys)if(!Locked(f,link))CopyOne(src,stage,f);
   }else foreach(string f in selected)if(plan.Next.Bytes.ContainsKey(f)){
    var dest=Safe(P(stage,f));Folder(Path.GetDirectoryName(dest));Write(dest,plan.Next.Bytes[f]);
   }
   Must(Running()==cycle&&Started==started&&Retry==0&&Same(current,Scan(dir)),"Files or server changed. Review again.");
   if(cycle)Stop(false,true);
   Must(!Running()&&Retry==0&&ResourceDir(link.S("name"))==dir&&Same(current,Scan(dir)),"Local files changed during shutdown. Server left offline.");
   var previous=O("id",id,"tag",link.S("tag"),"files",link.Get("files"),"partial",link.N("partial"));
   var saved=(D)Parse(Json(link));
   Directory.Move(dir,backup);
   try{
    Directory.Move(stage,dir);
    lock(Gate){foreach(var kv in meta)link[kv.Key]=kv.Value;link["previous"]=previous;Save(StateFile,State);}
   }catch{
    lock(Gate){link.Clear();foreach(var kv in saved)link[kv.Key]=kv.Value;}
    if(Directory.Exists(dir))Directory.Move(dir,stage);
    Directory.Move(backup,dir);throw;
   }
   CatalogUntil=0;Plans.Clear();
   if(cycle)Start(true);
   return "Installed · backup "+id;
  }finally{if(Directory.Exists(stage)){Scan(stage);Directory.Delete(stage,true);}}
 }
 static object ResourceAction(D a){
  var name=a.S("name");string dir=ResourceDir(name),op=a.S("op");
  var link=State.Rows("links").FirstOrDefault(x=>x.S("name")==name);
  if(op=="discover")return Metadata(dir);
  if(op=="link"){
   Must(link==null,"Already linked");
   var m=Regex.Match(a.S("url").Trim(),@"(?i)^https://github\.com/([\w-][\w.-]*/[\w-][\w.-]*?)(?:\.git|/releases(?:/latest|/tag/[\w.+-]+)?)?/?$");
   Must(m.Success,"Use a public GitHub repository URL");string repo=m.Groups[1].Value,folder=a.S("folder").Trim().TrimEnd('/'),tag=a.S("tag").Trim();
   Must((folder==""||Relative(folder))&&(tag==""||ValidTag(tag)),"Invalid subfolder or tag");
   string latest=Latest(repo);
   var item=O("name",name,"repo",repo,"folder",folder==""?"":folder+"/","extra",Extra(a.S("extra")),"latest",latest,"checked",Now());
   FetchTree(item,latest,dir,true);var v=Metadata(dir).S("version").TrimStart('v');
   if(Regex.IsMatch(v,TagPattern)&&(tag==""||tag==latest&&latest.TrimStart('v')!=v)){
    foreach(var choice in new[]{"v"+v,v})try{if(choice!=latest)FetchTree(item,choice,dir,false);tag=choice;break;}catch(Notice){}
    if(tag==latest&&latest.TrimStart('v')!=v)tag="";
   }
   item["tag"]=tag;
   lock(Gate){State.A("links").Add(item);Save(StateFile,State);}return "Linked "+name;
  }
  Must(link!=null,"Link missing");
  if(op=="protect"||op=="unlink"){
   lock(Gate){if(op=="unlink")State.A("links").Remove(link);else link["extra"]=Extra(a.S("extra"));Plans.Remove(name);Save(StateFile,State);}
   return op=="unlink"?"Link removed. Backups retained.":"Protected paths saved";
  }
  if(op=="preview")return Review(link,dir);
  if(op=="rollback")return ApplyFiles(a,link,dir,null);
  Plan plan;Must(Plans.TryGetValue(name,out plan)&&plan.Id==a.S("id")&&plan.Dir==dir&&plan.Expires>=Now()&&link.S("latest")==plan.Tag,"Preview expired. Review again.");
  if(op=="compare"){
   long index=a.N("index",-1);Must(index>=0&&index<plan.Rows.Count,"Invalid index");
   var row=plan.Rows[(int)index];var f=row.S("file");Must(!row.B("locked")&&!Locked(f,link),"Protected file");
   Must(Same(plan.Before,Scan(dir)),"Local files changed. Review again.");
   return CompareBytes(plan.Before.ContainsKey(f)?File.ReadAllBytes(P(dir,f)):new byte[0],plan.Next.Bytes.ContainsKey(f)?plan.Next.Bytes[f]:new byte[0]);
  }
  Must(op=="apply");return ApplyFiles(a,link,dir,plan);
 }

}
