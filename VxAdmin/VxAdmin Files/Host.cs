using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Net.Security;
using System.Net.Http;
using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Diagnostics;
using System.Linq;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Web.Script.Serialization;
using System.Globalization;
using System.Security.AccessControl;
using System.Security.Principal;
using L=System.Collections.Generic.List<object>;
using Map=System.Collections.Generic.Dictionary<string,string>;
public static partial class BM {

 static Process Child;
 static string Identity="",LastLog="",Remainder="";
 static long Offset,Sequence,ManagerCheck,LastMinute=Now()/60000,SecondsLeft;
 static int Failures;
 static bool Running(){return Manager!=""?Identity!=""&&Identity!="offline":Child!=null&&!Child.HasExited;}
 static bool Live(){return Running()&&Now()-Ping<6500;}
 static void Clear(){DiscordCache.Clear();ResetListing();Ping=Due=0;Jobs.Clear();Snap=new D();}
 static string InvokeManager(string args){
  var p=new ProcessStartInfo(Manager,args){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true};
  using(var proc=Process.Start(p)){
   if(!proc.WaitForExit(30000)){proc.Kill();throw new Notice("Manager timed out");}
   Must(proc.ExitCode==0,"Manager operation failed");return proc.StandardOutput.ReadToEnd().Trim();
  }
 }
 static void MonitorManager(){
  string id=InvokeManager("status");
  Must(Regex.IsMatch(id,@"^(offline|[0-9]+-[0-9]+)$"),"Could not verify server process");
  lock(Gate){
   if(Identity!=id){Clear();Identity=id;if(Running())Started=long.Parse(id.Split('-')[1])/10000-11644473600000;}
  }
  string folder=P(Data,"server-logs");if(!Directory.Exists(folder))return;
  string path=Directory.GetFiles(folder,"console-*-stdout.log").OrderBy(x=>x).LastOrDefault();if(path==null)return;
  using(var f=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete)){
   if(LastLog!=path||Offset>f.Length||f.Length-Offset>131072){Offset=Math.Max(0,f.Length-65536);LastLog=path;Remainder="";}
   f.Position=Offset;byte[] b=new byte[131072];int n=f.Read(b,0,b.Length);Offset+=n;
   string[] lines=(Remainder+Encoding.UTF8.GetString(b,0,n)).Split('\n');Remainder=Cut(lines.Last(),4096);
   foreach(var line in lines.Take(lines.Length-1))Log(line.TrimEnd('\r'));
  }
 }
 static readonly object Power=new object();
 // Only a power-authorized web request can resume an installed panel update.
 static bool Resuming;
 [ThreadStatic] static bool ExitAfterReply;
 static void StartFromPanel(string who){
  lock(Power){
   if(!Pending){Failures=0;Start();return;}
   lock(Gate){
    Must(!Resuming&&!Closing&&!Busy&&!Stopping&&!Running()&&Retry==0,"Server or updater busy");
    Must(Manager=="","Restart the external manager to activate this update.");
    string dir=Path.GetDirectoryName(Home);
    string bat=LegacyLayout&&!File.Exists(P(dir,"Start VxAdmin.bat"))?"Start BM Console.bat":"Start VxAdmin.bat";
    Must(File.Exists(Safe(P(dir,bat))),"Launcher missing beside the console files.");
    // Fixed local filenames only. Never interpolate a request or installation path into cmd.
    // ShellExecute keeps the old listener handles out of the new console.
    var args="/d /s /c \"set VX_RESUME_PID="+Process.GetCurrentProcess().Id+"&&call \".\\"+bat+"\" start\"";
    var info=new ProcessStartInfo(P(Environment.SystemDirectory,"cmd.exe"),args){
     WorkingDirectory=dir,UseShellExecute=true
    };
    Audit(who,"Start server after panel update");
    using(var next=Process.Start(info))Must(next!=null,"Could not launch VxAdmin");
    Resuming=true;
    ExitAfterReply=true;
   }
  }
 }
 static void Start(bool update=false){
  lock(Power){
   Must(!Closing&&!Stopping&&!Pending&&(!Busy||update)&&!Running(),"Server or updater busy");
   Retry=0;
   if(!update&&Manager==""&&State.B("serverAuto")&&State.S("serverTiming")!="now"){
    lock(Gate){Must(!Busy);Busy=true;}
    try{
     if(CheckedAt==0||Now()-CheckedAt>=60000)CheckVersions("server");
     ApplyServerAuto(false);
    }catch(Exception e){Log("Server update deferred: "+e.Message);}
    finally{lock(Gate)Busy=false;}
   }
   if(Manager!=""){MonitorManager();Must(Identity=="offline","Already running");InvokeManager("start");MonitorManager();Must(Running(),"Server did not start");return;}
   foreach(var active in Process.GetProcessesByName(Path.GetFileNameWithoutExtension(Exe))){
    try{Must(!String.Equals(active.MainModule.FileName,Exe,StringComparison.OrdinalIgnoreCase),"VI:MP is already running. Close its original window first.");}catch(System.ComponentModel.Win32Exception){}finally{active.Dispose();}
   }
   var args=C.A("args").Cast<string>().ToArray();Must(!args.Any(x=>x.Contains("\"")),"Invalid startup arguments");
   var info=new ProcessStartInfo(Exe,String.Join(" ",args.Select(x=>"\""+x+"\""))){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Root,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
   var p=new Process{StartInfo=info};
   p.OutputDataReceived+=(s,e)=>{if(e.Data!=null)Log(e.Data);};p.ErrorDataReceived+=(s,e)=>{if(e.Data!=null)Log(e.Data);};
   lock(Gate){Clear();Started=Now();p.Start();Child=p;}
   p.BeginOutputReadLine();p.BeginErrorReadLine();Log("Starting VI:MP");
  }
 }
 static void Stop(bool again,bool update=false){
  lock(Power){
   if(Retry>0&&!again){Retry=0;return;}
   Must(!Stopping&&Running()&&(!Busy||update||Closing),"Server unavailable or busy");
   Stopping=true;Due=0;
   try{
    if(!Closing&&Live()&&Snap.A("players").Count>0){
     Job("announce",O("text",again?"Server restarting in 8 seconds.":"Server shutting down in 8 seconds.","sound","restart"),"system");
     Thread.Sleep(8000);
    }
    if(Manager!=""){string id=Identity;MonitorManager();Must(Identity==id,"Server changed");InvokeManager("stop "+id);MonitorManager();Must(Identity=="offline","Server still running");}
    else{
     var p=Child;
     if(!p.HasExited){try{p.StandardInput.WriteLine("quit");p.StandardInput.Flush();}catch(IOException){}
      if(!p.WaitForExit(1800)){Log("VI:MP did not accept quit. Stopping the managed process.");p.Kill();p.WaitForExit();}}
     lock(Gate){Child=null;Clear();}p.Dispose();
    }
    Log("VI:MP stopped");
   }finally{Stopping=false;}
   if(!update&&!Closing&&!WorkerMode()&&State.B("panelAuto")&&PanelRelease.S("tag")!=""&&!Busy){
    lock(Gate)Busy=true;
    try{ApplyPanelAuto(State.S("panelTiming")=="now");}catch(Exception e){Log("Panel update deferred: "+e.Message);}
    finally{lock(Gate)Busy=false;}
   }
   if(again&&!Closing){
    if(Pending){StartFromPanel("scheduler");if(Resuming)Closing=true;}else Start();
   }
  }
 }
 static bool VerifyPanel(string line){
  string cmd=line.Trim();
  if(!System.Text.RegularExpressions.Regex.IsMatch(cmd,@"\A/verify(?:\s|\z)",System.Text.RegularExpressions.RegexOptions.IgnoreCase|System.Text.RegularExpressions.RegexOptions.CultureInvariant))return false;
  if(Tls==null){Console.WriteLine(T("No match. Do not sign in."));return true;}
  string digest=Hash(Tls.RawData);
  string value=cmd.Substring(7).Trim();
  if(value.Length==0)Console.WriteLine(Origin+"  SHA-256: "+digest);
  else{
   value=System.Text.RegularExpressions.Regex.Replace(value,@"[\s:-]","");
   bool ok=value.Length==64&&String.Equals(value,digest,StringComparison.OrdinalIgnoreCase);
   Console.WriteLine(T(ok?"Fingerprint matches this panel.":"No match. Do not sign in."));
  }
  return true;
 }
 static void Input(){
  string line;while((line=Console.ReadLine())!=null){
   if(line.Trim().ToLowerInvariant()=="/exit"){Closing=true;return;}
   if(VerifyPanel(line))continue;
   if(line.Trim().ToLowerInvariant()=="/panel")Open();
   else if(Child!=null&&Running())try{Child.StandardInput.WriteLine(line);}catch{}
  }
 }
 static void Event(string kind,string label,string message){
  Events.Insert(0,O("time",Now(),"kind",kind,"label",label,"message",message));if(Events.Count>200)Events.RemoveAt(200);
 }
 static void Log(string line){
  if(String.IsNullOrWhiteSpace(line))return;
  string text=Regex.Replace(Cut(line,4096),@"\x1B\[[0-9;?]*[A-Za-z]|\^\d|[\x00-\x1f]","");text=Cut(text,1500);
  if(C==null)return;
  ObserveListing(text);
  if(!false.Equals(C.Obj("console").Get("hidePeriodicStats"))&&Regex.IsMatch(text,@"^(?:\[?\d\d:\d\d:\d\d\]?\s+){0,2}\d+ player\(s\) \[.*?\], \d+ entities \| in [\d.]+ pkt/s \| out .*?loop: longest pass .*?datagram\(s\) a pass\s*$"))return;
  var v=Regex.Match(text,@"^\[\d\d:\d\d:\d\d\] VI:MP server .* v(\d+\.\d+\.\d+(?:-beta\.\d+)?) on ");
  if(v.Success&&v.Groups[1].Value!=C.S("detectedVersion"))lock(Gate){C["detectedVersion"]=v.Groups[1].Value;NextCheck=Now()+3000;}
  if(!String.IsNullOrEmpty(Key))text=text.Replace(Key,"[private]");
  if(Regex.IsMatch(text,@"(?i)password|secret|token|webhook|licensekey|mysql_connection|api[_-]?key|authorization|cookie|credential|private|bearer|oauth|https?://|[a-f0-9]{24,}"))text="[sensitive line hidden]";
  else text=Regex.Replace(text,@"(?i)(?:identifier\.)?(?:license2?|discord|ip):\S+|\b(?:\d{1,3}\.){3}\d{1,3}(:\d+)?|\b\d{15,}\b","[hidden]");
  var source=Regex.Match(text,@"\[(?:script:\s*)?([a-zA-Z0-9_.-]+)\]").Groups[1].Value;
  if(source=="")source=Regex.Match(text,@"(?i)^(?:\[\d\d:\d\d:\d\d\]\s*)?(?:resource\s+|(?:started|stopped|restarted|starting|stopping)\s+(?:resource\s+)?|(?:script error:\s*)?@)([\w.-]{1,96})(?=[:/\\\s]|$)").Groups[1].Value;
  var level=Regex.IsMatch(text,@"(?i)\b(errors?|failed|failure|fatal|exception|panic)\b")?"error":Regex.IsMatch(text,@"(?i)\b(warn|warnings?)\b")?"warn":"";
  string colour=null;int index=0;
  if(source!=""&&!false.Equals(C.Obj("console").Get("scriptColours"))){
   var bytes=Encoding.ASCII.GetBytes(Hash(source).Substring(0,6));index=Convert.ToInt32(Hash(source).Substring(0,4),16);
   colour="#"+String.Concat(Enumerable.Range(0,3).Select(i=>(100+(bytes[i]*13+bytes[i+3]*23)%155).ToString("x2")));
  }
  lock(Gate){
   Logs.Add(O("id",++Sequence,"time",Now(),"text",text,"source",source,"level",level,"colour",colour));if(Logs.Count>800)Logs.RemoveAt(0);
   if(Desktop){if(colour!=null)Console.ForegroundColor=(ConsoleColor)(9+index%7);Console.WriteLine(text);if(colour!=null)Console.ResetColor();}
  }
 }
 static void Audit(string who,string msg){
  lock(Gate){var a=State.A("audit");a.Insert(0,O("time",Now(),"who",who,"event",msg));if(a.Count>500)a.RemoveAt(500);Save(StateFile,State);}
 }
 static void Job(string op,D d,string who){
  lock(Gate){Must(Live()&&Jobs.Count<50,"Game bridge unavailable or busy");Jobs.Add(d.Set("op",op).Set("actor",who).Set("id",Token()).Set("until",Now()+10000));}
 }
 static void Announce(string text,bool restart,bool system=false){
  if(!Live())return;
  Job("announce",O("text",text,"system",system,"sound",restart?"restart":"announce"),"scheduler");Audit("scheduler",text);
 }
 static string Clock(long t){return DateTimeOffset.FromUnixTimeMilliseconds(t).UtcDateTime.ToString("HH:mm",CultureInfo.InvariantCulture);}
 static long NextReport;
 static int ReportBusy;
 static string ReportPath(){return Safe(P(Priv,"usage-choice.json"));}
 static string UsageOrigin(){return ReportingOrigin(P(Home,"private"));}
 static D ReadReport(){
  var file=ReportPath();
  return File.Exists(file)?Read(file):new D();
 }
 static D ReportChoice(){
  var row=ReadReport();
  return O("origin",UsageOrigin(),"enabled",row.B("enabled"),"name",row.S("name"),"removing",row.B("remove"));
 }
 static D SaveReport(D request){
  lock(Gate){
   var origin=UsageOrigin();var row=ReadReport();
   if(request.B("enabled")){
    Must(origin!=""&&origin==request.S("origin")&&!row.B("remove"));
    string name=request.S("name").Trim();
    Must(name.Length<=64&&!Regex.IsMatch(name,@"[\p{C}]"),"Check the server name");
    Must(row.S("origin")==""||row.S("origin")==origin,"Disable the previous report first.");
    if(row.S("key")=="")row["key"]=Token();
    row.Set("origin",origin).Set("enabled",true).Set("name",name);
   }else if(row.S("key")!="")row.Set("enabled",false).Set("name","").Set("remove",true);
   Save(ReportPath(),row);Interlocked.Exchange(ref NextReport,0);
   return ReportChoice();
  }
 }
 static void UsageTick(long now){
  if(now<Interlocked.Read(ref NextReport)||Interlocked.CompareExchange(ref ReportBusy,1,0)!=0)return;
  Interlocked.Exchange(ref NextReport,now+30000);
  if(!File.Exists(P(Priv,"usage-choice.json"))){Interlocked.Exchange(ref ReportBusy,0);return;}
  Background(()=>{
   try{
    D row;int players;
    lock(Gate){
     row=ReadReport();
     if(!row.B("remove")&&(!row.B("enabled")||!Live()))return;
     players=Snap.A("players").Count;
    }
    var origin=row.S("origin");
    if(origin==""||origin!=UsageOrigin())return;
    Interlocked.Exchange(ref NextReport,now+300000);
    var report=row.B("remove")?O("key",row.S("key"),"remove",true):O("key",row.S("key"),"name",row.S("name"),"players",players,"version",Version);
    using(var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,UseProxy=false})){
     client.DefaultRequestHeaders.ExpectContinue=false;
     client.Timeout=TimeSpan.FromSeconds(8);client.MaxResponseContentBufferSize=2048;
     using(var content=new StringContent(Json(report),Encoding.UTF8,"application/json"))
     using(var response=client.PostAsync(origin+"/usage/v1",content).GetAwaiter().GetResult()){
      if(!response.IsSuccessStatusCode||!((D)Parse(response.Content.ReadAsStringAsync().GetAwaiter().GetResult())).B("ok"))return;
     }
    }
    lock(Gate){
     if(Json(ReadReport())!=Json(row)){Interlocked.Exchange(ref NextReport,0);return;}
     if(row.B("remove"))Save(ReportPath(),O("enabled",false));
     Interlocked.Exchange(ref NextReport,Now()+300000);
    }
   }catch(Exception){Interlocked.Exchange(ref NextReport,Now()+300000);}
   finally{Interlocked.Exchange(ref ReportBusy,0);}
  });
 }
 static void Tick(){
  ExpireReceipts();RefreshDiscord();
  long now=Now();
  UsageTick(now);
  if(Manager!=""&&!Stopping&&now>=ManagerCheck){
   ManagerCheck=now+2000;try{MonitorManager();}catch{Identity="";Ping=0;}
  }
  if(Manager==""&&!Stopping&&Child!=null&&Child.HasExited)lock(Power){
   if(Child!=null&&Child.HasExited){lock(Gate){Child.Dispose();Child=null;Clear();}
    if(now-Started>120000)Failures=0;
    if(C.B("recover")&&++Failures<=4&&!Closing){Retry=now+Failures*5000;Log("Server exited. Recovery scheduled.");}else Log("Automatic recovery paused.");
   }
  }
  if(Retry>0&&now>=Retry&&!Busy)Start();
  if(Due>0){
   long left=(Due-now+999)/1000;
   if(!Running()||Stopping){Due=0;}
   else if(left<=0){Due=0;if(!Busy&&Live()){Audit("scheduler","Countdown restart");Stop(true);return;}}
   else if(left>0&&new[]{900,600,300,180,120,60,30,10}.Any(s=>SecondsLeft>s&&left<=s))
    Announce("Server restarting in "+(left%60==0?left/60+" min":left+" seconds")+".",true);
   SecondsLeft=left;
  }
  if(now/60000!=LastMinute){
   LastMinute=now/60000;
   if(Running()&&!Stopping&&!Busy){
    foreach(var b in State.Rows("broadcasts").Where(x=>x.S("time")==Clock(now)))Announce(b.S("text"),false);
    foreach(int m in new[]{0,1,2,3,5,10,15})if(State.A("times").Contains(Clock(now+m*60000))){
     if(m==0){Audit("scheduler","Daily restart");Stop(true);break;}
     Announce("Server restarting in "+m+" min.",true);
    }
   }
  }
  ScheduleChecks(now);
 }

}
