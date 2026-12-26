using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using L=System.Collections.Generic.List<object>;
public static partial class BM {
 static string GameIPv4(){
  try{
   using(var route=new System.Net.Sockets.Socket(System.Net.Sockets.AddressFamily.InterNetwork,System.Net.Sockets.SocketType.Dgram,System.Net.Sockets.ProtocolType.Udp)){
    // Windows chooses the source address. No datagram is sent.
    route.Connect(IPAddress.Parse("1.1.1.1"),443);
    var ip=((IPEndPoint)route.LocalEndPoint).Address.ToString();
    if(Address(ip)&&!ip.StartsWith("169.254.")&&LocalAddresses().Contains(ip))return ip;
   }
  }catch{}
  return "";
 }
 static string GameAddress(bool publish,string ip){
  if(!publish)return "127.0.0.1";
  Must(ip!=""&&ip==GameIPv4(),"Check your IPv4 connection and select public access again.");
  return ip;
 }
 const int OwnerPort=40125;
 const string OwnerAuthority="127.0.0.1:40125";
 static byte[] Embedded(string key){
  using(var stream=typeof(BM).Assembly.GetManifestResourceStream(key))
  using(var ms=new MemoryStream()){stream.CopyTo(ms);return ms.ToArray();}
 }
 static void Prepare(string dir){
  ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
  Home=Folder(P(dir,"VxAdmin Files","Manager"));Priv=P(AppRoot(),"private");PrivateFolder();
  Config=P(Priv,"config.json");
 }
 static D NewProfile(){
  return O("nativeServers",true,"dockerOnly",true,"key",Token(),"accounts",new L{Account("controller",Token(),"owner")},"allowedIPs",new L());
 }
 static void Network(D p,int mode,string address,bool trusted){
  string host=address.ToLowerInvariant().Trim();
  p.Set("tunnel",mode==1).Set("direct",mode==2).Set("bind","127.0.0.1").Set("localCertificate",false).Set("origin","http://"+OwnerAuthority).Set("acme",false);
  if(mode==1){
   Must(host.Length<=253&&host.Contains(".")&&Uri.CheckHostName(host)==UriHostNameType.Dns&&Regex.IsMatch(host,@"\A[a-z0-9.-]+\z"),"Enter the hostname only, such as staff.example.com.");
   p["origin"]="https://"+host;
  }else if(mode==2){
   Must(Address(host)&&IPAddress.Parse(host).ToString()==host&&host!="0.0.0.0","Use your server's IPv4 address.");
   Must(!trusted||!PrivateIp(host),"Automatic certificates require a public IPv4 address.");
   p.Set("origin","https://"+host+":"+PanelPort).Set("bind","0.0.0.0").Set("acme",trusted);
  }else Must(mode==0);
 }
 static string issue="";
 static void Begin(){
  ChooseLanguage("start");Boot("panel");ManagerSetup();DesktopCheck(false);
  Serve(new System.Net.Sockets.TcpListener(IPAddress.Loopback,OwnerPort),false,false);
  try{
   Url=new Uri(Origin);
   if(C.B("direct")){
    PrepareTls(Url.Host);Tls=Certificate(Url.Host);
    if(C.B("acme")&&C.B("localCertificate"))Must(IpEligible(),"Trusted HTTPS requires a public IPv4 address.");
    if(IpEligible())StoreHttpsChoice(C.B("acme"));
    BeginHttps("panel");
   }
   if(C.B("direct")||C.B("tunnel"))Serve(new System.Net.Sockets.TcpListener(C.B("direct")?IPAddress.Any:IPAddress.Loopback,PanelPort),false,false);
  }catch(Exception e){issue="Staff access unavailable. "+e.Message;}
  LoadFleet();
  if(C.S("activateServer")!=""&&ReadyWeb()&&FirstNode()==C.S("activateServer")){
   StaffWeb(O("op","fleetStaffSwitch","id",FirstNode(),"enable",true,"confirmed",true));
   C["activateServer"]="";Save(Config,C);
  }
 }
 static string Attach(string name,string path){
  Must(!Installing&&Provision==""&&!accessPending,"Finish pending setup or maintenance first.");
  var data=ExistingData(path);Must(data!=null,"Choose a folder with vimp-server.exe and server\\server.cfg.");
  var root=Path.GetDirectoryName(data);
  Exe=Safe(P(root,"vimp-server.exe"));CheckExistingStopped();
  var cfg=File.ReadAllText(Safe(P(data,"server.cfg")),U);
  Must(!FindDirs(Safe(P(data,"resources"))).Any(x=>OwnResource(Path.GetFileName(x))||Path.GetFileName(x).Equals("VxConsole",StringComparison.OrdinalIgnoreCase))&&!Regex.IsMatch(cfg,@"(?im)^\s*(start|ensure|restart|stop)\s+[""']?(VxAdmin|bm_console|VxConsole)\b"),"Already paired. Use an unpaired test server.");
  var matches=Regex.Matches(cfg,@"(?im)^\s*endpoint_add_(?:udp|tcp)\s+[""']?([\d.]+):(\d+)").Cast<Match>().ToArray();
  Must(matches.Length>0&&matches.Select(x=>x.Groups[2].Value).Distinct().Count()==1,"Set matching TCP and UDP ports in server.cfg.");
  int port=int.Parse(matches[0].Groups[2].Value);
  Must(port>=1024&&port<65536&&FreePort(port),"Game port unavailable. Stop the server or change its port.");
  Must(!NodeFiles().Any(f=>Read(f).S("root").Equals(root,StringComparison.OrdinalIgnoreCase)||Read(f).S("name").Equals(name,StringComparison.OrdinalIgnoreCase)),"Already registered.");
  var id=Id();int bridge=NextPort(42121);if(bridge==port)bridge=NextPort(bridge+1);if(bridge==port)bridge=NextPort(bridge+1);
  var n=O("id",id,"name",name,"native",true,"attached",true,"platform",NativeHost,"root",root,"data",data,"port",port,"bridgePort",bridge,"public",matches.Any(x=>!x.Groups[1].Value.StartsWith("127.")),"version","");
  var dir=Folder(P(FleetRoot(),id));
  File.Copy(Safe(P(data,"server.cfg")),P(dir,"original.cfg"));
  n.Set("gameHash",Hash(File.ReadAllBytes(Exe)));Save(P(dir,"node.json"),n);
  try{StartWorker(n);}catch{File.Move(P(dir,"node.json"),P(dir,"failed.json"));throw;}
  AuthorizeFirst(id);return id;
 }
 static string Secret(string id){
  return U.GetString(ProtectedData.Unprotect(File.ReadAllBytes(Safe(P(FleetRoot(),id,"private","desktop-owner.bin"))),null,DataProtectionScope.CurrentUser));
 }
 static void Shutdown(){Closing=true;ReleasePorts();CloseNativeWorkers();}
 [STAThread] public static void Main(string[] args){
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  try{
   if(!OpenStorage(args))return;
   if(args.Length==2&&args[0]=="--apply"){ApplyJob(args[1]);return;}
   using(var lease=new FileStream(Safe(P(Priv,"panel.lock")),FileMode.OpenOrCreate,FileAccess.Write,FileShare.None)){
    Directory.SetCurrentDirectory(Home);Extract();
    try{
     var window=new PreviewWindow();
     window.Shown+=delegate{
      if(args.Length==2&&args[0]=="--confirm"){
       try{ConfirmJob(args[1]);}catch{HandingOff=true;window.Close();return;}
      }
      if(args.Length==2&&args[0]=="--restored")InstallError="Update failed. Previous version restored.";
     };
     Application.Run(window);
    }finally{Shutdown();}
   }
  }catch(Exception e){if(args.Length==0||args[0]!="--confirm")MessageBox.Show(e.Message,"VxAdmin Desktop");}
 }
 partial class PreviewWindow:Form{
  static Color ink=Color.FromArgb(9,15,23),card=Color.FromArgb(19,30,43),edge=Color.FromArgb(39,57,73),mint=Color.FromArgb(84,226,194),muted=Color.FromArgb(164,184,203),paper=Color.FromArgb(237,244,251);
  Panel body=new Panel();

