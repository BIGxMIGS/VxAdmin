using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Diagnostics;
using System.Security.Cryptography;
public static partial class BM {
 static bool Primary;
 static string WebAsset(string route){
  if(route=="/"||route=="/index.html"||route=="/app.js"||route=="/style.css"){
   bool manager=Primary&&Read(Safe(P(Priv,"server.json"))).B("multi");
   return (manager?"/manager":"/panel")+(route=="/"?"/index.html":route);
  }
  return route=="/manager/"||route=="/panel/"?route+"index.html":route;
 }
 static readonly byte[] ReceiptKey=Guid.NewGuid().ToByteArray();
 static byte[] ReceiptCipher(byte[] bytes,byte[] nonce,bool encrypt){
  using(var aes=Aes.Create()){
   aes.Padding=PaddingMode.None;
   using(var transform=encrypt?aes.CreateEncryptor(ReceiptKey,nonce):aes.CreateDecryptor(ReceiptKey,nonce))
    return transform.TransformFinalBlock(bytes,0,bytes.Length);
  }
 }
 static D FleetSnapshot(){
  var file=P(Priv,"overview.json");
  try{return Read(Safe(file));}catch{return O("multi",false,"message","Starting manager");}
 }
 static object FleetRequest(D a){
  var request=O("action",a.S("action"),"id",a.S("id"),"name",a.S("name"),"port",a.N("port"),"channel",a.S("channel"),"public",a.B("public"),"mode",a.S("mode"));
  lock(FleetLock){
   var path=P(Priv,"request.json");
   Must(!File.Exists(path),"Wait for the previous request");
   Save(path,request);
   Audit("owner","Server Manager "+Cut(a.S("action"),20)+" "+Cut(a.S("id"),32));
  }
  return "Request queued";
 }
 static void ApplyStagedGame(){
  if(!File.Exists(P(Priv,"pending-game.json")))return;
  var info=new ProcessStartInfo("/usr/bin/python3","updates.py "+DockerId){
    WorkingDirectory=Home,UseShellExecute=false
  };
  using(var proc=Process.Start(info)){
   proc.WaitForExit();
   if(proc.ExitCode!=0)Log("VI:MP update deferred. Check Settings for details.");
   else {var config=Read(P(Priv,"server.json"));C.Set("detectedVersion",config.S("version"));ServerRelease=new D();NextCheck=Now()+5000;}
  }
 }
 static void WatchFleet(){
  var status=P(Priv,"heartbeat.json");
  var command=P(Priv,"control.json");
  var previous="";
  while(!Closing){
   try{
    if(File.Exists(command)){
     var action=Read(Safe(command)).S("action"); File.Delete(command);
     try{
      if(action=="start")Start();
      else if(action=="install"){lock(Power){Must(!Running()&&!Busy&&Retry==0);ApplyStagedGame();}}
      else if(action=="stop"||action=="restart")Stop(action=="restart");
      else if(action=="policy"){
       lock(Gate){State["serverChannel"]=Read(P(Priv,"server.json")).S("channel");Save(StateFile,State);NextCheck=Now()+5000;}
      }
      Audit("owner","Manager "+action);
     }catch(Exception e){Log("Manager: "+e.Message);Save(P(Priv,"fault.json"),O("error",e.Message));}
    }
    var snap=Json(O("running",Running(),"online",Live(),"version",InstalledVersion(),"players",Live()?Snap.A("players").Count:0,"busy",Busy||Stopping,"retry",Retry!=0));
    if(previous!=snap){Write(status,U.GetBytes(snap));previous=snap;}
   }catch(Exception e){Log("Manager: "+e.Message);}
   Thread.Sleep(500);
  }
 }
}
