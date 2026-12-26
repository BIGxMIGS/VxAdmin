$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path $PSScriptRoot) 'VxAdmin\VxAdmin Files'
$work = (New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('VxConsole-test-' + [guid]::NewGuid()))).FullName
# The package updater verifies actual bytes against the prior official build.
$test = @'
using System;
using System.IO;
using System.Collections.Generic;
public static partial class BM {
 public static void TestBuildMetadata(string dir){
  Root=dir;Data=Folder(P(dir,"server"));Target=P(Data,"resources","VxAdmin");C=O("detectedVersion","0.3.8");
  Exe=P(dir,"vimp-server.exe");File.WriteAllText(Exe,"fixture");
  var meta=P(Folder(P(dir,"server-updates")),"installed.json");
  var prior=new Dictionary<string,byte[]>{{"vimp-server.exe",File.ReadAllBytes(Exe)}};
  var next=new Dictionary<string,byte[]>{{"vimp-server.exe",U.GetBytes("new")}};
  Must(InstalledVersion()=="0.3.8");
  string hash=DiskDigest(Exe);
  foreach(string h in new[]{hash,hash.ToUpperInvariant(),hash.Substring(0,20).ToUpperInvariant()+hash.Substring(20)}){
   Save(meta,O("version","0.3.9","hash",h));
   Must(InstalledVersion()=="0.3.9"&&GameDiff(next,prior,false)[0].Status=="update");
  }
  File.WriteAllText(Exe,"local edit");
  Save(meta,O("version","0.3.9","hash",DiskDigest(Exe)));
  Must(GameDiff(next,prior,false)[0].Status=="local");
  Must(Number("v0.3.10")>Number("v0.3.9"));
  Console.WriteLine("PASS metadata casing, package comparison, local edits and release ordering");
 }
}
'@
[IO.File]::WriteAllText("$work/Test.cs",$test)
$files=@((Get-ChildItem "$source/*.cs").FullName)+@("$work/Test.cs")
Add-Type -Path $files -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml
[BM]::TestBuildMetadata($work)
