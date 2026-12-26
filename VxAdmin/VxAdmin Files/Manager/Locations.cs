using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Linq;
using System.Collections.Generic;
using System.Text.RegularExpressions;
public static partial class BM {
 static string PickDirectory(){
  string code=@"Add-Type -AssemblyName System.Windows.Forms
$d=New-Object System.Windows.Forms.FolderBrowserDialog
$d.Description='Select this VI:MP installation, server.cfg folder or resources folder'
$d.ShowNewFolderButton=$false
if($d.ShowDialog() -eq 'OK'){[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($d.SelectedPath))}";
  var p=new ProcessStartInfo(P(Environment.SystemDirectory,"WindowsPowerShell","v1.0","powershell.exe"),"-STA -NoProfile -EncodedCommand "+Convert.ToBase64String(Encoding.Unicode.GetBytes(code))){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true};
  using(var proc=Process.Start(p)){
   if(!proc.WaitForExit(110000)){proc.Kill();throw new Notice("Folder picker timed out.");}
   var s=proc.StandardOutput.ReadToEnd().Trim();Must(proc.ExitCode==0,"Could not open the folder picker");
   return s==""?"":U.GetString(Convert.FromBase64String(s));
  }
 }
 static D Locations(D node,bool local){
  return O("root",node.S("root"),"data",node.S("data"),"resources",P(node.S("data"),"resources"),"canEdit",local&&node.B("native"));
 }
 static string DeleteRules(D n){
  string prefix=n.B("legacyRules")?"VxConsole":"VxAdmin";
  string id=n.S("id");int port=(int)n.N("port");
  Must(HexId(id,32)&&port>=1024&&port<=65535,"Invalid game rule");
  return "$ErrorActionPreference='Stop';try{Import-Module (Join-Path $PSHOME 'Modules\\NetSecurity\\NetSecurity.psd1') -Force;"+
   "$exe=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('"+Convert.ToBase64String(U.GetBytes(FirewallProgram(n)))+"'));"+
   "$port="+port+";$remove=@();$existing=@(Get-NetFirewallRule -PolicyStore PersistentStore);foreach($proto in @('TCP','UDP')){"+
   "$id='"+prefix+"-game-"+id+"-'+$proto;$rule=$existing|Where-Object Name -eq $id;if(!$rule){continue};"+
   "$filter=$rule|Get-NetFirewallPortFilter;$app=$rule|Get-NetFirewallApplicationFilter;"+
   "if($rule.DisplayName -ne ('"+prefix+" VI:MP '+$proto+' '+$port) -or $rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Allow' -or $app.Program -ne $exe -or $filter.Protocol -ne $proto -or ($filter.LocalPort -join ',') -ne [string]$port){throw 'Unexpected firewall rule'};$remove+=$id};"+
   "foreach($id in $remove){Remove-NetFirewallRule -PolicyStore PersistentStore -Name $id};"+
   "if($remove.Count -and (Get-NetFirewallRule -PolicyStore PersistentStore | Where-Object {$remove -contains $_.Name})){throw 'Removal failed'};exit 0}catch{exit 1}";
 }
 static void Unfirewall(D n){
  if(!n.B("managedRules")||UnixHost)return;
  var system=Environment.SystemDirectory;
  var launch=new ProcessStartInfo(P(system,"WindowsPowerShell","v1.0","powershell.exe"),"-NoProfile -NonInteractive -EncodedCommand "+Convert.ToBase64String(Encoding.Unicode.GetBytes(DeleteRules(n)))){
   WorkingDirectory=system,UseShellExecute=true,Verb="runas",WindowStyle=ProcessWindowStyle.Hidden};
  try{using(var p=Process.Start(launch)){p.WaitForExit();Must(p.ExitCode==0,"Cannot verify firewall cleanup. The server record was kept.");}}
  catch(System.ComponentModel.Win32Exception){throw new Notice("Firewall approval cancelled. The server was kept.");}
 }
 static string DeleteNode(D n){
  string id=n.S("id"),dir=Safe(P(FleetRoot(),id)),root=Safe(n.S("root"));
  var backup=Folder(P(Priv,"deleted",id+"-"+Id()));
  bool moved=false,removed=false;
  bool owned=n.S("data")==P(root,"server")&&root==n.S("initial")&&Path.GetDirectoryName(root)==ServerDirectory()&&Path.GetFileName(root).EndsWith(" - "+id.Substring(0,8),StringComparison.Ordinal);
  if(owned)Must(Read(Safe(P(root,"server","resources","VxAdmin","bridge.json"))).S("key")==Read(P(dir,"private","config.json")).S("key"),"Server folder identity changed");
  if(!n.B("native")){
   var info=InspectContainer(n.S("cid"),id);Must(!info.Obj("State").B("Running"),"Stop the container first");
  }
  Retire(n);
  try{
   Unfirewall(n);removed=true;
   if(!n.B("native"))Docker(40,"Unable to remove the stopped container.","rm",n.S("cid"));
   if(owned){Directory.Move(root,P(backup,"game"));moved=true;}
   Directory.Move(dir,P(backup,"record"));
  }catch{
   if(moved)Directory.Move(P(backup,"game"),root);
   if(removed&&n.B("managedRules"))GameFirewall(id,(int)n.N("port"));
   StartWorker(n);throw;
  }
  lock(FleetLock)WorkerErrors.Remove(id);
  return "Server removed. "+(owned?"Backup saved in VxAdmin Files/private/deleted.":"Custom folders kept in place.");
 }
 // One stable release check for every managed server, including staff views.
 static readonly object ReleaseLock=new object();
 static D StableRelease;
 static bool ReleaseChecking;
 static long ReleaseChecked;
 static D CheckSharedRelease(){
  try{
   var r=LatestBuild(PanelChannel());
   lock(ReleaseLock)StableRelease=r;
   return r;
  }catch{lock(ReleaseLock)StableRelease=null;throw;}
  finally{lock(ReleaseLock){ReleaseChecked=Now();ReleaseChecking=false;}}
 }
 static void RefreshSharedRelease(bool force){
  lock(ReleaseLock){
   if(ReleaseChecking||Pending||(!force&&Now()-ReleaseChecked<(StableRelease==null?300000:21600000)))return;
   ReleaseChecking=true;
  }
  Background(()=>CheckSharedRelease());
 }
 static long NextPanelAuto;
 static void ManagerAuto(){
  if(Pending||!State.B("panelAuto")||Closing||Now()<NextPanelAuto)return;
  NextPanelAuto=Now()+30000;
  RefreshSharedRelease(false);
  D release;lock(ReleaseLock)release=StableRelease;
  if(release==null||Number(release.S("tag"))<=Number(Version))return;
  Background(()=>{
   var nodes=NodeFiles().Select(Read).ToList();
   if(nodes.Any(n=>{var status=CallNode(n.S("id"),O("action","summary"));return status.B("running")||status.B("busy");}))return;
   if(State.S("panelTiming")!="now"&&!PanelRestartDue)return;
   if(State.B("panelAuto")&&PanelChannel()==release.S("channel"))
    Control(O("op","fleetInstall","confirmed",true,"channel",PanelChannel(),"digest",release.S("digest"),"tag",release.S("tag")),"scheduler",false);
  });
 }
 static volatile bool PanelRestartDue=true;
 static void SharedStatus(D data,bool owner){
  RefreshSharedRelease(false);
  lock(ReleaseLock){
   var rel=StableRelease;
   bool newer=rel!=null&&Number(rel.S("tag"))>Number(Version);
   string tag=newer?rel.S("tag"):"";
   string kind=Pending?"pending":ReleaseChecking?"checking":rel==null?"unknown":newer?"update":"current";
   string label=Pending?"Restart panel":ReleaseChecking?"Checking releases…":rel==null?"Check unavailable":newer?"Update available":"Up to date";
   var badge=O("version",Version,"kind",kind,"label",label,"latest",tag);
   data.Obj("versions").Set("panel",badge);
   var m=data.Obj("maintenance");
   m.Obj("summary").Set("panel",badge);
   m.Set("panelPolicy",UpdatePolicy("panel")).Set("current",Version).Set("consoleNote",label).Set("consoleTag",tag).Set("installed",Pending)
    .Set("sharedChecking",ReleaseChecking).Set("sharedDigest",owner&&newer?rel.S("digest"):"");
  }
 }
 static object Control(D a,string actor,bool local){
  string op=a.S("op"),id=a.S("id"),channel=a.S("channel")=="beta"?"beta":"stable";
  bool manager=id=="";
  var n=manager?new D():Record(id);
  if(op=="fleetLocations"){Must(!manager);return Locations(n,local);}
  if(op=="fleetBrowse"){Must(local&&!manager&&n.B("native"),"Use the local Windows desktop");return PickDirectory();}
  if(op=="fleetUpdates"||op=="fleetInstall")Must(manager,"Update VxAdmin from the main panel.");
  if(op=="fleetUpdates"){
   if(a.B("manual"))GitCheck(channel==PanelChannel()?"panel":"beta");
   if(channel==PanelChannel())lock(ReleaseLock){Must(!ReleaseChecking,"Checking releases…");ReleaseChecking=true;}
   var rel=channel==PanelChannel()?CheckSharedRelease():LatestBuild(channel);
   var current="v"+Version;
   return O("tag",rel.S("tag"),"digest",rel.S("digest"),"newer",Number(rel.S("tag"))>Number(current),"current",current);
  }
  Must(a.B("confirmed"),"Confirm the operation first");
  lock(FleetLock){Must(Provision==""&&!Closing&&!Pending,"Wait for the current operation");Provision="Updating server settings";}
  try{
   if(!manager){var status=CallNode(id,O("action","summary"));Must(!status.B("running")&&!status.B("busy"),"Stop this server and wait for maintenance first.");}
   Audit(actor,op+" "+(manager?"VxAdmin":n.S("name")));
   if(op=="fleetDelete"){
    Must(!manager&&a.S("confirmName")==n.S("name"),"Type the exact server name to delete it.");
    return DeleteNode(n);
   }
   var next=(D)Parse(Json(n));
   if(op=="fleetSave"){
    Must(local&&!manager&&n.B("native"),"Use the Windows desktop");
    foreach(var k in new[]{"root","data"})Must(Regex.IsMatch(a.S(k),@"^[a-zA-Z]:\\")&&a.S(k).IndexOfAny(new[]{'\"','%','*','?'})<0,"Select local Windows folders");
    string root=Safe(a.S("root")),data=Safe(a.S("data")),exe=Safe(P(root,"vimp-server.exe"));
    Must(Directory.Exists(data)&&File.Exists(Safe(P(data,"server.cfg")))&&File.Exists(exe),"Select the server files and the folder containing server.cfg");
    var installed=P(n.S("root"),"server-updates","installed.json");
    string expected=File.Exists(installed)?Read(Safe(installed)).S("hash"):n.S("gameHash");
    Must(String.Equals(Hash(File.ReadAllBytes(exe)),expected,StringComparison.OrdinalIgnoreCase),"Select the verified VI:MP build for this server");
    Must(!NodeFiles().Select(Read).Any(x=>x.S("id")!=id&&(String.Equals(x.S("root"),root,StringComparison.OrdinalIgnoreCase)||String.Equals(x.S("data"),data,StringComparison.OrdinalIgnoreCase))),"Another server uses this folder");
    next.Set("root",root).Set("data",data);
    bool portRule=n.B("managedRules")&&n.S("root")!=root;
    if(portRule)Unfirewall(n);
    try{ReplaceServer(n,next);}catch{if(portRule)GameFirewall(id,(int)n.N("port"));throw;}
    if(portRule){next.Set("firewallNote",GameFirewall(id,(int)n.N("port")));Save(RecordPath(id),next);}
    return "Locations saved. No files moved.";
   }
   Must(op=="fleetInstall");
   var release=LatestBuild(channel);
   Must(release.S("tag")==a.S("tag")&&release.S("digest")==a.S("digest"),"Release changed. Check for updates again.");
   Must(Number(release.S("tag"))>Number(Version),"Already up to date");
   return InstallManager(release);
  }finally{lock(FleetLock){Provision="";FleetResult="";}}
 }
}
