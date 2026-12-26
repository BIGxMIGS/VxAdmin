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

 const string Version="0.3.15", Repo="BIGxMIGS/VxAdmin";
 static readonly Encoding U=new UTF8Encoding(false,true);
 static readonly object Gate=new object();
 static string Home,Priv,Config,StateFile,Root,Data,Target,Exe,Origin,Key,Template,Manager,Instance=Token();
 static D C,State,Staff,Snap=new D();
 static bool Desktop,Busy,Stopping;
 static volatile bool Closing,Pending;
 static long Ping,Started,Due,Retry,NextCheck;
 static int Peak;
 static L Logs=new L(),Jobs=new L(),Events=new L(),Samples=new L();
 sealed class D:Dictionary<string,object>{
  public object Get(string k){object v; return TryGetValue(k,out v)?v:null;}
  public string S(string k){return Get(k) as string??"";}
  public long N(string k,long def=0){var x=Get(k);return x is int||x is long?Convert.ToInt64(x):def;}
  public bool B(string k){return true.Equals(Get(k));}
  public D Obj(string k){return Get(k) as D??new D();}
  public L A(string k){return Get(k) as L??new L();}
  public IEnumerable<D> Rows(string k){return A(k).OfType<D>();}
  public D Set(string k,object v){this[k]=v;return this;}
 }
 static D O(params object[] a){var d=new D();for(int i=0;i<a.Length;i+=2)d[(string)a[i]]=a[i+1];return d;}
 static JavaScriptSerializer Serializer(){return new JavaScriptSerializer{MaxJsonLength=32000000,RecursionLimit=48};}
 static string Json(object o){return Serializer().Serialize(o);}
 static object ConvertValue(object x){
  var map=x as IDictionary<string,object>;
  if(map!=null){var d=new D();foreach(var v in map)d.Add(v.Key,ConvertValue(v.Value));return d;}
  var items=x as IList;return items==null?x:items.Cast<object>().Select(ConvertValue).ToList();
 }
 static object Parse(string s){return ConvertValue(Serializer().DeserializeObject(s));}
 static D Read(string f){return (D)Parse(File.ReadAllText(f,U));}
 static string P(params string[] p){return Path.Combine(p);}
 static string Id(){return Guid.NewGuid().ToString("N");}
 static long Now(){return DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();}
 static string Hex(byte[] b){return BitConverter.ToString(b).Replace("-","").ToLowerInvariant();}
 static string Token(){using(var rng=RandomNumberGenerator.Create()){byte[] b=new byte[32];rng.GetBytes(b);return Hex(b);}}
 static string Hash(byte[] b){using(var sha=SHA256.Create())return Hex(sha.ComputeHash(b));}
 static string Hash(string s){return Hash(U.GetBytes(s));}
 static bool Equal(string a,string b){if(a==null||b==null||a.Length!=b.Length)return false;int diff=0;for(int i=0;i<a.Length;i++)diff|=a[i]^b[i];return diff==0;}
 sealed class Notice:Exception {public Notice(string msg):base(msg){}}
 static void Must(bool b,string msg="Permission denied"){if(!b)throw new Notice(msg);}
 static string Valid(string s,int max=240){Must(!String.IsNullOrWhiteSpace(s)&&s.Length<=max&&!Regex.IsMatch(s,@"[\x00-\x1f\x7f]"),"Invalid input");return s.Trim();}
 static string Cut(string s,int n){return s.Length>n?s.Substring(0,n):s;}
 static string Safe(string f){
  f=Path.GetFullPath(f);string p=f;
  while(!String.IsNullOrEmpty(p)){
   if(File.Exists(p)||Directory.Exists(p))Must((File.GetAttributes(p)&FileAttributes.ReparsePoint)==0,"Linked paths are unsupported");
   p=Path.GetDirectoryName(p);
  }
  return f;
 }
 static string Folder(string p){Directory.CreateDirectory(Safe(p));return p;}
 static void Write(string f,byte[] b){
  Safe(f);var t=f+"."+Id()+".tmp";
  try{using(var s=new FileStream(t,FileMode.CreateNew,FileAccess.Write,FileShare.None)){s.Write(b,0,b.Length);s.Flush(true);}
   if(File.Exists(f))File.Replace(t,f,null);else File.Move(t,f);
  }finally{if(File.Exists(t))File.Delete(t);}
 }
 static void Save(string f,object d){Write(f,U.GetBytes(Json(d)));}
 static void Backup(string path){File.Copy(Safe(path),P(Priv,Path.GetFileName(path)+".before-"+Id()));}
 static void PrivateFolder(){
  var acl=new DirectorySecurity();acl.SetAccessRuleProtection(true,false);
  foreach(var sid in new[]{WindowsIdentity.GetCurrent().User,new SecurityIdentifier(WellKnownSidType.LocalSystemSid,null),new SecurityIdentifier(WellKnownSidType.BuiltinAdministratorsSid,null)})
   acl.AddAccessRule(new FileSystemAccessRule(sid,FileSystemRights.FullControl,InheritanceFlags.ContainerInherit|InheritanceFlags.ObjectInherit,PropagationFlags.None,AccessControlType.Allow));
  Safe(Priv);if(!Directory.Exists(Priv))Directory.CreateDirectory(Priv,acl);
  else Directory.SetAccessControl(Priv,acl);
 }
 static readonly string[] ResourceFiles={"fxmanifest.lua","config.lua","client.lua","server.lua","ui/app.js","ui/index.html","ui/style.css"};
 static bool OwnResource(string name){
  return String.Equals(name,"VxAdmin",StringComparison.OrdinalIgnoreCase)||String.Equals(name,"bm_console",StringComparison.OrdinalIgnoreCase);
 }
 static bool LegacyLayout {get{return Path.GetFileName(Target??"")=="bm_console";}}
static readonly string[] Locales={"en","es","de","ru","fr","pt","it","pl","nl"};
 static string Locale="en";
 static D DictionaryText=new D();
 static string T(string value){
  if(Locale=="en"||String.IsNullOrEmpty(value))return value;
  string text=value.Trim();var row=DictionaryText.A(text);int i=Array.IndexOf(Locales,Locale)-1;
  if(i<0||row.Count<=i||text=="")return value;
  return value.Replace(text,(string)row[i]);
 }
 static void ChooseLanguage(string mode){
  string path=Safe(P(Priv,"language.txt"));
  var incoming=Environment.GetEnvironmentVariable("VX_LANGUAGE");
  if(mode=="start"&&Locales.Contains(incoming)&&!File.Exists(P(Priv,"config.json")))Write(path,U.GetBytes(incoming));
  bool exists=File.Exists(path);
  if(exists){
   string current=File.ReadAllText(path,U).Trim();
   if(Locales.Contains(current))Locale=current;
  }
  if(mode=="language"||(!exists&&(mode=="setup"||mode=="desktop")&&!File.Exists(P(Priv,"config.json")))){
   Console.WriteLine("\n  VxAdmin\n  1  English\n  2  Español\n  3  Deutsch\n  4  Русский\n  5  Français\n  6  Português\n  7  Italiano\n  8  Polski\n  9  Nederlands");
   for(;;){
    string input=Ask("  Language / Idioma / Sprache / Язык / Langue [1-9] >");
    if(input=="")break;
    if(!Regex.IsMatch(input,"^[1-9]$"))continue;
    Locale=Locales[Int32.Parse(input)-1];break;
   }
   Write(path,U.GetBytes(Locale));
  }
  if(Locale=="en")return;
  var catalog=P(Home,"resource","VxAdmin","ui","index.html");
  if(!File.Exists(catalog))catalog=P(Home,"resource","bm_console","ui","index.html");
  if(!File.Exists(catalog))return;
  var html=File.ReadAllText(Safe(catalog),U);
  const string start="<script type=\"application/json\" id=\"vx-strings\">";
  int pos=html.IndexOf(start,StringComparison.Ordinal);
  if(pos<0)return;
  pos+=start.Length;
  int end=html.IndexOf("</script>",pos,StringComparison.Ordinal);
  if(end>pos)DictionaryText=(D)Parse(html.Substring(pos,end-pos));
 }

