using System;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Security.Cryptography;
using L=System.Collections.Generic.List<object>;
public static partial class BM{
 static string Upgrade(string old,Func<string,bool> confirmExternal=null){
  Must(!File.Exists(Config)&&NodeFiles().Length==0,"Upgrade requires a fresh Desktop profile.");
  Must(Regex.IsMatch(old,@"^[a-zA-Z]:\\")&&!old.StartsWith(AppRoot(),StringComparison.OrdinalIgnoreCase),"Choose a separate local folder.");
  var src=Safe(P(old,"VxAdmin Files","private"));
  Must(File.Exists(Safe(P(old,"Start VxAdmin.bat")))&&File.Exists(Safe(P(src,"config.json"))),"Choose the old folder containing the BAT and VxAdmin Files.");
  var stock=(D)Parse(U.GetString(Embedded("stock")));
  var archive=Safe(P(src,"desktop-rollback-"+Id()));
  var staged=Folder(P(Priv,"import-"+Id()));
  var nodes=new List<D>();var ports=new HashSet<int>{PanelPort,OwnerPort};
  var instructions=Safe(P(old,"START VXADMIN DESKTOP.txt"));
  var launcher=Safe(P(old,"Start VxAdmin.exe"));
  bool wrote=false;
  var changed=new List<string>();var moved=new List<string>();
  using(var guard=new FileStream(Safe(P(src,"panel.lock")),FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
   var original=Read(Safe(P(src,"config.json")));
   if(original.B("dockerOnly")){
    var path=Safe(P(src,"servers"));
    foreach(string folder in Directory.GetDirectories(path)){
     if(!HexId(Path.GetFileName(folder),32))continue;
     var file=Safe(P(folder,"node.json"));if(!File.Exists(file))continue;
     var n=Read(file);Must(n.B("native")&&n.S("platform")=="Windows"&&n.S("id")==Path.GetFileName(folder)&&!n.ContainsKey("console"),"Only native Windows VxAdmin servers are supported.");
     nodes.Add(n);
    }
   }else{
    var data=Safe(original.S("cwd"));
    Must(original.S("manager")==""&&original.S("target").Equals(P(data,"resources","VxAdmin"),StringComparison.OrdinalIgnoreCase),"Unsupported standalone layout.");
    var ep=Regex.Match(File.ReadAllText(Safe(P(data,"server.cfg"))),@"(?im)^\s*endpoint_add_udp\s+[""']?[\d.]+:(\d+)");
    Must(ep.Success,"Expected an IPv4 UDP endpoint in server.cfg.");
    nodes.Add(O("native",true,"platform","Windows","id",Id(),"name",Path.GetFileName(original.S("root")),"root",original.S("root"),"data",data,"port",int.Parse(ep.Groups[1].Value),"bridgePort",original.N("bridgePort"),"version",original.S("detectedVersion")));
   }
   Must(nodes.Count>0&&nodes.Count<=12,"No supported game records found.");
   var prefix=old.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;
   var external=nodes.SelectMany(n=>new[]{Safe(n.S("root")),Safe(n.S("data"))}).Distinct(StringComparer.OrdinalIgnoreCase).Where(x=>!x.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)).ToArray();
   if(external.Length>0)Must(confirmExternal!=null&&confirmExternal(String.Join("\r\n",external)),"External folders were not changed.");
   var roots=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
   foreach(var n in nodes){
    var id=n.S("id");string data=Safe(n.S("data")),root=Safe(n.S("root"));
    Must(Regex.IsMatch(root,@"^[A-Za-z]:\\")&&Regex.IsMatch(data,@"^[A-Za-z]:\\")&&roots.Add(data)&&Directory.Exists(data)&&ResourceEnabled(data),"Check server folders and ensure VxAdmin is enabled in server.cfg.");
    Exe=Safe(P(root,"vimp-server.exe"));Must(File.Exists(Exe),"Missing VI:MP game files.");CheckExistingStopped();
    if(n.S("gameHash")=="")n["gameHash"]=Hash(File.ReadAllBytes(Exe));
    foreach(string k in new[]{"port","bridgePort"}){
     long port=n.N(k);Must(port>=1024&&port<=65535&&ports.Add((int)port)&&FreePort((int)port),"Stop all games first and check port "+port+".");
    }
    var priv=original.B("dockerOnly")?Safe(P(src,"servers",id,"private")):src;
    var settings=Read(Safe(P(priv,"config.json")));
    var dest=Folder(P(staged,id,"private"));string resource=Safe(P(data,"resources","VxAdmin"));
    var pair=Read(Safe(P(resource,"bridge.json")));
    Must(settings.S("key").Length>=32&&Equal(pair.S("key"),settings.S("key"))&&pair.N("port")==n.N("bridgePort"),"Game pairing mismatch. Check the original installation.");
    foreach(string f in ResourceFiles){
     var file=Safe(P(resource,f));Must(File.Exists(file),"Missing "+file);
     if(f!="config.lua")Must(stock.A("VxAdmin Files/resource/VxAdmin/"+f).Contains(Hash(File.ReadAllBytes(file))),"Custom or unsupported VxAdmin file. Kept "+file);
    }
    foreach(var f in new[]{"state.json","community.json","support.json"}){
     string file=Safe(P(priv,f));if(!File.Exists(file))continue;
     var value=Read(file);
     if(f=="state.json")value["serverAuto"]=false;
     Save(P(dest,f),value);
    }
    if(!settings.Rows("accounts").Any(a=>a.S("name")=="Fleet owner"))settings.A("accounts").Add(Account("Fleet owner",Token(),"owner"));
    var name="owner";
    if(settings.Rows("accounts").Any(a=>a.S("name").Equals(name,StringComparison.OrdinalIgnoreCase)))name="owner-"+Id().Substring(0,8);
    var pass=Token().Substring(0,28);
    settings.A("accounts").Add(Account(name,pass,"owner"));
    Write(P(dest,"desktop-owner.bin"),ProtectedData.Protect(U.GetBytes(pass),null,DataProtectionScope.CurrentUser));
    Save(P(dest,"config.json"),settings);
    Save(P(staged,id,"node.json"),n.Set("desktopUser",name).Set("attached",true));
   }
   Folder(archive);
   var info="Close Desktop before restoring. Do not run both launchers.\r\nRestore launcher files from launcher to the previous root. Restore each game folder below to its original VxAdmin resource. Keep the original private folder.\r\n";
   foreach(var n in nodes){
    var id=n.S("id");var resource=Safe(P(n.S("data"),"resources","VxAdmin"));
    info+=id+"  ->  "+resource+"\r\n";
    foreach(var f in ResourceFiles.Concat(new[]{"bridge.json"})){
     string backup=P(archive,id,f);Folder(Path.GetDirectoryName(backup));File.Copy(Safe(P(resource,f)),backup);
    }
    File.Copy(Safe(P(n.S("data"),"server.cfg")),P(archive,id+".cfg"));
   }
   Write(P(archive,"RESTORE.txt"),U.GetBytes(info));
   var profile=NewProfile().Set("multiple",nodes.Count>1).Set("rollback",archive);
   Uri previous;
   if(Uri.TryCreate(original.S("origin"),UriKind.Absolute,out previous)&&previous.Port>0)
    profile.Set("previousPanelPort",previous.Port);
   Network(profile,0,"",false);
   try{
    foreach(var n in nodes){
     var id=n.S("id");var resource=Safe(P(n.S("data"),"resources","VxAdmin"));
     Exe=Safe(P(n.S("root"),"vimp-server.exe"));CheckExistingStopped();
     foreach(string f in ResourceFiles.Concat(new[]{"bridge.json"}))Must(File.ReadAllBytes(Safe(P(resource,f))).SequenceEqual(File.ReadAllBytes(P(archive,id,f))),"Resource changed during import.");
     Directory.Move(P(staged,id),Safe(P(FleetRoot(),id)));changed.Add(id);
     foreach(var f in ResourceFiles.Where(x=>x!="config.lua"))Write(P(resource,f),File.ReadAllBytes(P(AppRoot(),"resource","VxAdmin",f)));
    }
    Save(Config,profile);Begin();
    foreach(var n in nodes){
     var id=n.S("id");
     Must(Workers.ContainsKey(id)&&Secret(id).Length>=24&&!CallNode(id,O("action","summary")).B("running"),"The game bridge failed its check. Check original ports.");
    }
    var keepCustom=Directory.GetFiles(old,"*.bat").Any(f=>Path.GetFileName(f)!="Start VxAdmin.bat"&&Path.GetFileName(f).IndexOf("VxAdmin",StringComparison.OrdinalIgnoreCase)>=0);
    var candidates=stock.Keys.Where(k=>k=="Start VxAdmin.bat"||k=="README.md"||k.StartsWith("VxAdmin Files/")).ToList();
    if(candidates.Any(k=>File.Exists(Safe(P(old,k)))&&!stock.A(k).Contains(Hash(File.ReadAllBytes(Safe(P(old,k)))))))keepCustom=true;
    if(!keepCustom){
     foreach(string k in candidates){
      var from=Safe(P(old,k));if(!File.Exists(from))continue;
      Must(stock.A(k).Contains(Hash(File.ReadAllBytes(from))),"Launcher changed during cleanup.");
      var to=Safe(P(archive,"launcher",k));Folder(Path.GetDirectoryName(to));File.Move(from,to);moved.Add(k);
     }
    }else FleetResult="Custom launcher detected. Old files kept. Use only the EXE for these servers.";
    Must(!File.Exists(launcher),"A different Start VxAdmin.exe already exists here. Move it aside before upgrading.");
    if(!File.Exists(instructions)){
     using(var f=new FileStream(instructions,FileMode.CreateNew,FileAccess.Write)){
      wrote=true;
      var bytes=U.GetBytes("VxAdmin   /   Desktop\r\n\r\n1. Use the Start VxAdmin shortcut or open "+System.Windows.Forms.Application.ExecutablePath+" with the same Windows account.\r\n2. Copy the owner password and open the local panel. Keep the app open or minimized.\r\n3. Sign in locally, click Start in VxAdmin.\r\n4. Set up staff accounts under Staff. Remote staff access is off until you choose Add staff access.\r\n\r\nUse this EXE every time. Never run the old BAT alongside it.\r\nRollback instructions are in "+P(archive,"RESTORE.txt")+"\r\n");
      f.Write(bytes,0,bytes.Length);
     }
    }
    return archive;
   }catch{
    Shutdown();
    if(wrote)File.Move(instructions,P(archive,"desktop-note.txt"));
    foreach(var k in moved)File.Move(P(archive,"launcher",k),Safe(P(old,k)));
    if(File.Exists(Config))File.Move(Config,P(staged,"failed.json"));
    foreach(string id in changed){
     var resource=Safe(P(nodes.Single(n=>n.S("id")==id).S("data"),"resources","VxAdmin"));
     foreach(var f in ResourceFiles.Concat(new[]{"bridge.json"}))Write(P(resource,f),File.ReadAllBytes(P(archive,id,f)));
     Directory.Move(Safe(P(FleetRoot(),id)),P(staged,id));
    }
    throw;
   }
  }
 }
}
