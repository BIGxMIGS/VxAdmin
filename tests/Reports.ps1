$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path $PSScriptRoot) 'VxAdmin\VxAdmin Files'
$work = (New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('VxConsole-reports-' + [guid]::NewGuid()))).FullName
$test = @'
using System;
using System.Linq;
public static partial class BM {
 static void ExpectDenied(Action f){
  try{f();}catch(Notice){return;}
  throw new Exception("Expected rejection");
 }
 public static void TestReports(string dir){
  Priv=dir; Manager=""; C=new D();
  var create=O("action","create","category","Other","title","Lost bike","text","Help");
  var reply=O("action","reply","ticket",1,"text","Found it");
  TicketChange(create,"P","A",false,false);
  ExpectDenied(()=>TicketChange(create,"P","A",false,false));
  ExpectDenied(()=>TicketChange(reply,"Q","B",false,false));
  TicketChange(O("action","claim","ticket",1),"S","Mod",true,false);
  ExpectDenied(()=>TicketChange(reply,"T","Other",true,false));
  DeskLimits.Clear();
  TicketChange(O("action","note","ticket",1,"text","private"),"S","Mod",true,false);
  DeskLimits.Clear();
  TicketChange(reply,"S","Mod",true,false);
  Must(Alerts("S",true,1).N("read")==1);
  Must(Alerts("T",true,0).N("read")==0);
  Must(Alerts("Q",false,0).N("read")==0);
  Desk=null;
  Must(!Json(Inbox(reply,"P",false)).Contains("private"));
  Must(Json(Inbox(reply,"P",false)).Contains("Found it"));
  Must(Json(Inbox(reply,"S",true)).Contains("private"));
  Must(Inbox(reply,"Q",false).A("rows").Count==0);
  Must(Alerts("S",true,0).N("read")==1);
  var thread=((D)Parse(Json(Inbox(reply,"P",false)))).Obj("selected").Rows("thread").ToArray();
  Must(thread.First().B("own")&&!thread.Last().B("own")&&!thread.Last().ContainsKey("author"));
  var ticket=Support().Rows("tickets").First();
  ticket["participants"]=new System.Collections.Generic.List<object>{O("scope","player","member","Q","name","Witness","token","one"),O("scope","staff","member","T","name","Helper","token","two")};
  Must(!Json(Inbox(reply,"Q",false)).Contains("private")&&Inbox(reply,"Q",false).A("rows").Count==1);
  Must(Inbox(reply,"T",false).A("rows").Count==0);
  DeskLimits.Clear();
  TicketChange(reply,"T","Helper",true,false);
  Must(((D)Parse(Json(Alerts("Q",false,0)))).A("items").Count==1);
  var remove=O("action","remove","ticket",1,"token","one");
  ExpectDenied(()=>TicketChange(remove,"T","Helper",true,false));
  TicketChange(remove,"S","Mod",true,false);
  Must(((D)Parse(Json(Alerts("Q",false,0)))).A("items").Count==0);
  ExpectDenied(()=>TicketChange(reply,"Q","Witness",false,false));
  for(int i=0;i<2;i++){DeskLimits.Clear();TicketChange(create,"P","A",false,false);}
  DeskLimits.Clear();
  ExpectDenied(()=>TicketChange(create,"P","A",false,false));
  ExpectDenied(()=>ActionFor("Viewer",new string[0],O("op","desk","action","chat","text","hello"),false));
  for(int i=0;i<62;i++){DeskLimits.Clear();TicketChange(O("action","chat","text","Message "+i),"S","Mod",true,false);}
  Desk=null;
  var log=Support().A("chat");var view=new D();
  Must(log.Count==62);
  ChatPage(view,log,"S",0);
  Must(view.A("chat").Count==60&&view.B("chatOlder")&&!view.B("chatNewer")&&view.Rows("chat").First().S("text")=="Message 2");
  ChatPage(view,log,"T",1);
  Must(!view.B("chatOlder")&&view.B("chatNewer")&&!view.Rows("chat").First().B("own")&&view.Rows("chat").First().S("text")=="Message 0");
  Must(!Json(view).Contains("author")&&!Json(view).Contains("removeKey"));
  StateFile=System.IO.Path.Combine(dir,"audit.json");State=O("audit",new System.Collections.Generic.List<object>());
  ChatPage(view,log,"S",1,true);
  var key=view.Rows("chat").First().S("removeKey");
  Must(key.Length==64);
  var removeMessage=O("op","removeMessage","ticket",0,"seq",1,"key",key);
  ExpectDenied(()=>ActionFor("Other",new[]{"staffChat","reports"},removeMessage,true));
  ActionFor("Owner",new[]{"owner"},removeMessage,true);
  ExpectDenied(()=>ActionFor("Owner",new[]{"owner"},removeMessage,false));
  Desk=null;
  var removed=Support().Rows("chat").First();
  Must(removed.B("removed")&&removed.S("text")==""&&State.Rows("audit").Count()==1);
  var report=Support().Rows("tickets").First();
  var claim=report.Rows("thread").First(x=>x.S("kind")=="event");
  var delete=O("op","removeMessage","ticket",1,"key",MessageKey(claim));
  ExpectDenied(()=>ActionFor("Owner",new[]{"owner"},delete,false));
  var note=report.Rows("thread").First(x=>x.S("kind")=="note");
  delete["key"]=MessageKey(note);
  ActionFor("Owner",new[]{"owner"},delete,false);
  Must(!((D)Parse(Json(Inbox(reply,"P",false)))).Obj("selected").Rows("thread").Any(x=>x.B("removed"))&&State.Rows("audit").Count()==2);
 }
}
'@
[IO.File]::WriteAllText((Join-Path $work 'Reports.cs'),$test)
$files=@((Get-ChildItem "$source/*.cs").FullName)+@((Join-Path $work 'Reports.cs'))
Add-Type -Path $files -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml
[BM]::TestReports($work)
Write-Output 'PASS persistence, ticket ownership, caps, role checks, note privacy and staff notification isolation'