// Game traffic and the web listener are independent. Never execute a launcher to inspect it.
 static string Listing="Checking",GameEndpoint="",ListingOverride=null,NetworkSnapshot=null;
 static bool ListingRequested;
 static string Endpoint(string text){
  var m=Regex.Match(text,@"^\s*(\[[a-fA-F0-9:]+\]|(?:\d{1,3}\.){3}\d{1,3}):([0-9]{1,5})\s*$");
  IPAddress ip;int n;
  if(!m.Success||!IPAddress.TryParse(m.Groups[1].Value.Trim('[',']'),out ip)||!int.TryParse(m.Groups[2].Value,out n)||n<1||n>65535)return "";
  return (ip.AddressFamily==AddressFamily.InterNetworkV6?"["+ip+"]":ip.ToString())+":"+n;
 }
 static bool LocalGame(string address){
  IPAddress ip;int i=address.LastIndexOf(':');
  return i>0&&IPAddress.TryParse(address.Substring(0,i).Trim('[',']'),out ip)&&IPAddress.IsLoopback(ip);
 }
 static string FromStartupLine(string line){
  var m=Regex.Match(line,@"^(?:\[\d\d:\d\d:\d\d\] )?VI:MP server .* v[0-9][\w.-]* on (\S+) \(protocol ");
  return m.Success?Endpoint(m.Groups[1].Value):"";
 }
 static string PreviousGameAddress(){
  var options=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
  foreach(string file in Directory.EnumerateFiles(Root).Where(x=>Regex.IsMatch(x,@"(?i)\.(bat|cmd|ps1)$")).Take(40)){
   if(new FileInfo(file).Length>262144||(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)continue;
   foreach(var line in File.ReadLines(file)){
    if(Regex.IsMatch(line,@"(?i)^\s*@?(?:rem\b|::|#|echo\b)"))continue;
    var m=Regex.Match(line,@"(?i)\bvimp-server(?:\.exe)?[""']?\s+.*?--bind[""']?[\s,]+[""']?([0-9a-f.:\[\]]+)(?=[""'\s,)]|$)");
    string value=Endpoint(m.Groups[1].Value);
    if(value!="")options.Add(value);
   }
  }
  if(options.Count!=0)return options.Count==1?options.First():"";
  var folder=P(Data,"server-logs");if(!Directory.Exists(folder))return "";
  Safe(folder);
  foreach(var file in new DirectoryInfo(folder).EnumerateFiles("*.log").OrderByDescending(x=>x.LastWriteTimeUtc).Take(8)){
   if((file.Attributes&FileAttributes.ReparsePoint)!=0)continue;
   using(var stream=file.Open(FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete)){
    byte[] bytes=new byte[4096];
    foreach(var line in Encoding.UTF8.GetString(bytes,0,stream.Read(bytes,0,bytes.Length)).Split('\n')){
     string value=FromStartupLine(line.TrimStart('\ufeff'));
     if(value!="")return value;
    }
   }
  }
  return "";
 }
 // Mirror VI:MP's ordered exec traversal without evaluating commands or following links.
 static string ConfigEndpoint(string text,string dir,int depth,ref int budget){
  foreach(string line in text.Split('\n')){
   var m=Regex.Match(line,@"(?i)^\s*(endpoint_add_(?:tcp|udp)|exec)\s+(?:""([^""]+)""|'([^']+)'|([^\s#]+))");
   if(!m.Success)continue;
   var val=m.Groups[2].Value+m.Groups[3].Value+m.Groups[4].Value;
   if(!m.Groups[1].Value.Equals("exec",StringComparison.OrdinalIgnoreCase))return val;
   if(depth>=8||--budget<0)continue;
   try{
    if(Path.IsPathRooted(val)||val.IndexOf(':')>=0)continue;
    var path=Path.GetFullPath(P(dir,val));
    if(!path.StartsWith(Data+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))continue;
    var file=new FileInfo(Safe(path));
    if(!file.Exists||file.Length>524288)continue;
    var found=ConfigEndpoint(File.ReadAllText(path,U),file.DirectoryName,depth+1,ref budget);
    if(found!="")return found;
   }catch(IOException){}catch(UnauthorizedAccessException){}catch(ArgumentException){}catch(Notice){}
  }
  return "";
 }
 static bool WantsListing(string text){
  var m=Regex.Matches(text,@"(?im)^\s*(?:set[rs]?\s+)?sv_master\s+[""']?([^\s""'#]+)");
  return m.Count>0&&Regex.IsMatch(m[m.Count-1].Groups[1].Value,@"^(?:1|true)$");
 }
 static bool GameSetup(bool manual,bool first){
  if(Manager!=""){Must(!manual,"Network managed externally");return false;}
  var args=C.A("args");int index=args.LastIndexOf("--bind");
  string cfg=File.ReadAllText(Safe(P(Data,"server.cfg")),U);
  int budget=32;string configured=ConfigEndpoint(cfg,Data,0,ref budget);
  string existing=index>=0&&index+1<args.Count?Endpoint(args[index+1] as string??""):Endpoint(configured);
  bool requested=WantsListing(cfg);
  if(!manual&&(index>=0||configured!=""||C.B("networkReviewed"))){
   if(existing!="")Console.WriteLine("  "+T("Game address")+": "+existing);
   if(requested&&LocalGame(existing))Console.WriteLine("  "+T("Listed but local only. Run the network command."));
   return false;
  }
  string suggestion=existing;
  if(suggestion=="")try{suggestion=PreviousGameAddress();}catch(IOException){}catch(UnauthorizedAccessException){}
  string port=suggestion==""?"7788":suggestion.Substring(suggestion.LastIndexOf(':')+1);
  Console.WriteLine("\n  "+T("Game access (separate from the web panel)"));
  if(suggestion!="")Console.WriteLine("  "+T("Detected address")+": "+suggestion);
  Console.WriteLine("  "+T("1  Private: localhost only, listing off"));
  Console.WriteLine("  "+T("2  Public: all interfaces, listing on"));
  if(suggestion!="")Console.WriteLine("  "+T("3  Use detected address, keep listing settings"));
  Console.WriteLine("  "+T("Enter keeps existing settings. No firewall rules are changed."));
  while(true){
   string choice=Ask("  VI:MP >");
   if(choice==""){
    if(manual)return false;
    C["networkReviewed"]=true;return !first;
   }
   string selected;
   if(choice=="3"&&suggestion!="")selected=suggestion;
   else if(choice=="1"||choice=="2"){
    do{
     string typed=Ask("  "+T("Game port")+" ["+port+"] >");
     if(typed=="")typed=port;
     if(typed.Length>5||!typed.All(char.IsDigit)){selected="";Console.WriteLine(T("Invalid game port"));continue;}
     selected=Endpoint((choice=="1"?"127.0.0.1:":"0.0.0.0:")+typed);
     if(selected=="")Console.WriteLine(T("Invalid game port"));
    }while(selected=="");
    ListingOverride=choice=="1"?"0":"1";
    NetworkSnapshot=cfg;
   }else continue;
   if(index<0){args.Add("--bind");args.Add(selected);}
   else{Must(index+1<args.Count&&args.IndexOf("--bind")==index,"Invalid startup arguments");args[index+1]=selected;}
   C["networkReviewed"]=true;
   Console.WriteLine("  "+T("Game address")+": "+selected);
   return true;
  }
 }
 static void ResetListing(){
  Listing="Checking";GameEndpoint="";ListingRequested=false;
 }
 static void ObserveListing(string text){
  if(text.IndexOf("masterlist:",StringComparison.Ordinal)<0&&text.IndexOf("VI:MP server ",StringComparison.Ordinal)<0&&text.IndexOf("not publishing",StringComparison.Ordinal)<0)return;
  lock(Gate){
   string address=FromStartupLine(text);
   if(address!=""){ResetListing();GameEndpoint=address;return;}
   var match=Regex.Match(text,@"^(?:\[\d\d:\d\d:\d\d\] )?(?:masterlist: (.+)|server.cfg: sv_master(?:Url)? .*not publishing)$");
   if(!match.Success)return;
   string msg=match.Groups[1].Value;
   if(msg.StartsWith("off (")){Listing="Private";ListingRequested=false;return;}
   ListingRequested=true;
   if(msg=="listed (verified)")Listing="Verified";
   else if(msg=="listed (not verified)"||msg.StartsWith("sv_master 1, but"))Listing="Unverified";
   else if(msg==""||msg.StartsWith("heartbeat failed:")||msg.StartsWith("refused by"))Listing="Connection failed";
  }
 }
 static D ListingStatus(){
  bool running=Running();
  bool warning=running&&ListingRequested&&LocalGame(GameEndpoint);
  return O("status",!running?"Offline":warning&&Listing!="Connection failed"?"Unverified":Listing,
   "localOnly",warning,"port",!running||GameEndpoint==""?"":GameEndpoint.Substring(GameEndpoint.LastIndexOf(':')+1));
 }

 static void Resolve(){
  Data=Safe(C.S("cwd"));Exe=Safe(C.S("exe")==""?P(Path.GetDirectoryName(Data),"vimp-server.exe"):C.S("exe"));Root=Safe(C.S("root")==""?Path.GetDirectoryName(Exe):C.S("root"));
  Target=Safe(C.S("target"));Origin=C.S("origin");Key=C.S("key");Manager=C.S("manager");
  Must(Key.Length>=32&&C.N("bridgePort")>0&&C.N("bridgePort")<65536,"Check private/config.json");
  string resources=P(Data,"resources")+Path.DirectorySeparatorChar;
  Must(Target.StartsWith(resources,StringComparison.OrdinalIgnoreCase)&&OwnResource(Path.GetFileName(Target))&&!Home.StartsWith(resources,StringComparison.OrdinalIgnoreCase),"Keep the manager outside resources");
 }
 static void Install(bool first){
  string cfg=Safe(P(Data,"server.cfg"));
  Must(File.Exists(cfg)&&File.Exists(Exe),"Check the paths to vimp-server.exe and server/server.cfg");
  string text=File.ReadAllText(cfg,U);
  var root=Folder(P(Data,"resources"));
  var hits=FindDirs(root).Where(f=>OwnResource(Path.GetFileName(f))).ToArray();
  Must(hits.Length==0||(!first&&hits.Length==1&&String.Equals(hits[0],Target,StringComparison.OrdinalIgnoreCase)),"Found an existing VxAdmin. Use its original manager folder and private configuration.");
  bool entry=Regex.IsMatch(text,@"(?im)^\s*(?:ensure|start|restart|stop)\s+[""']?(?:VxAdmin|bm_console)\b");
  Must(!first||!entry,"VxAdmin already appears in server.cfg. Check your existing installation first.");
  var pair=O("gate",RequireGate(Community),"port",C.N("bridgePort"),"key",Key,"origin",Origin);
  string file=Safe(P(Target,"bridge.json"));
  D old=new D();if(File.Exists(file))try{old=Read(file);}catch{}
  if(!first&&Key.Length>=32&&old.S("key")==Key&&ResourceEnabled(Data))SyncPairedResource();
  bool repair=old.B("gate")!=RequireGate(Community)||old.S("key")!=Key||old.S("origin")!=Origin||old.N("port")!=C.N("bridgePort");
  if(repair)foreach(var rel in new[]{"fxmanifest.lua","server.lua"}){
   var dest=Safe(P(Target,rel));Must(!File.Exists(dest)||File.ReadAllBytes(dest).SequenceEqual(File.ReadAllBytes(P(Template,rel))),"Verify the bridge resource version before pairing.");
  }
  if(first)Backup(cfg);
  try{
   foreach(var rel in ResourceFiles){
    var dest=Safe(P(Target,rel));Folder(Path.GetDirectoryName(dest));if(!File.Exists(dest))File.Copy(P(Template,rel),dest);
   }
   if(repair){if(File.Exists(file))Backup(file);Save(file,pair);}
   if(!entry||ListingOverride!=null){
    Must(NetworkSnapshot==null||NetworkSnapshot==text,"server.cfg changed during setup");
    if(!first)Backup(cfg);
    var nl=text.Contains("\r\n")?"\r\n":"\n";
    var lines=entry?new string[0]:first?File.ReadAllLines(P(Home,"permissions.cfg")).Where(l=>(!C.B("existingServer")||l.StartsWith("add_ace resource.VxAdmin ")||l=="ensure VxAdmin")&&!text.Split('\n').Any(x=>x.Trim().Equals(l,StringComparison.OrdinalIgnoreCase))).ToArray():new[]{"ensure "+Path.GetFileName(Target)};
    if(ListingOverride!=null)lines=lines.Concat(new[]{"set sv_master "+ListingOverride}).ToArray();
    var bytes=File.ReadAllBytes(cfg);
    Must(File.ReadAllText(cfg,U)==text,"server.cfg changed during setup");
    var appended=bytes.Concat(U.GetBytes(nl+nl+"# VxAdmin"+nl+String.Join(nl,lines)+nl)).ToArray();
    if(first&&C.B("existingServer"))AttachedBytes=appended;
    Write(cfg,appended);
   }
  }catch{if(first&&hits.Length==0&&Directory.Exists(Target))foreach(var rel in ResourceFiles.Concat(new[]{"bridge.json"})){string dest=Safe(P(Target,rel));if(File.Exists(dest))File.Delete(dest);}throw;}
 }
 static string Ask(string prompt){Console.Write(T(prompt)+" ");return (Console.ReadLine()??"").Trim().Trim('"');}
 static void WindowsPackage(string root,out string version){
  var release=(D)Api("VI-MP/VI-MP","releases/latest");string tag=release.S("tag_name");
  Must(!release.B("draft")&&!release.B("prerelease")&&Regex.IsMatch(tag,@"\Av\d{1,6}\.\d{1,6}\.\d{1,6}\z"),"Expected stable VI:MP version");
  string prefix="VI-MP-server-"+tag+"-win64/";
  var bytes=Archive("VI-MP/VI-MP",Release(release,prefix.TrimEnd('/')+".zip"),140000000);
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   long total=0;
   foreach(var entry in zip.Entries){
    var name=entry.FullName;Must(name.StartsWith(prefix,StringComparison.Ordinal),"Unexpected Windows release layout");
    var rel=name.Substring(prefix.Length).TrimEnd('/');
    if(rel=="")continue;
    Must(rel.Split('/').All(s=>s!=""&&s!="."&&s!=".."&&!s.EndsWith(".")&&!s.EndsWith(" ")&&s.IndexOfAny(Path.GetInvalidFileNameChars())<0),"Unexpected release path");
    var dest=Safe(P(root,rel));Must(dest.StartsWith(root+Path.DirectorySeparatorChar,StringComparison.Ordinal),"Unsafe path");
    if(name.EndsWith("/")){Folder(dest);continue;}
    Must(entry.Length<=140000000&&(total+=entry.Length)<=500000000,"Windows build too large");
    Folder(Path.GetDirectoryName(dest));
    using(var input=entry.Open())using(var output=new FileStream(dest,FileMode.CreateNew,FileAccess.Write))input.CopyTo(output);
   }
  }
  Must(File.Exists(P(root,"vimp-server.exe"))&&File.Exists(P(root,"server","server.cfg")),"Incomplete Windows build");
  version=tag.Substring(1);
 }
