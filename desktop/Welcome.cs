using System;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using System.Drawing;
public static partial class BM{
 static D messages;
 static string L10(string s){
  if(String.IsNullOrEmpty(s)||Locale=="en")return s;
  if(messages==null)messages=(D)Parse(U.GetString(Embedded("translations")));
  int i=Array.IndexOf(Locales,Locale)-1;var row=messages.A(s);
  return i>=0&&i<row.Count?(string)row[i]:T(s);
 }
 static void AddShortcut(string target,string dir){
  dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  var file=P(dir,"Start VxAdmin.lnk");
  dynamic link=shell.CreateShortcut(file);
  if(File.Exists(file)&&!String.Equals(Path.GetFileName((string)link.TargetPath),"Start VxAdmin.exe",StringComparison.OrdinalIgnoreCase))throw new Notice("Shortcut already exists.");
  link.TargetPath=target;link.Arguments="";link.WorkingDirectory=Path.GetDirectoryName(target);link.IconLocation=target+",0";link.Save();
 }
 partial class PreviewWindow{
  bool beta,shortcutDone;
  string shortcutProblem="";
  public void Languages(){
   Page("01","Language","Choose your language");
   var names=new[]{"English","Español","Deutsch","Русский","Français","Português","Italiano","Polski","Nederlands"};
   for(int i=0;i<9;i++){
    int j=i;Btn((j+1)+"    "+names[j],46+282*(i%3),228+92*(i/3),266,()=>{
     Locale=Locales[j];Write(P(Priv,"language.txt"),U.GetBytes(Locale));Intro();
    },false,72);
   }
  }
  public void ChannelPage(){
   Page("VI:MP","VI:MP release","You can change the release channel later in Settings.");
   Row(0,"Stable","Tested releases for everyday play.","Recommended",()=>{beta=false;GamePage();});
   Row(1,"Beta","Try the latest preview. Some features may be unstable.","Beta",()=>{beta=true;GamePage();});
   Btn("Back",46,552,112,Intro);
  }
  string gameIP="";
  public void GamePage(){
   var ip=GameIPv4();
   Page("VI:MP","Who can join the game?","The owner panel stays on this PC. Staff web access is separate.");
   Row(0,"This PC only","Play or test on this computer. No public listing or game firewall rule.","127.0.0.1",()=>{gameIP="";AccessPage();});
   Row(1,"Public server","Requests a public listing and Windows Firewall access for the game port (TCP and UDP).",ip==""?"Check unavailable":ip,()=>{gameIP=GameAddress(true,ip);AccessPage();});
   Txt("Your router or VPS provider may also need to allow the game port.",46,434,831,70,16,muted);
   Btn("Back",46,552,112,ChannelPage);
  }
  void AccessToggle(){
   Must(!staged&&!AcmeBusy&&!working&&Provision=="","Finish the current task first.");
   var id=FirstNode();
   if(!Multiple()&&ReadyWeb()&&id!=""){
    bool enable=StaffKey(id)=="";
    if(AskUser(L10(enable?"Add staff access":"Remove staff access")+"?")){
     StaffWeb(O("id",id,"op","fleetStaffSwitch","confirmed",true,"enable",enable));Dashboard();
    }
   }else if(C.B("direct")||C.B("tunnel")){
    if(AskUser(L10("Disable staff web access for all servers?")))Choose(0,"",false);
   }else AccessPage();
  }
  void SetupShortcut(){
   if(shortcutDone||Path.GetFileName(Application.ExecutablePath)=="test.exe")return;
   shortcutDone=true;
   try{AddShortcut(Application.ExecutablePath,Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory));}
   catch{shortcutProblem="Shortcut unavailable. Open Start VxAdmin.exe directly.";}
  }
  Button accessBtn,mainBtn,installBtn,checkBtn;
  Label builds;
  string lastView;
  void RefreshHome(){
   var multi=Multiple();var id=FirstNode();
   if(lastView!=multi.ToString()){Dashboard();return;}
   bool enabled=multi||id==""?C.B("direct")||C.B("tunnel"):StaffKey(id)!="";
   accessBtn.Text=L10(enabled?"Remove staff access":"Add staff access");
   accessBtn.Enabled=!staged&&Provision=="";
   mainBtn.Enabled=multi||Provision=="";
   mainBtn.Text=L10(multi?"Open Server Manager":id==""?"Finish setup":"Open VxAdmin")+"  ↗";
   var d=DesktopStatus();
   checkBtn.Enabled=!d.B("busy");installBtn.Visible=d.B("newer");
   builds.ForeColor=d.B("newer")?Color.Salmon:d.S("label")=="Up to date"?mint:muted;

   builds.Text=shortcutProblem!=""?shortcutProblem:"VxAdmin v"+Version+"   ·   "+L10(d.S("label"))+(d.B("newer")?"   "+d.S("latest"):"");
   if(Provision==""&&Now()>nextStatus&&!readingGame&&!Installing){
    readingGame=true;
    nextStatus=Now()+20000;
    Background(()=>{
     try{int count=0,total=0,current=0;string v="";foreach(var f in NodeFiles()){var build=CallNode(Read(f).S("id"),O("action","summary")).Obj("build");var kind=build.S("kind");v=build.S("version");total++;if(kind=="update")count++;if(kind=="current")current++;}
      var title="VI:MP"+(total==1&&v!=""?" v"+v:"")+"   ·   ";
      gameStatus=total==0?"":title+(count>0?L10("Update available")+" ("+count+")":L10(total==current?"Up to date":"Check unavailable"));
     }catch{gameStatus="VI:MP   ·   "+L10("Check unavailable");}finally{readingGame=false;}
    });
   }
  }
  volatile bool readingGame;
  long lastManual;
  void RefreshUpdates(){
   DesktopCheck(true);
   if(Now()-lastManual<60000||readingGame||Provision!="")return;
   lastManual=Now();readingGame=true;
   gameStatus="VI:MP   ·   "+L10("Checking…");
   Background(()=>{
    try{foreach(var file in NodeFiles()){
     if(Installing||BM.Closing)break;
     try{CallNode(Read(file).S("id"),O("action","build","request",O("op","versions","target","server")));}catch{}
    }}finally{nextStatus=0;readingGame=false;}
   });
  }
  volatile string gameStatus="";
  long nextStatus;
 }
}
