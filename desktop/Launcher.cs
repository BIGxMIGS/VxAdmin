using System;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Linq;
using System.Drawing;
using System.Windows.Forms;
using System.Security.Cryptography;
using L=System.Collections.Generic.List<object>;
public static partial class BM{
 static bool accessPending;
 static Dictionary<string,byte[]> Bundle(string name){
  var d=new Dictionary<string,byte[]>();
  using(var zip=new ZipArchive(new MemoryStream(Embedded(name))))foreach(var f in zip.Entries)
   using(var src=f.Open())using(var ms=new MemoryStream()){src.CopyTo(ms);d.Add(f.FullName,ms.ToArray());}
  return d;
 }
 static void Extract(bool verify=false){
  var pack=Bundle("assets");
  var known=(D)Parse(U.GetString(Embedded("stock")));
  string receipt=Safe(P(Priv,"desktop-bundle.json"));
  var pendingReceipt=Safe(P(Priv,"desktop-pending.json"));
  if(File.Exists(pendingReceipt)){
   var pending=Read(pendingReceipt);
   foreach(var f in pack.Keys)if(pending.S(f)!="")known.A("VxAdmin Files/"+f).Add(pending.S(f));
  }
  if(File.Exists(receipt)){
   var old=Read(receipt);
   foreach(var f in pack.Keys)if(old.S(f)!="")known.A("VxAdmin Files/"+f).Add(old.S(f));
  }
  var plan=new List<Tuple<string,string,byte[],byte[]>>();
  Action<string,string,string> check=(path,rel,key)=>{
   path=Safe(path);byte[] after=pack[rel],before=File.Exists(path)?File.ReadAllBytes(path):null;
   if(before!=null&&before.SequenceEqual(after))return;
   Must(before==null||known.A("VxAdmin Files/"+rel).Contains(Hash(before)),"Custom resource detected. No update applied. Review "+path);
   plan.Add(Tuple.Create(path,key,before,after));
  };
  foreach(var rel in pack.Keys)check(P(AppRoot(),rel),rel,P("template",rel));
  foreach(var file in NodeFiles()){
   var n=Read(file);var data=Safe(n.S("data"));
   Must(file==RecordPath(n.S("id"))&&n.B("native"),"Check game records.");
   if(!ResourceEnabled(data))continue;
   var target=Safe(P(data,"resources","VxAdmin"));
   Must(Equal(Read(Safe(P(target,"bridge.json"))).S("key"),Pair(n)),"Check VxAdmin pairing for "+n.S("name"));
   var initial=plan.Count;
   foreach(var f in ResourceFiles.Where(x=>x!="config.lua"))check(P(target,f),"resource/VxAdmin/"+f,P(n.S("id"),f));
   if(!verify&&plan.Count!=initial){Exe=Safe(P(n.S("root"),"vimp-server.exe"));CheckExistingStopped();}
  }
  if(verify)Must(plan.Count==0,"Files differ. Close games and reopen the launcher to sync.");
  if(verify)return;
  var receiptData=new D();foreach(var entry in pack)receiptData[entry.Key]=Hash(entry.Value);
  if(plan.Count==0){if(!File.Exists(receipt)||File.Exists(pendingReceipt))Save(receipt,receiptData);if(File.Exists(pendingReceipt))File.Delete(pendingReceipt);return;}
  var root=P(Priv,"desktop-updates",Id());var done=new Stack<Action>();
  try{
   if(!File.Exists(pendingReceipt))Save(pendingReceipt,receiptData);
   foreach(var item in plan){
    string file=item.Item1;var prior=item.Item3;
    Folder(Path.GetDirectoryName(file));
    if(prior!=null){
     string copy=Safe(P(root,item.Item2));Folder(Path.GetDirectoryName(copy));Write(copy,prior);
     Must(File.ReadAllBytes(file).SequenceEqual(prior),"File changed while updating. Restart setup.");
    }else Must(!File.Exists(file),"File appeared during setup.");
    Write(file,item.Item4);
    done.Push(()=>{if(File.Exists(file)&&File.ReadAllBytes(file).SequenceEqual(item.Item4)){if(prior==null)File.Delete(file);else Write(file,prior);}});
    Must(File.ReadAllBytes(file).SequenceEqual(item.Item4),"Resource validation failed.");
   }
   Save(receipt,receiptData);
  }catch{while(done.Count>0)done.Pop()();throw;}
  File.Delete(pendingReceipt);
 }
 static string ManagerPass(){
  return U.GetString(ProtectedData.Unprotect(Convert.FromBase64String(C.S("browserLogin")),null,DataProtectionScope.CurrentUser));
 }
 static void ManagerSetup(){
  Assets=Bundle("web");
  Assets["/index.html"]=U.GetBytes(U.GetString(Assets["/index.html"]).Replace("<html lang=\"en\">","<html lang=\""+Locale+"\">"));
  if(C.S("browserLogin")==""){
   string password=Token().Substring(0,28);
   Backup(Config);
   C.Set("accounts",new L{Account("owner",password,"owner")}).Set("browserLogin",Convert.ToBase64String(ProtectedData.Protect(U.GetBytes(password),null,DataProtectionScope.CurrentUser)));
   Save(Config,C);
  }
  var u=User("owner");Must(u!=null&&ManagerPass().Length==28,"Use the Windows account that set up this manager.");
  FleetOwner=Hash(u.S("name")+"\0"+u.S("salt"));
 }
 static D WebHttpsStatus(){return HttpsStatus().Set("tunnel",C.B("tunnel"));}
 static D PersistHttps(D a){
  lock(HttpsLock){
   Must(!accessPending&&C.B("direct")&&IpEligible()&&issue==""&&a.B("confirmed")&&a.S("origin")==Origin&&!AcmeBusy,"Finish the current access change first.");
   var enabled=a.B("enabled");var old=C.B("acme");C["acme"]=enabled;
   try{Save(Config,C);ChangeHttps(a);return WebHttpsStatus();}
   catch{C["acme"]=old;Save(Config,C);throw;}
  }
 }
 partial class PreviewWindow{
  public void CertificatePage(){
   Page("HTTPS","Choose a certificate","Direct HTTPS shares your server IP with staff. Both choices use TCP 40124.");
   Row(0,"Trusted HTTPS   ·   Let’s Encrypt","Free. No domain needed. Use a public IPv4 address and allow TCP 80 for renewal.","Recommended",()=>Remote(2,true));
   Row(1,"Self-signed HTTPS","Browsers will show a warning. Staff must verify the certificate fingerprint.","Advanced",()=>Remote(2,false));
   Txt("You can change this later in the launcher.",46,440,829,45,16,muted);
   Btn("Back",46,552,112,AccessPage);
  }
  void ApplyCert(bool enabled){
   if(!enabled&&C.B("acme")&&!AskUser("Disable automatic renewal? Staff may see a warning on the next launch."))return;
   if(enabled||C.B("acme"))PersistHttps(O("confirmed",true,"enabled",enabled,"origin",Origin));
  }
  Label progress,cert;
  public void SettingsPage(){
   if(staged){Dashboard();return;}
   if(C.B("direct"))CertificatePage();else AccessPage();
  }
  public void Dashboard(){
   Page("LAUNCHER","Open VxAdmin","Use Start VxAdmin to start your server again. Keep this app open while the server is running.");
   lastView=Multiple().ToString();SetupShortcut();
   if((Multiple()||FirstNode()!="")&&!File.Exists(P(Priv,"setup-done")))Write(P(Priv,"setup-done"),U.GetBytes("1"));
   Txt("LOCAL OWNER LOGIN",46,218,400,28,14,mint,true,true);
   Txt("Username",46,254,143,34,16,muted);
   Txt("owner",191,254,325,34,17,paper,true,true);
   Txt("Password",46,302,140,41,16,muted);
   var pass=Input(ManagerPass(),192,308,367);pass.ReadOnly=true;pass.UseSystemPasswordChar=true;pass.TabStop=false;
   Button show=null;show=Btn("Show",573,302,100,()=>{pass.UseSystemPasswordChar=!pass.UseSystemPasswordChar;show.Text=L10(pass.UseSystemPasswordChar?"Show":"Hide");});
   Button copy=null;copy=Btn("Copy password",686,302,190,()=>{Clipboard.SetText(pass.Text);copy.Text=L10("Copied");});
   Txt("Use this login on the host only. Sign in and select Start server if the game is stopped.",46,357,830,33,15,muted);
   progress=Txt("",46,388,830,34,14,paper,true);
   builds=Txt("",46,424,443,40,15,mint,true);
   checkBtn=Btn("Check for updates",500,423,212,RefreshUpdates,false,38);
   installBtn=Btn("Update now",721,423,155,InstallClick,true,38);
   cert=Txt("",46,465,830,60,14,muted);
   accessBtn=Btn("",46,551,215,AccessToggle);
   if(C.B("direct")||C.B("tunnel"))Btn("HTTPS",272,551,113,AccessPage);
   if(Multiple())Btn("Connect existing",395,551,207,()=>{Must(Provision=="","Wait for setup to finish.");Pick(2);});
   mainBtn=Btn("",614,551,262,()=>{if(!Multiple()&&FirstNode()=="")Details();else Open("http://"+OwnerAuthority+Landing());},true);
   Poll();tick.Start();
  }
  void Poll(){
   if(!started||progress==null||progress.IsDisposed)return;
   RefreshHome();if(progress.IsDisposed)return;var state=WebHttpsStatus();
   progress.Text=staged?L10("Access saved. Close and reopen the EXE to apply changes."):Provision!=""?Provision:FleetResult!=""?FleetResult:L10("Configured servers")+"   ·   "+NodeFiles().Length;
   if(WorkerErrors.Count>0&&!Multiple())progress.Text=WorkerErrors.Values.First();
   body.Enabled=!Installing;if(Provision==""&&!staged&&gameStatus!=""&&FleetResult=="")progress.Text+="     "+gameStatus;
   cert.Text=InstallError!=""?L10(InstallError):issue!=""?issue:C.B("tunnel")?"Staff access   /   Cloudflare Access":!C.B("direct")?"Staff access   /   Only on this PC":state.B("trusted")?"Trusted HTTPS   /   "+Origin+"   ·   Valid until "+state.S("expires"):AcmeBusy?"Trusted HTTPS   /   Validating certificate…":HttpsProblem!=""?HttpsProblem:AutoTls?"Trusted HTTPS   /   Waiting for validation":"Self-signed HTTPS   /   "+Origin+(Tls==null?"":"\nSHA-256   "+Hash(Tls.RawData));
  }
 }
}
