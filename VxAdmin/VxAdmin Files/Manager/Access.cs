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

 [DllImport("bcrypt.dll",CharSet=CharSet.Unicode)]static extern int BCryptOpenAlgorithmProvider(out IntPtr algorithm,string name,string provider,int flags);
 [DllImport("bcrypt.dll")]static extern int BCryptDeriveKeyPBKDF2(IntPtr algorithm,byte[] password,int passwordSize,byte[] salt,int saltSize,ulong rounds,byte[] result,int size,int flags);
 [DllImport("bcrypt.dll")]static extern int BCryptCloseAlgorithmProvider(IntPtr algorithm,int flags);
 [DllImport("libcrypto.so.3")]static extern IntPtr EVP_sha256();
 [DllImport("libcrypto.so.3")]static extern int PKCS5_PBKDF2_HMAC(byte[] pwd,int plen,byte[] salt,int slen,int iterations,IntPtr digest,int len,[Out]byte[] output);
 static string Derive(string password,string salt){
  IntPtr algorithm;byte[] p=U.GetBytes(password),s=U.GetBytes(salt),b=new byte[32];
  if(UnixHost){try{Must(PKCS5_PBKDF2_HMAC(p,p.Length,s,s.Length,600000,EVP_sha256(),b.Length,b)==1,"Password provider unavailable");return Hex(b);}finally{Array.Clear(p,0,p.Length);}}
  Must(BCryptOpenAlgorithmProvider(out algorithm,"SHA256",null,8)==0,"Windows password provider unavailable");
  try{Must(BCryptDeriveKeyPBKDF2(algorithm,p,p.Length,s,s.Length,600000,b,b.Length,0)==0,"Password provider error");return Hex(b);}
  finally{Array.Clear(p,0,p.Length);BCryptCloseAlgorithmProvider(algorithm,0);}
 }
 static D Account(string name,string password,string role){
  var salt=Token();return O("name",name,"role",role,"salt",salt,"hash",Derive(password,salt),"format","pbkdf2-sha256-600000");
 }
 static bool LoginName(string name){return name==name.Trim()&&Regex.IsMatch(name,@"\A[\p{L}\p{M}\p{N}_. -]{1,48}\z");}
 static D User(string name){return C.Rows("accounts").FirstOrDefault(x=>x.S("name")==name);}
 // Separate installations and owners. The backup is never sent to the web panel.
 static string OwnerFile(string name){
  string desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
  Must(!String.IsNullOrWhiteSpace(desktop)&&Directory.Exists(desktop),"Windows Desktop unavailable");
  return Safe(P(desktop,"VxAdmin Login - "+Hash(C.S("key")+"|"+name).Substring(0,16)+".txt"));
 }
 static void SaveOwnerLogin(string name,string password){
  if(UnixHost)return;
  try{
   string file=OwnerFile(name);
   byte[] clear=U.GetBytes(Json(O("name",name,"password",password)));
   try{
    var encrypted=ProtectedData.Protect(clear,null,DataProtectionScope.CurrentUser);
    string note="VxAdmin owner login - encrypted for this Windows account.\r\n"+
     "Open PowerShell beside Start VxAdmin.bat and run:\r\n& '.\\Start VxAdmin.bat' login\r\n"+
     "Older launcher? Close the manager, run the BAT with account and enter ? at Account name.\r\nKeep this file private.\r\n\r\n";
    Write(file,U.GetBytes(note+Convert.ToBase64String(encrypted)+"\r\n"));
   }finally{Array.Clear(clear,0,clear.Length);}
  }catch(Exception){Console.WriteLine(T("  Desktop backup unavailable. Save the owner login in a password manager."));}
 }
 static void ShowOwnerLogins(){
  bool found=false;
  foreach(var owner in C.Rows("accounts").Where(x=>x.S("role")=="owner")){
   try{
    string file=OwnerFile(owner.S("name"));
    if(!File.Exists(file))file=Safe(P(Path.GetDirectoryName(file),Path.GetFileName(file).Replace("VxAdmin Login - ","BM Console Login - ")));
    if(!File.Exists(file))continue;
    byte[] clear=ProtectedData.Unprotect(Convert.FromBase64String(File.ReadAllLines(file).Last()),null,DataProtectionScope.CurrentUser);
    try{
     var entry=(D)Parse(U.GetString(clear));
     string password=entry.S("password");
     if(entry.S("name")!=owner.S("name")||!Equal(Derive(password,owner.S("salt")),owner.S("hash")))continue;
     Console.WriteLine(T("  Panel: ")+C.S("origin")+T("\n  Username: ")+entry.S("name")+T("\n  Password: ")+password);
     found=true;
    }finally{Array.Clear(clear,0,clear.Length);}
   }catch(Exception){continue;}
  }
  if(!found)Console.WriteLine(T("  No valid desktop backup for this Windows account. Sign in as owner or use the account command to reset."));
  else Console.WriteLine(T("  Keep these details private. Close this terminal when finished."));
 }
 static void ManageAccount(bool remove=false){
  Console.WriteLine(T("  Owner accounts: ")+String.Join(", ",C.Rows("accounts").Where(x=>x.S("role")=="owner").Select(x=>x.S("name"))));
  Console.WriteLine(T("  Enter the exact existing name to reset its password. A new name creates an account."));
  if(!remove)Console.WriteLine(T("  Enter ? to view saved desktop logins without changing accounts."));
  var name=Ask("Account name >");
  if(!remove&&name=="?"){ShowOwnerLogins();return;}
  Must(LoginName(name),"Invalid username");
  var old=User(name);if(old!=null)C.A("accounts").Remove(old);
  var password=Token().Substring(0,32);
  if(!remove){
   Console.WriteLine(String.Join(", ",Staff.Rows("groups").Select(row=>row.S("name"))));
   var choice=Ask("Role >");
   var g=Staff.Rows("groups").FirstOrDefault(x=>String.Equals(choice,x.S("name"),StringComparison.OrdinalIgnoreCase)||choice==x.S("id"));
   Must(g!=null,"Invalid role");var updated=Account(name,password,g.S("id"));
   if(old!=null&&old.S("member")!=""){
    updated["member"]=old.S("member");
    Staff.Rows("members").Single(x=>x.S("id")==old.S("member"))["group"]=g.S("id");
   }
   C.A("accounts").Add(updated);
  }else{
   Must(old!=null,"Account not found");
   if(old.S("member")!="")Staff.A("members").RemoveAll(x=>((D)x).S("id")==old.S("member"));
  }
  Must(C.Rows("accounts").Any(a=>a.S("role")=="owner"),"Keep at least one owner");
  Backup(Config);Save(Config,C);string first=P(Priv,"first-login.txt");
  if(File.Exists(first)&&File.ReadAllLines(first).Any(line=>line.EndsWith(" "+name,StringComparison.Ordinal)))File.Delete(first);
  if(!remove&&User(name).S("role")=="owner")SaveOwnerLogin(name,password);
  if(!remove)Console.WriteLine(T("Save this login now. Username: ")+name+T("  Password: ")+password);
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
  Install(false);Console.WriteLine(T("Bridge files deployed."));
 }
