using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Drawing;
using System.Net.Sockets;
using System.Windows.Forms;
public static partial class BM{
 public class Test{
 static string cookie="";
 static D Post(bool local,D args,int code=200,bool access=true){
  string host=local?OwnerAuthority:Url.Authority;
  using(var c=new TcpClient("127.0.0.1",local?OwnerPort:PanelPort)){
   Stream st=c.GetStream();
   if(!local&&Tls!=null){
    var tls=new System.Net.Security.SslStream(st,false,(s,cert,chain,err)=>cert.GetCertHashString()==Tls.Thumbprint);
    tls.AuthenticateAsClient(Url.Host,null,System.Security.Authentication.SslProtocols.Tls12,false);st=tls;
   }
   var payload=U.GetBytes(Json(args));
   var head=U.GetBytes("POST /api HTTP/1.1\r\nHost: "+host+"\r\nOrigin: "+(local?"http":"https")+"://"+host+"\r\nContent-Type: application/json\r\nCookie: "+cookie+"\r\n"+(access&&!local?"Cf-Access-Jwt-Assertion: simulated\r\n":"")+"Content-Length: "+payload.Length+"\r\n\r\n");
   st.Write(head,0,head.Length);st.Write(payload,0,payload.Length);
   var raw=new StreamReader(st).ReadToEnd();
   var result=(D)Parse(raw.Substring(raw.IndexOf("\r\n\r\n")+4));
   Must(raw.StartsWith("HTTP/1.1 "+code+" "),args.S("op")+" "+raw.Substring(0,12)+" "+result.S("error"));
   foreach(string row in raw.Split('\n'))if(row.StartsWith("Set-Cookie: ")){cookie=row.Substring(12).Split(';')[0];Must(local||row.Contains("; Secure"));}
   return result.Obj("data");
  }
 }
 static void Shot(Form f,string name){
  f.Opacity=0;f.ShowInTaskbar=false;if(!f.Visible)f.Show();f.PerformLayout();Application.DoEvents();using(var b=new Bitmap(f.Width,f.Height)){f.DrawToBitmap(b,new Rectangle(0,0,f.Width,f.Height));b.Save(name+".png");}
 }
 [STAThread] public static int Main(string[] argv){
  if(argv.Length>0&&argv[0]=="--cfg"){
   if(!File.Exists(argv[1]))return 9;
   File.WriteAllText(Path.Combine(Path.GetDirectoryName(argv[1]),"mock-started"),"OK");
   return Console.ReadLine()=="quit"?0:1;
  }
  try{
   Application.EnableVisualStyles();Prepare(Path.Combine(Path.GetTempPath(),"VX-desktop-test-"+Id()));Extract();
   if(argv.Length>0&&argv[0]=="storage"){
    var old=Path.GetDirectoryName(AppRoot());var dest=Folder(P(Path.GetTempPath(),"VX-install "+Id()));
    var id=Id();var child=Folder(P(FleetRoot(),id,"private"));var title="City - "+id.Substring(0,8);
    var root=Folder(P(ServerDirectory(),title));var data=Folder(P(root,"server"));
    File.WriteAllText(P(root,"vimp-server.exe"),"test");
    File.WriteAllText(P(data,"server.cfg"),"custom");
    File.WriteAllText(P(Folder(P(dest,"VxAdmin Files")),"LICENSE.md"),"license");
    Save(P(Priv,"sessions.json"),new System.Collections.Generic.List<object>{"old"});
    Save(P(child,"sessions.json"),new System.Collections.Generic.List<object>{"old"});
    Save(Config,NewProfile());Save(RecordPath(id),O("root",root,"data",data,"initial",root,"id",id,"native",true));
    Save(P(child,"config.json"),O("args",new System.Collections.Generic.List<object>{"--cfg",P(data,"server.cfg")}));
    var external=Id();Folder(P(FleetRoot(),external));File.WriteAllText(P(old,"server.cfg"),"external");
    Save(RecordPath(external),O("id",external,"native",true,"root",old,"data",old,"attached",true));
    ImportPreview(old,dest);Prepare(dest);
    Must(File.ReadAllText(P(Priv,"sessions.json"))=="[]"&&File.ReadAllText(P(FleetRoot(),id,"private","sessions.json"))=="[]"&&File.ReadAllText(P(child,"sessions.json")).Contains("old"),"migration session isolation");
    var game=P(dest,"servers",title);var moved=P(game,"server","server.cfg");
    Must(Record(id).S("root")==game&&Record(id).S("initial")==game&&Record(external).S("root")==old);
    Must(File.ReadAllText(moved)=="custom"&&File.Exists(P(data,"server.cfg"))&&File.Exists(P(AppRoot(),"LICENSE.md")));
    Must((string)Read(P(FleetRoot(),id,"private","config.json")).A("args")[1]==moved);
    Extract();Must(Directory.GetDirectories(dest).Length==2&&Directory.GetFiles(dest).Length==0);
    bool duplicate=false;try{ImportPreview(old,dest);}catch(Notice){duplicate=true;}Must(duplicate);
    Console.WriteLine("PASS adjacent directories, copy, original retained, external link, duplicate guard, cfg args");return 0;
   }
   if(argv.Length>0&&argv[0]=="upgrade"){
    bool multi=argv[1]=="multi";string old=Folder(P(Path.GetDirectoryName(AppRoot()),"previous"));
    using(var zip=new System.IO.Compression.ZipArchive(File.OpenRead(argv[2]))){
     foreach(var x in zip.Entries){
      string file=P(old,x.FullName.Substring(8));Folder(Path.GetDirectoryName(file));using(var fs=File.Create(file))using(var st=x.Open())st.CopyTo(fs);
     }
    }
    var baseDir=Folder(P(old,"VxAdmin Files","private"));
    var ids=new System.Collections.Generic.List<string>();
    string testfile="",settingsFile="",pass=Token();
    for(int j=0;j<(multi?2:1);j++){
     var id=Id();ids.Add(id);string path=multi?Folder(P(baseDir,"servers",id)):baseDir;
     string source=multi?Folder(P(path,"private")):baseDir;
     string root=Folder(P(old,"servers","Game "+j)),data=Folder(P(root,"server")),resource=Folder(P(data,"resources","VxAdmin"));
     File.WriteAllText(P(root,"vimp-server.exe"),"test only");
     string key=Token();
     var cfg=O("root",root,"cwd",data,"target",resource,"key",key,"accounts",new System.Collections.Generic.List<object>{Account("oldstaff",pass,"admin")},"bridgePort",42730+j);
     Save(P(source,"config.json"),cfg);
     Save(P(source,"state.json"),O("serverAuto",true,"sample",42));
     if(multi)Save(P(path,"node.json"),O("id",id,"platform","Windows","native",true,"name","Game "+j,"root",root,"data",data,"port",39981+j,"bridgePort",42730+j));
     Save(P(resource,"bridge.json"),O("key",key,"port",42730+j,"origin","https://example.org"));
     foreach(string f in ResourceFiles){Folder(Path.GetDirectoryName(P(resource,f)));File.Copy(P(old,"VxAdmin Files","resource","VxAdmin",f),P(resource,f));}
     settingsFile=P(resource,"config.lua");File.AppendAllText(settingsFile,"-- preserve");
     File.WriteAllText(P(data,"server.cfg"),"endpoint_add_udp 127.0.0.1:39981\\nensure VxAdmin\\n".Replace("\\n","\n"));
     testfile=P(resource,"server.lua");
    }
    if(multi)Save(P(baseDir,"config.json"),O("dockerOnly",true));
    var prev=Read(P(baseDir,"config.json"));prev.Set("origin","https://192.168.1.9:40120").Set("localCertificate",true);Save(P(baseDir,"config.json"),prev);
    using(var form=new PreviewWindow()){form.ReviewPage(old);Shot(form,"review");}
    Must(ReviewOld(old)[3].Contains("Self-signed"),"certificate review");
    var acme=Folder(P(baseDir,"acme","192.168.1.9"));Save(P(acme,"preference.json"),O("enabled",true,"origin",prev.S("origin")));
    Must(ReviewOld(old)[3].Contains("enabled"),"acme review");
    var before=File.ReadAllBytes(testfile);File.AppendAllText(testfile,"-- edit");
    bool blocked=false;try{Upgrade(old);}catch(Notice e){blocked=e.Message.Contains("Custom or unsupported");}
    Must(blocked&&File.Exists(P(old,"Start VxAdmin.bat"))&&!File.Exists(Config),"edit guard");
    Write(testfile,before);
    if(argv.Length>3){
     File.WriteAllText(P(old,"Start VxAdmin.exe"),"conflict");
     bool rolled=false;try{Upgrade(old);}catch(Notice e){rolled=e.Message.Contains("different Start VxAdmin");}
     Must(rolled&&File.Exists(P(old,"Start VxAdmin.bat"))&&File.ReadAllBytes(testfile).SequenceEqual(before)&&!File.Exists(Config)&&NodeFiles().Length==0,"rollback failed");
     Console.WriteLine("PASS forced rollback");return 0;
    }
    var archive=Upgrade(old);
    Must(!File.Exists(P(old,"Start VxAdmin.exe"))&&File.Exists(P(old,"START VXADMIN DESKTOP.txt")),"launcher");
    Must(File.Exists(P(archive,"launcher","Start VxAdmin.bat"))&&!File.Exists(P(old,"Start VxAdmin.bat")),"archive");
    Must(File.ReadAllText(settingsFile).EndsWith("-- preserve"),"settings");
    Must(NodeFiles().Length==ids.Count&&Workers.Count==ids.Count,"count");
    foreach(var item in NodeFiles()){
     var id=Read(item).S("id");
     Must(Read(P(FleetRoot(),id,"private","state.json")).N("sample")==42,"state");
     Post(true,O("op","login","node",id,"name","oldstaff","password",pass));
    }
    Console.WriteLine("PASS "+argv[1]+" migration, archive, custom edits, state, staff sign-in");return 0;
   }
   if(argv.Length>0){
    var fresh=NewProfile();Network(fresh,0,"",false);Save(Config,fresh);Begin();
    string version;var install=Folder(P(ServerDirectory(),"Downloaded test"));
    WindowsPackage(install,out version,argv[0]=="beta");
    Must(CachedExample("v"+version)!="","fresh setup CFG cache missing");
    var src=File.ReadAllText(P(install,"server","server.cfg"));
    Must(src.Contains("endpoint_add_udp \"0.0.0.0:7788\"")&&src.Contains("endpoint_add_tcp \"0.0.0.0:7788\""),"different endpoint defaults");
    Console.WriteLine("PASS verified download "+version);return 0;
   }
   using(var f=new PreviewWindow()){
    Shot(f,"languages");Locale="de";f.Intro();Shot(f,"german");Locale="en";f.Intro();Shot(f,"setup");f.ChannelPage();Shot(f,"release");f.GamePage();Shot(f,"game");f.AccessPage();Shot(f,"access");
   }
   Must(GameAddress(false,"203.0.113.1")=="127.0.0.1");
   string ip=GameIPv4();if(ip!="")Must(GameAddress(true,ip)==ip);
   string template="endpoint_add_tcp \"0.0.0.0:7788\"\nendpoint_add_udp \"0.0.0.0:7788\"\n";
   foreach(bool publish in new[]{false,true}){
    if(publish&&ip=="")continue;
    var cfg=NewGameConfig(template,"TEST",true,publish,ip,7791);
    var address=(publish?ip:"127.0.0.1")+":7791";
    Must(cfg.Contains("endpoint_add_tcp \""+address+"\"")&&cfg.Contains("endpoint_add_udp \""+address+"\"")&&cfg.EndsWith("set sv_master "+(publish?"1":"0")+"\n"),"Game endpoint");
    Console.WriteLine("PASS "+(publish?"public":"local")+" TCP, UDP and listing");
   }
   bool rejected=false;try{GameAddress(true,"127.0.0.1");}catch(Notice){rejected=true;}Must(rejected);
   var p=NewProfile();Network(p,0,"",false);Must(!p.B("tunnel")&&!p.B("direct"));
   Network(p,2,"192.168.3.18",false);Must(p.B("direct")&&p.S("origin")=="https://192.168.3.18:49124");
   C=p;PrepareTls("192.168.3.18");using(var cert=Certificate("192.168.3.18")){Must(cert.HasPrivateKey);}C=null;
   Network(p,1,"team.example.org",false);Save(Config,p);
   using(var f=new PreviewWindow()){
    Shot(f,"details");string name="Test City",root=Folder(P(ServerDirectory(),name)),data=Folder(P(root,"server"));Folder(P(data,"resources"));
    File.Copy(Application.ExecutablePath,P(root,"vimp-server.exe"));
    var before="endpoint_add_tcp \"127.0.0.1:39218\"\nendpoint_add_udp \"127.0.0.1:39218\"\n# preserve\n";
    File.WriteAllText(P(data,"server.cfg"),before);
    string id=Attach(name,root);Must(File.ReadAllText(P(data,"server.cfg")).StartsWith(before));
    Must(File.Exists(P(data,"resources","VxAdmin","ui","app.js")));
    f.Dashboard();Shot(f,"manager");
    lock(DesktopLock){var savedRelease=desktopRelease;var priorCheck=desktopChecking;desktopChecking=false;desktopRelease=O("tag","v0.4.3");f.Dashboard();Shot(f,"offered");desktopRelease=savedRelease;desktopChecking=priorCheck;}
    Must(System.Threading.SpinWait.SpinUntil(()=>!CallNode(id,O("action","summary")).B("busy"),90000),"start busy");
    CallNode(id,O("action","power","op","start"));
    Must(CallNode(id,O("action","summary")).B("running"),"start");
    bool refusedUpdate=false;try{AssertIdle();}catch(Notice){refusedUpdate=true;}Must(refusedUpdate,"No launcher update during play");
    CallNode(id,O("action","power","op","stop"));
    Must(!CallNode(id,O("action","summary")).B("running"),"stop");
    string pass=Secret(id);
    Must(ReadDesktopRelease(new System.Collections.Generic.List<object>{O("tag_name","v0.4.3","assets",new System.Collections.Generic.List<object>{O("name","VxAdmin.zip")})})==null,"reject BAT ZIP");
    Must(ReadDesktopRelease(new System.Collections.Generic.List<object>{O("tag_name","v0.4.3","assets",new System.Collections.Generic.List<object>{O("name","Start-VxAdmin.exe","digest","sha256:"+new string('a',64))})}).S("tag")=="v0.4.3","desktop release");
    Must(!Multiple()&&Landing()=="/manage/"+id+"/","single");
    Post(true,O("op","fleetList"),400);
    AddShortcut(Application.ExecutablePath,Priv);Must(File.Exists(P(Priv,"Start VxAdmin.lnk")));
    var one=new System.Diagnostics.ProcessStartInfo(Environment.GetEnvironmentVariable("TEST_NODE"),"browser.cjs single"){UseShellExecute=false,RedirectStandardInput=true,CreateNoWindow=true};
    using(var child=System.Diagnostics.Process.Start(one)){
     child.StandardInput.WriteLine(ManagerPass());child.StandardInput.Close();child.WaitForExit();Must(child.ExitCode==0&&Multiple()&&Read(Config).B("multiple"),"single browser test");}
    Must(Post(true,O("op","login","name","owner","password",ManagerPass()))!=null);
    var loc=Post(true,O("op","deskFolders","node",id,"nodeAdmin",true));Must(loc.S("data")==data,"folder routing");
    Post(true,O("op","deskSave","node",id,"nodeAdmin",true,"root",root,"data",data,"confirmed",true));
    Console.WriteLine("PASS same server folder save");cookie="";
    var second=Folder(P(ServerDirectory(),"Second"));Folder(P(second,"server","resources"));
    File.WriteAllText(P(second,"server","server.cfg"),before.Replace("39218","39219"));
    File.Copy(Application.ExecutablePath,P(second,"vimp-server.exe"));
    var id2=Attach("Second",second);Must(Secret(id2)!=pass,"unique password");
    f.Dashboard();Shot(f,"multi");f.SettingsPage();Shot(f,"settings");
    var orig=C;var uri=Url;
    C=(D)Parse(Json(orig));Network(C,0,"",false);Url=new Uri(C.S("origin"));f.SettingsPage();Shot(f,"local");
    Network(C,2,"93.184.216.34",false);C["localCertificate"]=true;Url=new Uri(C.S("origin"));
    Must(IpEligible(),"certificate control not available");
    f.SettingsPage();Shot(f,"https");

    C=orig;Url=uri;
    cookie="";
    Post(true,O("op","fleetList"),401);
    var mgr=O("op","login","name","owner","password",ManagerPass());
    Post(false,mgr,400);
    Post(true,mgr);
    Must(Post(true,O("op","state")).B("fleet"),"manager");
    Must(Post(true,O("op","fleetList")).A("items").Count==2,"manager items");
    Post(false,O("op","fleetList"),400);
    Post(false,O("op","state","nodeAdmin",true,"node",id),400);
    Post(true,O("op","fleetInstall"),400);
    var toggle=O("op","fleetStaffSwitch","id",id,"enable",true,"confirmed",true);
    Post(false,toggle,400);Post(true,toggle);
    Must(StaffKey(id)!=""&&StaffKey(id2)=="","per-server toggle");
    Must(Post(true,O("op","state","node",id,"nodeAdmin",true)).A("rights").Contains("serverBuild"),"owner updates");
    var gameUi=P(data,"resources","VxAdmin","ui","app.js");
    var otherUi=P(second,"server","resources","VxAdmin","ui","app.js");
    var expected=File.ReadAllBytes(gameUi);
    byte[] baseline;
    using(var z=new System.IO.Compression.ZipArchive(File.OpenRead("../../r315/public.zip")))using(var file=z.GetEntry("VxAdmin/VxAdmin Files/resource/VxAdmin/ui/app.js").Open())using(var ms=new MemoryStream()){file.CopyTo(ms);baseline=ms.ToArray();}
    Write(gameUi,baseline);
    Extract();Must(File.ReadAllBytes(gameUi).SequenceEqual(expected),"previous Desktop resource sync");
    Console.WriteLine("PASS previous preview sync");
    Write(gameUi,baseline);Write(otherUi,U.GetBytes("custom"));
    bool blockedSync=false;try{Extract();}catch(Notice){blockedSync=true;}
    Must(blockedSync&&File.ReadAllBytes(gameUi).SequenceEqual(baseline),"custom preflight");
    Write(otherUi,baseline);Extract();
    Must(File.ReadAllBytes(otherUi).SequenceEqual(expected)&&File.ReadAllBytes(gameUi).SequenceEqual(expected),"fleet update");
    Console.WriteLine("PASS session, manager, dual UI sync, conflict");
    var start=new System.Diagnostics.ProcessStartInfo(Environment.GetEnvironmentVariable("TEST_NODE"),"browser.cjs"){UseShellExecute=false,RedirectStandardInput=true,CreateNoWindow=true};
    using(var child=System.Diagnostics.Process.Start(start)){
     child.StandardInput.WriteLine(ManagerPass());child.StandardInput.Close();child.WaitForExit();Must(child.ExitCode==0,"browser test");}
    cookie="";
    var login=O("op","login","node",id,"name","owner","password",pass);
    Post(true,login);var token=cookie.Split('=')[1];
    D s=Post(true,O("op","state","node",id,"page","Staff"));Must(s.A("rights").Contains("owner"),"owner");
    Must(System.Threading.SpinWait.SpinUntil(()=>!CallNode(id,O("action","summary")).B("busy"),90000),"busy for 90s");
    var staff=Post(true,O("op","webCreate","role","headAdmin","name","helper","instance",s.S("instance"),"saveId",Id(),"node",id));
    Must(staff.S("password")!=""&&staff.S("staffUrl")==Origin+"/server/"+id+"/","missing or incorrect staff invite");
    Must(s.Obj("staff").Obj("capabilities").ContainsKey("console"),"owner can assign F11 console");
    Post(true,O("op","groupSave","group","","name","Invalid","rights",new System.Collections.Generic.List<object>{"unknownPermission"},"instance",s.S("instance"),"saveId",Id(),"node",id),400);
    Post(true,O("op","groupSave","group","","name","Game console","rights",new System.Collections.Generic.List<object>{"console"},"instance",s.S("instance"),"saveId",Id(),"node",id));
    Must(Post(true,O("op","state","node",id,"page","Staff")).Obj("staff").Rows("groups").Any(g=>g.S("name")=="Game console"&&g.A("rights").Contains("console")),"saved F11 role");
    Post(false,login,400,false);
    Post(false,login,401);
    cookie="__Host-vxadmin-"+id+"="+token;
    Post(false,O("op","state","node",id),401);
    Post(false,login.Set("name","helper").Set("password",staff.S("password")));
    var original=cookie;cookie=cookie.Replace(id,id2);Post(false,O("op","state","node",id2),400);cookie=original;
    var r=Post(false,O("op","state","node",id,"page","Staff"));Must(!r.A("rights").Contains("owner")&&r.A("rights").Contains("players")&&r.Get("staff")==null&&r.Get("maintenance")==null,"staff rights");
    foreach(var op in "deskStaff deskVerify deskCheck deskManager deskFolders deskOpen deskSave deskUpdate deskDownload fleetNetwork fleetList fleetCreate console start stop restart cfgSave serverUpdate staff webCreate libInstall resource paths trustedHttps openResources".Split(' '))Post(false,O("node",id,"op",op),400);
    Post(false,O("op","state","node",id,"nodeAdmin",true),400);
    Post(false,O("op","state","node",id,"hostUI",true),200);
    var view=Post(false,O("op","state","node",id,"page","Resources"));
    Must(!view.ContainsKey("commandNames")&&!view.ContainsKey("desktop")&&!view.A("rights").Contains("console"),"staff visibility");
    accessPending=true;Post(false,O("op","state","node",id),400);accessPending=false;
    Console.WriteLine("PASS staff URL, restricted controls, pending access changes");
    Must(BoundPorts.Any(b=>b.LocalEndpoint.ToString()==OwnerAuthority),"loopback only");
    cookie="";Post(true,mgr);var boss=cookie;
    Post(true,toggle.Set("enable",false));cookie=original;Post(false,O("op","state","node",id),400);
    cookie=boss;Post(true,toggle.Set("enable",true));cookie=original;Post(false,O("op","state","node",id),401);
    Console.WriteLine("PASS per-server disable and revoke");
    var saved=C;C=(D)Parse(Json(C));Network(C,2,"192.168.3.18",false);Url=new Uri(C.S("origin"));
    PrepareTls(Url.Host);Tls=Certificate(Url.Host);
    cookie=boss;Post(true,toggle);
    cookie="";Post(false,mgr,400,false);
    Post(false,O("op","login","node",id,"name","owner","password",pass),401,false);
    Post(false,login,200,false);
    Must(Post(false,O("op","state","node",id),200,false).A("rights").Contains("players"),"https staff");
    Post(false,O("op","state","node",id,"nodeAdmin",true),400,false);
    Post(false,O("op","serverUpdate","node",id),400,false);
    cookie="";Post(true,mgr);
    Must(Post(true,O("op","state","node",id,"nodeAdmin",true)).A("rights").Contains("serverBuild"),"local with HTTPS");
    Console.WriteLine("PASS HTTPS staff, owner and update isolation");
    Tls.Dispose();Tls=null;C=saved;Url=uri;cookie=original;
    cookie="vxlocal-"+id+"="+cookie.Split('=')[1];Post(true,O("op","state","node",id),401);
    Must(System.Threading.SpinWait.SpinUntil(()=>!CallNode(id2,O("action","summary")).B("busy"),90000),"second busy for 90s");
    Retire(Record(id2));StartWorker(Record(id2));Must(Secret(id2)!=pass,"restore");
    bool denied=false;
    try{FleetAction(O("op","fleetDelete","confirmed",true,"confirmName","wrong","id",id2),"desktop",true);}catch(Notice){denied=true;}
    Must(denied&&File.Exists(RecordPath(id2)));
    FleetAction(O("op","fleetDelete","confirmed",true,"confirmName","Second","id",id2),"desktop",true);
    Must(!File.Exists(RecordPath(id2))&&File.Exists(P(second,"server","server.cfg")));
    Retire(Record(id));var owned=Record(id);var dest=P(ServerDirectory(),"Test City - "+id.Substring(0,8));Directory.Move(root,dest);
    File.Delete(P(dest,"server","mock-started"));
    owned.Set("initial",dest).Set("root",dest).Set("data",P(dest,"server")).Set("attached",false);Save(RecordPath(id),owned);StartWorker(owned);
    Must(System.Threading.SpinWait.SpinUntil(()=>!CallNode(id,O("action","summary")).B("busy"),90000));
    CallNode(id,O("action","power","op","start"));
    Must(System.Threading.SpinWait.SpinUntil(()=>File.Exists(P(dest,"server","mock-started")),10000),"stale launch path");
    CallNode(id,O("action","power","op","stop"));
    Console.WriteLine("PASS actual mock start after folder change");
    FleetAction(O("op","fleetDelete","confirmed",true,"confirmName",name,"id",id),"desktop",true);
    Must(NodeFiles().Length==0&&!Directory.Exists(dest)&&Directory.GetDirectories(P(Priv,"deleted")).Any(x=>File.Exists(P(x,"game","server","server.cfg"))));
    Console.WriteLine("PASS deletion guards, archive, detach");
    Console.WriteLine("PASS multi, reload, simulated start/stop, setup, attach, DPAPI, local owner, grant, tunnel simulation, role boundaries, cookie isolation");
   }
   return 0;
  }catch(Exception e){Console.WriteLine(e);return 1;}finally{Shutdown();}
 }
 }
}