static bool PrivateIp(string ip){
  var b=IPAddress.Parse(ip).GetAddressBytes();
  return b[0]==10||b[0]==192&&b[1]==168||b[0]==172&&b[1]>=16&&b[1]<=31||b[0]==100&&b[1]>=64&&b[1]<=127;
 }
 static string SuggestHost(){
  var local=LocalAddresses().Where(s=>!s.StartsWith("169.254.")).ToArray();
  try{
   using(var s=new Socket(AddressFamily.InterNetwork,SocketType.Dgram,ProtocolType.Udp)){
    s.Connect(new IPEndPoint(IPAddress.Parse("1.1.1.1"),53));
    var route=((IPEndPoint)s.LocalEndPoint).Address.ToString();
    if(local.Contains(route))return route;
   }
  }catch(SocketException){}
  return local.OrderBy(PrivateIp).FirstOrDefault()??"";
 }
 static string LocalOrigin(){
  if(Tls!=null&&!Issued&&C.B("localCertificate")&&!LocalAddresses().Contains(Url.Host))return "https://127.0.0.1:"+Url.Port;
  return Origin;
 }
 static string Answer(string title){
  for(;;){
   string reply=Prompt("  "+T(title)+"  [Y = "+T("Yes")+" / N = "+T("No")+"] >").ToLowerInvariant();
   if(reply==""||reply=="n"||reply=="no"||reply==T("No").ToLowerInvariant())return "n";
   if(reply=="y"||reply=="yes"||reply==T("Yes").ToLowerInvariant())return "y";
  }
 }
 static string Prompt(string prompt){
  Console.Write(prompt+" ");
  var answer=Console.ReadLine();Must(answer!=null,"Setup cancelled. Reopen Start VxAdmin.bat to continue.");return answer.Trim();
 }
 static string StaffHost(){
  var suggested=SuggestHost();

  Console.WriteLine(T("For remote staff, use the public IP of your VPS or a domain. Leave out https:// and the port."));
  if(suggested!=""&&PrivateIp(suggested))Console.WriteLine(T("The suggested IP is private."));
  for(;;){
   var value=Prompt("  "+T("Server IP or domain")+(suggested!=""?" ["+suggested+"]":"")+" >").ToLowerInvariant();
   if(value=="")value=suggested;
   if(HostName(value))return value;
   Console.WriteLine(T("For remote staff, use the public IP of your VPS or a domain. Leave out https:// and the port."));
  }
 }
 static void PrepareTls(string host){
  using(var trusted=Trusted(host)){
   using(var cert=trusted??LocalCertificate(host)){
    C.Set("origin","https://"+host+":"+PanelPort).Set("bind","0.0.0.0").Set("thumbprint",cert.Thumbprint)
     .Set("localCertificate",trusted==null).Set("allowedIPs",new L());
    if(trusted==null)Write(P(Home,"Staff HTTPS.cer"),cert.RawData);
   }
  }
 }
 static void CheckPorts(int gamePort=7788){
  foreach(int port in new[]{gamePort,PanelPort,40121}){
   if(port==0)continue;
   var listener=new TcpListener(port==40121?IPAddress.Loopback:IPAddress.Any,port);
   try{
    listener.ExclusiveAddressUse=true;listener.Start();
    if(port==gamePort)using(var udp=new UdpClient()){udp.ExclusiveAddressUse=true;udp.Client.Bind(new IPEndPoint(IPAddress.Any,port));}
   }catch(SocketException){throw new Notice("Port "+port+" is busy. Close the other server or panel before running setup.");}
   finally{listener.Stop();}
  }
 }
 static string SetupRules(){
  Must(Regex.IsMatch(Exe,@"^[A-Za-z]:\\")&&Exe.IndexOfAny(new[]{'%','*','?'})<0&&File.Exists(Exe),"Use a local Windows folder for VxAdmin.");
  var ps=@"$ErrorActionPreference='Stop';$made=@();try{
Import-Module (Join-Path $PSHOME 'Modules\NetSecurity\NetSecurity.psd1') -Force
$exe=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('"+Convert.ToBase64String(U.GetBytes(Exe))+@"'))
foreach($kind in "+(C.B("existingServer")?"'panel'":"'game-TCP','game-UDP','panel'")+@"){
 $panel=$kind -eq 'panel'
 $port=if($panel){40120}else{7788}
 $proto=if($kind -eq 'game-UDP'){'UDP'}else{'TCP'}
 $id='"+RuleId()+@"'
 if(!$panel){$id+='-'+$kind}
 $label=if($panel){'VxAdmin staff HTTPS (TCP 40120)'}else{'VxAdmin VI:MP '+$proto+' 7788'}
 $program=if($panel){Join-Path $PSHOME 'powershell.exe'}else{$exe}
 $rule=Get-NetFirewallRule -PolicyStore PersistentStore -Name $id -ErrorAction SilentlyContinue
 if(!$rule){
  New-NetFirewallRule -PolicyStore PersistentStore -Name $id -DisplayName $label -Direction Inbound -Action Allow -Enabled True -Program $program -Protocol $proto -LocalPort $port -Profile Any | Out-Null
  $made+=$id
 }
 $r=Get-NetFirewallRule -PolicyStore ActiveStore -Name $id
 $filter=$r|Get-NetFirewallPortFilter
 $app=$r|Get-NetFirewallApplicationFilter
 $scope=$r|Get-NetFirewallAddressFilter
 if($r.DisplayName -ne $label -or $r.Action -ne 'Allow' -or $r.Direction -ne 'Inbound' -or $r.Enabled -ne 'True' -or $app.Program -ne $program -or $filter.Protocol -ne $proto -or ($filter.LocalPort -join ',') -ne [string]$port -or ($scope.RemoteAddress -join ',') -ne 'Any'){throw 'Rule mismatch'}
}
exit 0
}catch{foreach($id in $made){Remove-NetFirewallRule -Name $id -PolicyStore PersistentStore -ErrorAction SilentlyContinue};exit 1}";
  return ps;
 }
 static void FinishRules(){
  if(!C.B("pendingRules"))return;
  Console.WriteLine(T("Allow Windows Firewall access"));
  string system=Environment.SystemDirectory;
  var info=new ProcessStartInfo(P(system,"WindowsPowerShell","v1.0","powershell.exe"),"-NoLogo -NoProfile -NonInteractive -EncodedCommand "+Convert.ToBase64String(Encoding.Unicode.GetBytes(SetupRules()))){
   UseShellExecute=true,Verb="runas",WindowStyle=ProcessWindowStyle.Hidden,WorkingDirectory=system};
  try{using(var p=Process.Start(info)){p.WaitForExit();Must(p.ExitCode==0,"Windows could not verify the firewall rules. Check Windows Firewall and reopen Start VxAdmin.bat to retry.");}}
  catch(System.ComponentModel.Win32Exception){throw new Notice("Firewall setup cancelled. Reopen Start VxAdmin.bat to retry without downloading again.");}
  C.Set("pendingRules",false).Set("managedFirewall",true);Save(Config,C);
  Console.WriteLine(T("Windows Firewall verified. Check your router or provider separately."));
 }
