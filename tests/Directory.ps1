$ErrorActionPreference='Stop'
$work=(New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('VxConsole-directory-'+[guid]::NewGuid()))).FullName
$source=Join-Path (Split-Path $PSScriptRoot) 'VxAdmin\VxAdmin Files'
$test=@'
using System;
using System.IO;
using System.Linq;
using L=System.Collections.Generic.List<object>;
public static partial class BM {
 static void Reject(Action f){
  try{f();}catch(Notice){return;}
  throw new Exception("Expected permission or validation error");
 }
 public static void CheckDirectory(string path){
  var gameDir=Folder(P(path,"My [RP] server"));
  var data=Folder(P(gameDir,"server"));
  var resources=Folder(P(data,"resources"));
  var config=P(data,"server.cfg");
  var exe=P(gameDir,"vimp-server.exe");
  File.WriteAllText(config,"# existing");
  Must(ExistingData(gameDir)==null);
  File.WriteAllText(exe,"test");
  foreach(var location in new[]{gameDir,data,resources,config,exe})Must(ExistingData(location)==data);
  Must(ExistingData(Folder(P(data,"unrelated")))==null);
  Home=Priv=path;Exe=exe;C=O("existingServer",true);
  Must(SetupRules().Contains("foreach($kind in 'panel')"));
  C=O();Must(SetupRules().Contains("foreach($kind in 'game-TCP','game-UDP','panel')"));
  Home=Target=Priv=path;Manager="";Key=Token();Config=P(path,"config.json");StateFile=P(path,"state.json");
  State=O("audit",new L());C=O("accounts",new L());Save(Config,C);InitRoles();
  var mod=Rights(Group("moderator"));var admin=Rights(Group("admin"));var head=Rights(Group("headAdmin"));
  foreach(var newPermission in new[]{"god","ammo","stamina","world","wash","spawnCar","noReload","steadyCam","refill","giveWeapon"}){
   Must(!mod.Contains(newPermission)&&head.Contains(newPermission)&&Rights(Group("owner")).Contains(newPermission));
   Must(admin.Contains(newPermission)==(newPermission=="wash"||newPermission=="spawnCar"));
  }
  Reject(()=>ActionFor("test",mod,O("op","world","provider","VI:MP","hour","12","minute","00","weather","am_rain"),true));
  Must(mod.Contains("joinHistory")&&!mod.Contains("manualAccess"));
  Must(admin.Contains("manualAccess")&&admin.Contains("audit")&&!admin.Contains("offlineBan"));
  Must(head.Contains("offlineBan")&&head.Contains("whitelist")&&head.Contains("ban"));
  Must(mod.Contains("logs")&&!mod.Contains("console")&&!mod.Contains("restart"));
  Must(admin.Contains("scheduleView")&&!admin.Contains("schedule")&&!admin.Contains("console"));
  Must(head.Contains("schedule")&&head.Contains("scheduleView")&&head.Contains("console")&&head.Contains("restart"));
  foreach(var game in new[]{true,false}){
   Reject(()=>ActionFor("Admin",admin,O("op","console","text","status"),game));
   Reject(()=>ActionFor("Admin",admin,O("op","schedule","times",new L(),"broadcasts",new L()),game));
   Reject(()=>ActionFor("Admin",admin,O("op","restart"),game));
  }
  foreach(var op in new[]{"cfgRead","cfgOptions","cfgSave"})Reject(()=>ActionFor("Owner",Rights(Group("owner")),O("op",op),true));
  Must(Capabilities.Keys.All(Rights(Group("owner")).Contains));
  Group("moderator").A("rights").Remove("joinHistory");
  Group("admin").A("rights").Remove("audit");
  Staff.Remove("directoryVersion");Save(Config,C);C=Read(Config);InitRoles();
  Must(!Rights(Group("moderator")).Contains("joinHistory")&&!Rights(Group("admin")).Contains("audit"));
  LoadCommunity();
  Save(P(Target,"bridge.json"),O("key",Key,"gate",false));
  var user=O("license","license:testing");
  string key=PlayerKey(user.S("license")),discord="123456789012345678";
  var joined=O("licenses",O("a",user.S("license")),"players",new L{O("ref","a","name","Sample")},"discord",O("a","discord:"+discord));
  TrackPlayers(new D(),joined,Now());Snap=joined;Manager="fixture";Identity="running";Ping=Now();
  var request=O("op","offlineBan","key",key,"hours","1","text","Reason");
  Reject(()=>ActionFor("Mod",mod,O("op","offlineSearch"),false));
  Reject(()=>ActionFor("Admin",admin,request,false));
  Reject(()=>ActionFor("Head",head,request,false));
  Community.Set("allowed",new L{"12"}).Set("roles",new L{O("name","Member","id","12")}).Set("guild","guild");
  DiscordCache[discord]=O("roles",new L{"12"},"until",Now()+90000);
  TrackPlayers(joined,new D(),Now());Snap=new D();Manager=Identity="";Ping=0;State=Read(StateFile);
  Must(AccessRoster().OfType<D>().Single().S("roles")=="@Member");
  Must(!File.ReadAllText(StateFile).Contains(user.S("license")));
  ActionFor("Head",head,request,false);LoadCommunity();
  Must(Admission(user).S("kind")=="ban"&&RequireGate(Community));
  Must(Admission(O("license","license:another")).B("allow"));
  var ban=Community.Rows("offlineBans").Single();
  ban["expires"]=Now()-1;
  Must(Admission(user).B("allow")&&!RequireGate(Community));
  request["hours"]="0";ActionFor("Head",head,request,false);
  Must(Admission(user).S("kind")=="ban"&&Admission(user).N("expires")==0);
  ActionFor("Head",head,O("op","offlineRevoke","ref",Community.Rows("offlineBans").Single().S("ref")),false);
  Must(Admission(user).B("allow")&&!Read(P(Target,"bridge.json")).B("gate"));
 }
}
'@
[IO.File]::WriteAllText("$work/Test.cs",$test)
$files=@((Get-ChildItem "$source/*.cs").FullName)+@("$work/Test.cs")
Add-Type -Path $files -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml
[BM]::CheckDirectory($work)
Write-Output 'PASS role defaults, restricted upgrades, online rejection, private directory, last verified Discord role, temporary and permanent offline bans, revoke'
