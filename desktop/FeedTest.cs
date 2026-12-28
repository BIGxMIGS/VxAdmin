using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
public static partial class BM {
 public class FeedTest {
  public static void Main(){
   System.Net.ServicePointManager.SecurityProtocol=System.Net.SecurityProtocolType.Tls12;
   Root=Folder(Path.Combine(Path.GetTempPath(),"vx-feed-"+Id()));Data=Folder(P(Root,"server"));Manager="";
   Home=Folder(P(Root,"admin"));Priv=Folder(P(Home,"private"));
   C=O("detectedVersion","0.3.9");State=O("serverChannel","stable");
   Target=Folder(P(Data,"resources","VxAdmin"));Exe=P(Root,"vimp-server.exe");
   var old=GameArchive(GameAsset("0.3.9"));
   foreach(var f in old){var path=Safe(P(Root,f.Key));Folder(Path.GetDirectoryName(path));Write(path,f.Value);}
   var config=P(Data,"server.cfg");Write(config,U.GetBytes("# local"));
   Home=Folder(P(Root,"attached"));Priv=Folder(P(Home,"private"));
   var example=P(Root,"server.cfg.example");Write(example,U.GetBytes("set custom_only 1"));
   var attached=Options(false);
   Must(attached.B("verified")&&attached.A("options").Count>10&&File.ReadAllText(example)=="set custom_only 1");
   Must(CachedExample("v0.3.9")!="","existing install cache");
   Console.WriteLine("PASS existing installation with custom example");
   foreach(var channel in new[]{"stable","beta"}){
    State["serverChannel"]=channel;CheckVersions("server");
    Must(ServerRelease.S("tag")!="",ServerNote);
    Console.WriteLine(channel+" "+ServerNote);
   }
   var tag=ServerRelease.S("tag");var target=GameArchive(ServerRelease);
   var diff=GameDiff(target,old,false);Must(diff.Any(x=>x.Name=="vimp-server.exe"&&x.Status=="update"));
   var unknown=GameDiff(target,null,false);
   Must(unknown.All(x=>new[]{"same","protected","local","removed"}.Contains(x.Status)));
   var custom=diff.First(x=>x.Status!="protected"&&x.Name!="vimp-server.exe"&&x.Name.StartsWith("server/")&&x.Before!="");
   Write(custom.Path,U.GetBytes("custom"));
   Must(GameDiff(target,old,false).Any(x=>x.Name==custom.Name&&x.Status=="local"));
   Write(custom.Path,old[custom.Name]);
   var meta=P(Root,"server-updates","installed.json");
   CommitGame(diff,meta,"",tag.Substring(1));
   Must(InstalledVersion()==tag.Substring(1)&&File.ReadAllText(config)=="# local");
   Must(GameDiff(GameArchive(GameAsset(InstalledVersion())),target,true).All(x=>x.Status=="same"||x.Status=="protected"));
   Must(Options(false).S("version")==InstalledVersion()&&Options(false).B("verified"));
   var history=RecentGuide(false);
   Must(history.S("tag")==tag&&Number(history.S("from"))<=Number("v0.3.8"),"expected verified history through v0.3.8");
   Must(File.ReadAllText(example)=="set custom_only 1");
   Console.WriteLine("PASS history "+history.S("from")+" to "+tag+" additions "+history.Obj("added").Count);
   Guide=null;Recent=null;GameAssets.Clear();
   Must(RecentGuide(true).S("from")==history.S("from"),"history after restart");
   Home=Folder(P(Root,"fixtures"));Priv=Folder(P(Home,"private"));Folder(ExampleDir());
   var fixture="set old_option 1\n";
   for(int i=0;i<=4;i++){
    var t="v9.0."+i;fixture+="# Description\nset feature_"+i+" 1\n";
    Save(ExampleFile(t),O("tag",t,"example",fixture,"hash",Hash(fixture)));
   }
   Root=Folder(P(Home,"game"));C["detectedVersion"]="9.0.4";
   var range=RecentGuide(false);
   Must(range.S("from")=="v9.0.1"&&range.Obj("added").Count==3&&range.Obj("added").S("set feature_2 1")=="v9.0.2","three prior versions");
   Must(Options(false).Rows("options").Last().S("tip")=="Description","description");
   Console.WriteLine("PASS offline shared cache and three previous versions");
   C["detectedVersion"]="999.0.0";
   CheckVersions("server");Must(ServerRelease.S("tag")=="",ServerNote);
   bool rejected=false;try{GameDownload(ServerRelease.Set("tag",tag).Set("name","VI-MP-server-"+tag+"-win64.zip").Set("digest","wrong"));}catch(Notice e){rejected=e.Message.Contains("checksum");}
   Must(rejected);Console.WriteLine("PASS update, config, local edits, missing baseline, repair verification, checksum");
  }
 }
}
