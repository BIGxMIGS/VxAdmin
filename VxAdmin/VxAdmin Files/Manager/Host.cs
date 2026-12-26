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
  if(DockerNode)return DockerManager(args);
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
  if(DockerNode){
   DockerStats();
   try{DockerOutput();}catch{DockerHealth="Logs unavailable";}
   return;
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
   if(again&&!Closing)Start();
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
   if(DockerOnly&&line.Trim()=="/exit"){Closing=true;return;}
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
 static void Tick(){
  ExpireReceipts();RefreshDiscord();
  long now=Now();
  if(Manager!=""&&!Stopping&&now>=ManagerCheck){
   ManagerCheck=now+(DockerNode?5000:2000);try{if(DockerNode){lock(Power)MonitorManager();}else MonitorManager();}catch{Identity="";Ping=0;}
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

// Optional Windows controller for Linux containers on the local Docker Desktop engine.
// All engine commands are constructed here. No API takes a command, image, mount or executable.
public static partial class BM {
 static readonly object FleetLock=new object();
 static readonly Dictionary<string,Func<string,string>> Workers=new Dictionary<string,Func<string,string>>();
 static readonly Dictionary<string,string> WorkerErrors=new Dictionary<string,string>();
 static readonly object WorkerBuildLock=new object();
 static volatile string Provision="",FleetResult="";
 static string FleetOwner="",DockerId="",ContainerId="",DockerSince="",DockerHealth="",DockerCpu="",DockerRam="";
 static long DockerSample;
 static bool DockerOnly,NativeNode,NewNative;
 static string NativeHost {get{return C.B("nativeServers")?(UnixHost?"Linux":"Windows"):"";}}
 static string DockerTitle="";
 static bool DockerNode {get{return DockerId!="";}}
 static bool FleetEnabled {get{return !DockerNode&&FleetOwner!="";}}
 static bool Controller(D user){return FleetEnabled&&user!=null&&user.S("role")=="owner"&&Hash(user.S("name")+"\0"+user.S("salt"))==FleetOwner;}
 static string FleetRoot(){return Folder(P(Priv,"servers"));}
 static string DockerExe(){
  var path=P(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Docker","Docker","resources","bin","docker.exe");
  Must(File.Exists(path),"Install Docker Desktop for Windows and start its Linux engine.");return path;
 }
 static string ExecFile(string exe,string[] args,int timeout,string error,bool combined=false){
  Must(args.All(x=>!String.IsNullOrEmpty(x)&&x.IndexOfAny(new[]{'"','\0','\r','\n'})<0&&!x.EndsWith(@"\")),"Invalid argument");
  var p=new ProcessStartInfo(exe,String.Join(" ",args.Select(x=>"\""+x+"\""))){
   UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,
   StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
  };
  foreach(string key in new[]{"DOCKER_CONTEXT","DOCKER_HOST","DOCKER_TLS_VERIFY","DOCKER_CERT_PATH","DOCKER_CONFIG","BUILDX_BUILDER","BUILDKIT_HOST"})p.EnvironmentVariables.Remove(key);
  var output=new StringBuilder();
  using(var proc=new Process{StartInfo=p}){
   DataReceivedEventHandler read=(sender,e)=>{if(e.Data!=null)lock(output){if(output.Length<1500000)output.AppendLine(Cut(e.Data,16384));}};
   proc.OutputDataReceived+=read;
   proc.ErrorDataReceived+=combined?read:new DataReceivedEventHandler((sender,e)=>{});
   proc.Start();proc.BeginOutputReadLine();proc.BeginErrorReadLine();
   if(!proc.WaitForExit(timeout)){try{proc.Kill();}catch{}throw new Notice(error+" Timed out. Check Docker Desktop.");}
   proc.WaitForExit();Must(proc.ExitCode==0,error);
   return output.ToString().Trim();
  }
 }
 static string Docker(int seconds,string error,params string[] args){
  return ExecFile(DockerExe(),new[]{"--host","npipe:////./pipe/docker_engine"}.Concat(args).ToArray(),seconds*1000,error,args[0]=="logs");
 }
 static string Engine(){
  string info=Docker(8,"Start Docker Desktop and switch to Linux containers.","version","--format","{{.Server.Os}}/{{.Server.Arch}}");
  Must(info=="linux/amd64"||info=="linux/arm64","Docker Desktop must be running Linux containers (x64 or ARM64).");
  return info=="linux/amd64"?"x64":"arm64";
 }
 static bool HexId(string value,int n){return value!=null&&value.Length==n&&Regex.IsMatch(value,@"\A[a-f0-9]+\z");}
 static string ContainerOwner(D row){
  var labels=row.Obj("Config").Obj("Labels");string id=labels.S("io.vxadmin.node");
  return id!=""?id:labels.S("io.vxconsole.node");
 }
 static D InspectContainer(string cid,string node){
  Must(HexId(cid,64),"Invalid container ID");
  var row=(D)Parse(Docker(8,"Container unavailable. Check Docker Desktop and the original container.","inspect","--type","container","--format","{{json .}}",cid));
  Must(row.S("Id")==cid&&(node==""||ContainerOwner(row)==node),"Wrong container identity");
  return row;
 }
 static string StatusId(D state){
  if(!state.B("Running"))return "offline";
  DateTime stamp;
  var iso=Regex.Replace(state.S("StartedAt"),@"(\.\d{7})\d+Z$","$1Z");
  Must(DateTime.TryParse(iso,CultureInfo.InvariantCulture,DateTimeStyles.AdjustToUniversal|DateTimeStyles.AssumeUniversal,out stamp),"Cannot read Docker start time");
  return state.N("Pid")+"-"+stamp.ToFileTimeUtc();
 }
 static string DockerManager(string args){
  var info=InspectContainer(ContainerId,DockerId);
  var status=info.Obj("State");string id=StatusId(status);
  if(args=="status"){
   DockerHealth=status.Obj("Health").S("Status");
   if(DockerHealth=="")DockerHealth=status.S("Status");
   return id;
  }
  if(args=="start"){
   Must(id=="offline","Already running");
   Docker(30,"Docker start failed. Check the port and bind mount.","start",ContainerId);
  }else{
   Must(id!="offline"&&args=="stop "+id,"Container changed. Refresh before stopping.");
   Docker(45,"Docker stop failed.","stop","--time","25",ContainerId);
  }
  return "";
 }
 static void DockerOutput(){
  string stamp=DockerSince==""?"10m":DockerSince;
  var rows=Docker(8,"Docker logs unavailable.","logs","--timestamps","--since",stamp,"--tail","250",ContainerId);
  foreach(string line in rows.Split('\n').OrderBy(x=>x,StringComparer.Ordinal)){
   int i=line.IndexOf(' ');if(i<1)continue;
   string time=line.Substring(0,i);
   if(!Regex.IsMatch(time,@"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{9}Z$")||String.CompareOrdinal(time,DockerSince)<=0)continue;
   DockerSince=time;Log(line.Substring(i+1).TrimEnd('\r'));
  }
 }
 static void DockerStats(){
  if(!Running()||Now()<DockerSample)return;DockerSample=Now()+15000;
  Background(()=>{
   var s=(D)Parse(Docker(9,"Container statistics unavailable.","stats","--no-stream","--format","{{json .}}",ContainerId));
   DockerCpu=Cut(s.S("CPUPerc"),32);DockerRam=Cut(s.S("MemUsage"),80);
  });
 }
 static int Positive(D a,string k,int min,int max){
  int v;Must(int.TryParse(Convert.ToString(a.Get(k)),NumberStyles.None,CultureInfo.InvariantCulture,out v)&&v>=min&&v<=max,"Check "+k+" ("+min+"–"+max+")");return v;
 }
 static string[] Limits(int cpu,int ram){
  return new[]{"--cpus",cpu.ToString(CultureInfo.InvariantCulture),"--memory",ram+"m","--memory-swap",ram+"m"};
 }
 static void CheckMount(string folder){
  Must(folder.Length<190&&!folder.Contains(",")&&Regex.IsMatch(folder,@"^[A-Za-z]:\\"),"Use a short local Windows installation path without commas.");
 }
 static string[] CreateArgs(string id,string image,string folder,int port,int cpu,int ram,bool publish){
  CheckMount(folder);
  Must(HexId(id,32)&&Regex.IsMatch(image,@"\Asha256:[a-f0-9]{64}\z"),"Invalid Docker image");
  string bind=(publish?"0.0.0.0":"127.0.0.1")+":"+port+":"+port;
  return new[]{"create","--name","vx-"+id,"--label","io.vxadmin.node="+id,"--init","--user","1000:1000",
   "--security-opt","no-new-privileges=true","--cap-drop","ALL","--pids-limit","256","--restart","unless-stopped",
   "--health-cmd","curl --noproxy localhost --fail --silent --max-time 3 http://localhost:"+port+"/info.json > /dev/null",
   "--health-start-period","20s","--health-interval","30s","--health-timeout","5s","--health-retries","3",
   "--log-driver","local","--log-opt","max-size=10m","--log-opt","max-file=3",
   "--mount","type=bind,source="+folder+",target=/opt/vimp/server",
   "--publish",bind+"/udp","--publish",bind+"/tcp"}.Concat(Limits(cpu,ram)).Concat(new[]{image}).ToArray();
 }
 static bool FreePort(int port){
  if(port==Url.Port||port==C.N("bridgePort"))return false;
  foreach(var entry in NodeFiles()){
   var row=Read(entry);if(row.N("port")==port||row.N("bridgePort")==port)return false;
  }
  var listener=new TcpListener(IPAddress.Any,port);
  try{listener.ExclusiveAddressUse=true;listener.Start();using(var udp=new UdpClient()){udp.ExclusiveAddressUse=true;udp.Client.Bind(new IPEndPoint(IPAddress.Any,port));}return true;}
  catch(SocketException){return false;}finally{listener.Stop();}
 }
 static int NextPort(int port){for(int i=port;i<port+512;i++)if(FreePort(i))return i;throw new Notice("No available port in range.");}
 static string[] NodeFiles(){
  return Directory.GetDirectories(FleetRoot()).Where(x=>HexId(Path.GetFileName(x),32)).Select(x=>Safe(P(x,"node.json"))).Where(File.Exists).ToArray();
 }
 static void LinuxPackage(string root,string arch,out string version){
  var release=(D)Api("VI-MP/VI-MP","releases/latest");
  string tag=release.S("tag_name");
  Must(!release.B("draft")&&!release.B("prerelease")&&Regex.IsMatch(tag,@"\Av\d{1,6}\.\d{1,6}\.\d{1,6}\z"),"Expected a stable VI:MP release");
  string name="VI-MP-server-"+tag+"-linux-"+arch+".tar.gz",prefix=name.Substring(0,name.Length-7);
  var asset=release.Rows("assets").FirstOrDefault(x=>x.S("name")==name);
  Must(asset!=null&&Regex.IsMatch(asset.S("digest"),@"\Asha256:[a-fA-F0-9]{64}\z"),"No verified Linux release for "+arch);
  var data=Download("https://github.com/VI-MP/VI-MP/releases/download/"+tag+"/"+name,140000000);
  Must(("sha256:"+Hash(data)).Equals(asset.S("digest"),StringComparison.OrdinalIgnoreCase),"Linux release checksum mismatch");
  string file=P(root,"release.tar.gz");Write(file,data);
  string tar=UnixHost?"/usr/bin/tar":P(Environment.SystemDirectory,"tar.exe");
  var listing=ExecFile(tar,new[]{"-tvzf",file},30000,"Cannot list VI:MP archive");
  Must(listing.Length<1400000&&listing.Split('\n').All(x=>x.StartsWith("-")||x.StartsWith("d")),"Unexpected archive entries");
  var files=ExecFile(tar,new[]{"-tzf",file},30000,"Cannot read archive");
  Must(files.Split('\n').All(x=>x.StartsWith(prefix+"/",StringComparison.Ordinal)&&!x.Contains("..")&&!x.Contains(":")&&!x.Contains(@"\")),"Unexpected release path");
  ExecFile(tar,new[]{"-xzf",file,"--strip-components","1","-C",root},45000,"Could not extract Linux build");
  Must(File.Exists(P(root,"vimp-server"))&&File.Exists(P(root,"server","server.cfg")),"Incomplete Linux build");
  version=tag.Substring(1);
 }
 static string BuildImage(string root,string id){
  // Only this pristine, verified release is sent to Docker. Never send private panel files.
  string stage=Folder(P(root,"image"));
  foreach(var f in new[]{"vimp-server","LICENSE","THIRD_PARTY.md"})File.Copy(Safe(P(root,f)),P(stage,f));
  foreach(var dir in new[]{"cs","licenses"}){
   Folder(P(stage,dir));
   foreach(var f in Directory.GetFiles(Safe(P(root,dir))))File.Copy(Safe(f),P(stage,dir,Path.GetFileName(f)));
  }
  Write(P(stage,"Dockerfile"),U.GetBytes("FROM ubuntu:24.04\nRUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && apt-get clean\nWORKDIR /opt/vimp\nCOPY . .\nRUN chmod 755 vimp-server\nENV NO_PROXY=host.docker.internal,localhost,127.0.0.1 no_proxy=host.docker.internal,localhost,127.0.0.1\nUSER 1000:1000\nENTRYPOINT [\"./vimp-server\",\"--cfg\",\"server/server.cfg\"]\n"));
  string tag="vxadmin-local:"+id;
  Docker(300,"Docker image build failed. Check Linux mode and access to Ubuntu images.","build","--tag",tag,stage);
  return Docker(15,"Image missing after build.","image","inspect","--format","{{.Id}}",tag);
 }
 static void WindowsPackage(string root,out string version){
  var release=(D)Api("VI-MP/VI-MP","releases/latest");string tag=release.S("tag_name");
  Must(!release.B("draft")&&!release.B("prerelease")&&Regex.IsMatch(tag,@"\Av\d{1,6}\.\d{1,6}\.\d{1,6}\z"),"Expected stable VI:MP version");
  string prefix="VI-MP-server-"+tag+"-win64/";
  var bytes=Archive("VI-MP/VI-MP",Release(release,prefix.TrimEnd('/')+".zip"),140000000);
  using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
   long total=0;
   foreach(var entry in zip.Entries){
    var name=entry.FullName;Must(name.StartsWith(prefix,StringComparison.Ordinal),"Unexpected Windows release layout");
    var rel=name.Substring(prefix.Length).TrimEnd('/');
    if(rel=="")continue;
    Must(rel.Split('/').All(s=>s!=""&&s!="."&&s!=".."&&!s.EndsWith(".")&&!s.EndsWith(" ")&&s.IndexOfAny(Path.GetInvalidFileNameChars())<0),"Unexpected release path");
    var dest=Safe(P(root,rel));Must(dest.StartsWith(root+Path.DirectorySeparatorChar,StringComparison.Ordinal),"Unsafe path");
    if(name.EndsWith("/")){Folder(dest);continue;}
    Must(entry.Length<=140000000&&(total+=entry.Length)<=500000000,"Windows build too large");
    Folder(Path.GetDirectoryName(dest));
    using(var input=entry.Open())using(var output=new FileStream(dest,FileMode.CreateNew,FileAccess.Write))input.CopyTo(output);
   }
  }
  Must(File.Exists(P(root,"vimp-server.exe"))&&File.Exists(P(root,"server","server.cfg")),"Incomplete Windows build");
  version=tag.Substring(1);
 }
 static string FirewallProgram(D n){
  return n.B("native")?Safe(P(n.S("root"),"vimp-server.exe")):Safe(P(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Docker","Docker","resources","com.docker.backend.exe"));
 }
 static string GameRules(string server,int port){
  Must(HexId(server,32)&&port>=1024&&port<=65535&&!UnixHost,"Expected a Windows game server");
  string prefix=Record(server).B("legacyRules")?"VxConsole":"VxAdmin";
  string exe=FirewallProgram(Record(server));
  Must(File.Exists(exe)&&Regex.IsMatch(exe,@"^[A-Za-z]:\\")&&exe.IndexOfAny(new[]{'%','*','?'})<0,"Check the game executable path");
  return "$ErrorActionPreference='Stop';$made=@();try{"+
   "Import-Module (Join-Path $PSHOME 'Modules\\NetSecurity\\NetSecurity.psd1') -Force;"+
   "$exe=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('"+Convert.ToBase64String(U.GetBytes(exe))+"'));"+
   "$port="+port.ToString(CultureInfo.InvariantCulture)+";foreach($proto in @('TCP','UDP')){"+
   "$id='"+prefix+"-game-"+server+"-'+$proto;$label='"+prefix+" VI:MP '+$proto+' '+$port;"+
   "$old=Get-NetFirewallRule -PolicyStore PersistentStore -Name $id -ErrorAction SilentlyContinue;"+
   "if(!$old){New-NetFirewallRule -PolicyStore PersistentStore -Name $id -DisplayName $label -Direction Inbound -Action Allow -Enabled True -Program $exe -Protocol $proto -LocalPort $port -Profile Any | Out-Null;$made+=$id};"+
   "$rule=Get-NetFirewallRule -PolicyStore ActiveStore -Name $id;$filter=$rule|Get-NetFirewallPortFilter;$app=$rule|Get-NetFirewallApplicationFilter;"+
   "if($rule.DisplayName -ne $label -or $rule.Enabled -ne 'True' -or $rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Allow' -or $app.Program -ne $exe -or $filter.Protocol -ne $proto -or ($filter.LocalPort -join ',') -ne [string]$port){throw 'Check failed'}"+
   "};exit 0}catch{foreach($n in $made){Remove-NetFirewallRule -PolicyStore PersistentStore -Name $n -ErrorAction SilentlyContinue};exit 1}";
 }
 static string GameFirewall(string server,int port){
  try{
   string code=GameRules(server,port);
   var system=Environment.SystemDirectory;
   var launch=new ProcessStartInfo(P(system,"WindowsPowerShell","v1.0","powershell.exe"),"-NoProfile -NoLogo -NonInteractive -EncodedCommand "+Convert.ToBase64String(Encoding.Unicode.GetBytes(code))){
    WorkingDirectory=system,UseShellExecute=true,Verb="runas",WindowStyle=ProcessWindowStyle.Hidden};
   using(var p=Process.Start(launch)){p.WaitForExit();if(p.ExitCode==0)return "Windows Firewall verified for TCP and UDP "+port+". Check provider or router rules separately.";}
  }catch{}
  return "Windows Firewall not verified. Allow TCP and UDP "+port+" on this server and at your provider.";
 }
 static string PendingUsage(){return Safe(P(Priv,"first-usage.json"));}
 static void OfferFleetUsage(string mode){
  if(mode!="desktop"||Console.IsInputRedirected||!FleetEnabled)return;
  try{
   var nodes=NodeFiles();
   if(nodes.Length==0)AskUsage(Priv,PendingUsage(),"",true);
   foreach(var path in nodes){
    var node=Read(path);
    if(node.S("id")!=Path.GetFileName(Path.GetDirectoryName(path)))continue;
    var folder=Folder(P(Path.GetDirectoryName(path),"private"));
    AskUsage(Priv,Safe(P(folder,"usage-choice.json")),node.S("name"),false);
   }
  }catch{Console.WriteLine("  Usage setup skipped. Check Settings in the server panel.");}
 }
 static void ApplyFirstUsage(string dir,string name){
  try{
   var pending=PendingUsage();
   if(!File.Exists(pending))return;
   var choice=Read(pending);
   if(choice.ContainsKey("applied"))return;
   Save(pending,O("applied",true));
   var file=Safe(P(Folder(P(dir,"private")),"usage-choice.json"));
   if(!File.Exists(file)&&choice.S("origin")==ReportingOrigin(Priv))
    Save(file,NewUsageChoice(choice.S("origin"),name,choice.S("answer")));
  }catch{Console.WriteLine("  Usage sharing skipped. Check Settings in the server panel.");}
 }
 static void ProvisionServer(string name,int port,int cpu,int ram,bool publish,bool firewall){
  bool native=NativeHost!="";string arch=native?(Environment.GetEnvironmentVariable("VX_ARCH")=="arm64"?"arm64":"x64"):Engine(),version;
  string id=Id(),baseDir=Folder(P(FleetRoot(),id)),root=Safe(P(ServerDirectory(),name.TrimEnd(' ','.')+" - "+id.Substring(0,8))),data=P(root,"server");
  Must(!Directory.Exists(root),"Choose another server name");Folder(root);
  Provision="Preparing VxAdmin";
  lock(WorkerBuildLock)CompileWorker();
  if(!native)CheckMount(data);
  if(native&&UnixHost)Must(File.Exists("/usr/bin/tar"),"Install tar and gzip first.");
  Provision="Downloading and verifying VI:MP for "+(native?NativeHost:"Linux")+" "+arch;
  if(native&&!UnixHost)WindowsPackage(root,out version);else LinuxPackage(root,arch,out version);
  string cfg=P(data,"server.cfg"),text=File.ReadAllText(cfg,U);
  Must(text.Contains("endpoint_add_udp \"0.0.0.0:7788\"")&&text.Contains("endpoint_add_tcp \"0.0.0.0:7788\""),"Review new VI:MP endpoint format");
  text=text.Replace("0.0.0.0:7788",(native&&!publish?"127.0.0.1:":"0.0.0.0:")+port).Replace("set sv_hostname \"My VI:MP server\"","set sv_hostname \""+name+"\"");
  text+="\nset sv_master "+(publish?"1":"0")+"\n";
  Write(cfg,U.GetBytes(text));

  int bridge=NextPort(42121);if(bridge==port)bridge=NextPort(bridge+1);
  Write(P(root,"VI-MP-version.txt"),U.GetBytes(version));
  var node=O("root",root,"data",data,"initial",root,"id",id,"name",name,"port",port,"bridgePort",bridge,"version",version,"public",publish,"cpu",cpu,"ram",ram);
  node.Set("managedRules",publish&&!UnixHost).Set("gameHash",Hash(File.ReadAllBytes(P(root,native&&!UnixHost?"vimp-server.exe":"vimp-server"))));
  if(native){
   Provision="Connecting VxAdmin";
   Save(P(baseDir,"node.json"),node.Set("native",true).Set("platform",NativeHost));
  }else{
  Provision="Building the Linux image";
  string image=BuildImage(root,id);
  Provision="Creating the container and pairing VxAdmin";
  string cid=Docker(40,"Cannot create container. Check Docker file sharing and ports.",CreateArgs(id,image,data,port,cpu,ram,publish));
  Must(HexId(cid,64),"Docker returned an invalid ID");
  Save(P(baseDir,"node.json"),node.Set("cid",cid).Set("image",image));
  }
  ApplyFirstUsage(baseDir,name);
  StartWorker(node);
  lock(FleetLock){Must(!Closing,"Panel is closing");CallNode(id,O("action","power","op","start"));}
  FleetResult=name+" created on port "+port;
  if(publish&&firewall&&!UnixHost){
   Provision="Approve Windows Firewall on the server desktop if prompted";
   var note=GameFirewall(id,port);
   FleetResult+=". "+note;
   Save(P(baseDir,"node.json"),node.Set("firewallNote",note));
  }
 }

 static D CallNode(string id,D request){
  Func<string,string> handler;
  lock(FleetLock)Must(Workers.TryGetValue(id,out handler),"Server unavailable. Check Servers.");
  var reply=(D)Parse(handler(Json(request)));
  if(reply.N("status")!=0)throw new HttpFailure((int)reply.N("status"),reply.S("error"));
  return reply;
 }
 static void StartWorker(D node){
  string id=node.S("id");
  Must(HexId(id,32)&&(node.B("native")?node.S("platform")==NativeHost&&NativeHost!="":HexId(node.S("cid"),64)),"Invalid server record");
  byte[] bytes;lock(WorkerBuildLock)bytes=CompileWorker();
  UpgradeResource(node);
  var assembly=System.Reflection.Assembly.Load(bytes);
  var method=assembly.GetType("BM").GetMethod("NodeEntry");
  var handler=(Func<string,string>)Delegate.CreateDelegate(typeof(Func<string,string>),method);
  var reply=(D)Parse(handler(Json(O("action","boot","node",node,"home",AppRoot(),"containerTemplate",ContainerTemplate(node),"origin",Origin,"locale",Locale,"path",P(FleetRoot(),id)))));
  Must(reply.B("ok"),reply.S("error"));
  lock(FleetLock){Workers.Add(id,handler);WorkerErrors.Remove(id);}
 }
 static void BootNode(D init){
  var node=init.Obj("node");
  Home=init.S("home");Origin=init.S("origin");Url=new Uri(Origin);Locale=init.S("locale");
  DockerTitle=node.S("name");DockerId=node.S("id");ContainerId=node.S("cid");
  Priv=Folder(P(init.S("path"),"private"));Config=P(Priv,"config.json");StateFile=P(Priv,"state.json");
  Template=P(Home,"resource","VxAdmin");LoadCommunity();
  Root=Safe(P(init.S("path"),"game"));Data=Safe(P(Root,"server"));Target=Safe(P(Data,"resources","VxAdmin"));
  NativeNode=node.B("native");Exe=P(Root,NativeNode&&!UnixHost?"vimp-server.exe":"vimp-server");Manager=NativeNode?"":"docker";
  bool fresh=!File.Exists(Config);
  C=fresh?O("accounts",new L{Account("Fleet owner",Token(),"owner")},"key",Token(),"allowedIPs",new L()):Read(Safe(Config));
  if(NativeNode)C.Set("args",new L{"--cfg",P(Data,"server.cfg")}).Set("recover",true);
  Key=C.S("key");Must(Key.Length>=32,"Missing server key");
  C.Set("bridgePort",node.N("bridgePort")).Set("origin",Origin).Set("detectedVersion",node.S("version"));
  State=File.Exists(StateFile)?Read(Safe(StateFile)):new D();
  foreach(var k in new[]{"times","broadcasts","links","audit"})if(!State.ContainsKey(k))State[k]=new L();
  if(fresh)Save(Config,C);
  InitRoles();LoadSessions();
  Install(fresh);
  Serve(new TcpListener(IPAddress.Loopback,(int)node.N("bridgePort")),true,false);
  Background(()=>{while(!Closing){try{Tick();}catch(Exception e){Log(e.Message);}Thread.Sleep(500);}});
 }
 static D NodeSummary(){
  lock(Gate)return O("running",Running(),"online",Live(),"phase",!NativeNode&&Identity==""?"Unavailable":!Running()?"Stopped":Live()?"Online":"Waiting for bridge",
    "players",Live()?Snap.A("players").Count:0,"health",Identity==""?"":DockerHealth,"usage",Running()?DockerCpu:"","memory",Running()?DockerRam:"");
 }
 static readonly string[] StaffOps={"discordMap","groupSave","groupDelete","memberAssign","memberRemove","webCreate","webRole","webRemove"};
 static object ManagedAction(string session,D a){
  var user=User("Fleet owner");Must(user!=null&&user.S("role")=="owner");
  if(StaffOps.Contains(a.S("op")))lock(Gate)return StaffWrite(session,user,a);
  return ActionFor("Fleet owner",WebRights(user),a,false);
 }
 public static string NodeEntry(string json){
  try{
   var req=(D)Parse(json);string action=req.S("action");
   if(action=="boot"){Must(C==null);BootNode(req);return Json(O("ok",true));}
   Must(DockerNode);
   if(action=="shutdown"){if(NativeNode){Closing=true;lock(Power){if(Running())Stop(false);}}return Json(O("ok",true));}
   if(action=="summary")return Json(NodeSummary());
   if(action=="power"){
    string op=req.S("op");Must(new[]{"start","stop","restart"}.Contains(op));
    return Json(O("data",ManagedAction("",O("op",op))));
   }
   Must(action=="web");
   var a=req.Obj("request");string extra="";
   var result=req.B("admin")?O("data",ManagedAction(req.S("session"),a)):(D)Web(req.S("ip"),new Map{{"cookie",req.S("cookie")}},a,ref extra);
   return Json(O("result",result,"extra",extra));
  }catch(HttpFailure e){return Json(O("status",e.Status,"error",e.Message));}
   catch(Exception e){return Json(O("status",400,"error",e is Notice?e.Message:"Server worker failed. Check the server files and bridge port."));}
 }
 static void CloseNativeWorkers(){
  string[] ids;lock(FleetLock)ids=Workers.Keys.ToArray();
  foreach(string id in ids)try{CallNode(id,O("action","shutdown"));}catch{Console.WriteLine("Check the server process before reopening VxAdmin.");}
 }
 static void LoadFleet(){
  foreach(var path in NodeFiles()){
   string id=Path.GetFileName(Path.GetDirectoryName(path));
   try{var node=Read(path);Must(node.S("id")==id);StartWorker(node);}
   catch(Exception e){lock(FleetLock)WorkerErrors[id]=e is Notice?e.Message:"Check the server record and pairing.";}
  }
 }
 static object ForwardWeb(string id,bool admin,string session,string ip,Map h,D a,ref string extra){
  Must(HexId(id,32)&&FleetEnabled,"Server unavailable");
  Must(!Pending,"Relaunch VxAdmin to finish updating");
  if(a.S("op")!="state")Must(Provision==""||Provision.StartsWith("Downloading")||Provision.StartsWith("Preparing"),"Wait for the manager operation");
  var req=(D)Parse(Json(a));req.Remove("node");req.Remove("nodeAdmin");
  var reply=CallNode(id,O("action","web","ip",ip,"admin",admin,"session",session,"cookie",admin?"":Header(h,"cookie"),"request",req));
  var response=reply.Obj("result");
  if(req.S("op")=="state"&&response.Obj("data").ContainsKey("versions"))SharedStatus(response.Obj("data"),admin);
  if(admin&&req.S("op")=="versions"&&req.S("target")=="panel")RefreshSharedRelease(true);
  extra=reply.S("extra");return response;
 }
 static string[] ExternalIds(){
  string path=Safe(P(Priv,"docker-imports.txt"));
  if(!File.Exists(path))return new string[0];
  var managed=new HashSet<string>(NodeFiles().Select(f=>Read(f).S("cid")));
  return File.ReadAllLines(path).Select(x=>x.Trim()).Where(x=>HexId(x,64)&&!managed.Contains(x)).Distinct().Take(12).ToArray();
 }
 static D ExternalSummary(string cid){
  var row=InspectContainer(cid,"");Must(ContainerOwner(row)=="");var state=row.Obj("State");
  return O("id",cid,"name",Cut(row.S("Name").TrimStart('/'),64),"external",true,"running",state.B("Running"),"phase",state.S("Status"),"health",state.Obj("Health").S("Status"));
 }
 static D FleetIndex(){
  var list=new L();
  foreach(string file in NodeFiles()){
   var node=Read(file);string id=node.S("id");
   var row=O("firewallNote",node.S("firewallNote"),"native",node.B("native"),"id",id,"name",node.S("name"),"port",node.N("port"),"public",node.B("public"),"cpu",node.N("cpu"),"ram",node.N("ram"),"version",node.S("version"));
   try{foreach(var pair in CallNode(id,O("action","summary")))row[pair.Key]=pair.Value;}
   catch{string reason;lock(FleetLock)WorkerErrors.TryGetValue(id,out reason);row["error"]=reason??"Server not paired. Restart the panel to retry.";}
   list.Add(row);
  }
  if(NativeHost=="")foreach(var cid in ExternalIds()){
   try{list.Add(ExternalSummary(cid));}catch{list.Add(O("id",cid,"name","Imported "+cid.Substring(0,12),"external",true,"error","Container not found."));}
  }
  return O("github",GitStatus(),"items",list,"job",Provision,"result",FleetResult,"standalone",!DockerOnly,"controller",Version,"panelPolicy",UpdatePolicy("panel"));
 }
 static object FleetAction(D a,string actor,bool local=false){
  string op=a.S("op"),id=a.S("id");
  if(op=="fleetList")return FleetIndex();
  if(op=="fleetServerBuild"){
   Must(!Pending&&Provision==""&&Record(id).B("native")&&!UnixHost);
   var request=a.Obj("request");
   return CallNode(id,O("action","build","request",request));
  }
  if(op=="fleetPanelPolicy"){
   Must(!Pending&&Provision=="");
   lock(ReleaseLock){Must(!ReleaseChecking);SavePolicy(a,"panel");PanelRestartDue=false;StableRelease=null;ReleaseChecked=0;}
   Audit(actor,"Panel policy "+PanelChannel());RefreshSharedRelease(true);return "Settings saved";
  }
  Must(!Pending,"Reopen VxAdmin to finish the update");
  if(op=="fleetUpdates"||op=="fleetInstall"||op=="fleetLocations"||op=="fleetBrowse"||op=="fleetSave"||op=="fleetDelete")return Control(a,actor,local);
  if(NativeHost!="")Must(op!="fleetCheck"&&op!="fleetLimits"&&!HexId(id,64),"Docker is not enabled");
  if(op=="fleetCheck")return "Connected · Linux "+Engine();
  if(op=="fleetCreate"){
   string name=Valid(a.S("name"),40);
   Must(Regex.IsMatch(name,@"\A[\p{L}\p{N}][\p{L}\p{N} _.-]{0,39}\z"),"Use letters, numbers, spaces, dots, hyphens or underscores.");
   int cpu=NativeHost!=""?0:Positive(a,"cpu",1,32),ram=NativeHost!=""?0:Positive(a,"ram",512,65536);
   bool publish=a.S("access")=="public";
   Must(!publish||a.B("confirmed"),"Confirm public access");
   lock(FleetLock){
    Must(Provision==""&&!Busy&&!Pending,"Wait for the current operation.");
    var files=NodeFiles();Must(files.Length<12,"Limit of twelve managed servers per panel");
    Must(!files.Any(f=>Read(f).S("name").Equals(name,StringComparison.OrdinalIgnoreCase)),"Name already in use");
    int port=a.Get("port")==null||String.Equals(a.Get("port"),"")?NextPort(7788):Positive(a,"port",1024,65535);
    Must(FreePort(port),"Port already in use");
    Audit(actor,"Provision server "+name+" on "+port+(publish?" public":" loopback"));
    FleetResult="";Provision="Preparing server";
    Background(()=>{
     try{ProvisionServer(name,port,cpu,ram,publish,true);}
     catch(Exception e){FleetResult=e is Notice||e is HttpFailure?e.Message:"Provisioning failed. Check the internet connection, disk space and server folder.";}
     finally{lock(FleetLock)Provision="";}
    });
    return "Creating "+name;
   }
  }
  if(HexId(id,64)){
   Must(ExternalIds().Contains(id)&&op=="fleetPower"&&a.B("confirmed"));
   var verb=a.S("verb");Must(new[]{"start","stop","restart"}.Contains(verb));
   ExternalSummary(id);Audit(actor,"Imported Docker "+verb+" "+id.Substring(0,12));
   Docker(45,"Docker operation failed.",verb,id);return "Requested "+verb;
  }
  Must(HexId(id,32));var file=Safe(P(FleetRoot(),id,"node.json"));Must(File.Exists(file),"Unknown server");
  var node=Read(file);Must(node.S("id")==id);
  if(op=="fleetPower"){Must(Provision==""&&!Pending,"Wait for maintenance");
   string verb=a.S("verb");Must(a.B("confirmed")&&new[]{"start","stop","restart"}.Contains(verb));
   Audit(actor,"Server "+verb+" "+node.S("name"));
   return CallNode(id,O("action","power","op",verb)).Get("data");
  }
  Must(op=="fleetLimits"&&a.B("confirmed"));
  int cores=Positive(a,"cpu",1,32),memory=Positive(a,"ram",512,65536);
  lock(FleetLock){
   InspectContainer(node.S("cid"),id);Audit(actor,"Docker limits "+node.S("name")+" "+cores+" CPU "+memory+" MiB");
   Docker(25,"Docker could not change limits.",new[]{"update"}.Concat(Limits(cores,memory)).Concat(new[]{node.S("cid")}).ToArray());
   Save(file,node.Set("cpu",cores).Set("ram",memory));return "Container limits saved";
  }
 }

static void DockerConsoleSetup(string mode){
  Origin=C.S("origin");Key=C.S("key");Manager="";DockerOnly=true;ServerDirectory();
  Must(Key.Length>=32,"Invalid panel key");
  if(mode=="setup"&&ChooseAccess()){Backup(Config);Save(Config,C);Origin=C.S("origin");}
  if(mode=="account"){State=File.Exists(StateFile)?Read(StateFile):new D();InitRoles();ManageAccount();return;}
  Must(mode!="network"&&mode!="deploy"&&mode!="remove","Use Servers to manage containers.");
 }
 static void NewController(bool native){
  NewNative=native;
  string password=Token().Substring(0,32),user="admin-"+Token().Substring(0,12);
  C=O("legacyPanelRule",false,"nativeServers",native,"dockerOnly",true,"origin","http://127.0.0.1:40120","bind","127.0.0.1","key",Token(),"accounts",new L{Account(user,password,"owner")},"allowedIPs",new L());
  CheckPorts();
  var staff=StaffHost();
  Console.WriteLine("  https://"+staff+":40120/  "+T("Anyone can reach sign-in. Each staff member needs an account."));
  Console.WriteLine(T("Allow Windows Firewall access")+" · HTTPS 40120");
  Must(Answer("Set up the panel?")=="y",T("Setup cancelled."));
  PrepareTls(staff);C.Set("pendingRules",true);Origin=C.S("origin");
  Must(!File.Exists(P(Priv,"first-login.txt")),"Check the original owner login first.");
  LoginFile(user,password);Save(Config,C);SaveOwnerLogin(user,password);DockerConsoleSetup("desktop");
 }
 static void SelectController(bool setup){
  var file=Safe(P(Priv,"docker.enabled"));
  if(setup){
   var owners=C.Rows("accounts").Where(x=>x.S("role")=="owner").ToArray();
   Must(owners.Length>0,"Create a web owner first.");
   Console.WriteLine("  VxAdmin · "+T("Owner"));
   for(int i=0;i<owners.Length;i++)Console.WriteLine("  "+(i+1)+"  "+owners[i].S("name"));
   int pick=1;
   if(owners.Length>1)Must(int.TryParse(Ask("  Owner number >"),out pick)&&pick>=1&&pick<=owners.Length,"Invalid owner number");
   var user=owners[pick-1];
   Write(file,U.GetBytes(Hash(user.S("name")+"\0"+user.S("salt"))));
  }
  if(File.Exists(file))FleetOwner=File.ReadAllText(file,U).Trim();
  if(DockerOnly)Must(HexId(FleetOwner,64),"Run Start VxAdmin.bat docker to select an owner.");
  if(FleetEnabled&&!C.Rows("accounts").Any(Controller))Console.WriteLine("  Server owner changed. Run Start VxAdmin.bat docker to select the new owner.");
 }
}
