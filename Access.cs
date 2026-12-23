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

 static readonly Dictionary<string,string> Permissions=new Dictionary<string,string>{
  {"owner","view moderate ban announce resources restart power schedule logs console updates audit licenses staff"},
  {"operator","view moderate ban announce resources restart power schedule logs audit"},
  {"moderator","view moderate announce"},{"viewer","view"}};
 [DllImport("bcrypt.dll",CharSet=CharSet.Unicode)]static extern int BCryptOpenAlgorithmProvider(out IntPtr algorithm,string name,string provider,int flags);
 [DllImport("bcrypt.dll")]static extern int BCryptDeriveKeyPBKDF2(IntPtr algorithm,byte[] password,int passwordSize,byte[] salt,int saltSize,ulong rounds,byte[] result,int size,int flags);
 [DllImport("bcrypt.dll")]static extern int BCryptCloseAlgorithmProvider(IntPtr algorithm,int flags);
 static string Derive(string password,string salt){
  IntPtr algorithm;byte[] p=U.GetBytes(password),s=U.GetBytes(salt),b=new byte[32];
  Must(BCryptOpenAlgorithmProvider(out algorithm,"SHA256",null,8)==0,"Windows password provider unavailable");
  try{Must(BCryptDeriveKeyPBKDF2(algorithm,p,p.Length,s,s.Length,600000,b,b.Length,0)==0,"Password provider error");return Hex(b);}
  finally{Array.Clear(p,0,p.Length);BCryptCloseAlgorithmProvider(algorithm,0);}
 }
 static D Account(string name,string password,string role){
  var salt=Token();return O("name",name,"role",role,"salt",salt,"hash",Derive(password,salt),"format","pbkdf2-sha256-600000");
 }
 static D User(string name){return C.Rows("accounts").FirstOrDefault(x=>x.S("name")==name);}
 static void ManageAccount(bool remove=false){
  var name=Ask("Account name >");Must(Regex.IsMatch(name,@"^[a-zA-Z0-9_-]{2,32}$"),"Invalid username");
  var old=User(name);if(old!=null)C.A("accounts").Remove(old);
  var password=Token().Substring(0,32);
  if(!remove){
   var role=Ask("Role (owner, operator, moderator or viewer) >");Must(Permissions.ContainsKey(role),"Invalid role");
   C.A("accounts").Add(Account(name,password,role));
  }else Must(old!=null,"Account not found");
  Must(C.Rows("accounts").Any(a=>a.S("role")=="owner"),"Keep at least one owner");
  Save(Config,C);string first=P(Priv,"first-login.txt");
  if(File.Exists(first)&&File.ReadAllLines(first).Contains("Username: "+name))File.Delete(first);
  if(!remove)Console.WriteLine("Save this login now. Username: "+name+"  Password: "+password);
 }
 static void Uninstall(){ManageAccount(true);}
 static void Redeploy(){
  Must(!Process.GetProcessesByName("vimp-server").Any(),"Stop VI:MP before redeploying");
  Safe(Target);Folder(Target);string dir=Folder(P(Priv,"deploy-"+Id()));
  foreach(var f in ResourceFiles){
   string path=Safe(P(Target,f));Folder(Path.GetDirectoryName(path));
   if(File.Exists(path)){if(f=="config.lua")continue;Folder(Path.GetDirectoryName(P(dir,f)));File.Copy(path,P(dir,f));}
   Write(path,File.ReadAllBytes(P(Template,f)));
  }
  Install(false);Console.WriteLine("Bridge files deployed.");
 }
 static void Customize(){
  string host=Ask("HTTPS hostname or IP (Enter for localhost) >");
  if(host==""){C.Set("origin","http://127.0.0.1:40120").Set("bind","127.0.0.1");return;}
  Must(Regex.IsMatch(host,@"^[a-zA-Z0-9.-]+$")&&Uri.CheckHostName(host)!=UriHostNameType.Unknown,"Invalid host");
  C.Set("origin","https://"+host.ToLowerInvariant()+":40120").Set("bind","0.0.0.0").Set("thumbprint",Ask("TLS certificate thumbprint from Windows Personal certificate store >").Replace(" ",""));
  Certificate(host);
 }
