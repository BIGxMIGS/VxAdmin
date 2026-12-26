using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Forms;
using System.Reflection;
using System.Collections.Generic;
public static partial class BM{
 static volatile bool Installing,HandingOff;
 static string InstallError="";
 static string UpdateRoot(){return Folder(P(Priv,"launcher-updates"));}
 static string JobPath(string id){Must(HexId(id,32));return Safe(P(UpdateRoot(),id));}
 static string Digest(string path){return Hash(File.ReadAllBytes(Safe(path)));}
 static string UpdateFile(string exe,string id){Must(HexId(id,32));return Safe(P(Path.GetDirectoryName(exe),".VxAdmin-"+id+".tmp"));}
 static void ExclusiveWrite(string path,byte[] bytes){
  using(var f=new FileStream(Safe(path),FileMode.CreateNew,FileAccess.Write,FileShare.None)){f.Write(bytes,0,bytes.Length);f.Flush(true);}
 }
 static void AssertIdle(){
  Must(WorkerErrors.Count==0,"Check server folders and bridge ports before updating.");
  Must(!Closing&&!Pending&&Provision==""&&!accessPending&&!AcmeBusy,"Finish pending setup or maintenance first.");
  foreach(var f in NodeFiles()){
   var n=Read(f);var s=CallNode(n.S("id"),O("action","summary"));
   Must(s.ContainsKey("running")&&s.ContainsKey("busy")&&!s.B("running")&&!s.B("busy"),"Stop "+n.S("name")+" and wait for maintenance before updating VxAdmin.");
  }
 }
 static D QueueUpdate(string tag){
  D rel;
  lock(DesktopLock){
   Must(!Installing&&!desktopChecking&&DesktopStatus().B("newer")&&desktopRelease.S("tag")==tag,"Check for updates again.");
   rel=desktopRelease;Installing=true;InstallError="";
  }
  try{AssertIdle();Extract(true);}catch{Installing=false;throw;}
  Background(()=>{
   try{
    var bytes=Archive(Repo,rel,80000000);
    AssertIdle();
    var window=Application.OpenForms.OfType<PreviewWindow>().FirstOrDefault();
    Must(window!=null&&!window.IsDisposed,"Open Start VxAdmin on the host.");
    window.Invoke(new Action(()=>{
     AssertIdle();Must(window.CanApply(),"Finish setup first.");
     StartHandoff(bytes,rel);
     HandingOff=true;
     var timer=new System.Windows.Forms.Timer{Interval=1500};
     timer.Tick+=delegate{timer.Stop();timer.Dispose();window.Close();};timer.Start();
    }));
   }catch(Exception e){
    var cause=e.GetBaseException();
    lock(DesktopLock){InstallError=cause is Notice?cause.Message:"Update failed. Check the download and folder permissions.";Installing=false;}
   }
  });
  return DesktopStatus();
 }
 static Process LaunchCopy(string exe,string args){
  var start=new ProcessStartInfo(Safe(exe),args){UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(exe),CreateNoWindow=true};
  return Process.Start(start);
 }
 static void StartHandoff(byte[] bytes,D rel){
  string tag=rel.S("tag"),hash=rel.S("digest"),exe=Safe(Application.ExecutablePath);
  Must(Number(tag)>Number(Version)&&Hash(bytes)==hash&&rel.S("name")=="Start-VxAdmin.exe","Unexpected desktop release.");
  var id=Id();var dir=Folder(JobPath(id));string temp=UpdateFile(exe,id);
  ExclusiveWrite(temp,bytes);
  try{
   var info=AssemblyName.GetAssemblyName(temp);
   Must(info.Name=="Start VxAdmin"&&info.Version.ToString(3)==tag.Substring(1),"The launcher version does not match the release.");
   var helper=P(dir,"Update.exe");
   File.Copy(exe,helper);
   string old=Digest(exe);
   Must(Digest(helper)==old&&Digest(temp)==hash,"Update file changed.");
   Save(P(dir,"job.json"),O("exe",exe,"old",old,"digest",hash,"tag",tag,"pid",Process.GetCurrentProcess().Id));
   using(var proc=LaunchCopy(helper,"--apply "+id)){
    Must(WaitSignal(proc,P(dir,"waiting"),15000),"Cannot start the updater. The launcher was kept.");
   }
  }catch{if(File.Exists(temp)&&Digest(temp)==hash)File.Delete(temp);throw;}
 }
 static bool WaitSignal(Process p,string file,int timeout){
  var sw=Stopwatch.StartNew();
  while(sw.ElapsedMilliseconds<timeout){
   if(File.Exists(file))return true;
   if(p.WaitForExit(120))return File.Exists(file);
  }
  return false;
 }
 static void Swap(string source,string exe,string backup){
  // Windows can hold an executable briefly after the parent exits.
  var elapsed=Stopwatch.StartNew();
  for(;;){
   try{File.Replace(source,exe,backup);return;}
   catch(IOException){if(elapsed.ElapsedMilliseconds>=30000)throw;}
   catch(UnauthorizedAccessException){if(elapsed.ElapsedMilliseconds>=30000)throw;}
   Thread.Sleep(250);
  }
 }
 static void ApplyJob(string id){
  var dir=JobPath(id);
  Must(Application.ExecutablePath.Equals(P(dir,"Update.exe"),StringComparison.OrdinalIgnoreCase));
  var job=Read(Safe(P(dir,"job.json")));var exe=Safe(job.S("exe"));var temp=UpdateFile(exe,id);
  var old=job.S("old");var hash=job.S("digest");
  using(var parent=Process.GetProcessById((int)job.N("pid"))){
   Must(parent.MainModule.FileName.Equals(exe,StringComparison.OrdinalIgnoreCase)&&Digest(exe)==old&&Digest(Application.ExecutablePath)==old);
   ExclusiveWrite(P(dir,"waiting"),new byte[0]);
   if(!parent.WaitForExit(60000))return;
  }
  var previous=Safe(P(dir,"previous.exe"));
  var backup=UpdateFile(exe,Id());
  bool changed=false;
  try{
   Must(Digest(exe)==old&&Digest(temp)==hash,"Update changed. Keeping this version.");
   File.Copy(exe,previous);Must(Digest(previous)==old);
   Swap(temp,exe,backup);changed=true;
   Must(Digest(exe)==hash);
   using(var next=LaunchCopy(exe,"--confirm "+id)){
    if(WaitSignal(next,P(dir,"ready"),90000)){
     if(File.Exists(backup)&&Digest(backup)==old)File.Delete(backup);
     return;
    }
    if(!next.HasExited){
     if(!next.WaitForExit(5000)){
      if(File.Exists(P(dir,"ready")))return;
      next.Kill();next.WaitForExit();
     }
    }
    if(File.Exists(P(dir,"ready")))return;
   }
   throw new Notice("The new launcher did not start.");
  }catch{
   if(File.Exists(P(dir,"ready")))return;
   if(changed){
    Must(Digest(backup)==old&&Digest(exe)==hash,"Launcher changed during update. Check the backup.");
    Swap(backup,exe,null);
   }
   Must(Digest(exe)==old);
   ExclusiveWrite(P(dir,"failed"),new byte[0]);
   LaunchCopy(exe,"--restored "+id).Dispose();
  }
 }
 static void ConfirmJob(string id){
  var dir=JobPath(id);var job=Read(Safe(P(dir,"job.json")));
  Must(job.S("tag")=="v"+Version&&Digest(Application.ExecutablePath)==job.S("digest")&&job.S("exe")==Application.ExecutablePath);
  Must(issue==""&&WorkerErrors.Count==0&&NodeFiles().All(f=>Workers.ContainsKey(Read(f).S("id"))),"Server panel startup failed.");
  Extract(true);
  ExclusiveWrite(P(dir,"ready"),new byte[0]);
 }
 partial class PreviewWindow{
  public bool CanApply(){return started&&!working&&!staged&&mainBtn!=null&&!mainBtn.IsDisposed;}
  public void InstallClick(){
   var d=DesktopStatus();
   if(d.B("newer")&&AskUser(L10("Update VxAdmin and restart the launcher?")+" "+d.S("latest")))QueueUpdate(d.S("latest"));
  }
 }
}
