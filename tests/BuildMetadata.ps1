$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path $PSScriptRoot) 'VxAdmin\VxAdmin Files'
$work = (New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('VxConsole-test-' + [guid]::NewGuid()))).FullName
# Use the real update flow, with network and process operations replaced by test doubles.
$hostFile = [IO.File]::ReadAllText((Join-Path $source 'Host.cs'))
$hostFile = $hostFile.Replace('static bool Running(){','static bool Running(){if(TestActive)return true;')
$hostFile = $hostFile.Replace('static void Stop(bool again,bool update=false){','static void Stop(bool again,bool update=false){if(TestActive)throw new Exception("Unexpected shutdown");')
$maintenance = [IO.File]::ReadAllText((Join-Path $source 'Maintenance.cs'))
$maintenance = $maintenance.Replace('static byte[] Archive(string repo,D rel,int max){','static byte[] Archive(string repo,D rel,int max){if(TestActive)throw new Exception("Unexpected download");')
if (!$hostFile.Contains('Unexpected shutdown') -or !$hostFile.Contains('if(TestActive)return true') -or !$maintenance.Contains('Unexpected download')) { throw 'Review test doubles after updater changes.' }
[IO.File]::WriteAllText("$work/Host.cs",$hostFile)
[IO.File]::WriteAllText("$work/Maintenance.cs",$maintenance)
$test = @'
using System;
using System.IO;
public static partial class BM {
 static bool TestActive=true;
 public static void TestBuildMetadata(string dir) {
  Root=dir;Manager="";C=new D();State=new D();
  Data=Folder(P(dir,"server"));Target=Folder(P(Data,"resources","VxAdmin"));
  Exe=P(dir,"vimp-server.exe");File.WriteAllText(Exe,"fixture");
  File.WriteAllText(P(Data,"server.cfg"),"# fixture");
  var meta=P(Folder(P(dir,"server-updates")),"installed.json");
  string hash=Hash(File.ReadAllBytes(Exe));
  CheckBuildMetadata(meta,hash);
  foreach(string h in new[]{hash,hash.ToUpperInvariant(),hash.Substring(0,20).ToUpperInvariant()+hash.Substring(20)}){
   Save(meta,O("version","0.3.8","hash",h));
   CheckBuildMetadata(meta,hash);
  }
  ServerRelease=O("tag","v0.3.9");
  foreach(string h in new[]{new string('0',64),new string('Z',64),hash.Substring(1),hash+" ",null}){
   Save(meta,O("version","0.3.8","hash",h));
   try{UpdateServer(O("cycle",true,"tag","v0.3.9"));throw new Exception("Invalid metadata accepted");}
   catch(Notice e){if(!e.Message.Contains("installed.json"))throw;}
  }
  Console.WriteLine("PASS hash casing, missing metadata and rejection before download or shutdown");
 }
}
'@
[IO.File]::WriteAllText("$work/Test.cs",$test)
$files = @((Get-ChildItem -LiteralPath $source -Filter '*.cs' | Where-Object Name -NotIn 'Host.cs','Maintenance.cs').FullName) + @((Get-ChildItem -LiteralPath $work -Filter '*.cs').FullName)
Add-Type -Path $files -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml
[BM]::TestBuildMetadata($work)
