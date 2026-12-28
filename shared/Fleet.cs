using System;
using System.IO;
using System.Net;
using System.Threading;
using System.Net.Sockets;
using System.Linq;
using System.Runtime.InteropServices;
public static partial class BM {
 [DllImport("libc")]static extern uint getuid();
 [DllImport("libc")]static extern uint umask(uint mode);
 [DllImport("libc")]static extern int flock(int fd,int mode);
 public static class Linux {
  public static int Main(string[] args){
   if(!UnixHost||getuid()==0){Console.Error.WriteLine("Use a regular Linux account.");return 1;}
   umask(63);
   ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
   var home=Environment.CurrentDirectory;
   try{
    Primary=args.Length==0;
    var manifest=P(home,"private","panel.json");
    if(File.Exists(manifest))Version=Read(manifest).S("version");
    if(!Primary)Must(args.Length==1&&HexId(args[0],32));
    var path=Primary?home:P(home,"private","nodes",args[0]);
    var settings=Read(Safe(P(path,"private","server.json")));
    using(var lease=File.Open(Safe(P(path,"private","running.lock")),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.ReadWrite)){
     Must(flock(lease.SafeFileHandle.DangerousGetHandle().ToInt32(),6)==0,"VxAdmin is already running.");
     var root=settings.S("root");var data=P(root,"server");
     Must(File.Exists(Safe(P(root,"vimp-server")))&&File.Exists(Safe(P(data,"server.cfg"))),"Check your VI:MP folder.");
     var node=settings.Set("data",data).Set("native",true);
     var origin="http://127.0.0.1:"+settings.N("panelPort");
     var init=O("path",path,"home",home,"node",node,"origin",origin,"locale",settings.S("language"));
     try{
      Console.CancelKeyPress+=(s,e)=>{e.Cancel=true;Closing=true;};
      BootNode(init);
      foreach(var area in new[]{"panel","manager"}){
       var dir=area=="panel"?P(Template,"ui"):P(home,"manager");
       foreach(var f in new[]{"index.html","app.js","style.css"}){
        var bytes=File.ReadAllBytes(P(dir,f));
        if(f=="app.js")bytes=U.GetBytes(U.GetString(bytes).Replace("if(!game)poll()","if(!game)setTimeout(poll,0)")+"\n;"+File.ReadAllText(P(home,"adapter.js"),U));
        if(f=="index.html"){
         var html=U.GetString(bytes).Replace("<html lang=\"en\">","<html lang=\""+Locale+"\">");
         var start=html.IndexOf("<div class=\"firstLogin\">");
         if(start>=0)html=html.Substring(0,start)+"<div class=\"firstLogin\">Save the login from "+(Primary?"private/":"private/nodes/"+DockerId+"/private/")+"first-login.txt in VxAdmin Files before signing in."+html.Substring(html.IndexOf("</div>",start));
         bytes=U.GetBytes(html);
        }
        Assets.Add("/"+area+"/"+f,bytes);
       }
      }
      Serve(new TcpListener(IPAddress.Loopback,(int)settings.N("panelPort")),false,false);
      Console.WriteLine("VxAdmin  /  "+origin+"/");
      if(File.Exists(P(Priv,"first-login.txt")))Console.WriteLine("Owner login saved in "+P(Priv,"first-login.txt")+" until first sign-in.");
      Console.WriteLine("Keep this terminal open. Type /exit to shut down.");
      Desktop=true;
      if(Environment.GetEnvironmentVariable("VX_STOPPED")!="1")try{Start();}catch(Exception e){
       Log(e.Message);
       Save(P(Priv,"fault.json"),O("error","Game start failed. "+e.Message));
       Console.Error.WriteLine("Game start failed on panel "+settings.N("panelPort")+" ("+e.GetType().Name+"). Check Server Manager.");
      }
      // Delay scheduled maintenance until the launch decision has completed.
      NextResourceCheck=NextCheck=Now()+5000;
      Background(()=>{while(!Closing){try{Tick();}catch(Exception e){Log(e.Message);}Thread.Sleep(500);}});
      Background(WatchFleet);
      Background(()=>{Input();Closing=true;});
      while(!Closing)Thread.Sleep(250);
     }finally{
      Closing=true;ReleasePorts();
      lock(Power){if(Running())Stop(false,false);}
     }
    }
    return 0;
   }catch(Exception e){Console.Error.WriteLine("VxAdmin: "+e.Message);return 1;}
  }
 }
}
