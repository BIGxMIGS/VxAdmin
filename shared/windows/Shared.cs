using System;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Windows.Forms;
public static partial class BM {
 static Dictionary<string,byte[]> shared;
 static string SharedPath(){return Safe(P(Priv,"VxAdmin.zip"));}
 static string PackageName(string tag){return "VxAdmin-"+tag+".zip";}
 static D SharedRelease(D r){
  string tag=r.S("tag_name"),name=PackageName(tag);
  Must(!r.B("draft")&&!r.B("prerelease")&&Regex.IsMatch(tag,@"\Av\d{1,6}\.\d{1,6}\.\d{1,6}\z"),"Expected a stable VxAdmin release.");
  var a=r.Rows("assets").SingleOrDefault(x=>x.S("name")==name);
  Must(a!=null,"The latest GitHub release has no shared VxAdmin package yet.");
  Must(a.S("browser_download_url")=="https://github.com/"+Repo+"/releases/download/"+tag+"/"+name&&a.N("size")>0&&a.N("size")<=80000000,"Check the VxAdmin package URL and size.");
  return Release(r,name).Set("size",a.N("size"));
 }
 static D SharedLatest(){return SharedRelease((D)Api(Repo,"releases/latest"));}
 static Dictionary<string,byte[]> DecodeShared(byte[] bytes,string tag,out string version){
  var names=new HashSet<string>("permissions.cfg VxAdmin.dll adapter.js manager/app.js manager/index.html manager/style.css manifest.json LICENSE.md".Split(' '));
  foreach(var f in "fxmanifest.lua client.lua server.lua config.lua ui/index.html ui/style.css ui/app.js".Split(' '))names.Add("resource/VxAdmin/"+f);
  var files=new Dictionary<string,byte[]>();
  using(var zip=new ZipArchive(new MemoryStream(bytes))){
   long total=0;
   foreach(var e in zip.Entries){
    Must(names.Remove(e.FullName)&&e.Length<=24000000&&(total+=e.Length)<=80000000,"Unexpected shared package entry.");
    using(var input=e.Open()){
     byte[] b=new byte[(int)e.Length];int pos=0;
     while(pos<b.Length){int n=input.Read(b,pos,b.Length-pos);Must(n>0);pos+=n;}
     Must(input.ReadByte()==-1);files.Add(e.FullName,b);
    }
   }
  }
  Must(names.Count==0,"Incomplete shared package.");
  var m=(D)Parse(U.GetString(files["manifest.json"]));version=m.S("version");
  Must(m.N("format")==1&&m.N("runtime")==1,"This release requires a newer Windows installer.");
  Must(Regex.IsMatch(version,@"\A\d{1,6}\.\d{1,6}\.\d{1,6}\z")&&(tag==""||tag=="v"+version),"Incorrect package version.");
  var hashes=m.Obj("files");Must(hashes.Count==files.Count-2);
  foreach(var f in files)if(f.Key!="manifest.json"&&f.Key!="LICENSE.md")Must(hashes.S(f.Key)==Hash(f.Value),"Damaged VxAdmin package.");
  Must(U.GetString(files["resource/VxAdmin/fxmanifest.lua"]).Contains("version '"+version+"'"),"Wrong game resource version.");
  return files;
 }
 static void VerifyShared(byte[] bytes,D rel){
  Must(bytes.Length==rel.N("size")&&Hash(bytes)==rel.S("digest")&&rel.S("name")==PackageName(rel.S("tag")),"Package verification failed.");
  string v;DecodeShared(bytes,rel.S("tag"),out v);
 }
 static void LoadShared(){
  string file=SharedPath();
  if(!File.Exists(file)){
   using(var progress=new Form()){
    progress.Text="Start VxAdmin";progress.StartPosition=FormStartPosition.CenterScreen;
    progress.FormBorderStyle=FormBorderStyle.FixedDialog;progress.ControlBox=false;
    progress.ClientSize=new System.Drawing.Size(420,92);
    progress.BackColor=System.Drawing.Color.FromArgb(13,20,30);
    progress.Controls.Add(new Label{Dock=DockStyle.Fill,TextAlign=System.Drawing.ContentAlignment.MiddleCenter,
     ForeColor=System.Drawing.Color.Turquoise,Text="Downloading and verifying VxAdmin from GitHub…"});
    progress.Controls.Add(new ProgressBar{Dock=DockStyle.Bottom,Height=6,Style=ProgressBarStyle.Marquee});
    Exception failure=null;
    progress.Shown+=delegate{
     Background(()=>{
      try{
       var rel=SharedLatest();
       byte[] raw=Archive(Repo,rel,80000000);VerifyShared(raw,rel);
       string tmp=Safe(file+"."+Id());ExclusiveWrite(tmp,raw);File.Move(tmp,file);
      }catch(Exception e){failure=e;}
      finally{progress.BeginInvoke(new Action(progress.Close));}
     });
    };
    progress.ShowDialog();
    if(failure!=null)throw new Notice("VxAdmin could not finish setup. "+failure.Message+" Check your connection and reopen Start VxAdmin.");
   }
  }
  string version;
  shared=DecodeShared(File.ReadAllBytes(file),"",out version);
  Version=version;
 }
 static Dictionary<string,byte[]> Bundle(string name){
  var d=new Dictionary<string,byte[]>();
  foreach(var f in shared){
   if(name=="web"&&f.Key.StartsWith("manager/"))d.Add(f.Key.Substring(7),f.Value);
   if(name=="assets"&&(f.Key.StartsWith("resource/")||f.Key=="permissions.cfg"))d.Add(f.Key,f.Value);
  }
  return d;
 }
}
