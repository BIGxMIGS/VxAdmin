using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using System.Collections.Generic;
using L=System.Collections.Generic.List<object>;
public static partial class BM {
 static bool Multiple(){return C.B("multiple")||NodeFiles().Length>1;}
 static string FirstNode(){var a=NodeFiles();return a.Length==1?Read(a[0]).S("id"):"";}
 static string Landing(){var id=FirstNode();return !Multiple()&&HexId(id,32)?"/manage/"+id+"/":"/";}
 static bool ReadyWeb(){return issue==""&&(C.B("direct")||C.B("tunnel"));}
 static D GameRelease(bool beta){
  if(!beta)return (D)Api("VI-MP/VI-MP","releases/latest");
  var r=((L)Api("VI-MP/VI-MP","releases?per_page=30")).OfType<D>().Where(x=>!x.B("draft")&&Regex.IsMatch(x.S("tag_name"),@"^v\d{1,6}\.\d{1,6}\.\d{1,6}-beta\.\d{1,6}$")).OrderByDescending(x=>Number(x.S("tag_name"))).FirstOrDefault();
  Must(r!=null,"No Windows beta found. Choose Stable or try again.");return r;
 }
 static readonly object DesktopLock=new object();
 static D desktopRelease;
 static long desktopChecked;
 static bool desktopChecking,noPublished;
 static D DesktopStatus(){
  lock(DesktopLock){
   var target=desktopRelease==null?"":desktopRelease.S("tag");
   var newer=target!=""&&Number(target)>Number(Version);
   return O("version",Version,"latest",target,"newer",newer&&!desktopChecking&&!Installing,"busy",Installing||desktopChecking,"error",InstallError,"label",Installing?"Updating…":desktopChecking?"Checking…":desktopRelease==null?desktopChecked==0?"Check for updates":noPublished?"No desktop release yet":"Check unavailable":newer?"Update available":"Up to date");
  }
 }
 static D ReadDesktopRelease(L list){
  var r=list.OfType<D>().Where(x=>!x.B("draft")&&!x.B("prerelease")&&Regex.IsMatch(x.S("tag_name"),@"^v\d{1,6}\.\d{1,6}\.\d{1,6}$")&&x.Rows("assets").Any(y=>y.S("name")=="Start-VxAdmin.exe")).OrderByDescending(x=>Number(x.S("tag_name"))).FirstOrDefault();
  return r==null?null:Release(r,"Start-VxAdmin.exe");
 }
 static void DesktopCheck(bool force){
  lock(DesktopLock){
   if(Installing||desktopChecking||Now()-desktopChecked<(force?60000:21600000))return;
   desktopChecking=true;InstallError="";
  }
  Background(()=>{
   D next=null;bool checkedList=false;
   try{next=ReadDesktopRelease((L)Api(Repo,"releases?per_page=30"));checkedList=true;}catch{}
   finally{lock(DesktopLock){noPublished=checkedList&&next==null;desktopRelease=next;desktopChecked=Now();desktopChecking=false;}}
  });
 }
 static void ShowFolder(string path){
  Must(Regex.IsMatch(path,@"^[a-zA-Z]:\\")&&Directory.Exists(Safe(path))&&!path.Contains("\""),"Check local folder");
  Process.Start(new ProcessStartInfo(P(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),"\""+path+"\""){UseShellExecute=false});
 }
 static object DesktopAction(D a,D user){
  var id=a.S("node");Must(Controller(user)&&((id==""&&Multiple())||(a.B("nodeAdmin")&&HexId(id,32))));
  if(id!="")Record(id);
  if(a.S("op")=="deskCheck"){DesktopCheck(true);return O("data",DesktopStatus());}
  if(a.S("op")=="deskUpdate"){Must(a.B("confirmed"));return O("data",QueueUpdate(a.S("tag")));}
  if(a.S("op")=="deskVerify"){Extract(true);return O("data","Files verified");}
  Must(id!="");
  var n=Record(id);var op=a.S("op");
  if(op=="deskManager"){
   Must(a.B("confirmed")&&!accessPending&&Provision=="");
   lock(HttpsLock){Must(!accessPending);Backup(Config);var next=(D)Parse(Json(C));next["multiple"]=true;Save(Config,next);C["multiple"]=true;}
   return O("data",true);
  }
  if(op=="deskStaff"){
   var setup=a.B("enable")&&!ReadyWeb();
   return StaffWeb(O("op",setup?"fleetStaffSetup":"fleetStaffSwitch","id",id,"enable",a.B("enable"),"confirmed",a.B("confirmed")));
  }
  if(op=="deskFolders")return O("data",Locations(n,true));
  if(op=="deskOpen"){
   var key=a.S("key");Must(key=="root"||key=="data"||key=="resources");ShowFolder(Locations(n,true).S(key));return O("data",true);
  }
  if(op=="deskBrowse")return O("data",PickDirectory());
  if(op=="deskSave"){
   Must(a.B("confirmed"));return O("data",Control(O("op","fleetSave","id",id,"root",a.S("root"),"data",a.S("data"),"confirmed",true),user.S("name"),true));
  }
  throw new Notice("Unknown desktop operation");
 }
 static void AuthorizeFirst(string id){
  if(C.B("firstStaff")&&ReadyWeb()&&!Multiple()&&HexId(id,32)){
   StaffWeb(O("op","fleetStaffSwitch","id",id,"enable",true,"confirmed",true));
   lock(HttpsLock){C["firstStaff"]=false;Save(Config,C);}
  }
 }
}
