using System;
using System.IO;
using System.Linq;
using System.Windows.Forms;
public static partial class BM{
 static string LauncherPath {get{return P(Path.GetDirectoryName(Path.GetDirectoryName(Path.GetDirectoryName(typeof(BM).Assembly.Location))),"Start VxAdmin.bat");}}
 static string Marker(){return Safe(P(UpdateRoot(),"batch-pending.json"));}
 static void StartHandoff(byte[] bytes,D rel){
  Must(Number(rel.S("tag"))>Number(Version)&&!File.Exists(Marker()),"Restart to finish the previous update.");
  VerifyShared(bytes,rel);
  var id=Id();var dir=Folder(JobPath(id));
  ExclusiveWrite(P(dir,"next.zip"),bytes);
  Save(Marker(),O("id",id,"old",Digest(SharedPath()),"digest",rel.S("digest"),"tag",rel.S("tag")));
 }
 static void RestoreBatch(D job){
  string dir=JobPath(job.S("id")),backup=Safe(P(dir,"previous.zip"));
  Must(Digest(SharedPath())==job.S("digest")&&Digest(backup)==job.S("old"),"Package changed. Check the backup before retrying.");
  File.Replace(backup,SharedPath(),Safe(P(dir,"failed.zip")));
  File.Delete(Marker());
 }
 [STAThread] public static int Main(){
  Application.EnableVisualStyles();
  try{
   if(!OpenStorage(new string[0]))return 0;
   using(var lease=new FileStream(Safe(P(Priv,"panel.lock")),FileMode.OpenOrCreate,FileAccess.Write,FileShare.None)){
    Directory.SetCurrentDirectory(Home);
    D job=null;
    if(File.Exists(Marker())){
     job=Read(Marker());var dir=JobPath(job.S("id"));
     var next=Safe(P(dir,"next.zip"));
     if(File.Exists(next)){
      Must(Digest(SharedPath())==job.S("old")&&Digest(next)==job.S("digest"),"Update files changed.");
      string v;DecodeShared(File.ReadAllBytes(next),job.S("tag"),out v);
      File.Replace(next,SharedPath(),Safe(P(dir,"previous.zip")));
     }
    }
    try{
     LoadShared();Extract();
     using(var window=new PreviewWindow()){
      if(job!=null){
       Must(job.S("tag")=="v"+Version&&Digest(SharedPath())==job.S("digest")&&issue==""&&WorkerErrors.Count==0&&NodeFiles().All(f=>Workers.ContainsKey(Read(f).S("id"))),"Panel startup failed");
       Extract(true);File.Delete(Marker());job=null;
      }
      Application.Run(window);
     }
    }catch(Exception e){
     if(job==null)throw;
     RestoreBatch(job);
     Console.WriteLine("Update failed. Restoring the previous package. "+e.Message);
     return 35;
    }finally{Shutdown();}
    return HandingOff?35:0;
   }
  }catch(Exception e){Console.WriteLine(e.Message);return 1;}
 }
}
