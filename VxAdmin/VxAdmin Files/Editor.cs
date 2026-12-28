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

 static bool Sensitive(string line){
  string body=Regex.Replace(line.Trim(),@"^(#|//)\s*","");
  if(Regex.IsMatch(body,@"(?i)^setr?\s+vimp_big_map_key\s+""?\w{1,12}""?$"))return false;
  return Regex.IsMatch(line,@"(?i)passw(?:or)?d|passphrase|secret|token|credential|webhook|(?:api|license|private|access|auth|encryption)[_-]?key|connection[_-]?string|identifier[.:]|bearer\s|://[^/\s]*@|[a-f0-9]{32,}|-----BEGIN|(?:^|\s)(?:setr?|sets)\s+\S*(?:_key|_pwd|_dsn)\s")||
   Regex.IsMatch(body,@"(?i)^(?:ensure|start|stop|restart)\s+[""']?(?:VxAdmin|bm_console)\b");
 }
 static D Editor(D a){
  string path=Safe(P(Data,"server.cfg"));Must(new FileInfo(path).Length<=512000,"server.cfg exceeds 500 KB");
  var raw=File.ReadAllBytes(path);var revision=Hash(raw);
  string text=U.GetString(raw);bool bom=text.StartsWith("\ufeff",StringComparison.Ordinal);if(bom)text=text.Substring(1);
  Must(!Regex.IsMatch(text,@"\0|\r(?!\n)"),"Save server.cfg as UTF-8");
  var lines=Regex.Matches(text,@"[^\n]*\n|[^\n]+$").Cast<Match>().Select(m=>m.Value).ToArray();
  var original=lines.Select(s=>s.TrimEnd('\n','\r')).ToArray();
  if(a.S("op")=="cfgRead"){
   var visible=original.Select(s=>Sensitive(s)?null:s).ToArray();
   var masked=original.Select((s,i)=>visible[i]!=null?"":Regex.Match(s,@"(?i)^\s*(?:#\s*)?(?:set[rs]?\s+(?:sv_password|vimp_session_token)|ensure\s+(?:VxAdmin|bm_console))\b").Value.Trim()).ToArray();
   return O("revision",revision,"lines",visible,"masked",masked,"build",InstalledVersion());
  }
  Must(a.S("revision")==revision,"server.cfg changed. Reload and review again.");
  var entries=a.A("changes");Must((entries.Count>=1||a.A("order").Count>0)&&entries.Count<=500,"Choose 1 to 500 changes");
  var seen=new HashSet<int>();string nl=text.Contains("\r\n")?"\r\n":"\n",addition="";
  foreach(var e in entries.Cast<D>()){
   var n=e.N("index",-2);Must(n>=-1&&n<lines.Length&&e.ContainsKey("value"),"Invalid line number");
   int i=(int)n;
   if(i>=0){
    Must(seen.Add(i)&&!Sensitive(original[i]),"Protected or duplicate line");
    if(e["value"]==null){lines[i]="";continue;}
   }
   string value=e.S("value"),clean=value.Trim();
   Must(e["value"] is string&&value.Length<=4096&&!Regex.IsMatch(value,@"[\x00-\x08\x0a-\x1f\x7f\u2028\u2029]"),"Use one line per change");
   Must(!Sensitive(value),"Edit protected settings locally");
   Must(clean==""||Regex.IsMatch(clean,@"^(#|//|[\w.-]+\s+\S)"),"Check command syntax");
   if(Regex.IsMatch(clean,@"(?i)^set[rs]?\s"))Must(Regex.IsMatch(clean,@"(?i)^set[rs]?\s+[\w.-]+\s+\S"),"Enter a name and value");
   if(i<0)addition+=value+nl;else lines[i]=value+lines[i].Substring(original[i].Length);
  }
  if(a.A("order").Count>0){
   var all=lines.Concat(addition.Split(new[]{nl},StringSplitOptions.RemoveEmptyEntries).Select(x=>x+nl)).ToArray();
   var order=a.A("order").Select(x=>Convert.ToInt32(x)).ToArray();
   Must(order.Length==all.Length&&order.OrderBy(x=>x).SequenceEqual(Enumerable.Range(0,all.Length)),"Invalid line order");
   lines=order.Select(i=>all[i]).Where(x=>x!="").Select(x=>x.EndsWith("\n")?x:x+nl).ToArray();addition="";
  }
  string updated=String.Concat(lines);
  if(addition!="")updated+=(updated.Length>0&&!updated.EndsWith("\n")?nl:"")+addition;
  Must(updated!=text&&!String.IsNullOrWhiteSpace(updated)&&U.GetByteCount(updated)<=511997,"No changes or file size limit exceeded");
  string backup=Now()+"-"+Id()+".cfg";Write(P(Folder(P(Priv,"cfg-backups")),backup),raw);
  Must(File.ReadAllBytes(path).SequenceEqual(raw),"File changed during save");
  Write(path,U.GetBytes((bom?"\ufeff":"")+updated));return O("count",entries.Count,"backup",backup);
 }
 static D Guide;
 static long GuideExpires;
 static string ExampleDir(){return Safe(P(GitPrivate(),"cfg-examples"));}
 static string ExampleFile(string tag){
  Must(Regex.IsMatch(tag,TagPattern)&&tag.StartsWith("v")&&!tag.Contains("\n"),"Invalid example version");
  return Safe(P(ExampleDir(),tag+".json"));
 }
 static string CachedExample(string tag){
  try{
   string file=ExampleFile(tag);
   if(!File.Exists(file)||new FileInfo(file).Length>3200000)return "";
   var entry=Read(file);var text=entry.S("example");
   if(entry.S("tag")==tag&&Hash(text)==entry.S("hash")&&ParseGuide(text).Count>0)return text;
  }catch(Exception){}
  return "";
 }
 // The cache only receives the stock example from a verified server archive.
 static void CacheExample(string tag,byte[] bytes){
  try{
   if(CachedExample(tag)!="")return;
   using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
    var entry=zip.GetEntry("VI-MP-server-"+tag+"-win64/server.cfg.example");
    if(entry==null||entry.Length>500000)return;
    string text;
    using(var stream=entry.Open())text=U.GetString(Bounded(stream,500000)).TrimStart('\ufeff');
    if(ParseGuide(text).Count==0)return;
    Folder(ExampleDir());
    Save(ExampleFile(tag),O("tag",tag,"example",text,"hash",Hash(text)));
   }
  }catch(Exception){/* A missing example must not prevent server setup. */}
 }
 static string OfficialExample(string tag){
  var cached=CachedExample(tag);
  if(cached!="")return cached;
  try{GameDownload(GameAsset(tag));}catch(Exception){return "";}
  return CachedExample(tag);
 }
 static D Options(bool refresh){
  string version=InstalledVersion();
  if(!refresh&&Guide!=null&&Now()<GuideExpires&&Guide.S("version")==version)return Guide;
  string example=version==""?"":OfficialExample("v"+version);
  bool verified=example!="";
  string source=verified?"VI:MP · v"+version:"Unavailable";
  if(!verified){
   string f=Safe(P(Root,"server.cfg.example"));
   if(File.Exists(f)&&new FileInfo(f).Length<=500000){example=File.ReadAllText(f);source="Local server.cfg.example · version unverified";}
  }
  GuideExpires=Now()+(verified?21600000:60000);
  Guide=O("version",version,"source",source,"url","","verified",verified,"options",ParseGuide(example));return Guide;
 }
 static L ParseGuide(string example){
  var options=new L();string section="General",notes="",prior="";var seen=new HashSet<string>();
  foreach(string raw in example.Split('\n')){
   string line=raw.Trim();var heading=Regex.Match(line,@"^#\s*-{4,}\s*(.+)");
   if(heading.Success){section=heading.Groups[1].Value.Trim();if(section.StartsWith("Server console",StringComparison.OrdinalIgnoreCase))break;notes=prior="";continue;}
   if(line==""||line=="#"){notes="";continue;}
   string sample=Regex.Replace(line,@"^#\s*","");
   if(!Regex.IsMatch(sample,@"(?i)^(?:set[rs]?|ensure|start|stop|exec|add_ace|remove_ace|add_principal|remove_principal|endpoint_add_udp|endpoint_add_tcp|load_server_icon|load_server_banner)\s+\S+")){
    if(line.StartsWith("#"))notes=Cut(notes+" "+sample,900);continue;
   }
   var split=Regex.Split(sample,@"\s+#\s+");var cmd=split[0];var parts=Regex.Split(cmd,@"\s+");
   string key=parts[0].StartsWith("set")?parts[1]:parts[0];if(notes!="")prior=notes;
   string tip=(key=="vimp_world_mode"?"Controls pedestrians, NPCs and traffic. This sets a world mode, not a pedestrian count. ":"")+String.Join(" ",split.Skip(1))+prior;
   notes="";if(cmd.Length<=1000&&seen.Add(cmd))options.Add(O("section",section,"key",key,"cmd",cmd,"tip",String.IsNullOrWhiteSpace(tip)?"Example from VI:MP server configuration.":tip.Trim(),"locked",Sensitive(cmd)));
  }
  return options;
 }
 static D Recent;
 static long RecentUntil;
 static string OptionKey(D o){
  var parts=Regex.Split(o.S("cmd"),@"\s+");
  var verb=parts[0].ToLowerInvariant();
  if(Regex.IsMatch(verb,@"^set[rs]?$"))return "set "+parts[1].Trim('"');
  if(verb=="start")verb="ensure";
  if(Regex.IsMatch(verb,@"^(ensure|stop|exec)$"))return verb+" "+parts[1].Trim('"');
  if(verb.EndsWith("_ace")||verb.EndsWith("_principal"))return String.Join(" ",parts.Take(3));
  return verb;
 }
 static D RecentGuide(bool refresh){
  var current=Options(refresh);
  string tag="v"+current.S("version");
  Must(current.B("verified"),"Release history unavailable");
  if(!refresh&&Recent!=null&&Recent.S("tag")==tag&&Now()<RecentUntil)return Recent;
  // Compare against stable milestones to avoid counting each preview as a release.
  var cached=Directory.GetFiles(ExampleDir(),"v*.json").Select(Path.GetFileNameWithoutExtension);
  var previous=GuideTags.Concat(cached).Where(t=>Regex.IsMatch(t,TagPattern)&&!t.Contains("-")&&Number(t)<Number(tag))
   .Distinct().OrderByDescending(t=>Number(t)).Take(3).ToArray();
  int compared=0;
  var result=new D();
  var keys=new HashSet<string>(current.Rows("options").Select(OptionKey),StringComparer.OrdinalIgnoreCase);
  var next=tag;
  foreach(var prior in previous){
   var text=OfficialExample(prior);
   if(text=="")break;
   compared++;
   var priorKeys=new HashSet<string>(ParseGuide(text).Cast<D>().Select(OptionKey),StringComparer.OrdinalIgnoreCase);
   Must(priorKeys.Count>0,"Release history unavailable");
   foreach(var o in current.Rows("options"))if(keys.Contains(OptionKey(o))&&!priorKeys.Contains(OptionKey(o)))result[o.S("cmd")]=next;
   keys.IntersectWith(priorKeys);next=prior;
  }
  Must(compared>0,"Release history unavailable");
  RecentUntil=Now()+(compared==3?21600000:60000);
  Recent=O("tag",tag,"from",previous[compared-1],"added",result);
  return Recent;
 }

}
