using System;
using System.IO;
using System.Windows.Forms;
public static partial class BM{
 public class Trial{
  [STAThread] public static int Main(string[] args){
   string root=Environment.GetEnvironmentVariable("VX_TRIAL");
   if(root==null||!root.StartsWith(Path.Combine(Path.GetTempPath(),"vxtrial-"),StringComparison.OrdinalIgnoreCase))return 4;
   try{
    var active=InstallRoot(Application.ExecutablePath,args);Must(SamePath(root,active));Prepare(active);ServerDirectory();
    if(args.Length==2&&args[0]=="--apply"){
     if(!File.Exists(P(root,"fail"))){
      var held=File.Open(P(root,"Start VxAdmin.exe"),FileMode.Open,FileAccess.Read,FileShare.ReadWrite);
      new System.Threading.Thread(()=>{System.Threading.Thread.Sleep(10000);held.Dispose();}).Start();
     }
     ApplyJob(args[1]);return 0;
    }
    C=NewProfile();Extract();
    if(args.Length==2){
     if(args[0]=="--confirm"){
      if(File.Exists(P(root,"fail")))return 6;
      ConfirmJob(args[1]);
     }
     desktopRelease=O("tag","v"+Version);Must(!DesktopStatus().B("newer"));
     File.WriteAllText(P(root,"result"),Version+" "+args[0]+" "+Digest(P(AppResource(),"ui","app.js")));return 0;
    }
    File.WriteAllText(P(root,"initial"),Digest(P(AppResource(),"ui","app.js")));
    byte[] bytes=File.ReadAllBytes(P(root,"candidate","Start VxAdmin.exe"));
    desktopRelease=O("tag","v0.4.2","digest",Hash(bytes),"name","Start-VxAdmin.exe");
    Must(DesktopStatus().B("newer"));
    bool refused=false;try{StartHandoff(new byte[]{1},desktopRelease);}catch(Notice){refused=true;}Must(refused);
    StartHandoff(bytes,desktopRelease);return 0;
   }catch(Exception e){File.WriteAllText(P(root,"error"),e.ToString());return 8;}
  }
 }
}