static string ExistingData(string input){
  input=input.Trim().Trim('"').TrimEnd('\\','/');
  if(!Regex.IsMatch(input,@"^[A-Za-z]:[\\/]")||input.Substring(2).IndexOfAny(new[]{':','%','*','?','"'})>=0)return null;
  try{
   var path=Safe(input);
   if(File.Exists(path)){
    var name=Path.GetFileName(path).ToLowerInvariant();
    if(name!="server.cfg"&&name!="vimp-server.exe")return null;
    path=Path.GetDirectoryName(path);
   }
   if(!Directory.Exists(path))return null;
   var candidates=new[]{path,P(path,"server"),String.Equals(Path.GetFileName(path),"resources",StringComparison.OrdinalIgnoreCase)?Path.GetDirectoryName(path):null};
   var matches=candidates.Where(x=>!String.IsNullOrEmpty(x)&&Path.GetDirectoryName(x)!=null&&
    File.Exists(Safe(P(x,"server.cfg")))&&Directory.Exists(Safe(P(x,"resources")))&&
    File.Exists(Safe(P(Path.GetDirectoryName(x),"vimp-server.exe")))).ToArray();
   return matches.Length==1?matches[0]:null;
  }catch(ArgumentException){return null;}catch(IOException){return null;}
 }
 static void CheckExistingStopped(){
  foreach(var proc in Process.GetProcessesByName("vimp-server"))using(proc){
   string file;
   try{file=proc.MainModule.FileName;}catch(InvalidOperationException){continue;}
   catch(System.ComponentModel.Win32Exception){throw new Notice("Stop VI:MP before setup.");}
   Must(!String.Equals(file,Exe,StringComparison.OrdinalIgnoreCase),"Stop VI:MP before setup.");
  }
 }
 static void AttachExisting(){
  Must(!File.Exists(P(Priv,"first-login.txt")),"Existing login found. Use the original VxAdmin folder.");
  Console.WriteLine(T("Stop VI:MP before setup."));
  string data;
  for(;;){
   var path=Prompt("  "+T("Paste the folder containing vimp-server.exe, server.cfg or resources")+" >");
   Must(path!="","Setup cancelled.");
   data=ExistingData(path);
   if(data!=null)break;
   Console.WriteLine(T("Folder not recognised. Check the path and try again."));
  }
  string root=Path.GetDirectoryName(data),cfg=Safe(P(data,"server.cfg")),resources=P(data,"resources");
  string password=Token().Substring(0,32),user="admin-"+Token().Substring(0,12);
  C=O("root",root,"cwd",data,"target",P(resources,"VxAdmin"),"exe",P(root,"vimp-server.exe"),"args",new L{"--cfg",cfg},
   "bridgePort",40121,"key",Token(),"accounts",new L{Account(user,password,"owner")},"recover",true,"networkReviewed",true,"pendingRules",true,
   "existingServer",true,"console",O("hidePeriodicStats",true,"scriptColours",true));
  Resolve();
  var before=File.ReadAllBytes(cfg);
  NetworkSnapshot=File.ReadAllText(cfg,U);
  Must(NetworkSnapshot.IndexOf('\0')<0&&NetworkSnapshot.IndexOf('\uFFFD')<0&&!(before.Length>1&&(before[0]==255||before[0]==254)),"Use UTF-8 for server.cfg.");
  Must(!Directory.Exists(Target)&&!File.Exists(Target)&&!FindDirs(resources).Any(f=>Regex.IsMatch(Path.GetFileName(f),@"(?i)^(VxAdmin|VxConsole|bm_console)$"))&&!Regex.IsMatch(NetworkSnapshot,@"(?im)^\s*(?:ensure|start|stop|restart)\s+[""']?(?:VxAdmin|VxConsole|bm_console)\b"),"Existing console found. Use its original launcher.");
  CheckExistingStopped();
  int budget=32;
  string endpoint=ConfigEndpoint(NetworkSnapshot,data,0,ref budget);
  int gamePort=endpoint==""?7788:Endpoint(endpoint)==""?0:Int32.Parse(endpoint.Substring(endpoint.LastIndexOf(':')+1));
  Must(gamePort!=PanelPort&&gamePort!=40121,"The game port conflicts with the panel or bridge.");
  if(Environment.GetEnvironmentVariable("VX_CONTROL")=="1"){
   Must(gamePort>0,"Check the game port in server.cfg.");
   C.Set("attachNode",Id()).Set("attachPort",gamePort).Set("attachPublic",!LocalGame(endpoint));
  }
  CheckPorts(gamePort);
  Console.WriteLine("  "+Exe+"\n  "+cfg+"\n  "+Target);
  Console.WriteLine(T("Back up server.cfg and append VxAdmin. Keep game files, ports and firewall settings."));
  var host=StaffHost();
  Console.WriteLine("  https://"+host+":40120/  "+T("Anyone can reach sign-in. Each staff member needs an account."));
  Console.WriteLine(T("Allow Windows Firewall access")+" · TCP 40120");
  Must(Answer("Install and start?")=="y",T("Setup cancelled."));
  CheckExistingStopped();
  Must(!Directory.Exists(Target)&&before.SequenceEqual(File.ReadAllBytes(cfg)),"server.cfg changed during setup");
  PrepareTls(host);Resolve();
  string login=P(Priv,"first-login.txt");
  LoginFile(user,password);
  try{
   Install(true);
   try{Save(Config,C);}
   catch{
    var current=File.ReadAllBytes(cfg);
    if(current.SequenceEqual(AttachedBytes)){
     Write(cfg,before);
     foreach(var rel in ResourceFiles.Concat(new[]{"bridge.json"})){
      string dest=Safe(P(Target,rel));if(File.Exists(dest))File.Delete(dest);
     }
    }
    throw;
   }
  }catch{if(!File.Exists(Config)&&File.Exists(login))File.Delete(login);throw;}
  finally{AttachedBytes=null;NetworkSnapshot=null;}
  SaveOwnerLogin(user,password);
 }
 static bool CanEnableManager(D user){
  return user!=null&&user.S("role")=="owner"&&Environment.OSVersion.Platform==PlatformID.Win32NT&&!LegacyLayout&&Manager==""&&
   String.Equals(Priv,P(Home,"private"),StringComparison.OrdinalIgnoreCase)&&
   String.Equals(Target,P(Data,"resources","VxAdmin"),StringComparison.OrdinalIgnoreCase)&&
   File.Exists(P(Home,"Manager","Distribution.cs"))&&!C.B("dockerOnly");
 }
 static string PlanManager(D user,D request){
  Must(CanEnableManager(user)&&request.B("confirmed"),"Owner confirmation required");
  bool cancel=request.B("cancel");
  Must(cancel==(C.S("enableOwner")!=""),"Refresh Settings first");
  var next=(D)Parse(Json(C));
  if(cancel){next.Remove("enableOwner");next.Remove("enableStamp");}
  else{
   Must(!Busy&&!Pending&&!Closing,"Wait for maintenance.");
   Must(User("Fleet owner")==null,"Rename the reserved Fleet owner account first.");
   next.Set("enableOwner",user.S("name")).Set("enableStamp",Stamp(user));
  }
  Backup(Config);Save(Config,next);C=next;Staff=C.Obj("staff");
  Audit(user.S("name"),cancel?"Cancelled Server Manager":"Scheduled Server Manager");
  return cancel?"Cancelled":"Restart panel";
 }
 static bool PrepareManager(){
  var owner=User(C.S("enableOwner"));
  if(!CanEnableManager(owner)||C.S("enableStamp")!=Stamp(owner)){
   C.Remove("enableOwner");C.Remove("enableStamp");Save(Config,C);
   Console.WriteLine("Owner account changed. Choose Server Manager again in Settings.");return false;
  }
  int budget=32;
  string ep=ConfigEndpoint(File.ReadAllText(Safe(P(Data,"server.cfg")),U),Data,0,ref budget);
  int port=ep==""?7788:Endpoint(ep)==""?0:Int32.Parse(ep.Substring(ep.LastIndexOf(':')+1));
  Must(port>0,"Check server.cfg game port.");
  C.Set("attachNode",Id()).Set("attachPort",port).Set("attachPublic",!LocalGame(ep));
  return true;
 }
 // First-run handoff. The existing game stays in place and retains its own bridge key.
 static void RegisterExisting(){
  string id=C.S("attachNode");
  CheckExistingStopped();
  Must(Regex.IsMatch(id,"^[a-f0-9]{32}$")&&Read(Safe(P(Target,"bridge.json"))).S("key")==Key,"Check the existing game pairing.");
  string dir=Folder(P(Priv,"servers",id)),worker=Folder(P(dir,"private"));
  var node=O("id",id,"native",true,"platform","Windows","name",Path.GetFileName(Root),
   "root",Root,"data",Data,"port",C.N("attachPort"),"public",C.B("attachPublic"),"bridgePort",C.N("bridgePort"),
   "version",InstalledVersion(),"gameHash",Hash(File.ReadAllBytes(Exe)),"managedRules",false);
  bool converted=C.S("enableOwner")!="";
  var account=converted?User(C.S("enableOwner")):C.Rows("accounts").First(u=>u.S("role")=="owner");
  var game=O("key",Key,"accounts",new L{Account("Fleet owner",Token(),"owner")},"allowedIPs",new L(),"existingServer",C.B("existingServer"));
  if(converted){
   Must(User("Fleet owner")==null,"Reserved account name");
   foreach(var u in C.Rows("accounts"))game.A("accounts").Add(u);
   foreach(var k in new[]{"staff","console","channel","recover","args","detectedVersion"})if(C.ContainsKey(k))game[k]=C[k];
   foreach(var name in new[]{"state.json","support.json","community.json","usage-choice.json"}){
    string path=Safe(P(Priv,name));
    if(File.Exists(path))Write(P(worker,name),File.ReadAllBytes(path));
   }
  }
  Save(P(worker,"config.json"),game);
  Backup(Config);
  C.Set("accounts",new L{account});
  C.Remove("enableOwner");C.Remove("enableStamp");
  Write(P(Priv,"docker.enabled"),U.GetBytes(Hash(account.S("name")+"\0"+account.S("salt"))));
  Save(P(dir,"node.json"),node);
  C.Set("dockerOnly",true).Set("nativeServers",true).Set("key",Token()).Set("startAttached",id).Set("attachedRule",true);
  foreach(var k in new[]{"attachNode","attachPort","attachPublic","args","root","target","cwd","exe","bridgePort"})C.Remove(k);
  Save(Config,C);
 }
 static byte[] AttachedBytes;

 static void First(string mode){
  Must(mode=="desktop","Run Start VxAdmin.bat first.");
  Must(Environment.Is64BitOperatingSystem&&Environment.Is64BitProcess,"Use 64-bit Windows.");
  if(Environment.GetEnvironmentVariable("VX_EXISTING")=="1"){AttachExisting();return;}
  var parent=Path.GetDirectoryName(Home);
  var root=Safe(P(parent,"VI-MP"));
  Must(!Directory.Exists(root)&&!File.Exists(P(parent,"vimp-server.exe"))&&!File.Exists(P(Priv,"first-login.txt")),"Existing files found. Extract VxAdmin to a fresh folder. Keep your original installation intact.");
  CheckPorts();
  Console.WriteLine("  VxAdmin / VI:MP");
  string name;
  for(;;){
   name=Prompt("\n  "+T("Server name")+" >");
   if(Regex.IsMatch(name,@"\A[\p{L}\p{N}][\p{L}\p{N}\p{M} _.,!&()'\[\]+-]{0,55}\z"))break;
   Console.WriteLine(T("Start with a letter or number. Use up to 56 characters."));
  }
  Console.WriteLine(T("Unlisted games still allow direct connections."));
  bool list=Answer("List publicly?")=="y";
  string host=StaffHost();
  Console.WriteLine("  VI:MP TCP + UDP 7788 | sv_master "+(list?"1":"0"));
  Console.WriteLine("  https://"+host+":40120/  "+T("Anyone can reach sign-in. Each staff member needs an account."));
  Console.WriteLine(T("Allow Windows Firewall access")+" · TCP 40120 / TCP + UDP 7788");
  Must(Answer("Install and start?")=="y",T("Setup cancelled."));
  string stage=Folder(P(Priv,"download-"+Id())),version;
  Console.WriteLine(T("Downloading and verifying VI:MP…"));
  WindowsPackage(stage,out version);
  var cfg=P(stage,"server","server.cfg");string text=File.ReadAllText(cfg,U);
  Must(text.Contains("endpoint_add_udp \"0.0.0.0:7788\"")&&text.Contains("endpoint_add_tcp \"0.0.0.0:7788\""),"The new VI:MP build changed its port settings. No firewall rules were added.");
  text=Regex.Replace(text,@"(?im)^[ \t]*(?:set[rs]?[ \t]+)?(?:sv_hostname|sv_master)[ \t]+[^\r\n]*","").TrimEnd();
  text+="\r\nset sv_hostname \""+name+"\"\r\nset sv_master "+(list?"1":"0")+"\r\n";
  Write(cfg,U.GetBytes(text));
  string password=Token().Substring(0,32),user="admin-"+Token().Substring(0,12);
  var data=P(stage,"server");
  C=O("root",stage,"cwd",data,"target",P(data,"resources","VxAdmin"),"exe",P(stage,"vimp-server.exe"),"args",new L{"--cfg",cfg},
   "bridgePort",40121,"key",Token(),"accounts",new L{Account(user,password,"owner")},"recover",true,"networkReviewed",true,"pendingRules",true,
   "detectedVersion",version,"console",O("hidePeriodicStats",true,"scriptColours",true));
  PrepareTls(host);Resolve();Install(true);
  Save(P(Folder(P(stage,"server-updates")),"installed.json"),O("hash",Hash(File.ReadAllBytes(Exe)),"version",version));
  data=P(root,"server");
  C.Set("root",root).Set("cwd",data).Set("target",P(data,"resources","VxAdmin")).Set("exe",P(root,"vimp-server.exe")).Set("args",new L{"--cfg",P(data,"server.cfg")});
  Directory.Move(stage,root);
  try{Resolve();LoginFile(user,password);Save(Config,C);}
  catch{if(File.Exists(P(Priv,"first-login.txt")))File.Delete(P(Priv,"first-login.txt"));Directory.Move(root,stage);throw;}
  SaveOwnerLogin(user,password);
  Console.WriteLine("  VI:MP "+version);
 }
 static void ShowLogin(string file){
  if(!File.Exists(file))return;
  try{Process.Start(new ProcessStartInfo(P(Environment.SystemDirectory,"notepad.exe"),"\""+file+"\""){UseShellExecute=false});}
  catch{Console.WriteLine("  Open your private login file at "+file);}
 }

 static void LoginFile(string name,string password){
  Write(P(Priv,"first-login.txt"),U.GetBytes("VxAdmin\r\n"+Origin+"\r\n\r\n"+T("Username:")+" "+name+"\r\n"+T("Password:")+" "+password+"\r\n\r\n"+T("Save these before signing in. This file is removed after the owner signs in.")+"\r\n"));
 }
 // One-time overlay from the published 0.3.2 ZIP. Only replace known, unedited files.
