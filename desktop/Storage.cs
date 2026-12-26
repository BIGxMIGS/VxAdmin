using System;
using System.IO;
using System.Linq;
using System.Windows.Forms;
public static partial class BM{
 static bool SamePath(string a,string b){return String.Equals(a,b,StringComparison.OrdinalIgnoreCase);}
 static string InstallRoot(string file,string[] args){
  var dir=Path.GetDirectoryName(Safe(file));
  if(args.Length==2&&args[0]=="--apply"){
   Must(HexId(args[1],32));
   foreach(var part in new[]{args[1],"launcher-updates","private","VxAdmin Files"}){
    Must(SamePath(Path.GetFileName(dir),part),"Invalid update folder.");
    dir=Path.GetDirectoryName(dir);
   }
  }
  Must(dir!=null&&dir.Length>3&&!dir.StartsWith(@"\\")&&!File.Exists(P(dir,"Start VxAdmin.bat")),"Extract Start VxAdmin.exe into its own local VxAdmin folder. Use Upgrade VxAdmin to connect an old BAT installation.");
  return dir;
 }
 static void CopyPreview(string src,string dest,string skip){
  Safe(src);Folder(dest);
  foreach(var path in Directory.GetFileSystemEntries(src)){
   if(SamePath(path,skip))continue;
   Safe(path);
   var target=Safe(P(dest,Path.GetFileName(path)));
   if(Directory.Exists(path))CopyPreview(path,target,skip);
   else File.Copy(path,target,false);
  }
 }
 static void ImportPreview(string old,string dest){
  var from=Safe(P(old,"VxAdmin Files","private"));
  var games=Safe(P(old,"servers"));
  Must(!dest.StartsWith(old+"\\",StringComparison.OrdinalIgnoreCase)&&!old.StartsWith(dest+"\\",StringComparison.OrdinalIgnoreCase),"Choose a separate installation folder.");
  Must(!Directory.Exists(P(dest,"servers"))&&!Directory.Exists(P(dest,"VxAdmin Files","private")),"Import requires a fresh VxAdmin folder.");
  var lease=Safe(P(from,"panel.lock"));
  using(var guard=new FileStream(lease,FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){
   var source=Safe(P(from,"servers"));
   if(Directory.Exists(source))foreach(var dir in Directory.GetDirectories(source)){
    var file=Safe(P(dir,"node.json"));if(!File.Exists(file))continue;
    Exe=Safe(P(Read(file).S("root"),"vimp-server.exe"));CheckExistingStopped();
   }
   var stage=Folder(P(dest,".import-"+Id()));
   Prepare(stage);
   CopyPreview(from,Priv,lease);
   // Imported sessions belong to the old running installation.
   var session=Safe(P(Priv,"sessions.json"));
   if(File.Exists(session))Write(session,U.GetBytes("[]"));
   foreach(var file in NodeFiles()){
    var sessions=Safe(P(Path.GetDirectoryName(file),"private","sessions.json"));
    if(File.Exists(sessions))Write(sessions,U.GetBytes("[]"));
   }
   if(Directory.Exists(games))CopyPreview(games,ServerDirectory(),"");
   var settings=Read(Config);
   Must(settings.B("dockerOnly")&&settings.B("nativeServers"),"Expected a Windows preview installation.");
   settings.Set("originalRuleHome",P(old,"VxAdmin Files","Manager"));
   Save(Config,settings);
   RebaseGames(old,dest,ServerDirectory());
   var finalGames=P(dest,"servers");
   Directory.Move(ServerDirectory(),finalGames);
   try{
    var files=Folder(P(dest,"VxAdmin Files"));
    Directory.Move(Priv,P(files,"private"));
   }
   catch{Directory.Move(finalGames,P(stage,"servers"));throw;}
   Directory.Delete(Home,false);Directory.Delete(AppRoot(),false);Directory.Delete(stage,false);
  }
 }
 static void RebaseGames(string old,string dest,string localGames){
  var prefix=P(old,"servers")+"\\";
  foreach(var f in NodeFiles()){
   var n=Read(f);var id=n.S("id");Must(HexId(id,32)&&SamePath(f,RecordPath(id)));
   Func<string,string> map=value=>{
    if(!value.StartsWith(prefix,StringComparison.OrdinalIgnoreCase))return value;
    var rel=value.Substring(prefix.Length);
    var target=Safe(P(dest,"servers",rel));
    Must(target.StartsWith(P(dest,"servers")+"\\",StringComparison.OrdinalIgnoreCase),"Unexpected game path.");
    return target;
   };
   var prior=n.S("root");var data=n.S("data");
   if(map(prior)==prior&&map(data)==data)continue;
   Must(map(prior)!=prior&&map(data)!=data,"Check split game locations before importing.");
   var exe=Safe(P(localGames,prior.Substring(prefix.Length),"vimp-server.exe"));
   var cfg=Safe(P(localGames,data.Substring(prefix.Length),"server.cfg"));
   Must(File.Exists(exe)&&File.Exists(cfg),"Missing game files in "+localGames);
   var priv=Safe(P(FleetRoot(),id,"private","config.json"));var settings=Read(priv);
   var args=settings.A("args");
   for(int i=0;i<args.Count;i++)if(args[i] is string)args[i]=map((string)args[i]);
   foreach(var k in new[]{"root","cwd","target","exe"})if(settings.S(k)!="")settings[k]=map(settings.S(k));
   foreach(var k in new[]{"root","initial","data"})if(n.S(k)!="")n[k]=map(n.S(k));
   if(n.B("managedRules"))n.Set("previousProgram",P(prior,"vimp-server.exe")).Set("firewallNote","Game folder changed. Review Windows Firewall before accepting public players.");
   Save(priv,settings);Save(f,n);
  }
 }
 static bool OpenStorage(string[] args){
  var dest=InstallRoot(Application.ExecutablePath,args);
  var old=P(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"VxAdmin Desktop Preview");
  if(args.Length==0&&!SamePath(old,dest)&&!Directory.Exists(P(dest,"VxAdmin Files","private"))&&!Directory.Exists(P(dest,"servers"))&&File.Exists(P(old,"VxAdmin Files","private","config.json"))){
   var answer=MessageBox.Show("Copy your previous AppData setup here?\n\n"+dest+"\n\nYes copies settings and managed games. Stop the old launcher and games first. External games stay linked. Review firewall rules after copying.\n\nNo starts a fresh setup. Cancel exits.","VxAdmin",MessageBoxButtons.YesNoCancel,MessageBoxIcon.Question,MessageBoxDefaultButton.Button3);
   if(answer==DialogResult.Cancel)return false;
   if(answer==DialogResult.Yes)ImportPreview(old,dest);
  }
  Prepare(dest);
  if(args.Length==0&&!File.Exists(Config)){
   Must(NodeFiles().Length==0&&!File.Exists(P(Priv,"setup-done")),"Missing VxAdmin configuration. Restore the private folder from backup before starting.");
  }
  ServerDirectory();return true;
 }
}
