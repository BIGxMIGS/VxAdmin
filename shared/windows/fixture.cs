static int downloads;
 static byte[] TestDownload(){downloads++;return File.ReadAllBytes(Path.GetFullPath("../dist/VxAdmin-v0.4.2.zip"));}
 static D TestRelease(byte[] raw,string tag){
  var name=PackageName(tag);
  return SharedRelease(O("tag_name",tag,"assets",new List<object>{O("name",name,"browser_download_url","https://github.com/"+Repo+"/releases/download/"+tag+"/"+name,"size",raw.Length,"digest","sha256:"+Hash(raw))}));
 }
 static D MockMetadata(){
  var raw=File.ReadAllBytes("../dist/VxAdmin-v0.4.2.zip");
  return O("tag_name","v0.4.2","assets",new List<object>{O("name","VxAdmin-v0.4.2.zip","browser_download_url","https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.2/VxAdmin-v0.4.2.zip","size",raw.Length,"digest","sha256:"+Hash(raw))});
 }
 static void TestPackages(){
  LoadShared();Must(downloads==1&&Version=="0.4.2");LoadShared();Must(downloads==1);
  var raw=File.ReadAllBytes("../fixture.zip");var rel=TestRelease(raw,"v0.4.3");
  VerifyShared(raw,rel);
  bool blocked=false;try{VerifyShared(raw,TestRelease(raw,"v0.4.4"));}catch(Notice){blocked=true;}Must(blocked);
  raw[12]^=1;blocked=false;try{VerifyShared(raw,rel);}catch(Notice){blocked=true;}Must(blocked);
  Console.WriteLine("PASS shared download, offline restart, version check and digest rejection");
 }