static void SyncPairedResource(){
  var names=new[]{"fxmanifest.lua","client.lua","server.lua","ui/index.html","ui/app.js","ui/style.css"};
  var source=names.Select(n=>File.ReadAllBytes(Safe(P(Template,n)))).ToArray();
  var dest=names.Select(n=>Safe(P(Target,n))).ToArray();
  if(dest.Any(p=>!File.Exists(p)))return;
  var prior=dest.Select(p=>File.ReadAllBytes(p)).ToArray();
  if(prior[0].SequenceEqual(source[0]))return;
  var history=new[]{
   "a1789e9122caf7e83dd46571743bb665cd00becb6075472d84a4908106a59529,1a122cda44d580b4bcea289be9aaa11fabc1aa6b348b76ae976782f0a69d8eb0,e38407ded25e78a0b271d6a1dee3287065aceb71892662d7596061ce8235082f,93aacba4e57ce6adfaade98422e0bf509c4fab510b8ac13332211b7637a8646a,c507870749c75ad1f635a2858b570093206d70a4a1cfd4ae130316e7edc74aae,c13be55c5c133a696939dcae77ea82090c9c77d93450b1879c15af072a7b3bfb",
   "a1789e9122caf7e83dd46571743bb665cd00becb6075472d84a4908106a59529,1a122cda44d580b4bcea289be9aaa11fabc1aa6b348b76ae976782f0a69d8eb0,1f560e079aba17c19096c22979ecb9fa0a0d77755f05374ae3557a54806f0e6d,93aacba4e57ce6adfaade98422e0bf509c4fab510b8ac13332211b7637a8646a,c507870749c75ad1f635a2858b570093206d70a4a1cfd4ae130316e7edc74aae,c13be55c5c133a696939dcae77ea82090c9c77d93450b1879c15af072a7b3bfb",
   "6b7a52ac2055a3a1004774cea4de471afc16e3e5af3cd302d6fc340ff091b00b,6ae04697a6de71a77c07aad1511e60fd62e9da09b74d0066c413a88bd34e0362,e38407ded25e78a0b271d6a1dee3287065aceb71892662d7596061ce8235082f,93aacba4e57ce6adfaade98422e0bf509c4fab510b8ac13332211b7637a8646a,931f368d206e7409726e7ca96f0f1fc16ff296cc1892962ad33e1ecb0d156ca4,c3792119cdec6379d04c33f44755d879ec6f07f9821d7c17169550ea6e38f6bc",
   "6b7a52ac2055a3a1004774cea4de471afc16e3e5af3cd302d6fc340ff091b00b,6ae04697a6de71a77c07aad1511e60fd62e9da09b74d0066c413a88bd34e0362,1f560e079aba17c19096c22979ecb9fa0a0d77755f05374ae3557a54806f0e6d,93aacba4e57ce6adfaade98422e0bf509c4fab510b8ac13332211b7637a8646a,931f368d206e7409726e7ca96f0f1fc16ff296cc1892962ad33e1ecb0d156ca4,c3792119cdec6379d04c33f44755d879ec6f07f9821d7c17169550ea6e38f6bc",
   "0bcdb5d810f77c3a7fd60677e2fd861297f0af1ba43378f7223258a58339b56a,7719799ca224a3a5e525e278c64eecc90b3c4f701c5a70f3d2628fe6f490b2cc,e699bc7cea355db90631d37cd2e439ba8871ded3f099e334aefeb5ada724e06e,e2ee413fb3438510fe7ca721699f8afdc683b7845b3f593022c67a368589c228,2b883faca48ad7c0974d76ae57bcba2a66404a7e256c8661ded1ce120bb88402,386799a15196897eee08a1449e318a5b9ecc348696afa448fa9ec671916e9e2d",
   "0bcdb5d810f77c3a7fd60677e2fd861297f0af1ba43378f7223258a58339b56a,7719799ca224a3a5e525e278c64eecc90b3c4f701c5a70f3d2628fe6f490b2cc,b69545c0f3971eddea504ca40df82ba1e1d2e3fe8e7188e80eb2329d918c668f,e2ee413fb3438510fe7ca721699f8afdc683b7845b3f593022c67a368589c228,2b883faca48ad7c0974d76ae57bcba2a66404a7e256c8661ded1ce120bb88402,386799a15196897eee08a1449e318a5b9ecc348696afa448fa9ec671916e9e2d",
   "45e053de4dd7eb138e52dd30570094f875c0100a60a89a34fdaba09309afa505,7719799ca224a3a5e525e278c64eecc90b3c4f701c5a70f3d2628fe6f490b2cc,e699bc7cea355db90631d37cd2e439ba8871ded3f099e334aefeb5ada724e06e,e2ee413fb3438510fe7ca721699f8afdc683b7845b3f593022c67a368589c228,392d3ef7b6ac76964ed39ace5220de48717f3bcfb814efdaed03bd3dc10ac55f,e5041ed2aac2f2c17bce7e47c4684bfdd1577d8d0c6c57ee29dece7ae3072a05",
   "45e053de4dd7eb138e52dd30570094f875c0100a60a89a34fdaba09309afa505,7719799ca224a3a5e525e278c64eecc90b3c4f701c5a70f3d2628fe6f490b2cc,b69545c0f3971eddea504ca40df82ba1e1d2e3fe8e7188e80eb2329d918c668f,e2ee413fb3438510fe7ca721699f8afdc683b7845b3f593022c67a368589c228,392d3ef7b6ac76964ed39ace5220de48717f3bcfb814efdaed03bd3dc10ac55f,e5041ed2aac2f2c17bce7e47c4684bfdd1577d8d0c6c57ee29dece7ae3072a05",
   "a971e83f21b36fea6e473a61f290f03d51bbf9bf5987a8e39febc890f8d41cc9,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,00542726ec69acdbfd209ea07dcb70750107ff0d1adcd1059be71f8266f1b771,0f6077029e7f74b16686a13b45600c75effc10161b29cf69681a5c0252002c72,2c78fb18da355e747a2a199b45612083df4c3824308e6b2335a141facd20a07e,ff376dcb4ca83f5ebe4afe4cc09ddb6138a9963bbf4aed35b4b58975717b479e",
   "a971e83f21b36fea6e473a61f290f03d51bbf9bf5987a8e39febc890f8d41cc9,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,afb7c61846d7ea3cece03dfde924f29266805629c6621ab30c9a4ad8cda9e544,0f6077029e7f74b16686a13b45600c75effc10161b29cf69681a5c0252002c72,2c78fb18da355e747a2a199b45612083df4c3824308e6b2335a141facd20a07e,ff376dcb4ca83f5ebe4afe4cc09ddb6138a9963bbf4aed35b4b58975717b479e",
   "10c18940d751acc3e1f6273239434b43e49135d06ce252ad6d87e9800037835a,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,00542726ec69acdbfd209ea07dcb70750107ff0d1adcd1059be71f8266f1b771,0f6077029e7f74b16686a13b45600c75effc10161b29cf69681a5c0252002c72,46061606d4d449541004b8e65f7bbadbc5b4de00dde7346c93e97a7522ad8383,ff376dcb4ca83f5ebe4afe4cc09ddb6138a9963bbf4aed35b4b58975717b479e",
   "10c18940d751acc3e1f6273239434b43e49135d06ce252ad6d87e9800037835a,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,afb7c61846d7ea3cece03dfde924f29266805629c6621ab30c9a4ad8cda9e544,0f6077029e7f74b16686a13b45600c75effc10161b29cf69681a5c0252002c72,46061606d4d449541004b8e65f7bbadbc5b4de00dde7346c93e97a7522ad8383,ff376dcb4ca83f5ebe4afe4cc09ddb6138a9963bbf4aed35b4b58975717b479e",
   "e5539654ee0b40ab116a22ac867a753b37d68dff3241e09066e2795e31ac9c29,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,00542726ec69acdbfd209ea07dcb70750107ff0d1adcd1059be71f8266f1b771,eed71d2d97051a36d2a4601d4b1026bdc6257f0efe4275f8b402f0b76b714a9e,e7eb4f30a78a7c258361d6a1a795b7020d70e49af9e49baa97049b031e5ea2a2,a25bb1ae91f8f00a1eca8bf4cf23497b2202a363a1b95fe3879bea09ceb4cf80",
   "e5539654ee0b40ab116a22ac867a753b37d68dff3241e09066e2795e31ac9c29,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,afb7c61846d7ea3cece03dfde924f29266805629c6621ab30c9a4ad8cda9e544,eed71d2d97051a36d2a4601d4b1026bdc6257f0efe4275f8b402f0b76b714a9e,e7eb4f30a78a7c258361d6a1a795b7020d70e49af9e49baa97049b031e5ea2a2,a25bb1ae91f8f00a1eca8bf4cf23497b2202a363a1b95fe3879bea09ceb4cf80",
   "670eb915093251957171207ce84a626174d14137943f502232d1763f644c7f26,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,5fd4c80110d557251cb6293425a800f6092caa086e89007490067ac810f5b163,784f6696eded65f5aa674247de7e6f36a35f0af7695c7be31b6b68d46872f38b,91bc0fe178ccd7b35056219a77e3b71349e0d613dcd403ab30f004c1db404c67,e8b900a37e1a99856f2e5bfd7d20a09f5d0477301c78b7ed8cb93a8c8da63ed1",
   "670eb915093251957171207ce84a626174d14137943f502232d1763f644c7f26,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,571861e216d0b7dcd9f8fa59d402570e10a6168d6cbf8e2be2db95e0271af513,784f6696eded65f5aa674247de7e6f36a35f0af7695c7be31b6b68d46872f38b,91bc0fe178ccd7b35056219a77e3b71349e0d613dcd403ab30f004c1db404c67,e8b900a37e1a99856f2e5bfd7d20a09f5d0477301c78b7ed8cb93a8c8da63ed1",
   "509dbb05b224f087b391097d096c7e1a2f8799a90b23fdcb3dd6f28edee2c946,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,d77b3ff876359130deaa9c1c7896a8672d73da4199c571a8f5977d6f7bcbac0b,c01ebde5eac4495d02353e935c50cf6ac564de5ee5d49a0eba8314d9d81dd6e8,4f7fc515ed1f8699e79890fc64ddcabf3302b8dd9d25e29bcb59fadc9a75ccb0,60de490211de32843cf7f1418de0cd5e67f656e88caf93133de2bedc7ee8572b",
   "509dbb05b224f087b391097d096c7e1a2f8799a90b23fdcb3dd6f28edee2c946,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,45ea83f26c15f05b8d5290227bf864b8f327bf277b457992febdcbfd21e1b2bf,c01ebde5eac4495d02353e935c50cf6ac564de5ee5d49a0eba8314d9d81dd6e8,4f7fc515ed1f8699e79890fc64ddcabf3302b8dd9d25e29bcb59fadc9a75ccb0,60de490211de32843cf7f1418de0cd5e67f656e88caf93133de2bedc7ee8572b",
   "13e8baa13ff204b3664f54a90b00a1e1a4cff06df6c52c2fae4d632b762bfb13,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,d77b3ff876359130deaa9c1c7896a8672d73da4199c571a8f5977d6f7bcbac0b,ee3cdad7fd21375cee60df6c520400ce950863b27b01c3c8d7508023fe20e149,e8b316b8916412005e2b251d427b5b6d9e1aacf43ee6d7ff95dc1e9af01ef8bd,d46d5783e3aabca84877fa597fab172c1869eb3aa65f67fb69166802db512f29",
   "13e8baa13ff204b3664f54a90b00a1e1a4cff06df6c52c2fae4d632b762bfb13,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,45ea83f26c15f05b8d5290227bf864b8f327bf277b457992febdcbfd21e1b2bf,ee3cdad7fd21375cee60df6c520400ce950863b27b01c3c8d7508023fe20e149,e8b316b8916412005e2b251d427b5b6d9e1aacf43ee6d7ff95dc1e9af01ef8bd,d46d5783e3aabca84877fa597fab172c1869eb3aa65f67fb69166802db512f29",
   "f1d586f2ee98f7ca4c600ad35ce6e8cd6e987ed86dc0390228e31fb76e85340c,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,978e27fb7aeb71d417a33aecbca5a5282486fde0a00863c874fd31a2e20b0e9e,e4fca41bdf17751023fe89d3486bb107eec4556fe42ae810daaeff5e1c3f0237,c14bd67b798a14185ba280d789e7d067946ed7371695560ced641be360a564bd,0f861e23d716dfe79744e7792e1a0696dafd2b3c5164e9ba09ed0ca775cd9ce7",
   "f1d586f2ee98f7ca4c600ad35ce6e8cd6e987ed86dc0390228e31fb76e85340c,1ed1dfdffd6aa16100cbb65e96cb9a157098135233b686d443a31c5aacd8f062,d422f53bb1d7e068e80cdb78f571364cf6a7d9e1c48f6b6e9bab1c3cf8f984b9,e4fca41bdf17751023fe89d3486bb107eec4556fe42ae810daaeff5e1c3f0237,c14bd67b798a14185ba280d789e7d067946ed7371695560ced641be360a564bd,0f861e23d716dfe79744e7792e1a0696dafd2b3c5164e9ba09ed0ca775cd9ce7"
  };
  Must(history.Contains(String.Join(",",prior.Select(b=>Hash(b)))),"VxAdmin resource differs from a stock release. Review local changes in "+Target);
  Must(U.GetString(source[0]).Contains("version '"+Version+"'"),"Incomplete panel update. Check the VxAdmin template.");
  CheckExistingStopped(); // paired update
  var dir=Folder(P(Priv,"build-backups",Id()));
  var index=new D();
  foreach(var i in Enumerable.Range(0,names.Length)){
   string k=(i+1).ToString();Write(P(dir,k),prior[i]);index[k]=dest[i];
  }
  Save(P(dir,"paths.json"),index);
  var done=new List<int>();
  try{
   for(int i=names.Length-1;i>=0;i--){
    Must(prior[i].SequenceEqual(File.ReadAllBytes(dest[i])),"VxAdmin resource changed during update");
    if(!prior[i].SequenceEqual(source[i])){Write(dest[i],source[i]);done.Add(i);}
   }
   Console.WriteLine("Updated paired VxAdmin resource to "+Version+" in "+Target);
  }catch{foreach(int i in done)Write(dest[i],prior[i]);throw;}
 }

 static void Upgrade032(){
  if(LegacyLayout||Version!="0.3.15")return;
  var manifest=Safe(P(Target,"fxmanifest.lua"));
  if(!File.Exists(manifest)||!File.ReadAllText(manifest,U).Contains("version '0.3.2'"))return;
  CheckExistingStopped();
  Must(Read(Safe(P(Target,"bridge.json"))).S("key")==Key,"Check VxAdmin pairing before upgrading.");
  var prior=new Map{
   {"server.lua","00542726ec69acdbfd209ea07dcb70750107ff0d1adcd1059be71f8266f1b771"},
   {"client.lua","46f9a2674d4f7167798af7773b7266c43f926db7e01e71b88bd00ae8613fd01c"},
   {"ui/index.html","03ff3392adde9c76cd6960d277087fd15e093d12da82ac9e3bc8ab755e92f03f"},
   {"ui/style.css","bc2144ab1327b29475c18510e0196344a6a3d96186ef11b840d0ea76f5659912"},
   {"ui/app.js","cdee204b05f0bc3136ee6e2c261a1ec187302366e30a4067e05936119caeb0f5"},
   {"fxmanifest.lua","31064845a6354a51850f105e6f0b5e9c2c75be97da7bb082c2eb474c793c5a9c"}
  };
  var pending=new List<string>();
  foreach(var rel in prior.Keys.OrderBy(k=>k=="fxmanifest.lua"?1:0)){
   var file=Safe(P(Target,rel));
   if(!File.Exists(file))continue;
   var hash=Hash(File.ReadAllBytes(file));
   if(hash==Hash(File.ReadAllBytes(Safe(P(Template,rel)))))continue;
   Must(hash==prior[rel],"Local VxAdmin edits detected in "+rel+". Back up the edits and restore the original v0.3.2 file before upgrading.");
   pending.Add(rel);
  }
  var backup=Folder(P(Priv,"migration-backups",Id()));
  foreach(var rel in pending){
   Folder(Path.GetDirectoryName(P(backup,rel)));
   File.Copy(Safe(P(Target,rel)),P(backup,rel));
  }
  var changed=new List<string>();
  try{
   foreach(var rel in pending){
    var file=Safe(P(Target,rel));
    Must(Hash(File.ReadAllBytes(file))==prior[rel],"VxAdmin files changed during upgrade");
    Write(file,File.ReadAllBytes(Safe(P(Template,rel))));changed.Add(rel);
   }
  }catch{foreach(var rel in changed)Write(P(Target,rel),File.ReadAllBytes(P(backup,rel)));throw;}
 }
 static void Boot(string mode){
  LoadCommunity();Config=P(Priv,"config.json");StateFile=P(Priv,"state.json");Template=P(Home,"resource","VxAdmin");
  if(!File.Exists(Config)){Must(mode!="network"&&mode!="account"&&mode!="remove"&&mode!="deploy","Run VxAdmin once to install it.");First(mode);}
  else{
   C=Read(Config);Resolve();if(LegacyLayout)Template=P(Home,"resource","bm_console");
   if(mode=="account"){State=File.Exists(StateFile)?Read(StateFile):new D();InitRoles();ManageAccount();return;}
   if(mode=="network"){
    if(GameSetup(mode=="network",false)){
     Backup(Config);Install(false);Save(Config,C);
    }
    if(mode=="network")return;
   }
   if(mode=="setup"){
    if(!ChooseAccess()){Console.WriteLine(T("  No changes made."));return;}
    Backup(Config);Save(Config,C);Resolve();
    Console.WriteLine(T("  Saved. Launch Start VxAdmin.bat to use ")+Origin+"/");
   }
   if(mode=="remove"){Uninstall();return;}
   if(mode=="deploy"){Redeploy();return;}
   if(mode=="desktop"||mode=="start"||mode=="panel")Upgrade032();
   try{Install(false);}catch(Exception e){Console.WriteLine(T("Bridge needs attention. ")+T(e.Message));}
  }
  State=File.Exists(StateFile)?Read(StateFile):new D();
  foreach(var k in new[]{"times","broadcasts","links","audit"})if(!State.ContainsKey(k))State[k]=new L();
  InitRoles();
  LoadSessions();
 }

 // Windows PowerShell 5.1 may pass socket handles to Notepad or the game.
 [System.Runtime.InteropServices.DllImport("kernel32.dll",SetLastError=true)]
 static extern bool SetHandleInformation(IntPtr handle,uint mask,uint flags);
 static readonly List<System.Net.Sockets.TcpListener> BoundPorts=new List<System.Net.Sockets.TcpListener>();
 static void OwnSocket(System.Net.Sockets.Socket socket){
  if(Environment.OSVersion.Platform==PlatformID.Win32NT&&!SetHandleInformation(socket.Handle,1,0))
   throw new System.ComponentModel.Win32Exception();
 }
 static void ReleasePorts(){
  lock(BoundPorts){
   foreach(var server in BoundPorts)try{server.Stop();}catch{}
   BoundPorts.Clear();
  }
 }

 delegate bool CloseSignal(uint code);
 static readonly System.Threading.ManualResetEvent ClosedPanel=new System.Threading.ManualResetEvent(false);
 static readonly CloseSignal OnClose=WindowClosed;
 [DllImport("kernel32.dll",SetLastError=true)]
 static extern bool SetConsoleCtrlHandler(CloseSignal callback,bool add);
 static bool WindowClosed(uint code){
  if(code!=2&&code!=5&&code!=6)return false;
  Closing=true;
  ReleasePorts();
  ClosedPanel.WaitOne(3800);
  return true;
 }
 static IDisposable Lifetime(){
  bool registered=Environment.OSVersion.Platform==PlatformID.Win32NT&&SetConsoleCtrlHandler(OnClose,true);
  return new Cleanup(registered);
 }
 sealed class Cleanup:IDisposable{
  readonly bool registered;
  public Cleanup(bool active){registered=active;}
  public void Dispose(){
   Closing=true;
   ReleasePorts();
   ClosedPanel.Set();
   if(registered)SetConsoleCtrlHandler(OnClose,false);
  }
 }
 public static int Run(string folder,string mode){
  try{
   Home=Safe(folder);Directory.SetCurrentDirectory(Home);Priv=P(Home,"private");
   var prior=P(Path.GetDirectoryName(Home),"private");
   if(Path.GetFileName(Home)=="runtime"&&File.Exists(P(prior,"config.json"))&&File.Exists(P(Home,"service.mjs")))Priv=prior;
   int pid=0;
   bool resume=mode=="start"&&int.TryParse(Environment.GetEnvironmentVariable("VX_RESUME_PID"),out pid);
   if(resume){
    Environment.SetEnvironmentVariable("VX_RESUME_PID",null);
    try{using(var previous=Process.GetProcessById(pid))Must(previous.WaitForExit(30000),"Previous panel still running");}
    catch(ArgumentException){} // The previous process already exited.
   }
   Desktop=mode=="desktop"||resume;
   if(mode=="login"){
    ChooseLanguage(mode);
    Config=Safe(P(Priv,"config.json"));Must(File.Exists(Config),"No installed VxAdmin configuration found.");
    C=Read(Config);ShowOwnerLogins();return 0;
   }
   PrivateFolder();
   using(Lifetime())
   using(var lease=new FileStream(Safe(P(Priv,"panel.lock")),FileMode.OpenOrCreate,FileAccess.Write,FileShare.None)){
    ChooseLanguage(mode=="desktop"?"start":mode);if(mode=="language"){Console.WriteLine(T("Language saved"));return 0;}
    Boot(mode);if(mode=="network"||mode=="account"||mode=="remove"||mode=="deploy"||mode=="setup")return 0;
    FinishRules();
    if(C.S("attachNode")!=""||mode=="desktop"&&C.S("enableOwner")!=""&&PrepareManager()){RegisterExisting();return 35;}
    if(C.B("localCertificate")){
     using(var renewed=LocalCertificate(new Uri(Origin).Host)){
      if(C.S("thumbprint")!=renewed.Thumbprint){
       Write(P(Home,"Staff HTTPS.cer"),renewed.RawData);C["thumbprint"]=renewed.Thumbprint;Save(Config,C);
      }
     }
    }
    if(mode=="desktop"&&!Console.IsInputRedirected){
     try{AskUsage(Priv,ReportPath(),ConfigReportName(Data),false);}
     catch{Console.WriteLine("  Usage setup skipped. Check Settings in the server panel.");}
    }
    Listen(resume);
    BeginHttps(mode);
    Console.ForegroundColor=ConsoleColor.Magenta;Console.WriteLine("\n  VxAdmin     "+Origin+"/\n");Console.ResetColor();
    if(Tls==null)Console.WriteLine(T("  Local only. Do not send this address to remote staff."));
    else{
     Console.WriteLine(T("  Staff HTTPS address: ")+Origin+"/");
     Console.WriteLine(C.B("managedFirewall")?T("  Windows staff rule configured for TCP ")+Url.Port+T(". Check provider and router rules separately."):T("  Limit TCP ")+Url.Port+T(" to staff IPs in your firewall."));
     if(C.B("localCertificate")&&!Issued)PrintTrust(Tls);
    }
    Console.WriteLine(T("  Create staff logins in the web panel under Staff > Grant access."));
    var login=P(Priv,"first-login.txt");
    if(File.Exists(login))Console.WriteLine(T("  Your first login is in ")+login);
    Console.WriteLine(T("Keep this window open. Restart with Start VxAdmin.bat."));
    Console.CancelKeyPress+=(s,e)=>{e.Cancel=true;Closing=true;};
    Background(Input);
    if(Manager==""){if(Desktop||mode=="start"||C.B("autoStart"))Start();}else MonitorManager();
    if(mode=="desktop"){
     if(AcmeBusy&&!Issued)Background(()=>{while(AcmeBusy&&!Closing)Thread.Sleep(250);if(!Closing)Open();});
     else Open();
     ShowLogin(login);
    }
    while(!Closing){try{Tick();}catch(Exception e){Log(e.Message);}for(int step=0;step<10&&!Closing;step++)Thread.Sleep(50);}
    if(Manager==""&&Running())Stop(false,false);
   }
   return 0;
  }catch(Exception e){Console.ForegroundColor=ConsoleColor.Yellow;Console.WriteLine("  "+T(e is IOException&&e.Message.Contains("panel.lock")?"VxAdmin is already running. Check the existing window.":e.Message));Console.ResetColor();return 1;}
 }
 static void Background(Action act){var t=new Thread(()=>{try{act();}catch(Exception e){Log(e.Message);}});t.IsBackground=true;t.Start();}
 static void Open(){try{Process.Start(new ProcessStartInfo(LocalOrigin()+"/"){UseShellExecute=true});}catch{Console.WriteLine(T("Open ")+Origin+T(" in your browser."));}}

}

// Older launchers and the optional Legacy.cs authentication adapter bind to BM.
public static class VxAdmin {

 public static int Run(string folder,string mode){return BM.Run(folder,mode);}
}
