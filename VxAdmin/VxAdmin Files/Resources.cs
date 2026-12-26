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
 // Read declarations only. Never evaluate resource code or return source lines.
 static readonly Regex InputTokens=new Regex(
  @"--\[(?<eq>=*)\[[\s\S]*?\]\k<eq>\]|--[^\r\n]*|//[^\r\n]*|/\*[\s\S]*?\*/|\[(?<br>=*)\[[\s\S]*?\]\k<br>\]|""(?:\\.|[^""\\\r\n])*""|'(?:\\.|[^'\\\r\n])*'|[a-zA-Z_0-9]+|[^\s]",
  RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(300));
 static string InputLiteral(string token){
  return token.Length>2&&(token[0]=='\''||token[0]=='"')?token.Substring(1,token.Length-2):"";
 }
 static string VirtualKeyLabel(string token){
  int n;bool hex=token.StartsWith("0x",StringComparison.OrdinalIgnoreCase);
  if(!Int32.TryParse(hex?token.Substring(2):token,hex?NumberStyles.HexNumber:NumberStyles.Integer,CultureInfo.InvariantCulture,out n)||n<1||n>255)return "";
  if(n>=48&&n<=57||n>=65&&n<=90)return ((char)n).ToString();
  if(n>=112&&n<=135)return "F"+(n-111);
  if(n>=96&&n<=105)return "NUMPAD"+(n-96);
  switch(n){
   case 9:return "TAB";case 13:return "ENTER";case 16:return "SHIFT";case 17:return "CTRL";
   case 18:return "ALT";case 32:return "SPACE";case 36:return "HOME";case 46:return "DELETE";
   default:return "VK 0x"+n.ToString("X2");
  }
 }
 static string[] CommandNames=new string[0];
 static long NextCommandScan;
 static bool ScanningCommands;
 // Status holds Gate. Never scan resource files on the panel request thread.
 static void IncludeCommands(D state){
  if(!ScanningCommands&&Now()>=NextCommandScan){
   ScanningCommands=true;
   System.Threading.ThreadPool.QueueUserWorkItem(delegate{
    var names=new List<string>();
    try{
     foreach(var group in FindDirs(ResourcesRoot()).GroupBy(Path.GetFileName,StringComparer.OrdinalIgnoreCase)){
      string name=group.Key;
      if(group.Count()!=1||!Regex.IsMatch(name,@"^[a-zA-Z0-9_-][\w.-]{0,99}$"))continue;
      try{
       var scan=ScanCommands(name,OwnResource(name)?Safe(Target):Safe(group.First()));
       if(((string[])scan["commands"]).Length>0)names.Add(name);
      }catch(Exception){/* Unreadable or removed resource. */}
     }
    }catch(Exception){/* The server folder may be offline. */}
    finally{lock(Gate){
     CommandNames=names.ToArray();
     NextCommandScan=Now()+300000;
     ScanningCommands=false;
    }}
   });
  }
  state["commandNames"]=CommandNames;
  state["scanningCommands"]=ScanningCommands;
 }
 static object ResourceCommands(string name){
  var dir=OwnResource(name)?Safe(Target):ResourceDir(name);
  return ScanCommands(name,dir);
 }
 static D ScanCommands(string name,string dir){
  Must(Directory.Exists(dir)&&String.Equals(Path.GetFileName(dir),name,StringComparison.OrdinalIgnoreCase),"Resource unavailable");
  var commands=new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
  var keys=new SortedDictionary<string,string>(StringComparer.OrdinalIgnoreCase);
  var commandDefaults=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  bool commandFromConfig=false;
  var folders=new Stack<string>();folders.Push(dir);
  bool partialScan=false;int entries=0,bytes=0;
  var watch=Stopwatch.StartNew();
  while(folders.Count>0&&entries<1500&&bytes<6000000&&watch.ElapsedMilliseconds<1200){
   foreach(var path in Directory.EnumerateFileSystemEntries(folders.Pop())){
    if(++entries>=1500||bytes>=6000000||watch.ElapsedMilliseconds>=1200){partialScan=true;break;}
    var attr=File.GetAttributes(path);
    if((attr&FileAttributes.ReparsePoint)!=0)continue;
    var file=Path.GetFileName(path);
    if((attr&FileAttributes.Directory)!=0){
     if(!file.StartsWith(".")&&file!="node_modules"&&file!="vendor"&&file!="ui"&&file!="html")folders.Push(path);
     continue;
    }
    if(!Regex.IsMatch(file,@"(?i)\.(lua|js|mjs|ts|cs)$"))continue;
    if(new FileInfo(path).Length>1000000){partialScan=true;continue;}
    var text=File.ReadAllText(Safe(path));bytes+=text.Length*2;
    bool own=OwnResource(name);
    bool config=file=="config.lua"||file=="shared.lua";
    if(!text.Contains("Register")&&!text.Contains("[Command")&&!config)continue;
    try{
     var t=InputTokens.Matches(text).Cast<Match>().Select(m=>m.Value)
      .Where(x=>!x.StartsWith("--")&&!x.StartsWith("//")&&!x.StartsWith("/*")).ToArray();
     for(int i=0;i+2<t.Length;i++){
      if(config&&String.Equals(t[i],"command",StringComparison.OrdinalIgnoreCase)&&t[i+1]=="="){
       var value=InputLiteral(t[i+2]).TrimStart('/');
       if(Regex.IsMatch(value,@"^[\w:-]{1,64}$"))commandDefaults.Add(value);
      }
      if(own&&file=="config.lua"&&t[i+1]=="="&&Regex.IsMatch(t[i],@"^(Keybind|FullConsoleKey|noclip|reviveSelf|revivePlayer|forward|back|left|right|rise|descend|fast)$")){
       var v=InputLiteral(t[i+2]);
       if(Regex.IsMatch(v,@"^[a-zA-Z0-9_]{1,22}$"))keys[t[i]]=v.ToUpperInvariant();
      }
      if(own&&file=="server.lua"&&t[i]=="commands"&&t[i+1]=="="&&t[i+2]=="{"){
       for(int j=i+3,level=1;j+2<t.Length&&level>0;j++){
        if(t[j]=="{")level++;else if(t[j]=="}")level--;
        else if(level==1&&t[j+1]=="="&&t[j+2]=="{"&&Regex.IsMatch(t[j],@"^\w{1,64}$"))commands.Add(t[j]);
       }
      }
      if(t[i+1]!="(")continue;
      bool cmd=t[i]=="RegisterCommand"||t[i]=="Command"&&i>0&&t[i-1]=="[";
      bool raw=t[i]=="RegisterRawKeymap";
      if(!cmd&&!raw&&t[i]!="RegisterKeyMapping")continue;
      string action=InputLiteral(t[i+2]).TrimStart('/');
      if(!Regex.IsMatch(action,@"^[+\-]?[\w.:-]{1,64}$")||i+3>=t.Length||t[i+3]!=","&&t[i+3]!=")"){
       if(cmd&&i+5<t.Length&&t[i+3]=="."&&String.Equals(t[i+4],"command",StringComparison.OrdinalIgnoreCase)&&t[i+5]==",")commandFromConfig=true;
       else if(!own)partialScan=true;
       continue;
      }
      if(cmd){if(!action.StartsWith("+")&&!action.StartsWith("-"))commands.Add(action);continue;}
      int depth=0,arg=1;
      for(int j=i+3;j<t.Length&&j<i+500;j++){
       if(t[j]=="("||t[j]=="{"||t[j]=="[")depth++;
       else if(t[j]==")"||t[j]=="}"||t[j]=="]"){if(--depth<0)break;}
       else if(depth==0&&t[j]==","&&++arg==4&&j+2<t.Length){
        string key=raw?VirtualKeyLabel(t[j+1]):InputLiteral(t[j+1]).ToUpperInvariant();
        if((t[j+2]==")"||t[j+2]==",")&&Regex.IsMatch(key,@"^[A-Z0-9_ .+\-]{1,24}$"))keys[action]=key;
        else partialScan=true;
        break;
       }
      }
     }
    }catch(RegexMatchTimeoutException){partialScan=true;}
   }
  }
  if(commandFromConfig){
   if(commandDefaults.Count==1)commands.Add(commandDefaults.First());
   else partialScan=true;
  }
  if(commands.Count>200||keys.Count>200||folders.Count>0)partialScan=true;
  return O("commands",commands.Take(200).ToArray(),"keys",keys.Take(200).Select(x=>O("action",x.Key,"key",x.Value)).ToArray(),"partial",partialScan);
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
  return ReadTree(link,dir,detect,raw);
 }
 static Tree ReadTree(D link,string dir,bool detect,byte[] raw){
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
const string BundledRepo="VI-MP/server-data";
 static D OfficialCatalog(bool includeCommunity=false){
  var list=(D)GitMetadata("https://resources.vimp.app/api/catalog",4000000,60);
  Must(list.N("format")==1,"Unknown VI:MP catalog format");
  var found=new D();
  foreach(var row in list.Rows("resources")){
   string name=row.S("name"),version=row.S("version");
   if((!includeCommunity&&!row.B("official"))||!ScriptName(name)||row.S("kind")!="server"||!Regex.IsMatch(name,@"\A[a-z0-9][a-z0-9_-]{1,47}\z"))continue;
   if(!ValidTag(version)||row.S("url")!="/dl/"+name+"/"+version+".zip"||!Regex.IsMatch(row.S("sha256"),@"\A[a-fA-F0-9]{64}\z"))continue;
   found.Add(name,row);
  }
  return found;
 }
 static Tree OfficialFiles(D row){
  string name=row.S("name"),prefix=name+"/",digest=row.S("sha256").ToLowerInvariant();
  string min=row.S("minVimp"),installed=InstalledVersion();
  if(Regex.IsMatch(min,TagPattern)&&installed!="")Must(Number(installed)>=Number(min),"Requires VI:MP "+min);
  byte[] raw=Download("https://resources.vimp.app"+row.S("url"),25000000);
  Must(raw.Length==row.N("size")&&Hash(raw)==digest,"VI:MP package checksum mismatch");
  var tree=new Tree{Commit=digest};
  using(var zip=new ZipArchive(new MemoryStream(raw),ZipArchiveMode.Read)){
   var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);long total=0;
   Must(zip.Entries.Count<=2000,"VI:MP package too large");
   foreach(var e in zip.Entries){
    Must(e.FullName.StartsWith(prefix,StringComparison.Ordinal)&&((e.ExternalAttributes>>16)&0xf000)!=0xa000,"Unexpected package folder or link");
    string f=e.FullName.Substring(prefix.Length);
    if(f==""||f.EndsWith("/"))continue;
    CheckInstallFile(f);total+=e.Length;
    Must(Relative(f)&&names.Add(f)&&f.Length<=200&&f.Split('/').Length<=12&&total<=100000000&&e.Length<=50000000&&
     !Regex.IsMatch(f,@"(?i)\.(exe|dll|asi|sys|bat|cmd|ps1|vbs|scr|msi|com|jar|so|dylib)$"),"Unsupported VI:MP file");
    byte[] bytes;using(var stream=e.Open())bytes=Bounded(stream,50000000);
    tree.Bytes.Add(f,bytes);tree.Files.Add(f,Blob(bytes));
   }
  }
  Must(tree.Bytes.ContainsKey("vimp-resource.json")&&tree.Bytes.ContainsKey("fxmanifest.lua"),"Missing VI:MP manifest");
  var info=(D)Parse(U.GetString(tree.Bytes["vimp-resource.json"]));
  Must(info.S("name")==name&&info.S("version")==row.S("version")&&info.S("kind")=="server","VI:MP manifest mismatch");
  return tree;
 }
 static D Publishers(){
  var repos=new D();
  for(int page=1;page<=10;page++){
   var list=(L)GitMetadata("https://api.github.com/users/BIGxMIGS/repos?per_page=100&page="+page,4000000,290,true);
   foreach(var r in list.OfType<D>()){
    string name=r.S("name");
    if(!r.B("fork")&&!r.B("archived")&&r.S("full_name")=="BIGxMIGS/"+name&&!OwnResource(name))
     repos[name.ToLowerInvariant()]=r.S("full_name");
   }
   if(list.Count<100)break;
  }
  return repos;
 }
 static bool SameText(string file,byte[] incoming){
  if(!File.Exists(Safe(file)))return false;
  if(new FileInfo(file).Length>10000000)return false;
  var bytes=File.ReadAllBytes(file);
  if(bytes.SequenceEqual(incoming))return true;
  try{return U.GetString(bytes).Replace("\r\n","\n")==U.GetString(incoming).Replace("\r\n","\n");}
  catch(DecoderFallbackException){return false;}
 }
 static string BundleStatus(D link,Tree tree,string dir){
  var baseline=Baseline(link);
  if(baseline.Count>0&&Same(baseline,tree.Files))return link.S("tag");
  if(link.S("tag")==tree.Commit)return tree.Commit;
  bool match=tree.Bytes.Where(x=>!Locked(x.Key,link)).All(x=>SameText(P(dir,x.Key),x.Value));
  if(match){
   link["tag"]=tree.Commit;
   link["files"]=tree.Files.Select(k=>(object)new L{k.Key,k.Value}).ToList();
  }
  return tree.Commit;
 }
 static string ResourceCursor="";
 static void PollLinks(){
  var dirs=FindDirs(ResourcesRoot()).Where(x=>!OwnResource(Path.GetFileName(x))&&Path.GetFileName(x)!="jdm_admin"&&
   Regex.IsMatch(Path.GetFileName(x),@"\A[a-zA-Z0-9_-][\w.-]{0,99}\z")&&
   new[]{"fxmanifest.lua","__resource.lua","vimp-resource.json"}.Any(f=>File.Exists(P(x,f))))
   .GroupBy(x=>Path.GetFileName(x),StringComparer.OrdinalIgnoreCase).Where(g=>g.Count()==1).ToDictionary(g=>g.Key,g=>g.First());
  var links=State.Rows("links").ToDictionary(l=>l.S("name"));
  var skipped=new HashSet<string>(State.A("unlinked").OfType<string>(),StringComparer.OrdinalIgnoreCase);
  if(dirs.Count==0)return;
  var hub=new D();var publishers=new D();byte[] bundle=null;
  bool discover=dirs.Keys.Any(n=>!links.ContainsKey(n)&&!skipped.Contains(n));
  if(discover||links.Values.Any(l=>l.S("source")=="catalog"))
  try{hub=OfficialCatalog(true);}catch{Log("VI:MP resource catalog unavailable");}
  if(discover)try{publishers=Publishers();}catch(ScanDeferred){}catch{Log("BIGxMIGS repository list unavailable");}
  if(discover||links.Values.Any(l=>l.S("source")=="bundle"))try{bundle=GitCached("official-resource-index",60,()=>Download("https://codeload.github.com/VI-MP/server-data/zip/refs/heads/main",64000000));}catch{Log("VI:MP server-data unavailable");}
  var stock=new HashSet<string>();
  if(bundle!=null)using(var zip=new ZipArchive(new MemoryStream(bundle),ZipArchiveMode.Read)){
   foreach(var e in zip.Entries){
    var m=Regex.Match(e.FullName,@"^[^/]+/resources/([^/]+)/fxmanifest\.lua$");
    if(m.Success)stock.Add(m.Groups[1].Value);
   }
  }
  var tags=new Map();
  // Bound the number of distinct release lookups and rotate through larger
  // installations. Bundled/catalogue entries share a single download.
  var ordered=dirs.OrderBy(x=>String.CompareOrdinal(x.Key,ResourceCursor)>0?0:1).ThenBy(x=>x.Key,StringComparer.Ordinal).ToArray();
  long deadline=Now()+25000;
  int lookups=0;string deferred="";
  foreach(var pair in ordered){
   if(Closing||Now()>deadline)break;
   string name=pair.Key,dir=pair.Value;
   ResourceCursor=name;
   D link;bool fresh=!links.TryGetValue(name,out link);
   if(fresh&&skipped.Contains(name))continue;
   try{
    if(fresh){
     var info=Metadata(dir);
     string repo=publishers.S(name.ToLowerInvariant()),source="github",folder="",version=info.S("version");
     var declared=Regex.Match(info.S("url"),@"(?i)^https://github.com/BIGxMIGS/([\w.-]+)");
     if(declared.Success){
      string project=declared.Groups[1].Value;
      if(OwnResource(project)||project=="VI-MP")continue;
      repo="BIGxMIGS/"+project;
     }
     if(repo==""&&name=="bm_appearance")repo="BIGxMIGS/bm_appearance";
     if(repo==""){
      if(hub.ContainsKey(name)&&hub.Obj(name).B("official")){source="catalog";repo="resources.vimp.app";}
      else if(stock.Contains(name)){source="bundle";repo=BundledRepo;folder="resources/"+name+"/";}
      else continue;
     }
     if(info.S("url")!=""&&!declared.Success&&!info.S("url").StartsWith("https://github.com/VI-MP/",StringComparison.OrdinalIgnoreCase))continue;
     link=O("name",name,"repo",repo,"source",source,"folder",folder,"extra",new L(),"tag",ValidTag(version)?version:"");
    }
    string tag;
    if(link.S("source")=="catalog"){
     Must(hub.ContainsKey(name)&&(link.B("community")||hub.Obj(name).B("official")),"VI:MP package unavailable");
     tag=hub.Obj(name).S("version");
    }else if(link.S("source")=="bundle"){
     Must(bundle!=null&&stock.Contains(name),"VI:MP server-data unavailable");
     var tree=ReadTree(link,dir,false,bundle);
     var snapshot=(D)Parse(Json(link));
     tag=BundleStatus(snapshot,tree,dir);
     lock(Gate){link["tag"]=snapshot.S("tag");if(snapshot.ContainsKey("files"))link["files"]=snapshot.Get("files");}
    }else{
     if(!tags.TryGetValue(link.S("repo"),out tag)){
      if(lookups>=24){if(deferred=="")deferred=name;continue;}
      lookups++;
      tags[link.S("repo")]=tag=Latest(link.S("repo"));
     }
     if(fresh){
      FetchTree(link,tag,dir,true);
      if(tag.StartsWith("v")&&link.S("tag")!=""&&!link.S("tag").StartsWith("v"))link["tag"]="v"+link.S("tag");
     }
    }
    lock(Gate){
     link.Set("latest",tag).Set("checked",Now()).Set("error","");
     if(fresh)State.A("links").Add(link);
    }
   }catch(ScanDeferred){
    if(deferred=="")deferred=name;
   }catch(Exception e){if(!fresh)lock(Gate)link.Set("error",e.Message).Set("checked",Now());}
  }
  if(deferred!=""){
   int index=Array.FindIndex(ordered,x=>x.Key==deferred);
   ResourceCursor=index==0?"":ordered[index-1].Key;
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
  string name=link.S("name"),tag;Tree next;
  bool official=link.S("source")=="catalog",bundle=link.S("source")=="bundle";
  if(official){
   var item=OfficialCatalog(link.B("community")).Obj(name);Must(item.S("name")==name,"Official package unavailable");
   tag=item.S("version");next=OfficialFiles(item);
  }else if(bundle){
   next=ReadTree(link,dir,false,Download("https://codeload.github.com/VI-MP/server-data/zip/refs/heads/main",64000000));
   tag=next.Commit;
  }else{tag=Latest(link.S("repo"));next=FetchTree(link,tag,dir,false);}
  var old=Baseline(link);
  if(old.Count==0&&!official&&!bundle&&link.S("tag")!=""){
   if(tag==link.S("tag"))old=next.Files;
   else try{old=FetchTree(link,link.S("tag"),dir,false).Files;}catch(Notice){/* Unknown baseline: keep changed files unchecked. */}
  }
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
// The catalogue and pending uploads live in the selected server's worker.
 static readonly object LibraryLock=new object(),UploadLock=new object();
 static D Choices;
 static long ChoicesUntil;
 static string LibraryWarning="";
 static bool ScriptName(string name){
  return Regex.IsMatch(name,@"\A[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,79}\z")&&Relative(name)&&!OwnResource(name)&&
   !Regex.IsMatch(name,@"(?i)^(vxconsole|jdm_admin)$");
 }
 static string GitRepo(string url){
  var match=Regex.Match(url.Trim(),@"(?i)\A(?:https://github\.com/)?([a-z0-9_-]+/[\w-][\w.-]*?)(?:\.git|/releases(?:/latest|/tag/[\w.+-]+)?)?/?\z");
  Must(match.Success,"Enter a public GitHub repository or release URL.");
  return match.Groups[1].Value;
 }
 static D Library(bool refresh){
  lock(LibraryLock){
   if(Choices!=null&&Now()<ChoicesUntil&&(!refresh||Now()<GitLibrary))return Choices;
   GitLibrary=Now()+60000;
   var items=new D();var warnings=new List<string>();
   try{
    foreach(var it in OfficialCatalog(true)){
     var row=(D)it.Value;
     row.Set("source","hub").Set("id","hub:"+it.Key);
     items[row.S("id")]=row;
    }
   }catch{warnings.Add("VI:MP catalogue unavailable");}
   L picks;
   try{
    picks=(L)GitMetadata("https://raw.githubusercontent.com/BIGxMIGS/VxAdmin/main/library.json",300000,60,true);
    Must(picks!=null&&picks.Count<=300);
   }catch{
    warnings.Add("Using bundled GitHub picks");
    picks=new L{O("name","bm_appearance","title","BM Appearance","cover","https://raw.githubusercontent.com/BIGxMIGS/bm_appearance/v0.3.8/ui/media/leonida.webp","repo","BIGxMIGS/bm_appearance","summary","Character creation, clothing, shops and saved outfits.")};
   }
   foreach(var r in picks.OfType<D>())try{
    string repo=GitRepo(r.S("repo")),name=r.S("name")==""?repo.Split('/')[1]:r.S("name");
    if(!ScriptName(name)||r.S("folder")!=""&&!Relative(r.S("folder")))continue;
    var row=O("id","git:"+name,"source","github","name",name,"repo",repo,"folder",r.S("folder"),
     "title",Cut(r.S("title")==""?name:r.S("title"),90),"summary",Cut(r.S("summary"),400),"cover",r.S("cover"),"dependencies",r.A("dependencies"));
    items[row.S("id")]=row;
   }catch{warnings.Add("Invalid GitHub pick skipped");}
   LibraryWarning=String.Join(" · ",warnings);
   Choices=items;ChoicesUntil=Now()+300000;
   return items;
  }
 }
 static HashSet<string> InstalledNames(){
  return new HashSet<string>(FindDirs(ResourcesRoot()).Select(d=>Path.GetFileName(d)),StringComparer.OrdinalIgnoreCase);
 }
 static string LibraryHelp(D row){
  if(row.S("source")=="hub")return Cut(((D)Parse(U.GetString(Download("https://resources.vimp.app/api/resources/"+row.S("name"),3000000)))).Obj("resource").S("readme"),50000);
  var readme=(D)Api(row.S("repo"),"readme");
  return Cut(U.GetString(Convert.FromBase64String(readme.S("content"))),50000);
 }
 static string UploadId,UploadWho;
 static byte[] UploadBytes;
 static bool[] UploadParts;
 static long UploadUntil;
 const int BlockSize=12000;
 static object Upload(string who,D a){
  lock(UploadLock){
   if(a.S("op")=="libUpload"){
    int size=(int)a.N("size");
    Must(size>0&&size<=25000000,"Choose a ZIP up to 25 MB.");
    Must(UploadBytes==null||UploadUntil<Now()||UploadWho==who,"Another upload is in progress.");
    UploadWho=who;UploadId=Token();UploadBytes=new byte[size];UploadParts=new bool[(size+BlockSize-1)/BlockSize];UploadUntil=Now()+600000;
    return UploadId;
   }
   Must(UploadBytes!=null&&UploadWho==who&&UploadId==a.S("token")&&UploadUntil>=Now(),"Upload expired. Choose the ZIP again.");
   if(a.S("op")=="libPart"){
    int i=(int)a.N("index",-1);Must(i>=0&&i<UploadParts.Length);
    var data=Convert.FromBase64String(a.S("data"));int offset=i*BlockSize;
    Must(data.Length==Math.Min(BlockSize,UploadBytes.Length-offset),"Incomplete ZIP block.");
    Buffer.BlockCopy(data,0,UploadBytes,offset,data.Length);UploadParts[i]=true;return true;
   }
   Must(UploadParts.All(x=>x),"Incomplete ZIP.");
   var bytes=UploadBytes;UploadBytes=null;UploadParts=null;UploadId=null;return bytes;
  }
 }
 static void CheckInstallFile(string f){
  Must(Relative(f)&&f.Length<=200&&f.Split('/').Length<=12&&
   !Regex.IsMatch(f,@"(?i)(^|/)(\.env(?:\.|$)|bridge\.json$)|\.(exe|dll|asi|sys|bat|cmd|ps1|vbs|scr|msi|com|jar|so|dylib|lnk|url|hta|reg)$"),"Unsupported package file: "+Cut(f,100));
 }
 static Tree UploadedTree(byte[] bytes){
  var tree=new Tree{Commit=Hash(bytes)};
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   Must(zip.Entries.Count>0&&zip.Entries.Count<=2000,"Invalid ZIP size.");
   var roots=zip.Entries.Where(e=>Regex.IsMatch(e.FullName,@"(^|/)(fxmanifest|__resource)\.lua$"))
    .Select(e=>e.FullName.Substring(0,e.FullName.LastIndexOf('/')+1)).Distinct().ToArray();
   Must(roots.Length==1,"Choose a ZIP containing exactly one resource manifest.");
   var names=new HashSet<string>(StringComparer.OrdinalIgnoreCase);long total=0;
   foreach(var e in zip.Entries){
    Must(((e.ExternalAttributes>>16)&0xf000)!=0xa000&&Relative(e.FullName.TrimEnd('/')),"Unsafe ZIP path or link.");
    if(e.FullName.EndsWith("/")||!e.FullName.StartsWith(roots[0],StringComparison.Ordinal))continue;
    var f=e.FullName.Substring(roots[0].Length);CheckInstallFile(f);total+=e.Length;
    Must(names.Add(f)&&total<=100000000&&e.Length<=50000000,"Duplicate or oversized ZIP entry.");
    byte[] data;using(var stream=e.Open())data=Bounded(stream,50000000);
    tree.Bytes.Add(f,data);tree.Files.Add(f,Blob(data));
   }
  }
  return tree;
 }
 static D InstallInfo(Tree tree,string name){
  Must(tree.Bytes.ContainsKey("fxmanifest.lua")||tree.Bytes.ContainsKey("__resource.lua"),"No server resource manifest.");
  foreach(string file in tree.Bytes.Keys)CheckInstallFile(file);
  var info=tree.Bytes.ContainsKey("vimp-resource.json")?(D)Parse(U.GetString(tree.Bytes["vimp-resource.json"]).TrimStart('\uFEFF')):new D();
  Must(info!=null&&(info.S("kind")==""||info.S("kind")=="server"),"Only server resources are supported.");
  Must(info.S("name")==""||info.S("name")==name,"Use the resource name from its manifest: "+info.S("name"));
  var installed=InstalledNames();
  Must(!installed.Contains(name),"Already installed. Use the resource updater.");
  string manifest=U.GetString(tree.Bytes[tree.Bytes.ContainsKey("fxmanifest.lua")?"fxmanifest.lua":"__resource.lua"]);
  var deps=new HashSet<string>(info.A("dependencies").OfType<string>(),StringComparer.OrdinalIgnoreCase);
  foreach(Match dep in Regex.Matches(manifest,@"(?im)^\s*dependency\s*\(?\s*['""]([\w.-]+)['""]"))deps.Add(dep.Groups[1].Value);
  foreach(Match group in Regex.Matches(manifest,@"(?im)^\s*dependencies\s*\(?\s*\{([^}]+)\}"))
   foreach(Match dep in Regex.Matches(group.Groups[1].Value,@"['""]([\w.-]+)['""]"))deps.Add(dep.Groups[1].Value);
  var missing=deps.Where(d=>!installed.Contains(d)).ToArray();
  Must(missing.Length==0,"Install dependencies first: "+String.Join(", ",missing));
  var min=info.S("minVimp");string version=InstalledVersion();
  if(Regex.IsMatch(min,TagPattern)&&version!="")Must(Number(version)>=Number(min),"Requires VI:MP "+min);
  return info;
 }
 static D InstallPackage(string who,D a,bool owner){
  string id=a.S("id"),name=a.S("name"),source=a.S("source"),version="",folder=a.S("folder").Trim().TrimEnd('/');
  D row=null,link=null;Tree tree;
  if(id!=""){
   row=Library(false).Obj(id);Must(row.S("id")==id,"Refresh the library.");
   name=row.S("name");source=row.S("source");folder=row.S("folder");
  }else Must(owner&&(source=="zip"||source=="github"),"Web owner required.");
  Must(ScriptName(name)&&a.B("confirmed"),"Confirm a valid resource name.");
  string dest=Safe(P(ResourcesRoot(),name));
  Must(!Directory.Exists(dest)&&!File.Exists(dest)&&!InstalledNames().Contains(name),"Already installed. Use the resource updater.");
  Must(!State.Rows("links").Any(x=>String.Equals(x.S("name"),name,StringComparison.OrdinalIgnoreCase)),"A link already exists for this name.");
  if(source=="hub"){
   Must(row.B("official")||owner,"Community packages require an owner.");
   version=row.S("version");Must(version==a.S("version"),"Version changed. Refresh the library.");
   tree=OfficialFiles(row);
   link=O("source","catalog","repo","resources.vimp.app","community",!row.B("official"));
  }else if(source=="github"){
   var repo=GitRepo(row==null?a.S("url"):row.S("repo"));
   version=Latest(repo);
   Must(folder==""||Relative(folder),"Invalid subfolder.");
   link=O("source","github","name",name,"repo",repo,"folder",folder==""?"":folder+"/");
   tree=FetchTree(link,version,dest,true);
  }else{
   Must(owner&&source=="zip");tree=UploadedTree((byte[])Upload(who,a));
  }
  var info=InstallInfo(tree,name);
  if(row!=null){
   var installed=InstalledNames();Must(row.A("dependencies").OfType<string>().All(installed.Contains),"Missing dependencies. Refresh the library.");
  }
  if(source=="zip"&&a.S("url").Trim()!=""){
   var repo=GitRepo(a.S("url"));
   link=O("source","github","name",name,"repo",repo,"folder","","tag","","latest",Latest(repo),"extra",new L(),"checked",Now(),"files",new L());
  }
  if(link!=null&&source!="zip")link.Set("name",name).Set("tag",version).Set("latest",version).Set("checked",Now()).Set("extra",new L())
    .Set("files",tree.Files.Select(k=>(object)new L{k.Key,k.Value}).ToList());
  string cfg=Safe(P(Data,"server.cfg"));var before=File.ReadAllBytes(cfg);string text=U.GetString(before);
  Must(before.Length<=512000&&!text.Contains("\0"),"Check the server.cfg encoding or size.");
  bool append=a.B("ensure")&&!Regex.IsMatch(text.TrimStart('\uFEFF'),@"(?im)^[ \t]*(?:ensure|start)[ \t]+['""]?"+Regex.Escape(name)+@"['""]?(?=\s|$)");
  string nl=text.Contains("\r\n")?"\r\n":"\n";
  var after=append?U.GetBytes(text+(text.EndsWith("\n")?"":nl)+"ensure "+name+nl):before;
  string stage=Folder(P(Data,".vimp-backups","install-"+Id()));
  bool moved=false,changed=false;
  try{
   foreach(var kv in tree.Bytes){
    string path=Safe(P(stage,kv.Key));Folder(Path.GetDirectoryName(path));Write(path,kv.Value);
   }
   lock(Gate){
    Must(!Closing&&!Pending&&dest==Safe(P(ResourcesRoot(),name))&&before.SequenceEqual(File.ReadAllBytes(cfg))&&!InstalledNames().Contains(name),"Server files changed. Try again.");
    if(append)Backup(cfg);
    Directory.Move(stage,dest);moved=true;
    try{
     if(append){Write(cfg,after);changed=true;}
     if(link!=null)State.A("links").Add(link);
     Save(StateFile,State);
    }catch{
     if(link!=null)State.A("links").Remove(link);
     if(changed&&File.ReadAllBytes(cfg).SequenceEqual(after))Write(cfg,before);
     Directory.Move(dest,stage);moved=false;throw;
    }
    CatalogUntil=0;
   }
  }finally{if(!moved&&Directory.Exists(stage)){Scan(stage);Directory.Delete(stage,true);}}
  bool queued=false;
  lock(Gate){
   if(Live()&&Jobs.Count<48){
    Job("refresh",new D(),who);
    if(a.B("start")){Job("resource",O("name",name,"verb","ensure"),who);queued=true;}
   }
  }
  Audit(who,"Installed "+name+" from "+(link==null?"uploaded ZIP":link.S("repo"))+" "+tree.Commit);
  return O("name",name,"version",version!=""?version:info.S("version"),"queued",queued,"linked",link!=null,"added",append);
 }

static IEnumerable<string> ConfigPaths(string root,int depth){
  foreach(string f in Directory.GetFiles(root)){
   if(Regex.IsMatch(Path.GetFileName(f),@"(?i)^(config|settings|shared_config|config\.shared)\.(lua|json|js|cfg|ini)$")&&
    (File.GetAttributes(f)&FileAttributes.ReparsePoint)==0&&new FileInfo(f).Length<=1000000)yield return Safe(f);
  }
  if(depth>=2)yield break;
  foreach(string d in Directory.GetDirectories(root)){
   if(!Regex.IsMatch(Path.GetFileName(d),@"(?i)^(config|shared|settings|client|server)$")||(File.GetAttributes(d)&FileAttributes.ReparsePoint)!=0)continue;
   foreach(var path in ConfigPaths(Safe(d),depth+1))yield return path;
  }
 }
 static readonly Regex EasyLine=new Regex(@"^[ \t]*[""']?(?<key>[a-zA-Z_]\w*(?:\.\w+)*)[""']?[ \t]*[:=][ \t]*(?<val>true|false|-?\d{1,10}(?:\.\d{1,8})?|['""][a-zA-Z0-9_ .-]{0,60}['""])[ \t]*[,;]?[ \t]*(?:(?:--|//|#)[^\r\n]*)?\r?$",RegexOptions.Multiline);
 static bool PrivateSetting(string value){
  return Sensitive(value)||Regex.IsMatch(value,@"(?i)requireace|adapter|pass|key|secret|token|auth|license|database|mysql|webhook|discord|hash|credential|admin|permission|identifier|private|salt|debug|owner|serverid|dsn|pwd|email|rcon|address|host|secure|encrypt|allowlist|whitelist|role|group|(?:^|[._])ip|[a-z0-9_-]{28,}");
 }
 static string SettingDescription(string text,int start){
  var lines=new List<string>();
  while(start>0&&lines.Count<4){
   int at=text.LastIndexOf('\n',start-1);
   string line=text.Substring(at+1,start-at-1).Trim();
   var comment=Regex.Match(line,@"^(?:#|--|//)\s*(.+)$");
   if(!comment.Success)break;
   string body=comment.Groups[1].Value.Trim();
   if(body.Length>180||Sensitive(body)||Regex.IsMatch(body,@"(?i)password|secret|token|private|credentials?|://|[=]|(?:key|pass|pwd|auth)\s*:"))return "";
   lines.Insert(0,body);start=at;
  }
  return String.Join(" ",lines);
 }
 static object EasyResource(string who,D a){
  string name=a.S("name"),dir=ResourceDir(name);
  Must(ScriptName(name),"Protected resource");
  var fields=new L();var edits=a.A("changes").OfType<D>().ToDictionary(x=>x.S("id"));
  bool save=a.S("op")=="libSave";
  var before=new Dictionary<string,byte[]>();var after=new Dictionary<string,byte[]>();
  foreach(string path in ConfigPaths(dir,0).Take(20)){
   if(fields.Count>=250)break;
   string file=path.Substring(dir.Length+1).Replace('\\','/');
   byte[] raw=File.ReadAllBytes(path);string text;
   try{text=U.GetString(raw);}catch(DecoderFallbackException){continue;}
   string revision=Hash(raw);
   var output=new StringBuilder(text);bool dirty=false;
   var matches=EasyLine.Matches(text).Cast<Match>().Where(m=>!PrivateSetting(m.Value)).Take(250-fields.Count).ToArray();
   foreach(var m in matches.Reverse()){
    string key=m.Groups["key"].Value;var value=m.Groups["val"];string v=value.Value;
    if(PrivateSetting(key))continue;
    bool quoted=v[0]=='"'||v[0]=='\'';
    if(quoted&&(!v.EndsWith(v[0].ToString())||!Regex.IsMatch(key,@"(?i)(weather|language|locale|theme|label|title|name|colour|color|style|format|mode|unit|currency|command|position|font|model)$")))continue;
    if(quoted&&Regex.IsMatch(v,@"\d{6,}"))continue;
    string kind=quoted?"text":v=="true"||v=="false"?"bool":"number";
    string id=Hash(file+"\0"+revision+"\0"+value.Index).Substring(0,24);
    fields.Add(O("description",SettingDescription(text,m.Index-1),"id",id,"file",file,"key",key,"kind",kind,"value",quoted?v.Substring(1,v.Length-2):v));
    D edit;if(!save||!edits.TryGetValue(id,out edit))continue;
    string input=edit.S("value");
    Must(quoted?Regex.IsMatch(input,@"\A[a-zA-Z0-9_ .-]{0,60}\z"):kind=="bool"?input=="true"||input=="false":Regex.IsMatch(input,@"\A-?\d{1,10}(?:\.\d{1,8})?\z"),"Invalid value for "+key);
    if(quoted)input=v[0]+input+v[0];
    output.Remove(value.Index,value.Length).Insert(value.Index,input);dirty=true;edits.Remove(id);
   }
   if(dirty){
    string changed=output.ToString();
    if(file.EndsWith(".json",StringComparison.OrdinalIgnoreCase))Parse(changed.TrimStart('\uFEFF'));
    before[path]=raw;after[path]=U.GetBytes(changed);
   }
  }
  if(!save)return O("fields",fields.Cast<D>().Reverse().ToArray());
  Must(edits.Count==0&&after.Count>0,"Settings changed. Reopen Easy Setup.");
  var written=new List<string>();
  try{
   foreach(var f in after.Keys){
    Must(File.ReadAllBytes(Safe(f)).SequenceEqual(before[f]),"Config changed. Reopen Easy Setup.");
    Backup(f);Write(f,after[f]);written.Add(f);
   }
  }catch{
   foreach(string f in written)if(File.ReadAllBytes(Safe(f)).SequenceEqual(after[f]))Write(f,before[f]);
   throw;
  }
  Audit(who,"Saved resource settings for "+name);
  return "Saved and backed up. Restart the resource to apply changes.";
 }
 static object LibraryAction(string who,D a,bool owner){
  var op=a.S("op");
  if(op=="libList"){
   var items=Library(a.B("refresh"));
   return O("rows",items.Values.Where(x=>owner||((D)x).B("official")||((D)x).S("source")=="github").ToArray(),
    "github",GitStatus(),"installed",InstalledNames().ToArray(),"warning",LibraryWarning);
  }
  if(op=="libInfo"){
   var row=Library(false).Obj(a.S("id"));
   Must(row.S("name")!=""&&(owner||row.B("official")||row.S("source")=="github"));
   return LibraryHelp(row);
  }
  if(op=="libUpload"||op=="libPart"){Must(owner);return Upload(who,a);}
  // ActionFor enforces resourceSetup for both reading and saving.
  lock(Gate){Must(!Busy&&!Pending&&!Stopping&&!Closing,"Wait for the current operation.");Busy=true;}
  try{
   if(op=="libInstall")return InstallPackage(who,a,owner);
   Must(op=="libConfig"||op=="libSave");return EasyResource(who,a);
  }finally{lock(Gate)Busy=false;}
 }

 static object ResourceAction(D a){
  var name=a.S("name");string dir=ResourceDir(name),op=a.S("op");
  var link=State.Rows("links").FirstOrDefault(x=>x.S("name")==name);
  if(op=="discover")return Metadata(dir);
  if(op=="link"){
   Must(link==null||a.B("edit")&&link.S("repo")==a.S("original"),"Link changed. Reopen the updater.");
   var m=Regex.Match(a.S("url").Trim(),@"(?i)^https://github\.com/([\w-][\w.-]*/[\w-][\w.-]*?)(?:\.git|/releases(?:/latest|/tag/[\w.+-]+)?)?/?$");
   Must(m.Success,"Use a public GitHub repository URL");string repo=m.Groups[1].Value,folder=a.S("folder").Trim().TrimEnd('/'),tag=a.S("tag").Trim();
   Must((folder==""||Relative(folder))&&(tag==""||ValidTag(tag)),"Invalid subfolder or tag");
   if(link!=null&&link.S("repo")==repo&&link.S("tag")==tag&&link.S("folder").TrimEnd('/')==folder)
    return ResourceAction(O("op","protect","name",name,"extra",a.S("extra")));
   string latest=Latest(repo);
   var item=O("name",name,"repo",repo,"folder",folder==""?"":folder+"/","extra",Extra(a.S("extra")),"latest",latest,"checked",Now());
   FetchTree(item,latest,dir,true);var v=Metadata(dir).S("version").TrimStart('v');
   if(Regex.IsMatch(v,TagPattern)&&(tag==""||tag==latest&&latest.TrimStart('v')!=v)){
    foreach(var choice in new[]{"v"+v,v})try{if(choice!=latest)FetchTree(item,choice,dir,false);tag=choice;break;}catch(Notice){}
    if(tag==latest&&latest.TrimStart('v')!=v)tag="";
   }
   item["tag"]=tag;
   lock(Gate){
    if(link!=null){
     if(link.ContainsKey("previous"))item["previous"]=link.Get("previous");
     State.A("links").Remove(link);
    }
    State.A("links").Add(item);State.A("unlinked").Remove(name);Plans.Remove(name);Save(StateFile,State);
   }return "Linked "+name;
  }
  Must(link!=null,"Link missing");
  if(op=="protect"||op=="unlink"){
   lock(Gate){if(op=="unlink"){
    if(!State.ContainsKey("unlinked"))State["unlinked"]=new L();
    State.A("unlinked").Add(name);State.A("links").Remove(link);
   }else link["extra"]=Extra(a.S("extra"));Plans.Remove(name);Save(StateFile,State);}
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