  System.Windows.Forms.Timer tick=new System.Windows.Forms.Timer{Interval=1500};
  bool started,working,staged;

  int choice;
  string[] modes={"Only on this PC","Cloudflare Access","Direct HTTPS"};
  public PreviewWindow(){
   Text="VxAdmin";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
   ClientSize=new Size(924,630);BackColor=ink;StartPosition=FormStartPosition.CenterScreen;MaximizeBox=false;FormBorderStyle=FormBorderStyle.FixedSingle;
   body.Dock=DockStyle.Fill;Controls.Add(body);DoubleBuffered=true;
   tick.Tick+=delegate{Try(Poll);};
   FormClosing+=(s,e)=>{
    if(HandingOff)return;if(Installing){e.Cancel=true;return;}
    if(working||Provision!=""||AcmeBusy){e.Cancel=true;Info("Wait for setup or certificate validation to finish.");return;}
    if(started&&NodeFiles().Length>0&&!AskUser("Close the web panels and stop all games launched by VxAdmin? Minimize to keep them running."))e.Cancel=true;
   };
   if(File.Exists(Config))Launch();else Languages();
  }
  void Try(Action a){try{a();}catch(Exception ex){Info(ex.Message);}}
  void Info(string text){MessageBox.Show(this,L10(text),"VxAdmin",MessageBoxButtons.OK,MessageBoxIcon.Information);}
  bool AskUser(string text){return MessageBox.Show(this,L10(text),"VxAdmin",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)==DialogResult.Yes;}
  T Put<T>(T c,int x,int y,int w,int h) where T:Control{
   c.SetBounds(x,y,w,h);body.Controls.Add(c);c.BringToFront();return c;
  }
  Label Txt(string t,int x,int y,int w,int h,int size,Color color,bool bold=false,bool mono=false){
   return Put(new Label{Text=L10(t),ForeColor=color,BackColor=ink,TextAlign=ContentAlignment.MiddleLeft,UseMnemonic=false,Font=new Font(mono?"Consolas":"Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel)},x,y,w,h);
  }
  Button Btn(string t,int x,int y,int w,Action run,bool primary=false,int h=42){
   var b=Put(new Button{Text=L10(t),BackColor=primary?mint:card,ForeColor=primary?ink:paper,FlatStyle=FlatStyle.Flat,Cursor=Cursors.Hand,Font=new Font("Segoe UI",14,FontStyle.Bold,GraphicsUnit.Pixel)},x,y,w,h);
   b.FlatAppearance.BorderColor=primary?mint:edge;b.FlatAppearance.MouseOverBackColor=primary?Color.Aquamarine:Color.FromArgb(36,62,72);b.Click+=delegate{Try(run);};return b;
  }
  TextBox Input(string text,int x,int y,int w){
   return Put(new TextBox{Text=text,BackColor=card,ForeColor=paper,BorderStyle=BorderStyle.FixedSingle,Font=new Font("Segoe UI",19,FontStyle.Regular,GraphicsUnit.Pixel)},x,y,w,34);
  }
  CheckBox Check(string text,int y){
   return Put(new CheckBox{Text=L10(text),ForeColor=paper,Font=new Font("Segoe UI",15,FontStyle.Regular,GraphicsUnit.Pixel)},48,y,815,32);
  }
  void Page(string step,string title,string sub){
   tick.Stop();body.SuspendLayout();
   while(body.Controls.Count>0)body.Controls[0].Dispose();
   Txt("VxAdmin",44,20,260,46,26,paper,true);
   Txt("VXADMIN    /    "+L10(step),565,23,315,40,14,mint,true,true).TextAlign=ContentAlignment.MiddleRight;
   Put(new Panel{BackColor=edge},0,84,924,1);
   Txt(title,44,110,840,56,34,paper,true);
   Txt(sub,46,162,838,48,15,muted);
   if(step!="02")Put(new Panel{BackColor=edge},45,527,834,1);
   body.ResumeLayout();
  }
  void Row(int i,string title,string sub,string tag,Action a){
   title=L10(title);sub=L10(sub);tag=L10(tag);int y=215+96*i;
   var b=Btn("",45,y,834,a,false,82);
   b.Paint+=(s,e)=>{
    var g=e.Graphics;
    using(var f=new Font("Segoe UI",17,FontStyle.Bold,GraphicsUnit.Pixel))
    using(var small=new Font("Segoe UI",14,GraphicsUnit.Pixel))
    using(var pen=new SolidBrush(mint))
    using(var soft=new SolidBrush(muted)){
     g.FillRectangle(pen,0,0,3,82);g.DrawString(title,f,Brushes.White,22,10);g.DrawString(sub,small,soft,new RectangleF(22,39,576,41));
     g.DrawString(tag,f,pen,new RectangleF(618,26,190,40),new StringFormat{Alignment=StringAlignment.Far});
    }
   };b.AccessibleName=title+". "+sub;
  }
  public void Intro(){
   Page("02","How are you starting?","Keep Start VxAdmin.exe in Documents\\VxAdmin or C:\\VxAdmin. Setup adds a desktop shortcut.");
   Btn("Language",736,118,140,Languages);
   Row(0,"Single server","One game, straight into VxAdmin. Add Server Manager later in Settings.","Recommended",()=>Pick(0));
   Row(1,"Multiple servers","Use Server Manager to run several games and open each VxAdmin panel.","Server Manager",()=>Pick(1));
   Row(2,"Existing server","Connect an existing VI:MP game without creating a new server.","Choose folder",()=>Pick(2));
   Row(3,"Upgrade VxAdmin","Move your servers and staff accounts from the old BAT launcher.","Review setup",UpgradePage);
  }
  void UpgradePage(){
   Page("UPGRADE","Move from the BAT launcher","For stock VxAdmin 0.3.10–0.3.15 on Windows. Test a copy before switching.");
   Txt("1   Stop your old games and close the BAT window. Back up the whole installation.\n2   Select the folder containing Start VxAdmin.bat. Leave all server folders in place.\n3   Open this EXE every time. Staff access starts local only. Old web sessions expire.",46,204,835,104,16,paper);
   var path=Input("",46,345,640);
   Btn("Browse",702,339,174,()=>{using(var dialog=new FolderBrowserDialog()){if(dialog.ShowDialog()==DialogResult.OK)path.Text=dialog.SelectedPath;}});
   Txt("The app saves a rollback copy, updates the paired resource and archives verified old launcher files.\nYou keep your server.cfg, custom settings, roles and staff logins. Copy the local password in the app.",46,395,840,100,15,muted);
   Btn("Back",46,552,110,Intro);
   Btn("Review setup",652,552,226,()=>{
    Must(!String.IsNullOrWhiteSpace(path.Text),"Choose the old VxAdmin folder.");
    string root=Safe(path.Text.Trim().Trim('"'));
    ReviewPage(root);
   },true);
  }
  void RunUpgrade(string root){
    if(!AskUser("Upgrade the stopped installation at "+root+"? Keep this window open until it finishes."))return;
    working=true;body.Enabled=false;Cursor=Cursors.WaitCursor;
    Page("UPGRADE","Upgrading VxAdmin","Keep this window open until the upgrade finishes.");
    Txt("Checking files and preparing the rollback copy. Keep this window open…",46,473,830,40,16,mint,true);
    Background(()=>{string error="",done="";
     try{done=Upgrade(root,paths=>(bool)Invoke(new Func<bool>(()=>AskUser("The saved game paths below are OUTSIDE the selected folder. Even a copy of a launcher can point to your live games.\n\n"+paths+"\n\nUpdate these external installations too?"))));}catch(Exception e){error=e.Message;}
     BeginInvoke(new Action(()=>{working=false;body.Enabled=true;Cursor=Cursors.Default;
      if(error!=""){Info(error+"\nReopen VxAdmin before retrying.");Close();return;}
      started=true;Dashboard();Info("Upgrade complete. Keep using this launcher or its desktop shortcut. Copy the local password and sign in on this PC.\nRollback folder\n"+done);
     }));
    });
  }
  void Pick(int i){choice=i;if(started)Details();else if(i==0)ChannelPage();else AccessPage();}
  public void AccessPage(){
   Page("STAFF ACCESS","Who needs the web panel?","Server Manager and the VxAdmin owner panel always stay on this PC. Staff can use F11 in game.");
   Row(0,modes[0],"No staff website. Manage everything here and let staff use F11 in game.","Recommended",()=>Choose(0,"",false));
   Row(1,modes[1],"Invite staff by email. Needs a Cloudflare account and a domain, usually paid yearly.","Domain required",()=>Remote(1));
   Row(2,modes[2],"Staff sign in at your server IP on port 40124. Only their server panel is shared.","No domain",CertificatePage);
   Btn("Back",46,552,112,()=>{if(started)Dashboard();else if(choice==0)GamePage();else Intro();});
  }
  void Open(string uri){Process.Start(new ProcessStartInfo(uri){UseShellExecute=true});}
  void Remote(int mode,bool trust=false){
   bool cf=mode==1;
   Page("STAFF ACCESS",cf?modes[mode]:trust?"Trusted HTTPS   /   Let’s Encrypt":"Self-signed HTTPS",cf?"Use a domain you control. Its registration usually costs money each year.":"Your server IP will be visible. Only use this option if you need a public staff login.");
   Txt(cf?"1   Add an Access application for the staff hostname. Allow only staff emails and require MFA.\n2   Install the tunnel connector on this PC. Route that hostname to http://127.0.0.1:40124.\n3   Enable Protect with Access in the tunnel. Never route to owner port 40125.":"Allow TCP 40124 at your provider or router. Windows will ask for firewall approval.\nFor a free trusted certificate, allow TCP 80 too. Public IPs appear in certificate logs.\nWithout a trusted certificate, verify its fingerprint with staff before sign-in.",46,205,837,94,16,muted);
   Txt(cf?"Staff hostname   ·   staff.example.com":"Server IPv4 address",46,312,700,32,15,paper,true);
   var saved=staged?Read(Config):C;
   var input=Input(started&&saved.B(cf?"tunnel":"direct")?new Uri(saved.S("origin")).Host:"",47,350,590);
   Btn(cf?"Access guide":"Certificate terms",655,342,218,()=>Open(cf?"https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/":"https://letsencrypt.org/repository/"));
   if(cf)Btn("Tunnel guide",655,394,218,()=>Open("https://developers.cloudflare.com/tunnel/get-started/"));
   var check=cf?Check("I enabled Protect with Access and kept the original Host header.",446):null;
   if(!cf)Txt(trust?"Continuing accepts the Let’s Encrypt subscriber terms and allows the lego download and TCP 80 rule.":"Staff will see a certificate warning. Verify the fingerprint before sign-in.",46,420,827,72,16,trust?mint:Color.Orange);
   Btn("Back",46,552,112,()=>{if(cf)AccessPage();else CertificatePage();});
   Btn(cf?"Continue":trust?"Agree and enable":"Use self-signed",674,552,203,()=>{Must(!cf||check.Checked,"Set up Cloudflare Access first.");Choose(mode,input.Text,trust);},true);
  }
  void Choose(int mode,string addr,bool trust){
   lock(HttpsLock){
   if(started)Must(!Installing&&!AcmeBusy&&Provision==""&&!working,"Finish the current task first.");
   var p=started?(D)Parse(Json(C)):NewProfile();p.Set("multiple",started?C.B("multiple"):choice==1);if(!started)p.Set("gameIP",choice==0?gameIP:"").Set("existing",choice==2).Set("beta",beta).Set("firstStaff",mode!=0&&choice!=1);
   Network(p,mode,addr,trust);
   if(started&&!staged&&mode==2&&p.S("origin")==Origin&&C.B("direct")&&IpEligible()&&issue==""){ApplyCert(trust);Dashboard();return;}
   if(started&&p.S("origin")!=Origin&&NodeFiles().Any(f=>StaffKey(Read(f).S("id"))!="")&&!AskUser("Changing the staff address signs staff out. Enable access again for each server in Server Manager. Continue?"))return;
   if(mode==2&&!AskUser("Allow public staff sign-in on TCP 40124 and request a Windows Firewall rule?"))return;
   if(mode==2)Firewall(new[]{"Any"});
   else if(started&&(staged?Read(Config):C).B("direct"))Firewall(new string[0]);
   if(started&&!Multiple()&&FirstNode()!=""){
    var selected=FirstNode();
    if(mode!=0&&p.S("origin")!=Origin)p.Set("activateServer",selected);
    if(mode==0)p.Set("activateServer","");
   }
   if(started&&p.S("origin")!=Origin){
    // A later return to the same hostname must not revive old invitations.
    lock(StaffSwitch){
     foreach(var file in NodeFiles()){
      var grant=Safe(P(FleetRoot(),Read(file).S("id"),"private","staff-web.json"));
      if(File.Exists(grant))Save(grant,O("origin","","generation",""));
     }
    }
   }
   Save(Config,p);
   if(started){accessPending=staged=p.S("origin")!=Origin||p.B("direct")!=C.B("direct")||p.B("tunnel")!=C.B("tunnel")||p.B("acme")!=C.B("acme");Dashboard();return;}
   Launch();
   }
  }
  void Launch(){
   Begin();started=true;beta=C.B("beta");gameIP=C.S("gameIP");choice=Multiple()?1:C.B("existing")?2:0;
   SetupShortcut();if(NodeFiles().Length==0&&choice!=1&&!File.Exists(P(Priv,"setup-done")))Details();else Dashboard();
  }
  void Details(){
   bool attach=choice==2;
   Page("SETUP    /    SERVER",attach?"Connect your server":choice==1?"Create your first server":"Create a server",attach?"Back up your server first. VI:MP must be stopped.":L10("VI:MP release")+"   /   "+L10(beta?"Beta":"Stable"));
   Txt("Server name",46,225,650,35,16,paper,true);
   var name=Input("My VI-MP server",48,266,821);
   var path=Input("",48,367,630);path.Visible=attach;
   var detected=attach?"":GameIPv4();
   CheckBox publish=null;
   if(!attach){
    publish=Check("Public server",342);publish.Checked=gameIP!=""&&gameIP==detected;
    var hint=Txt("",46,383,820,64,15,mint);
    Action render=()=>{hint.Text=!publish.Checked&&gameIP!=""&&gameIP!=detected?L10("Check your IPv4 connection and select public access again."):publish.Checked?"IPv4   ·   "+(detected==""?L10("Check unavailable"):detected)+"     "+L10("Requests a public listing and Windows Firewall access for the game port (TCP and UDP)."):L10("This PC only")+"   ·   127.0.0.1";};
    publish.CheckedChanged+=(s,e)=>render();render();

   }
   if(attach){
    Txt("VI:MP folder",46,323,650,30,16,paper,true);
    Btn("Browse",694,361,175,()=>{using(var d=new FolderBrowserDialog()){if(d.ShowDialog()==DialogResult.OK)path.Text=d.SelectedPath;}});
   }
   Txt(attach?"We'll back up server.cfg, append the bridge settings and add resources\\VxAdmin.\nExisting firewall and game network settings stay as they are.":"The owner panel stays on this PC. Staff web access is separate.",46,449,825,74,15,muted);
   Btn("Launcher",46,552,132,Dashboard);
   Btn("HTTPS settings",194,552,163,SettingsPage);
   Btn(attach?"Connect server":"Install and start",682,552,195,()=>{
    var title=Valid(name.Text,40);Must(Regex.IsMatch(title,@"^[\p{L}\p{N}][\p{L}\p{N} _.-]*$"),"Use letters, numbers, spaces, dots, hyphens or underscores.");
    if(attach){
     if(!AskUser("Install VxAdmin into "+path.Text+" and append to server.cfg?"))return;
     Attach(title,path.Text);
    }else{

     FleetAction(O("gameIP",GameAddress(publish.Checked,detected),"op","fleetCreate","channel",beta?"beta":"stable","name",title,"confirmed",true,"access",publish.Checked?"public":"private"),"desktop",true);
    }
    Dashboard();
   },true);
  }

 }
}
