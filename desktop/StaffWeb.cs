using System;
using System.IO;
using System.Windows.Forms;
public static partial class BM{
 static readonly object StaffSwitch=new object();
 static string StaffKey(string id){
  Must(HexId(id,32));
  if(accessPending||!(C.B("direct")||C.B("tunnel"))||issue!="")return "";
  lock(StaffSwitch){
   var file=Safe(P(FleetRoot(),id,"private","staff-web.json"));
   if(!File.Exists(file))return "";
   var saved=Read(file);
   return saved.S("origin")==Origin?saved.S("generation"):"";
  }
 }
 static object StaffWeb(D a){
  var id=a.S("id");Must(HexId(id,32));Record(id);
  if(a.S("op")=="fleetStaffSetup"){
   var window=Application.OpenForms[0] as PreviewWindow;
   Must(window!=null);
   window.BeginInvoke(new Action(window.ShowStaffOptions));
   return O("data","Continue in VxAdmin Desktop on the host.");
  }
  Must(a.B("confirmed")&&!accessPending,"Reopen VxAdmin to apply access changes first.");
  bool enable=a.B("enable");
  if(enable)Must((C.B("direct")||C.B("tunnel"))&&issue=="","Configure staff access first.");
  lock(StaffSwitch){
   Save(Safe(P(FleetRoot(),id,"private","staff-web.json")),O("origin",Origin,"generation",enable?Id():""));
  }
  return O("data",enable?"Staff web enabled":"Staff web disabled");
 }
 partial class PreviewWindow{
  public void ShowStaffOptions(){
   if(IsDisposed||working||!started)return;
   WindowState=FormWindowState.Normal;Activate();BringToFront();
   if(staged||Provision!=""||AcmeBusy){Info("Finish the current task or reopen the launcher to apply changes.");return;}
   AccessPage();
  }
 }
}
