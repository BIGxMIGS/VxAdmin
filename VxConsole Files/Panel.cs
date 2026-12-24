using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Net.Security;
using System.Net.Http;
using System.Collections;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Diagnostics;
using System.Linq;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Web.Script.Serialization;
using System.Globalization;
using System.Security.AccessControl;
using System.Security.Principal;
using L=System.Collections.Generic.List<object>;
using Map=System.Collections.Generic.Dictionary<string,string>;
public static partial class BM {

 [StructLayout(LayoutKind.Sequential)]struct MemoryInfo{public uint size,load;public ulong total,free,page,unused,virt,virtFree,extended;}
 [DllImport("kernel32.dll")]static extern bool GlobalMemoryStatusEx(ref MemoryInfo m);
 static MemoryInfo Memory(){var m=new MemoryInfo{size=(uint)Marshal.SizeOf(typeof(MemoryInfo))};GlobalMemoryStatusEx(ref m);return m;}
 static D Capabilities=O("open","Open staff menu","logs","Read console","console","Run console commands","resources","Manage resources","restart","Restart game","announce","Announcements","moderate","Message, warn and kick","ban","Ban and unban","licenses","View player licenses","noclip","Noclip","reviveSelf","Revive self","revivePlayer","Revive others","teleport","Go to player","bring","Bring player","passenger","Join vehicle","heal","Heal self","repair","Repair vehicle","flip","Flip vehicle","back","Return to last position");
 static string License(string id){string license=Snap.Obj("licenses").S(id);return Regex.IsMatch(license,@"^license:[a-zA-Z0-9]{1,120}$")?license:"";}
 static string MemberId(string id){string license=License(id);return license==""?"":Hash(Key+"\0"+license);}
 static string[] Assigned(string id){
  string hash=MemberId(id);if(hash=="")return null;
  var m=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==hash);if(m==null)return null;
  var g=Staff.Rows("groups").FirstOrDefault(x=>x.S("id")==m.S("group"));
  return g==null?new string[0]:g.A("rights").Cast<string>().ToArray();
 }
 static string EditStaff(D a){
  string op=a.S("op"),group=a.S("group");
  var g=Staff.Rows("groups").FirstOrDefault(x=>x.S("id")==group);
  if(op=="groupSave"){
   var name=Valid(a.S("name"),36);
   Must(!Staff.Rows("groups").Any(x=>x!=g&&x.S("name").Equals(name,StringComparison.OrdinalIgnoreCase)),"Group name in use");
   var r=a.A("rights").Distinct().ToList();Must(a.Get("rights") is L&&r.All(x=>x is string&&Capabilities.ContainsKey((string)x)),"Invalid permissions");
   if(r.Contains("console")&&!r.Contains("logs"))r.Add("logs");
   if(g==null){Must(group==""&&Staff.A("groups").Count<60,"Check group or limit");g=O("id",Token());Staff.A("groups").Add(g);}
   g.Set("name",name).Set("rights",r);return "Saved group "+name;
  }
  if(op=="groupDelete"){
   Must(g!=null&&!Staff.Rows("members").Any(x=>x.S("group")==group),"Reassign members before deleting a group");
   Staff.A("groups").Remove(g);return "Deleted "+g.S("name");
  }
  if(op=="memberRemove"){
   var m=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==a.S("member"));Must(m!=null,"Assignment changed");
   Staff.A("members").Remove(m);return "Restored ACE access for "+m.S("name");
  }
  string id=a.S("ref"),hash=MemberId(id);var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==id);
  Must(g!=null&&Live()&&hash!=""&&p!=null,"Check the group and player license");
  Staff.A("members").RemoveAll(x=>((D)x).S("id")==hash);Staff.A("members").Add(O("id",hash,"group",group,"name",p.S("name")));
  return "Assigned "+p.S("name")+" to "+g.S("name");
 }
 static void Observe(D next){
  long t=Now();int players=next.A("players").Count;
  if(Ping==0)Event("bridge","Connected",players+" players · "+next.A("resources").Count+" resources");
  foreach(var key in new[]{"players","resources"}){
   bool player=key=="players";string field=player?"ref":"name";
   var prev=Snap.Rows(key).ToDictionary(x=>x.S(field));
   foreach(var p in next.Rows(key)){
    D old;prev.TryGetValue(p.S(field),out old);prev.Remove(p.S(field));
    if(player)p["since"]=old==null?t:old.N("since");
    if(Ping==0)continue;
    if(player&&old==null)Event("player",p.S("name")+" #"+p.Get("id"),"Joined");
    if(!player&&(old==null||old.S("state")!=p.S("state")))Event("resource",p.S("name"),(old==null?"Detected":old.S("state"))+" → "+p.S("state"));
   }
   foreach(var p in prev.Values)Event(player?"player":"resource",p.S("name"),player?"Left":"Removed");
  }
  Snap=next;Ping=t;Peak=Math.Max(Peak,players);
  if(Samples.Count==0||t-((D)Samples.Last()).N("time")>=30000){
   Samples.Add(O("time",t,"players",players,"running",Snap.Rows("resources").Count(r=>r.S("state")=="started"),"memory",Memory().load));
   if(Samples.Count>120)Samples.RemoveAt(0);
  }
 }
 static object Bridge(string route,D a){
  string[] rights;
  lock(Gate){
   Must(Running(),"Server offline");
   if(route=="/sync"){
    foreach(string k in new[]{"players","resources","bans","results"})if(a.Get(k) is D&&a.Obj(k).Count==0)a[k]=new L();
    Must(a.Get("players") is L&&a.Get("resources") is L&&a.Get("bans") is L);
    Observe(a);
    foreach(string r in a.A("results").OfType<string>())Log("Bridge • "+r);
    var jobs=Jobs.Cast<D>().Where(x=>x.N("until")>=Now()).ToList();Jobs.Clear();
    if(a.B("staffSync")){
     var roles=new D();
     foreach(var p in Snap.Rows("players")){var r=Assigned(p.S("ref"));if(r!=null)roles[p.S("ref")]=r.ToDictionary(k=>k,k=>true);}
     jobs.Insert(0,O("op","staffSync","roles",roles,"locale",Locale));
    }
    return jobs;
   }
   Must(route=="/staff"&&Live());var group=Assigned(a.S("actorRef"));Must(group==null||group.Contains("open"));
   rights="moderate ban announce resources restart licenses logs console".Split(' ').Where(r=>a.A("rights").Contains(r)&&(group==null||group.Contains(r))).Concat(new[]{"view"}).ToArray();
  }
  return O("data",ActionFor("ACE "+Valid(a.S("who"),100),rights,a.Obj("request"),true));
 }
 static D Status(string who,string[] rights,D a,bool game){
  lock(Gate){
   Func<string,bool> can=r=>rights.Contains(r);bool live=Live();string page=a.S("page");long cursor=a.S("instance")!=""&&a.S("instance")!=Instance?0:a.N("cursor");
   var players=new L();
   if(live)foreach(var p in Snap.Rows("players")){
    var row=O("id",p.Get("id"),"name",p.S("name"),"ref",p.S("ref"),"ping",p.Get("ping"),"since",p.N("since"));
    if(page=="Players"&&can("licenses")&&License(p.S("ref"))!="")row["license"]=License(p.S("ref"));
    players.Add(row);
   }
   var m=Maintenance();var mem=Memory();var links=new L();
   if(can("updates"))foreach(var link in State.Rows("links")){
    var item=new D();foreach(var k in "name repo tag latest extra error checked folder partial".Split(' '))item[k]=link.Get(k);
    item["backup"]=link.Obj("previous").S("id");links.Add(item);
   }
   var logs=Logs.Cast<D>().Where(x=>x.N("id")>cursor).ToList();int limit=game?40:400;
   string phase=Retry>0?"Recovering":Stopping?"Stopping":Manager!=""&&Identity==""?"Checking":!Running()?"Offline":live?"Online":"Waiting for bridge";
   var state=O("listing",ListingStatus(),"locale",Locale,"who",who,"rights",rights,"live",live,"phase",phase,"uptime",Running()?Math.Max(1,(Now()-Started)/1000):0,
    "host",game?null:O("total",mem.total,"free",mem.free,"cores",Environment.ProcessorCount),"players",players,
    "resources",live&&can("resources")?Snap.A("resources"):can("updates")?Inventory():new L(),"bans",live&&can("ban")?Snap.A("bans"):new L(),"max",live?Snap.Get("max"):0,
    "times",State.A("times"),"broadcasts",can("schedule")?State.A("broadcasts"):new L(),
    "audit",can("audit")&&(page==""||page=="Activity")?State.A("audit").Take(120).ToList():new L(),
    "staff",can("staff")&&!game?Parse(Json(O("groups",Staff.A("groups"),"members",Staff.A("members"),"capabilities",Capabilities,"web",C.Rows("accounts").Where(u=>u.S("role")!="owner").Select(u=>O("name",u.S("name"),"role",u.S("role"))).ToArray()))):null,
    "logs",can("logs")&&(page==""||page=="Console"||page=="Overview")?logs.Skip(Math.Max(0,logs.Count-limit)).ToArray():new D[0],
    "links",links,"versions",m.Get("summary"),"maintenance",can("updates")?m:null,"busy",Busy,"clock",Now(),
    "events",Events.Cast<D>().Where(x=>x.S("kind")!="resource"||can("resources")).Take(page!=""&&page!="Monitor"?4:game?30:150).ToArray(),
    "peak",Peak,"bridgeAge",Ping==0?null:(object)(Now()-Ping),"countdown",Due==0?null:(object)Due,
    "samples",page!=""&&page!="Monitor"?new D[0]:Samples.Cast<D>().Skip(game?Math.Max(0,Samples.Count-30):0).Select(x=>O("time",x.Get("time"),"players",x.Get("players"),"running",can("resources")?x.Get("running"):null,"memory",game?null:x.Get("memory"))).ToArray());
   if(!game)state["instance"]=Instance;return state;
  }
 }
 static object ActionFor(string who,string[] rights,D a,bool game){
  var op=Valid(a.S("op"),24);Action<string> need=r=>Must(rights.Contains(r));
  if(op=="state")return Status(who,rights,a,game);
  if(new[]{"webCreate","webRole","webRemove"}.Contains(op)){
   need("staff");Must(!game);return ManageWebLogin(who,a);
  }
  if(new[]{"groupSave","groupDelete","memberRemove","memberAssign"}.Contains(op)){
   need("staff");Must(!game);
   lock(Gate){string old=Json(Staff);try{string result=EditStaff(a);Audit(who,result);return result;}catch{Staff=(D)Parse(old);State["staff"]=Staff;throw;}}
  }
  if("versions paths selfUpdate serverUpdate serverChannel cfgRead cfgSave cfgOptions link unlink preview apply rollback check protect compare discover".Split(' ').Contains(op)){
   need("updates");Must(!game);return UpdateAction(who,a);
  }
  string detail="",response="Requested • "+op;
  if(op=="start"){
   need("power");
   if(game){Failures=0;Start();}
   else{StartFromPanel(who);if(ExitAfterReply)return "Reconnecting…";}
  }
  else if(op=="stop"||op=="restart"){need(op=="stop"?"power":"restart");Stop(op=="restart");}
  else if(op=="countdown"){
   need("restart");lock(Gate){
    Must(Live()&&!Busy&&!Stopping&&Due==0,"Server unavailable or restart pending");
    int minutes;Must(int.TryParse(Convert.ToString(a.Get("minutes")),out minutes)&&new[]{1,5,10,15,30,60}.Contains(minutes),"Invalid countdown");
    for(int i=1;i<=minutes+1;i++)Must(!State.A("times").Contains(Clock(Now()+60000*i)),"Daily restart already due");
    Job("announce",O("sound","restart","text","Server restarting in "+minutes+" min."),who);
    Due=Now()+minutes*60000;SecondsLeft=minutes*60;detail=minutes+" min";response="Restart countdown started";
   }
  }else if(op=="cancelCountdown"){need("restart");Must(Due>0,"No pending countdown");Due=0;Announce("The manual server restart has been cancelled.",false,true);}
  else if(op=="console"){
   need("console");var line=Valid(a.S("text"),150);var match=Regex.Match(line,@"^(start|ensure|stop|restart) ([\w.-]+)$");
   if(match.Success)return ActionFor(who,rights,O("op","resource","name",match.Groups[2].Value,"verb",match.Groups[1].Value),game);
   if(line=="refresh")return ActionFor(who,rights,O("op","refresh"),game);
   Must(Live(),"Game bridge unavailable");Must(new[]{"players","resources","status"}.Contains(line),"Use status, players, resources, refresh or start/stop/ensure/restart <resource>");
   if(line=="status")Log("VI:MP online • "+Snap.A("players").Count+" players • "+Snap.A("resources").Count+" resources");
   else foreach(var p in Snap.Rows(line))Log(line=="players"?"#"+p.Get("id")+" "+p.S("name"):p.S("name")+" • "+p.S("state"));
   detail=line;
  }else if(op=="schedule"){
   need("schedule");Func<string,string> time=t=>{Must(Regex.IsMatch(t,@"^([01]\d|2[0-3]):[0-5]\d$"),"Use HH:MM UTC");return t;};
   Must(a.Get("times") is L&&a.Get("broadcasts") is L&&a.A("times").Count<=24&&a.A("broadcasts").Count<=24,"Limit 24 entries per list");
   var times=a.A("times").Cast<string>().Select(time).Distinct().OrderBy(x=>x).ToList();
   var broadcasts=a.A("broadcasts").Cast<D>().Select(b=>(object)O("time",time(b.S("time")),"text",Valid(b.S("text")))).ToList();
   lock(Gate){State["times"]=times.Cast<object>().ToList();State["broadcasts"]=broadcasts;}detail=String.Join(", ",times);
  }else if(op=="announce"){need("announce");detail=Valid(a.S("text"));Job(op,O("text",detail),who);}
  else if(op=="resource"){
   need("resources");string name=Valid(a.S("name"),100),verb=a.S("verb");
   Must(new[]{"start","stop","ensure","restart"}.Contains(verb)&&Regex.IsMatch(name,@"^[\w-][\w.-]*$")&&!OwnResource(name)&&Snap.Rows("resources").Any(r=>r.S("name")==name),"Invalid or protected resource");
   Job(op,O("name",name,"verb",verb),who);detail=verb+" "+name;
  }else if(op=="refresh"){need("resources");Job(op,new D(),who);}
  else if(new[]{"kick","warn","message","ban"}.Contains(op)){
   need(op=="ban"?"ban":"moderate");var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==a.S("ref"));Must(p!=null,"Player left");
   string text=Valid(a.S("text"));int hours=0;
   if(a.Get("hours")!=null)Must(int.TryParse(Convert.ToString(a.Get("hours")),out hours)&&hours>=0&&hours<=87600,"Invalid duration");
   Job(op,O("ref",p.S("ref"),"text",text,"hours",hours),who);detail=p.S("name")+" #"+p.Get("id")+" • "+text;
  }else if(op=="unban"){need("ban");detail=Valid(a.S("ref"),80);Job(op,O("ref",detail),who);}
  else throw new Notice("Unknown operation");
  Audit(who,op+" "+detail);return response;
 }

}