static byte[] Pem(string pem,string kind){
  var m=Regex.Match(pem,"-----BEGIN "+kind+"-----([A-Za-z0-9+/=\\r\\n ]+)-----END "+kind+"-----");
  Must(m.Success,"Expected "+kind+" in PEM format. Use setup for a Windows certificate.");
  return Convert.FromBase64String(m.Groups[1].Value);
 }
 static X509Certificate2 LoadBundle(string host){
  D data=C.S("bundle")!=""?Read(Safe(C.S("bundle"))):O("cert",File.ReadAllText(Safe(C.S("tlsCert"))),"key",File.ReadAllText(Safe(C.S("tlsKey"))));
  using(var cert=new X509Certificate2(Pem(data.S("cert"),"CERTIFICATE"))){
   Must(cert.NotAfter>DateTime.Now&&cert.NotBefore<=DateTime.Now&&MatchesHost(cert,host),"Verify the TLS certificate hostname and validity dates");
   var bytes=Pem(data.S("key"),"PRIVATE KEY");
   try{
    using(var key=CngKey.Import(bytes,CngKeyBlobFormat.Pkcs8PrivateBlob)){
     // .NET Framework copies the in-memory PKCS#8 import when associating it with the certificate.
     Must(key.IsEphemeral,"Expected a temporary PEM import");
     key.SetProperty(new CngProperty("Export Policy",BitConverter.GetBytes((int)(CngExportPolicies.AllowExport|CngExportPolicies.AllowPlaintextExport)),CngPropertyOptions.None));
     X509Certificate2 pair;
     if(key.AlgorithmGroup==CngAlgorithmGroup.Rsa){using(var rsa=new RSACng(key))pair=cert.CopyWithPrivateKey(rsa);}
     else{using(var ec=new ECDsaCng(key))pair=cert.CopyWithPrivateKey(ec);}
     using(pair){
      var password=Token();byte[] pfx=pair.Export(X509ContentType.Pkcs12,password);
      try{return new X509Certificate2(pfx,password,X509KeyStorageFlags.UserKeySet);}
      finally{Array.Clear(pfx,0,pfx.Length);}
     }
    }
   }finally{Array.Clear(bytes,0,bytes.Length);}
  }
 }
 static bool MatchesHost(X509Certificate2 cert,string host){
  IPAddress ip;
  if(!IPAddress.TryParse(host,out ip))return String.Equals(cert.GetNameInfo(X509NameType.DnsName,false),host,StringComparison.OrdinalIgnoreCase);
  var ext=cert.Extensions["2.5.29.17"];if(ext==null)return false;
  var b=ext.RawData;if(b.Length<4||b[0]!=48)return false;
  int i=2+(b[1]>127?b[1]-128:0);
  while(i+1<b.Length){
   int type=b[i++],length=b[i++];
   if(length>127){int bytes=length-128;if(bytes<1||bytes>3||i+bytes>b.Length)return false;length=0;while(bytes-->0)length=length*256+b[i++];}
   if(i+length>b.Length)return false;
   if(type==135&&ip.GetAddressBytes().SequenceEqual(b.Skip(i).Take(length)))return true;
   i+=length;
  }
  return false;
 }

 static X509Certificate2 Certificate(string host){
  if(C.S("thumbprint")==""&&(C.S("bundle")!=""||C.S("tlsCert")!=""))return LoadBundle(host);
  var thumb=C.S("thumbprint");Must(Regex.IsMatch(thumb,"^[a-fA-F0-9]{40}$"),"HTTPS needs a Windows certificate. Run setup to choose its thumbprint.");
  foreach(var loc in new[]{StoreLocation.CurrentUser,StoreLocation.LocalMachine}){
   var store=new X509Store(StoreName.My,loc);
   try{
    store.Open(OpenFlags.ReadOnly);
    foreach(X509Certificate2 cert in store.Certificates.Find(X509FindType.FindByThumbprint,thumb,true)){
     if(cert.HasPrivateKey&&MatchesHost(cert,host))return cert;
    }
   }finally{store.Close();}
  }
  throw new Notice("Choose a valid HTTPS certificate for "+host+" with its private key.");
 }
 static string SessionFile;
 static List<D> Sessions=new List<D>(),Attempts=new List<D>();
 static int Checking;
 static string Stamp(D user){return Hash(Json(new[]{Origin,user.S("name"),user.S("role"),user.S("salt"),user.S("hash")}));}
 static bool Active(D s){
  long age=Now()-s.N("issued");var user=User(s.S("name"));return age>=0&&age<86400000&&user!=null&&s.S("stamp")==Stamp(user);
 }
 static void LoadSessions(){
  SessionFile=Safe(P(Priv,"sessions.json"));
  if(File.Exists(SessionFile))Sessions=((L)Parse(File.ReadAllText(SessionFile))).OfType<D>().Where(Active).ToList();
 }
 static partial void VerifyPrevious(D account,string password,ref bool ok);
 static string Login(D a,string ip,string previous){
  string name=a.S("name"),password=a.S("password");
  if(!Regex.IsMatch(name,@"^[A-Za-z0-9_-]{2,32}$"))name="";
  D attempt=O("ip",ip,"name",name,"at",Now()),user;
  lock(Gate){
   Attempts.RemoveAll(x=>Now()-x.N("at")>300000);
   if(Checking>=3||Attempts.Count(x=>x.S("ip")==ip)>=5||Attempts.Count(x=>x.S("name")==name)>=10||Attempts.Count(x=>Now()-x.N("at")<60000)>=40)
    throw new HttpFailure(429,"Too many attempts. Wait five minutes before trying again.");
   Attempts.Add(attempt);Checking++;user=User(name);
  }
  bool ok=false;
  try{var actual=Derive(password.Length>256?"":password,user==null?Key:user.S("salt"));
   ok=user!=null&&Equal(actual,user.S("hash"))&&user.S("format")=="pbkdf2-sha256-600000";
   if(user!=null&&user.S("format")==""&&password.Length<=256){
    bool verified=false;VerifyPrevious(user,password,ref verified);
    if(verified)lock(Gate){
     var updated=Account(name,password,user.S("role"));int index=C.A("accounts").IndexOf(user);
     if(index>=0){
      C.A("accounts")[index]=updated;
      try{Save(Config,C);user=updated;ok=true;}catch{C.A("accounts")[index]=user;throw;}
     }
    }
   }
  }finally{lock(Gate){Checking--;if(ok)Attempts.Remove(attempt);}}
  if(!ok)throw new HttpFailure(401,"Invalid credentials");
  lock(Gate){
   string raw=Token();var next=Sessions.Where(s=>Active(s)&&s.S("id")!=previous).ToList();
   while(next.Count(x=>x.S("name")==name)>=32)next.Remove(next.First(x=>x.S("name")==name));
   next.Add(O("id",Hash(raw),"name",name,"issued",Now(),"stamp",Stamp(user)));
   Save(SessionFile,next);Sessions=next;Audit(name,"signed in");
   if(user.S("role")=="owner")try{File.Delete(P(Priv,"first-login.txt"));}catch{Log("Remove the first-login file manually");}
   return raw;
  }
 }
 sealed class HttpFailure:Exception {public int Status;public HttpFailure(int n,string msg):base(msg){Status=n;}}
 static X509Certificate2 Tls;
 static Uri Url;
 static Dictionary<string,byte[]> Assets=new Dictionary<string,byte[]>();
 static void Listen(){
  Url=new Uri(Origin);Must(Url.GetLeftPart(UriPartial.Authority)==Origin&&Url.UserInfo=="","Invalid panel origin");
  if(Url.Scheme=="https")Tls=Certificate(Url.Host);
  else Must(Url.Scheme=="http"&&C.S("bind")=="127.0.0.1"&&Url.Host=="127.0.0.1","Remote access requires HTTPS");
  foreach(string f in new[]{"index.html","style.css","app.js"})Assets.Add("/"+f,File.ReadAllBytes(P(Template,"ui",f)));
  foreach(var x in C.A("allowedIPs"))IPAddress.Parse((string)x);
  try{Serve(new TcpListener(IPAddress.Loopback,(int)C.N("bridgePort")),true);Serve(new TcpListener(IPAddress.Parse(C.S("bind")),Url.Port),false);}
  catch(SocketException){throw new Notice("Panel or bridge port in use. Check for an open BM Console before starting again.");}
 }
 static void Serve(TcpListener server,bool bridge){
  server.ExclusiveAddressUse=true;server.Start(64);var slots=new Semaphore(bridge?10:32,bridge?10:32);
  Background(()=>{while(!Closing){
   TcpClient client=server.AcceptTcpClient();
   if(!slots.WaitOne(0)){client.Close();continue;}
   ThreadPool.QueueUserWorkItem(o=>{try{using(client){Handle(client,bridge);}}catch{}finally{slots.Release();}});
  }});
 }
 static string Header(Map h,string k){string v;return h.TryGetValue(k,out v)?v:"";}
 static void Handle(TcpClient client,bool bridge){
  client.ReceiveTimeout=7000;client.SendTimeout=10000;
  var ip=((IPEndPoint)client.Client.RemoteEndPoint).Address.ToString();
  if(!bridge&&C.A("allowedIPs").Count>0&&!C.A("allowedIPs").Contains(ip))return;
  Stream stream=client.GetStream();
  using(var timer=new Timer(t=>client.Close(),null,12000,Timeout.Infinite)){
   if(!bridge&&Tls!=null){var ssl=new SslStream(stream,false);ssl.AuthenticateAsServer(Tls,false,System.Security.Authentication.SslProtocols.Tls12,false);stream=ssl;}
   using(stream){
    int code=200;string extra="",type="application/json; charset=utf-8";byte[] output;
    try{
     byte[] buf=new byte[16384];int n=0,end=-1;
     while(end<0){
      Must(n<buf.Length);int count=stream.Read(buf,n,buf.Length-n);if(count==0)return;
      int i=Math.Max(0,n-3);n+=count;
      for(;i<=n-4;i++)if(buf[i]==13&&buf[i+1]==10&&buf[i+2]==13&&buf[i+3]==10){end=i+4;break;}
     }
     var lines=Encoding.ASCII.GetString(buf,0,end-4).Split(new[]{"\r\n"},StringSplitOptions.None);
     var req=lines[0].Split(' ');Must(req.Length==3&&(req[2]=="HTTP/1.1"||req[2]=="HTTP/1.0"));
     var h=new Map(StringComparer.OrdinalIgnoreCase);
     foreach(var line in lines.Skip(1)){int colon=line.IndexOf(':');Must(colon>0);string key=line.Substring(0,colon);Must(Regex.IsMatch(key,"^[a-zA-Z0-9_-]+$"));h.Add(key,line.Substring(colon+1).Trim());}
     Must(!h.ContainsKey("transfer-encoding")&&!h.ContainsKey("expect"));
     if(bridge)Must(Equal(Header(h,"authorization"),"Bearer "+Key));
     else Must(Header(h,"host")==Url.Authority,"Wrong panel host");
     string route=req[1]=="/"?"/index.html":req[1];
     if(!bridge&&req[0]=="GET"&&Assets.ContainsKey(route)){
      output=Assets[route];type=(route.EndsWith(".js")?"text/javascript":route.EndsWith(".css")?"text/css":"text/html")+"; charset=utf-8";
     }else{
      Must(req[0]=="POST"&&(bridge||(route=="/api"&&Header(h,"origin")==Origin&&Header(h,"content-type")=="application/json")));
      int len;Must(int.TryParse(Header(h,"content-length"),out len)&&len>0&&len<=(bridge?3000000:20000)&&len>=n-end);
      var bytes=new byte[len];Buffer.BlockCopy(buf,end,bytes,0,n-end);
      for(int i=n-end;i<len;){int count=stream.Read(bytes,i,len-i);Must(count>0);i+=count;}
      timer.Change(Timeout.Infinite,Timeout.Infinite);
      D a=(D)Parse(U.GetString(bytes));
      output=U.GetBytes(Json(bridge?Bridge(route,a):Web(ip,h,a,ref extra)));
     }
    }catch(Exception e){
     code=e is HttpFailure?((HttpFailure)e).Status:400;
     if(code==429)extra="Retry-After: 300\r\n";
     output=U.GetBytes(Json(O("error",e is Notice||e is HttpFailure?e.Message:"Request failed. Check the manager window.")));
     if(!(e is Notice||e is HttpFailure)&&e is IOException)Log(e.Message);
    }
    string headers="HTTP/1.1 "+code+(code==200?" OK":" Error")+"\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'\r\n"+extra+"Content-Type: "+type+"\r\nContent-Length: "+output.Length+"\r\n\r\n";
    var data=Encoding.ASCII.GetBytes(headers);stream.Write(data,0,data.Length);stream.Write(output,0,output.Length);stream.Flush();
   }
  }
 }
 static object Web(string ip,Map h,D a,ref string extra){
  var cookie=Tls==null?"bmconsole":"__Host-bmconsole";
  var flags="; Path=/; HttpOnly; SameSite=Strict"+(Tls!=null?"; Secure":"");
  string id=Hash(Regex.Match(Header(h,"cookie"),@"(?:^|;\s*)"+cookie+@"=([0-9a-f]{64})(?:;|$)").Groups[1].Value);
  var op=a.S("op");
  if(op=="login"){
   string raw=Login(a,ip,id);extra="Set-Cookie: "+cookie+"="+raw+flags+"; Max-Age=86400\r\n";return O("data",true);
  }
  D user;long expires;
  lock(Gate){
   var session=Sessions.FirstOrDefault(x=>x.S("id")==id&&Active(x));
   if(session==null)throw new HttpFailure(401,"Sign in to continue");
   if(op=="logout"){Sessions.Remove(session);Save(SessionFile,Sessions);extra="Set-Cookie: "+cookie+"="+flags+"; Max-Age=0\r\n";return O("data",true);}
   user=User(session.S("name"));expires=session.N("issued")+86400000;
  }
  var result=ActionFor(user.S("name"),Permissions[user.S("role")].Split(' '),a,false);
  if(op=="state")((D)result)["sessionExpires"]=expires;
  return O("data",result);
 }

}
