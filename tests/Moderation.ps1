$ErrorActionPreference='Stop'
$tmp=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('vx311-'+[guid]::NewGuid()))).FullName
$base=Join-Path (Split-Path $PSScriptRoot) 'VxAdmin/VxAdmin Files'
$source=@'
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
public static partial class BM{
 public static void Exercise(string tmp,string install){
  Home=install;Priv=Folder(P(tmp,"private"));StateFile=P(Priv,"state.json");Config=P(Priv,"config.json");
  State=new D();C=O("accounts",new List<object>());Save(Config,C);Key=Token();Community=new D();InitRoles();
  var standard=Group("admin").A("rights");
  foreach(string k in new[]{"coords","healPlayer","armourPlayer"})standard.Remove(k);
  Group("headAdmin").A("rights").Remove("jailTime");Group("headAdmin").A("rights").Remove("repair");
  Staff.Remove("defaults311");InitRoles();
  Must(Rights(Group("admin")).Contains("healPlayer")&&!Rights(Group("headAdmin")).Contains("jailTime"));
  var owner=Rights(Group("owner"));var mod=Rights(Group("moderator"));
  Manager="test";Identity="running";Ping=Now();
  Snap=O("players",new List<object>{O("ref","abc","name","Tester")},"licenses",O("abc","license:abcd"));
  Func<D,object> run=a=>ActionFor("TesterStaff",owner,a,false);
  foreach(bool exit in new[]{false,true})run(O("op","jailSave","exitPoint",exit,"name","Example","x","10","y","50","z","30","radius","20"));
  run(O("op","jail","ref","abc","minutes","5","text","Test"));
  var j=State.Rows("jails").First();var id=j.S("id");var end=j.N("until");
  var edit=O("op","jailTime","minutes","3","text","Test change","id",id);
  try{ActionFor("Mod",mod,edit,false);throw new Exception("Bad permission");}catch(Notice){}
  run(edit);Must(j.N("until")==end+180000);
  run(edit.Set("minutes","-1"));Must(j.N("until")==end+120000);
  run(edit.Set("op","jailRelease"));Must(j.N("until")<=Now()&&j.A("changes").Count==3);
  State["attempts"]=new List<object>{O("name","A","kind","missing","time",Now()),O("name","B","kind","missing","time",Now()-180000000)};
  var rows=(D[])CommunityView(new[]{"joinHistory"},"Whitelist").Get("attempts");Must(rows.Length==1);
  run(O("op","dismissAttempt","id",rows[0].S("attemptId")));
  Must(((D[])CommunityView(new[]{"joinHistory"},"Whitelist").Get("attempts")).Length==0&&State.A("attempts").Count==2);
  Console.WriteLine("PASS jail/time/release, permission denial, attempts window and dismissal");
 }
}

'@
[IO.File]::WriteAllText("$tmp/Test.cs",$source)
$files=@((Get-ChildItem "$base/*.cs").FullName)+@("$tmp/Test.cs")
Add-Type -Path $files -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml
[BM]::Exercise($tmp,$base)
