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

 const string Version="0.2.5", Repo="BIGxMIGS/VxConsole";
 static readonly Encoding U=new UTF8Encoding(false,true);
 static readonly object Gate=new object();
 static string Home,Priv,Config,StateFile,Root,Data,Target,Exe,Origin,Key,Template,Manager,Instance=Token();
 static D C,State,Staff,Snap=new D();
 static bool Desktop,Busy,Stopping,Closing,Pending;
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
  return String.Equals(name,"VxConsole",StringComparison.OrdinalIgnoreCase)||String.Equals(name,"bm_console",StringComparison.OrdinalIgnoreCase);
 }
 static bool LegacyLayout {get{return Path.GetFileName(Target??"")=="bm_console";}}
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
  Must(hits.Length==0||(!first&&hits.Length==1&&String.Equals(hits[0],Target,StringComparison.OrdinalIgnoreCase)),"Found an existing VxConsole. Use its original manager folder and private configuration.");
  bool entry=Regex.IsMatch(text,@"(?im)^\s*(?:ensure|start|restart|stop)\s+[""']?(?:VxConsole|bm_console)\b");
  Must(!first||!entry,"VxConsole already appears in server.cfg. Check your existing installation first.");
  var pair=O("port",C.N("bridgePort"),"key",Key,"origin",Origin);
  string file=Safe(P(Target,"bridge.json"));
  D old=new D();if(File.Exists(file))try{old=Read(file);}catch{}
  bool repair=old.S("key")!=Key||old.S("origin")!=Origin||old.N("port")!=C.N("bridgePort");
  if(repair)foreach(var rel in new[]{"fxmanifest.lua","server.lua"}){
   var dest=Safe(P(Target,rel));Must(!File.Exists(dest)||File.ReadAllBytes(dest).SequenceEqual(File.ReadAllBytes(P(Template,rel))),"Verify the bridge resource version before pairing.");
  }
  if(first)Backup(cfg);
  try{
   foreach(var rel in ResourceFiles){
    var dest=Safe(P(Target,rel));Folder(Path.GetDirectoryName(dest));if(!File.Exists(dest))File.Copy(P(Template,rel),dest);
   }
   if(repair){if(File.Exists(file))Backup(file);Save(file,pair);}
   if(!entry){
    if(!first)Backup(cfg);
    var nl=text.Contains("\r\n")?"\r\n":"\n";
    var lines=first?File.ReadAllLines(P(Home,"permissions.cfg")).Where(l=>!text.Split('\n').Any(x=>x.Trim().Equals(l,StringComparison.OrdinalIgnoreCase))).ToArray():new[]{"ensure "+Path.GetFileName(Target)};
    var bytes=File.ReadAllBytes(cfg);
    Must(File.ReadAllText(cfg,U)==text,"server.cfg changed during setup");
    Write(cfg,bytes.Concat(U.GetBytes(nl+nl+"# VxConsole"+nl+String.Join(nl,lines)+nl)).ToArray());
   }
  }catch{if(first&&hits.Length==0&&Directory.Exists(Target))foreach(var rel in ResourceFiles.Concat(new[]{"bridge.json"})){string dest=Safe(P(Target,rel));if(File.Exists(dest))File.Delete(dest);}throw;}
 }
 static string Ask(string prompt){Console.Write(prompt+" ");return (Console.ReadLine()??"").Trim().Trim('"');}
 static void First(string mode){
  var parent=Path.GetDirectoryName(Home);
  var root=new[]{Home,parent,Path.GetDirectoryName(parent)}.FirstOrDefault(x=>x!=null&&File.Exists(P(x,"vimp-server.exe")));
  if(mode=="setup")root=Ask("Folder containing vimp-server.exe >");
  Must(!String.IsNullOrEmpty(root),"Place Start VxConsole.bat and VxConsole Files together beside vimp-server.exe, then try again.");
  var data=mode=="setup"?Ask("Folder containing server.cfg >"):P(root,"server");
  Must(File.Exists(P(root,"vimp-server.exe"))&&File.Exists(P(data,"server.cfg")),"Check that the complete VI:MP folder includes server/server.cfg.");
  C=O("root",root,"cwd",data,"target",P(data,"resources","VxConsole"),"exe",P(root,"vimp-server.exe"),"args",new L{"--cfg",P(data,"server.cfg")},"origin","http://127.0.0.1:40120","bind","127.0.0.1","bridgePort",40121,"key",Token(),"accounts",new L(),"recover",true,"console",O("hidePeriodicStats",true,"scriptColours",true),"allowedIPs",new L());
  if(mode=="setup"||mode=="desktop")ChooseAccess();
  Resolve();
  string password=Token().Substring(0,32),user="admin-"+Token().Substring(0,12);
  C.A("accounts").Add(Account(user,password,"owner"));
  Must(!File.Exists(P(Priv,"first-login.txt")),"A login file already exists. Check your original private folder.");
  Install(true);Save(Config,C);LoginFile(user,password);SaveOwnerLogin(user,password);
 }
 static void LoginFile(string name,string password){
  Write(P(Priv,"first-login.txt"),U.GetBytes("VxConsole\r\n"+Origin+"\r\n\r\nUsername: "+name+"\r\nPassword: "+password+"\r\n\r\nSave these before signing in. This file is removed after the owner signs in.\r\n"));
 }
 static void Boot(string mode){
  Config=P(Priv,"config.json");StateFile=P(Priv,"state.json");Template=P(Home,"resource","VxConsole");
  if(!File.Exists(Config)){Must(mode!="account"&&mode!="remove"&&mode!="deploy","Run VxConsole once to install it.");First(mode);}
  else{
   C=Read(Config);Resolve();if(LegacyLayout)Template=P(Home,"resource","bm_console");
   if(mode=="account"){ManageAccount();return;}
   if(mode=="setup"){
    if(!ChooseAccess()){Console.WriteLine("  No changes made.");return;}
    Backup(Config);Save(Config,C);Resolve();
    Console.WriteLine("  Saved. Launch Start VxConsole.bat to use "+Origin+"/");
   }
   if(mode=="remove"){Uninstall();return;}
   if(mode=="deploy"){Redeploy();return;}
   try{Install(false);}catch(Exception e){Console.WriteLine("Bridge needs attention. "+e.Message);}
  }
  State=File.Exists(StateFile)?Read(StateFile):new D();
  foreach(var k in new[]{"times","broadcasts","links","audit"})if(!State.ContainsKey(k))State[k]=new L();
  Staff=State.Obj("staff");State["staff"]=Staff;
  foreach(var k in new[]{"members","groups"})if(!Staff.ContainsKey(k))Staff[k]=new L();
  LoadSessions();
 }
 public static int Run(string folder,string mode){
  try{
   Home=Safe(folder);Directory.SetCurrentDirectory(Home);Priv=P(Home,"private");
   var prior=P(Path.GetDirectoryName(Home),"private");
   if(Path.GetFileName(Home)=="runtime"&&File.Exists(P(prior,"config.json"))&&File.Exists(P(Home,"service.mjs")))Priv=prior;
   Desktop=mode=="desktop";
   if(mode=="login"){
    Config=Safe(P(Priv,"config.json"));Must(File.Exists(Config),"No installed VxConsole configuration found.");
    C=Read(Config);ShowOwnerLogins();return 0;
   }
   PrivateFolder();
   using(var lease=new FileStream(Safe(P(Priv,"panel.lock")),FileMode.OpenOrCreate,FileAccess.Write,FileShare.None)){
    Boot(mode);if(mode=="account"||mode=="remove"||mode=="deploy"||mode=="setup")return 0;
    Listen();
    Console.ForegroundColor=ConsoleColor.Magenta;Console.WriteLine("\n  VxConsole     "+Origin+"/\n");Console.ResetColor();
    if(Tls==null)Console.WriteLine("  Local only. Do not send this address to remote staff.");
    else{
     Console.WriteLine("  Staff HTTPS address: "+Origin+"/");
     Console.WriteLine(C.B("managedFirewall")?"  Windows staff rule configured for TCP "+Url.Port+". Check provider and router rules separately.":"  Limit TCP "+Url.Port+" to staff IPs in your firewall.");
     if(C.B("localCertificate"))PrintTrust(Tls);
    }
    Console.WriteLine("  Create staff logins in the web panel under Staff > Grant access.");
    var login=P(Priv,"first-login.txt");
    if(File.Exists(login))Console.WriteLine("  Your first login is in "+login);
    Console.WriteLine("  Keep this window open. Type /panel to open the browser.");
    if(Desktop){if(!C.B("localCertificate"))Open();else Console.WriteLine("  Trust the verified public certificate first, then type /panel.");if(File.Exists(login))try{Process.Start(P(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),"/select,\""+login+"\"");}catch{}}
    Console.CancelKeyPress+=(s,e)=>{e.Cancel=true;Closing=true;};
    Background(Input);
    if(Manager==""){if(Desktop||mode=="start"||C.B("autoStart"))Start();}else MonitorManager();
    while(!Closing){try{Tick();}catch(Exception e){Log(e.Message);}Thread.Sleep(500);}
    if(Manager==""&&Running())Stop(false,false);
   }
   return 0;
  }catch(Exception e){Console.ForegroundColor=ConsoleColor.Yellow;Console.WriteLine("  "+(e is IOException&&e.Message.Contains("panel.lock")?"VxConsole is already running. Check the existing window.":e.Message));Console.ResetColor();return 1;}
 }
 static void Background(Action act){var t=new Thread(()=>{try{act();}catch(Exception e){Log(e.Message);}});t.IsBackground=true;t.Start();}
 static void Open(){try{Process.Start(new ProcessStartInfo(Origin+"/"){UseShellExecute=true});}catch{Console.WriteLine("Open "+Origin+" in your browser.");}}

}

// Older launchers and the optional Legacy.cs authentication adapter bind to BM.
public static class VxConsole {
 public static int Run(string folder,string mode){return BM.Run(folder,mode);}
}