const int PanelPort=40120;
 static bool Address(string s){
  IPAddress ip;
  return IPAddress.TryParse(s,out ip)&&ip.AddressFamily==AddressFamily.InterNetwork&&ip.ToString()==s&&
   !IPAddress.IsLoopback(ip)&&ip.GetAddressBytes()[0]>0&&ip.GetAddressBytes()[0]<224;
 }
 static bool HostName(string s){
  if(Address(s))return true;
  IPAddress ignored;
  return !IPAddress.TryParse(s,out ignored)&&s.Length<=253&&s.Contains(".")&&!s.EndsWith(".localhost")&&
    s.Split('.').All(part=>Regex.IsMatch(part,@"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$"))&&
    Regex.IsMatch(s.Split('.').Last(),"[a-z]");
 }
 static string[] StaffIPs(string value){
  var ips=value.Split(',').Select(x=>x.Trim()).Distinct().ToArray();
  Must(ips.Length<=32&&ips.All(Address),"Enter individual IPv4 addresses separated by commas. No ranges or wildcards.");
  return ips;
 }
 static string[] LocalAddresses(){
  return System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces()
   .Where(n=>n.OperationalStatus==System.Net.NetworkInformation.OperationalStatus.Up)
   .SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(x=>x.Address.ToString())
   .Where(Address).Distinct().ToArray();
 }
 static string RuleId(){return (LegacyLayout?"BMConsole-":"VxConsole-")+Hash(Path.GetFullPath(Home).ToLowerInvariant()).Substring(0,20);}
 static string RuleScript(string[] ips){
  bool remove=ips.Length==0;
  bool network=ips.Length==1&&ips[0]=="Any";
  Must(remove||network||ips.Length<=32&&ips.All(Address),"Invalid firewall scope");
  // All dynamic values are generated hex or canonical IPv4 literals. No user-provided script paths.
  string ps="$ErrorActionPreference='Stop';try {"+
   "Import-Module (Join-Path $PSHOME 'Modules\\NetSecurity\\NetSecurity.psd1') -Force;"+
   "$id='"+RuleId()+"';$label='VxConsole staff HTTPS (TCP 40120)';"+
   "$rule=Get-NetFirewallRule -PolicyStore PersistentStore -Name $id -ErrorAction SilentlyContinue;"+
   "if($rule -and $rule.DisplayName -ne $label){throw 'Name in use'};";
  if(remove)ps+="if($rule){Remove-NetFirewallRule -PolicyStore PersistentStore -Name $id};";
  else ps+="$ips=@('"+String.Join("','",ips)+"');"+
   "if($rule){Set-NetFirewallRule -PolicyStore PersistentStore -Name $id -Direction Inbound -Action Allow -Enabled True -Protocol TCP -LocalPort 40120 -RemoteAddress $ips -Profile Any | Out-Null}"+
   "else{New-NetFirewallRule -PolicyStore PersistentStore -Name $id -DisplayName $label -Direction Inbound -Action Allow -Enabled True -Protocol TCP -LocalPort 40120 -RemoteAddress $ips -Profile Any | Out-Null};"+
   "$check=Get-NetFirewallRule -PolicyStore ActiveStore -Name $id;"+
   "$port=$check | Get-NetFirewallPortFilter;$scope=$check | Get-NetFirewallAddressFilter;"+
   "if($check.Enabled -ne 'True' -or $check.Action -ne 'Allow' -or $check.Direction -ne 'Inbound' -or $port.Protocol -ne 'TCP' -or ($port.LocalPort -join ',') -ne '40120' -or (Compare-Object @($scope.RemoteAddress) $ips)){throw 'Rule check failed'};";
  return ps+"exit 0 } catch {exit 1}";
 }
 static void Firewall(string[] ips){
  string system=Environment.GetFolderPath(Environment.SpecialFolder.System);
  var launch=new ProcessStartInfo(P(system,"WindowsPowerShell","v1.0","powershell.exe"),
    "-NoLogo -NoProfile -NonInteractive -Command \""+RuleScript(ips)+"\""){
    WorkingDirectory=system,UseShellExecute=true,Verb="runas",WindowStyle=ProcessWindowStyle.Hidden};
  try{using(var proc=Process.Start(launch)){proc.WaitForExit();Must(proc.ExitCode==0,"Windows could not verify the staff rule. Check Windows Firewall with Advanced Security.");}}
  catch(System.ComponentModel.Win32Exception){throw new Notice("Firewall approval was cancelled or unavailable.");}
 }
 static X509Certificate2 Trusted(string host){
  foreach(var loc in new[]{StoreLocation.CurrentUser,StoreLocation.LocalMachine}){
   using(var store=new X509Store(StoreName.My,loc)){
    store.Open(OpenFlags.ReadOnly);
    foreach(var cert in store.Certificates.Cast<X509Certificate2>().OrderByDescending(x=>x.NotAfter)){
     if(!cert.HasPrivateKey||cert.NotAfter<=DateTime.Now.AddDays(1)||!MatchesHost(cert,host))continue;
     try{
      using(var chain=new X509Chain()){
       chain.ChainPolicy.ApplicationPolicy.Add(new Oid("1.3.6.1.5.5.7.3.1"));
       chain.ChainPolicy.UrlRetrievalTimeout=TimeSpan.FromSeconds(5);
       if(chain.Build(cert))return cert;
      }
     }catch(CryptographicException){}
    }
   }
  }
  return null;
 }
 static string CertFile(string host){return Safe(P(Priv,"https-"+Hash(host).Substring(0,24)+".bin"));}
 static X509Certificate2 ReadLocal(string host){
  var b=ProtectedData.Unprotect(File.ReadAllBytes(CertFile(host)),U.GetBytes(host),DataProtectionScope.CurrentUser);
  try{
   var cert=new X509Certificate2(b,"",X509KeyStorageFlags.UserKeySet);
   Must(cert.HasPrivateKey&&MatchesHost(cert,host)&&cert.NotBefore<=DateTime.Now&&cert.NotAfter>DateTime.Now,"Certificate expired or invalid. Run setup again.");
   return cert;
  }finally{Array.Clear(b,0,b.Length);}
 }
 static X509Certificate2 LocalCertificate(string host){
  Must(HostName(host),"Invalid server hostname");
  var path=CertFile(host);
  if(File.Exists(path)){
   try{var prior=ReadLocal(host);if(prior.NotAfter>DateTime.Now.AddDays(30))return prior;prior.Dispose();}
   catch(CryptographicException){throw new Notice("Use the Windows account that set up this certificate.");}
   catch(Notice){}
   Backup(path);
  }
  using(var key=new RSACng(3072)){
   var req=new CertificateRequest("CN="+(host.Length<=64?host:"VxConsole"),key,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
   var names=new SubjectAlternativeNameBuilder();
   if(Address(host))names.AddIpAddress(IPAddress.Parse(host));else names.AddDnsName(host);
   names.AddIpAddress(IPAddress.Loopback);req.CertificateExtensions.Add(names.Build());
   req.CertificateExtensions.Add(new X509BasicConstraintsExtension(false,false,0,true));
   req.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature|X509KeyUsageFlags.KeyEncipherment,true));
   req.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(new OidCollection{new Oid("1.3.6.1.5.5.7.3.1")},false));
   var t=DateTimeOffset.UtcNow;
   using(var cert=req.CreateSelfSigned(t.AddMinutes(-10),t.AddDays(365))){
    var b=cert.Export(X509ContentType.Pfx,"");
    try{Write(path,ProtectedData.Protect(b,U.GetBytes(host),DataProtectionScope.CurrentUser));}
    finally{Array.Clear(b,0,b.Length);}
   }
  }
  return ReadLocal(host);
 }
 static void PrintTrust(X509Certificate2 cert){
  Console.WriteLine(T("  Public certificate: ")+P(Home,"Staff HTTPS.cer"));
  Console.WriteLine("  SHA-256: "+Hash(cert.RawData));
  Console.WriteLine(T("  Valid until ")+cert.NotAfter.ToString("yyyy-MM-dd")+T(". Verify the fingerprint before trusting this certificate."));
  Console.WriteLine(T("  Check the browser certificate with /verify followed by its SHA-256 fingerprint."));
 }
 static bool ChooseAccess(){
  if(UnixHost)return false;
  bool existing=File.Exists(Config);
  Console.WriteLine(T("\n  Who needs to open the web panel?"));
  Console.WriteLine(T("  1  This computer only. No open firewall port needed."));
  Console.WriteLine(T("  2  Staff sign-in. Open HTTPS on TCP 40120. No staff IPs needed."));
  Console.WriteLine(T("  3  Advanced: restrict staff sign-in to specific IPv4 addresses."));
  Console.WriteLine(T("     Use Staff > Grant access to create logins. The game bridge stays private."));
  if(existing)Console.WriteLine(T("  Current address: ")+C.S("origin"));
  while(true){
   var answer=Ask(existing?"  Choose 1, 2 or 3 (Enter keeps current settings) >":"  Choose 1, 2 or 3 (Enter for local only) >");
   if(answer==""&&existing)return false;
   if(answer=="1"||answer==""){
    if(C.B("managedFirewall")){
     Console.WriteLine(T("  Windows will request permission to remove this installation's staff rule."));
     try{Firewall(new string[0]);}catch(Notice e){Console.WriteLine("  "+e.Message+T(" Remove the rule manually: ")+RuleId());}
    }
    if(C.B("managedFirewall"))C["allowedIPs"]=new L();
    C.Set("origin","http://127.0.0.1:40120").Set("bind","127.0.0.1").Set("managedFirewall",false).Set("localCertificate",false);
    Console.WriteLine(T("  Local only. No firewall rule needed."));return true;
   }
   if(answer!="2"&&answer!="3"){Console.WriteLine(T("  Please type 1, 2 or 3."));continue;}
   bool network=answer=="2";
   Console.WriteLine(T("  VPS: enter the public server IP or domain. Same Wi-Fi: use the server LAN IP."));
   var local=LocalAddresses();
   if(local.Length>0)Console.WriteLine(T("  Addresses on this server: ")+String.Join(", ",local));
   string host=Ask("  Server address (Enter to go back) >").ToLowerInvariant();
   if(host=="")continue;
   if(!HostName(host)){Console.WriteLine(T("  Use a reachable hostname or IPv4 address without https://, a port or a path."));continue;}
   string scope=network?"":Ask("  Allowed IPv4 addresses, separated by commas (Enter to go back) >");
   if(!network&&scope=="")continue;
   try{
    var ips=network?new[]{"Any"}:StaffIPs(scope);
    var candidate=(D)Parse(Json(C));
    string url="https://"+host+":"+PanelPort;
    using(var trusted=Trusted(host)){
     Console.WriteLine(T("  Staff URL: ")+url+"/");
     if(network)Console.WriteLine(T("  Anyone who can reach this server can see the sign-in page. Only accounts you grant can sign in."));
     else Console.WriteLine(T("  Allow TCP 40120 from ")+String.Join(", ",ips)+T(" only. Local access stays available."));
     Console.WriteLine(trusted==null?T("  No matching trusted certificate. Create one locally. Each staff device must verify and trust it once."):T("  Using your Windows certificate for ")+host+".");
     Console.WriteLine(T("  Approve the Windows prompt to apply the firewall rule. Provider and router rules are separate."));
     if(!Ask("  Set up staff access? [y/N] >").Equals("y",StringComparison.OrdinalIgnoreCase))continue;
     using(var cert=trusted??LocalCertificate(host)){
      var allowed=network?new L():ips.Concat(LocalAddresses()).Concat(new[]{"127.0.0.1"}).Distinct().Cast<object>().ToList();
      candidate.Set("origin",url).Set("bind","0.0.0.0").Set("thumbprint",cert.Thumbprint).Set("localCertificate",trusted==null).Set("allowedIPs",allowed).Set("managedFirewall",true);
      if(trusted==null){Write(P(Home,"Staff HTTPS.cer"),cert.RawData);PrintTrust(cert);}
      Firewall(ips);
      C=candidate;
      Console.WriteLine(T("  Staff access ready. Sign in as owner, then open Staff > Grant access."));
      return true;
     }
    }
   }catch(Exception e){
    Console.WriteLine(T("  Staff access was not saved. ")+T(e.Message));
    Console.WriteLine(T("  Check Windows Firewall for ")+RuleId()+T(" before retrying. Choose 1 for local access."));
   }
  }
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

 static X509Certificate2 Certificate(string host,D candidate=null){
  if(candidate==null&&C.B("localCertificate")){
   var local=ReadLocal(host);
   Must(local.Thumbprint==C.S("thumbprint"),"Certificate changed. Run setup again.");
   return local;
  }
  if(candidate==null&&C.S("thumbprint")==""&&(C.S("bundle")!=""||C.S("tlsCert")!=""))return LoadBundle(host);
  var thumb=(candidate??C).S("thumbprint");Must(Regex.IsMatch(thumb,"^[a-fA-F0-9]{40}$"),"HTTPS needs a Windows certificate. Run setup to choose its thumbprint.");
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
 static string Stamp(D user){return Hash(Json(new[]{Origin,user.S("name"),user.S("role"),user.S("salt"),user.S("hash")})+user.S("revision"));}
 static bool Active(D s){
  long age=Now()-s.N("issued");var user=User(s.S("name"));return age>=0&&age<86400000&&user!=null&&Group(user.S("role"))!=null&&s.S("stamp")==Stamp(user);
 }
 static void LoadSessions(){
  SessionFile=Safe(P(Priv,"sessions.json"));
  if(File.Exists(SessionFile))Sessions=((L)Parse(File.ReadAllText(SessionFile))).OfType<D>().Where(Active).ToList();
 }
 static partial void VerifyPrevious(D account,string password,ref bool ok);
 static string Login(D a,string ip,string previous){
  string name=a.S("name"),password=a.S("password");
  if(!LoginName(name))name="";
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
     var updated=Account(name,password,user.S("role"));if(user.S("member")!="")updated["member"]=user.S("member");int index=C.A("accounts").IndexOf(user);
     if(index>=0){
      C.A("accounts")[index]=updated;
      try{Save(Config,C);user=updated;ok=true;}catch{C.A("accounts")[index]=user;throw;}
     }
    }
   }
  }finally{lock(Gate){Checking--;if(ok)Attempts.Remove(attempt);}}
  if(!ok||DockerOnly&&!Controller(user))throw new HttpFailure(401,"Invalid credentials");
  lock(Gate){
   if(!Object.ReferenceEquals(User(name),user)||Group(user.S("role"))==null)throw new HttpFailure(401,"Account changed. Sign in again.");
   string raw=Token();var next=Sessions.Where(s=>Active(s)&&s.S("id")!=previous).ToList();
   while(next.Count(x=>x.S("name")==name)>=32)next.Remove(next.First(x=>x.S("name")==name));
   next.Add(O("id",Hash(raw),"name",name,"issued",Now(),"stamp",Stamp(user)));
   Save(SessionFile,next);Sessions=next;Audit(name,"signed in");
   if(user.S("role")=="owner"&&!DockerNode){
    SaveOwnerLogin(name,password);
    try{File.Delete(P(Priv,"first-login.txt"));}catch{Log("Remove the first-login file manually");}
   }
   return raw;
  }
 }
 sealed class HttpFailure:Exception {public int Status;public HttpFailure(int n,string msg):base(msg){Status=n;}}
 static X509Certificate2 Tls;
 static Uri Url;
 static Dictionary<string,byte[]> Assets=new Dictionary<string,byte[]>();
 static void Listen(bool resume){
  Url=new Uri(Origin);Must(Url.GetLeftPart(UriPartial.Authority)==Origin&&Url.UserInfo=="","Invalid panel origin");
  if(Url.Scheme=="https")Tls=Certificate(Url.Host);
  else Must(Url.Scheme=="http"&&C.S("bind")=="127.0.0.1"&&Url.Host=="127.0.0.1","Remote access requires HTTPS");
  foreach(string f in new[]{"index.html","style.css","app.js"})Assets.Add("/"+f,File.ReadAllBytes(P(Template,"ui",f)));
  Assets["/index.html"]=U.GetBytes(U.GetString(Assets["/index.html"]).Replace("<html lang=\"en\">","<html lang=\""+Locale+"\">"));
  foreach(var x in C.A("allowedIPs"))IPAddress.Parse((string)x);
  try{if(!DockerOnly)Serve(new TcpListener(IPAddress.Loopback,(int)C.N("bridgePort")),true,resume);Serve(new TcpListener(IPAddress.Parse(C.S("bind")),Url.Port),false,resume);}
  catch(SocketException){throw new Notice("Panel or bridge port in use. Check for an open VxAdmin before starting again.");}
 }
 static void Serve(TcpListener server,bool bridge,bool resume){
  // Windows can retain an exclusive bind while old connections drain.
  for(int attempt=0;;attempt++){
   try{server.ExclusiveAddressUse=true;OwnSocket(server.Server);server.Start(64);lock(BoundPorts){if(Closing){server.Stop();return;}BoundPorts.Add(server);}break;}
   catch(SocketException e){
    if(Closing||attempt>=(resume?150:12)||(e.SocketErrorCode!=SocketError.AddressAlreadyInUse&&e.SocketErrorCode!=SocketError.AccessDenied))throw;
    if(attempt==0)Console.WriteLine(T("Reconnecting…"));
    Thread.Sleep(resume?1000:250);
   }
  }
  if(!bridge&&FleetEnabled)LoadFleet();
  var slots=new Semaphore(bridge?10:32,bridge?10:32);
  Background(()=>{while(!Closing){
   TcpClient client;
   try{client=server.AcceptTcpClient();}
   catch(ObjectDisposedException){return;}
   catch(SocketException){if(Closing)return;throw;}
   try{OwnSocket(client.Client);}catch{client.Close();continue;}
   if(!slots.WaitOne(0)){client.Close();continue;}
   ThreadPool.QueueUserWorkItem(o=>{try{using(client){Handle(client,bridge);}}catch{}finally{
    if(ExitAfterReply){ExitAfterReply=false;Closing=true;}
    slots.Release();
   }});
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
     else Must(Header(h,"host")==Url.Authority||(C.B("localCertificate")&&ip=="127.0.0.1"&&Header(h,"host")=="127.0.0.1:"+Url.Port),"Wrong panel host");
     string route=req[1]=="/"?"/index.html":req[1];
     if(!bridge&&req[0]=="GET"&&ManagedAsset(route,out output,out type)){}else if(!bridge&&req[0]=="GET"&&Assets.ContainsKey(route)){
      output=Assets[route];type=(route.EndsWith(".js")?"text/javascript":route.EndsWith(".css")?"text/css":"text/html")+"; charset=utf-8";
     }else{
      Must(req[0]=="POST"&&(bridge||(route=="/api"&&Header(h,"origin")==Url.Scheme+"://"+Header(h,"host")&&Header(h,"content-type")=="application/json")));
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
    string headers="HTTP/1.1 "+code+(code==200?" OK":" Error")+"\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'\r\n"+extra+"Content-Type: "+type+"\r\nContent-Length: "+output.Length+"\r\n\r\n";
    var data=Encoding.ASCII.GetBytes(headers);stream.Write(data,0,data.Length);stream.Write(output,0,output.Length);stream.Flush();
    // Give clients with a complete Content-Length response the first chance to close.
    client.Client.Poll(250000,SelectMode.SelectRead);
   }
  }
 }
 // Only authenticated Staff writes are replayable. Never serialize receipts into session files.
 sealed class StaffReceipt {
  public string Digest;public long Until;public byte[] Data;
 }
 static readonly Dictionary<string,StaffReceipt> Receipts=new Dictionary<string,StaffReceipt>();
 static void ExpireReceipts(){
  lock(Gate){
   long now=Now();
   foreach(var k in Receipts.Where(x=>x.Value.Until<=now).Select(x=>x.Key).ToList())Receipts.Remove(k);
  }
 }
 static object StaffWrite(string sessionId,D user,D a){
  var rights=WebRights(user);
  Must(rights.Contains("staff"));
  Must(a.S("instance")==Instance,"Panel restarted. Refresh Staff and check the change.");
  Must(Regex.IsMatch(a.S("saveId"),@"\A[a-f0-9]{32}\z"));
  ExpireReceipts();
  string key=sessionId+a.S("saveId"),digest=Hash(Json(a));
  StaffReceipt previous;
  if(Receipts.TryGetValue(key,out previous)){
   Must(previous.Digest==digest,"This save has already been used.");
   byte[] copy=(byte[])previous.Data.Clone();
   try{
    ProtectedMemory.Unprotect(copy,MemoryProtectionScope.SameProcess);
    return Parse(U.GetString(copy).TrimEnd('\0'));
   }finally{Array.Clear(copy,0,copy.Length);}
  }
  Must(Receipts.Count<256,"Too many staff changes. Wait one minute.");
  var result=ActionFor(user.S("name"),rights,a,false);
  var json=Json(result);
  byte[] bytes=new byte[((U.GetByteCount(json)+15)/16)*16];
  U.GetBytes(json,0,json.Length,bytes,0);
  ProtectedMemory.Protect(bytes,MemoryProtectionScope.SameProcess);
  Receipts[key]=new StaffReceipt{Digest=digest,Until=Now()+60000,Data=bytes};
  return result;
 }
 static bool LocalExplorer(string ip){return !UnixHost&&(ip=="127.0.0.1"||LocalAddresses().Contains(ip));}
 static object ResourceLocation(string ip,D user,D a,string node){
  Must(!DockerNode&&user.S("role")=="owner","Web owner required");
  Must(a.S("folder")==""||a.S("folder")=="server"||a.S("folder")=="resources","Unknown folder");
  bool main=a.S("folder")=="server";
  string folder;
  if(node!=""||a.S("id")!=""){
   string server=node!=""?node:a.S("id");
   Must(Controller(user)&&HexId(server,32)&&(node==""||a.S("id")==""),"Unknown server");
   var root=Safe(P(FleetRoot(),server));
   Must(Read(Safe(P(root,"node.json"))).S("id")==server,"Unknown server");
   folder=Safe(Read(P(root,"node.json")).S("data"));
   if(!main)folder=Safe(P(folder,"resources"));
  }else{Must(!DockerOnly,"Select a server");folder=main?Safe(Data):ResourcesRoot();}
  Must(Directory.Exists(folder),main?"Server folder not found":"Resources folder not found on the server");
  bool local=LocalExplorer(ip)&&Regex.IsMatch(folder,@"^[A-Za-z]:\\");
  if(!a.B("open"))return O("path",folder,"local",local,"linux",UnixHost);
  Must(local,"Open the folder from the Windows server desktop.");
  var explorer=P(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe");
  using(var launch=Process.Start(new ProcessStartInfo(explorer,"\""+folder+"\""){UseShellExecute=false})){}
  return "Requested File Explorer on the server";
 }
 static object PersonalLanguage(D user,D a){
  string code=a.S("code");Must(code==""||Locales.Contains(code),"Invalid language");
  lock(Gate){
   var current=User(user.S("name"));Must(current!=null&&current.S("salt")==user.S("salt"));
   string previous=current.S("language");
   current.Set("language",code);
   try{Save(Config,C);}catch{current.Set("language",previous);throw;}
  }
  return O("data",true);
 }
 static object Web(string ip,Map h,D a,ref string extra){
  string node=a.S("node");
  if(!DockerNode&&node!=""&&!a.B("nodeAdmin"))return ForwardWeb(node,false,"",ip,h,a,ref extra);
  bool secure=Origin.StartsWith("https://",StringComparison.OrdinalIgnoreCase);
  var cookie=(secure?"__Host-":"")+(LegacyLayout?"bmconsole":"vxconsole")+(DockerNode?"-"+DockerId:"");
  var flags="; Path=/; HttpOnly; SameSite=Strict"+(secure?"; Secure":"");
  string id=Hash(Regex.Match(Header(h,"cookie"),@"(?:^|;\s*)"+cookie+@"=([0-9a-f]{64})(?:;|$)").Groups[1].Value);
  var op=a.S("op");
  if(op=="login"){
   string raw=Login(a,ip,id);extra="Set-Cookie: "+cookie+"="+raw+flags+"; Max-Age=86400\r\n";return O("data",true);
  }
  D user;long expires;string[] granted;
  lock(Gate){
   var session=Sessions.FirstOrDefault(x=>x.S("id")==id&&Active(x));
   if(session==null)throw new HttpFailure(401,"Sign in to continue");
   if(op=="logout"){Sessions.Remove(session);Save(SessionFile,Sessions);extra="Set-Cookie: "+cookie+"="+flags+"; Max-Age=0\r\n";return O("data",true);}
   user=User(session.S("name"));expires=session.N("issued")+86400000;
   granted=WebRights(user);
   if(op=="myLanguage")return PersonalLanguage(user,a);
   if(node!=""||op.StartsWith("fleet",StringComparison.Ordinal)||DockerOnly)Must(Controller(user),"Fleet owner access required.");
   if(!DockerOnly&&node==""&&StaffOps.Contains(op))
    return O("data",StaffWrite(id,user,a));
  }
  if(op=="resourceFolder")return O("data",ResourceLocation(ip,user,a,node));
  if(node!=""){
   var routed=(D)ForwardWeb(node,true,id,ip,h,a,ref extra);
   if(op=="state")routed.Obj("data").Set("myLanguage",user.S("language")).Set("sessionExpires",expires).Set("folderAccess",true).Set("localExplorer",LocalExplorer(ip));
   return routed;
  }
  if(op.StartsWith("fleet",StringComparison.Ordinal))return O("data",FleetAction(a,user.S("name"),LocalExplorer(ip)));
  if(DockerOnly){
   Must(op=="state");return O("data",O("myLanguage",user.S("language"),"fleet",true,"origin",Origin,"localExplorer",LocalExplorer(ip),"nativeHost",NativeHost,"dockerOnly",true,"who",user.S("name"),"rights",new L{"owner"},"locale",Locale,"sessionExpires",expires,"clock",Now(),"instance",Instance,"phase","Controller"));
  }
  var result=ActionFor(user.S("name"),granted,a,false);
  if(op=="state"&&Controller(user))((D)result).Set("fleet",true).Set("nativeHost",NativeHost);
  if(op=="state")((D)result).Set("sessionExpires",expires).Set("folderAccess",!DockerNode&&user.S("role")=="owner").Set("localExplorer",!DockerNode&&user.S("role")=="owner"&&LocalExplorer(ip));
  return O("data",result);
 }

}
