using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Text.RegularExpressions;
using L=System.Collections.Generic.List<object>;
public static partial class BM {
 static string[] ReviewOld(string root){
  Must(Regex.IsMatch(root,@"^[A-Za-z]:\\")&&File.Exists(Safe(P(root,"Start VxAdmin.bat"))),"Select the old folder containing Start VxAdmin.bat.");
  var src=Safe(P(root,"VxAdmin Files","private"));var old=Read(Safe(P(src,"config.json")));
  Uri url;bool known=Uri.TryCreate(old.S("origin"),UriKind.Absolute,out url)&&(url.Scheme=="https"||url.Scheme=="http");
  bool https=known&&url.Scheme=="https",auto=false;
  if(https&&Regex.IsMatch(url.Host,@"^[a-zA-Z0-9.-]+$")&&!url.Host.Contains("..")){
   var path=Safe(P(src,"acme",url.Host,"preference.json"));
   if(File.Exists(path)){var choice=Read(path);auto=choice.B("enabled")&&choice.S("origin")==old.S("origin");}
  }
  var configs=new List<string>();
  if(old.B("dockerOnly")){
   foreach(var folder in Directory.GetDirectories(Safe(P(src,"servers"))))
    if(HexId(Path.GetFileName(folder),32)&&File.Exists(Safe(P(folder,"node.json"))))configs.Add(Safe(P(folder,"private")));
  }else configs.Add(src);
  int users=0,updates=0;
  foreach(var dir in configs){
   users+=Read(Safe(P(dir,"config.json"))).Rows("accounts").Count(a=>a.S("role")!="owner");
   var file=Safe(P(dir,"state.json"));if(File.Exists(file)&&Read(file).B("serverAuto"))updates++;
  }
  return new[]{
   "Servers|"+configs.Count+(old.B("dockerOnly")?" in Manager":" standalone")+"|Keep game files and settings. Use Server Manager.",
   "Owner login|"+(known?(url.IsLoopback?"Local":"Network")+" on TCP "+url.Port:"Address unknown")+"|New local login at 127.0.0.1:40125. Old sessions expire.",
   "Staff access|"+users+(users==1?" staff login":" staff logins")+"|Keep accounts. Review roles and share new links if needed.",
   "Certificate|"+(auto?"Let’s Encrypt enabled":https?old.B("localCertificate")?"Self-signed setting":"Custom HTTPS":"No HTTPS detected")+"|"+(auto?"Re-enable Let’s Encrypt for IP access. Requires TCP 80.":"Optional free Let’s Encrypt for staff. Needs public IP and TCP 80."),
   "Game updates|"+updates+" automatic|Paused on upgrade. Review each server before enabling.",
   "Firewall|"+(known?"Old TCP "+url.Port:"Check old rules")+"|Review old rules in Manager. Direct staff HTTPS uses 40124."
  };
 }
 partial class PreviewWindow {
  public void ReviewPage(string root){
   var items=ReviewOld(root);
   Page("UPGRADE","Review your upgrade","Owner panels are local only. The old IP login stops working. You can enable a separate staff site later.");
   int[] x={46,196,397,880};
   Action<int,int,string,bool> cell=(i,y,t,head)=>Txt(t,x[i],y,x[i+1]-x[i]-6,head?27:40,14,head?mint:i==0?paper:muted,head||i==0);
   cell(0,204,"CHECK",true);cell(1,204,"OLD SETUP",true);cell(2,204,"AFTER UPGRADE",true);
   int top=232;
   foreach(var row in items){
    var cols=row.Split('|');for(int i=0;i<3;i++)cell(i,top,cols[i],false);
    top+=40;
   }
   var ok=Check("I have a backup, stopped the games and understand that owner access will be local only.",482);
   Btn("Back",46,552,110,UpgradePage);
   var next=Btn("Upgrade now",652,552,226,()=>RunUpgrade(root),true);
   next.Enabled=false;ok.CheckedChanged+=delegate{next.Enabled=ok.Checked;};
  }
 }
}
