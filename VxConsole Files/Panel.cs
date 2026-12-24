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
 static D Capabilities=O("players","View players","monitor","View server history","resourceView","View resources","staff","Manage staff and web logins","power","Start and stop game","schedule","Edit schedules","audit","Read staff activity","updates","Manage updates and server folders","cfg","Edit server.cfg","open","Open staff menu","logs","Read console","console","Run console commands","resources","Manage resources","restart","Restart game","announce","Announcements","moderate","Message, warn and kick","ban","Ban and unban","licenses","View player licenses","noclip","Noclip","reviveSelf","Revive self","revivePlayer","Revive others","teleport","Go to player","bring","Bring player","passenger","Join vehicle","heal","Heal self","repair","Repair vehicle","flip","Flip vehicle","back","Return to last position");
 static string License(string id){string license=Snap.Obj("licenses").S(id);return Regex.IsMatch(license,@"^license:[a-zA-Z0-9]{1,120}$")?license:"";}
 static string MemberId(string id){string license=License(id);return license==""?"":Hash(Key+"\0"+license);}
 static string[] Assigned(string id){
  string hash=MemberId(id);if(hash=="")return null;
  var m=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==hash);if(m==null)return null;
  var g=Staff.Rows("groups").FirstOrDefault(x=>x.S("id")==m.S("group"));
  return g!=null&&m.B("f11")?Rights(g).Concat(new[]{"open"}).Distinct().ToArray():Rights(g);
 }
 static D Group(string id){return Staff.Rows("groups").FirstOrDefault(g=>g.S("id")==id);}
 static D Linked(string id){return id==""?null:C.Rows("accounts").FirstOrDefault(u=>u.S("member")==id);}
 static string[] Rights(D g){
  if(g==null)return new string[0];
  var r=g.S("id")=="owner"?Capabilities.Keys.ToList():g.A("rights").OfType<string>().Where(Capabilities.ContainsKey).ToList();
  if(r.Contains("resources")||r.Contains("updates"))r.Add("resourceView");
  if(r.Contains("console"))r.Add("logs");
  if(r.Any(x=>new[]{"moderate","ban","licenses","teleport","passenger","bring","revivePlayer","staff"}.Contains(x)))r.Add("players");
  if(g.S("id")=="owner")r.Add("owner");
  r.Add("view");return r.Distinct().ToArray();
 }
 static string[] WebRights(D user){return Rights(Group(user.S("role")));}
 static void InitRoles(){
  // A single atomic config write keeps accounts, membership and permissions together.
  if(C.ContainsKey("staff")){
   Staff=C.Obj("staff");Must(Group("owner")!=null,"Staff configuration incomplete");
  }else{
   Staff=State.Obj("staff");
   foreach(string k in new[]{"members","groups"})if(!Staff.ContainsKey(k))Staff[k]=new L();
   foreach(var g in Staff.Rows("groups"))foreach(string k in new[]{"players","monitor"})if(!g.A("rights").Contains(k))g.A("rights").Add(k);
   string mod="open players monitor moderate announce teleport back";
   string admin=mod+" ban licenses resourceView logs noclip reviveSelf revivePlayer heal bring passenger repair flip";
   string head=admin+" resources restart schedule audit console";
   AddRole("owner","Owner",String.Join(" ",Capabilities.Keys));
   AddRole("headAdmin","Head Admin",head);
   AddRole("admin","Admin",admin);
   AddRole("moderator","Moderator",mod);
   foreach(var id in new[]{"operator","viewer","moderator"}){
    var users=C.Rows("accounts").Where(x=>x.S("role")==id).ToList();
    if(users.Count==0)continue;
    string legacy="legacy_"+id;
    AddRole(legacy,"Legacy "+id,"players monitor "+(id=="viewer"?"":id=="moderator"?"moderate announce":"moderate ban announce resources restart power schedule logs audit"));
    foreach(var u in users)u["role"]=legacy;
   }
   C["staff"]=Staff;Backup(Config);Save(Config,C);
  }
  State.Remove("staff");
 }
 static void AddRole(string id,string name,string rights){
  var existing=Staff.Rows("groups").FirstOrDefault(x=>String.Equals(x.S("name"),name,StringComparison.OrdinalIgnoreCase));
  if(existing!=null)existing["name"]=name+" (custom "+existing.S("id").Substring(0,6)+")";
  Staff.A("groups").Add(O("id",id,"name",name,"rights",rights.Split(new[]{' '},StringSplitOptions.RemoveEmptyEntries).Cast<object>().ToList()));
 }
 static bool Grantable(D g,string[] rights){
  return g!=null&&(rights.Contains("owner")||(!Rights(g).Contains("staff")&&Rights(g).Where(x=>x!="open").All(rights.Contains)));
 }
 static D StaffView(string[] rights,string account,string actor){
  var groups=Staff.Rows("groups").Select(g=>O("id",g.S("id"),"name",g.S("name"),"rights",g.A("rights"),
   "assign",Grantable(g,rights),"edit",g.S("id")!="owner"&&Grantable(g,rights))).ToArray();
  var users=C.Rows("accounts").Select(u=>O("name",u.S("name"),"role",u.S("role"),"member",u.S("member"),
   "self",u.S("name")==account,"manage",Grantable(Group(u.S("role")),rights))).ToArray();
  return O("groups",groups,"members",Staff.A("members"),"web",users,"actor",actor,
   "capabilities",Capabilities.Where(k=>k.Key!="open"&&(rights.Contains("owner")||k.Key!="staff"&&rights.Contains(k.Key))).ToDictionary(k=>k.Key,k=>k.Value));
 }
 static string AutoName(string player){
  string name=Regex.Replace(player.Trim(),@"[^\p{L}\p{M}\p{N}_. -]+","_");
  if(name.Length==0)name="staff";
  name=Cut(name,48).Trim();
  var used=new HashSet<string>(C.Rows("accounts").Select(x=>x.S("name")),StringComparer.OrdinalIgnoreCase);
  if(!used.Contains(name))return name;
  for(int i=2;;i++){string candidate=Cut(name,44)+"_"+i;if(!used.Contains(candidate))return candidate;}
 }
 static object StaffChange(string who,string[] rights,D a,string actorRef){
  lock(Gate){
   Must(!Busy&&!Pending,"Wait for maintenance to finish");
   string actor=actorRef==""?"":MemberId(actorRef);
   if(actorRef!=""){
    rights=Assigned(actorRef);Must(actor!=""&&rights!=null&&rights.Contains("staff")&&rights.Contains("open"));
   }
   string account=actorRef==""?who:Linked(actor)==null?"":Linked(actor).S("name");
   var original=C;
   C=(D)Parse(Json(C));Staff=C.Obj("staff");
   object result;
   try{
    result=EditRoster(a,rights,account,actor);
    Must(C.Rows("accounts").Any(u=>u.S("role")=="owner"),"Keep at least one owner");
    foreach(var u in C.Rows("accounts")){
     var prev=original.Rows("accounts").FirstOrDefault(x=>x.S("name")==u.S("name"));
     if(prev!=null&&(prev.S("role")!=u.S("role")||a.S("op")=="groupSave"&&a.S("group")==u.S("role")))u["revision"]=Token();
    }
    Save(Config,C);
   }catch{C=original;Staff=C.Obj("staff");throw;}
   Sessions.RemoveAll(s=>!Active(s));
   Audit(who,a.S("op")+" "+(result is D?((D)result).S("name"):result.ToString()));
   return result;
  }
 }
 static object EditRoster(D a,string[] rights,string account,string actor){
  string op=a.S("op"),group=a.S("group"),name=a.S("name"),id=a.S("ref");
  var g=Group(group);
  if(op=="groupSave"){
   Must(group==""||group!="owner"&&Grantable(g,rights));
   var r=a.A("rights").Distinct().ToList();
   Must((a.Get("rights") is L||a.Get("rights") is D&&a.Obj("rights").Count==0)&&r.All(k=>k is string&&Capabilities.ContainsKey((string)k)),"Invalid permissions");
   name=Valid(name,36);
   Must(!Staff.Rows("groups").Any(x=>x!=g&&x.S("name").Equals(name,StringComparison.OrdinalIgnoreCase)),"Group name in use");
   if(g==null){Must(Staff.A("groups").Count<64,"Group limit reached");g=O("id",Token());Staff.A("groups").Add(g);}
   if(!r.Contains("open"))r.Add("open");
   g.Set("name",name).Set("rights",r);Must(Grantable(g,rights));return "Saved group "+name;
  }
  if(op=="groupDelete"){
   Must(group!="owner"&&Grantable(g,rights));
   Must(!Staff.Rows("members").Any(x=>x.S("group")==group)&&!C.Rows("accounts").Any(x=>x.S("role")==group),"Reassign members and web logins first");
   Staff.A("groups").Remove(g);return "Deleted "+g.S("name");
  }
  var members=Staff.A("members");var users=C.A("accounts");
  D user=null;
  if(op=="webRole"||op=="webRemove"){
   user=User(name);Must(user!=null&&Grantable(Group(user.S("role")),rights));
   Must(name!=account||op=="webRole"&&a.S("role")==user.S("role"),"Cannot change your own role");
   if(op=="webRemove"){
    if(user.S("member")!="")members.RemoveAll(x=>((D)x).S("id")==user.S("member"));
    users.Remove(user);return "Removed "+name;
   }
  }
  if(op=="memberRemove"){
   var m=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==a.S("member"));
   Must(m!=null&&m.S("id")!=actor&&Grantable(Group(m.S("group")),rights));
   user=Linked(m.S("id"));
   if(user!=null){Must(user.S("name")!=account&&Grantable(Group(user.S("role")),rights));users.Remove(user);}
   members.Remove(m);return "Removed "+m.S("name");
  }
  bool assign=op=="memberAssign";
  Must(assign||op=="webRole"||op=="webCreate");
  g=Group(assign?group:a.S("role"));Must(Grantable(g,rights),"Choose a permitted role");
  string role=g.S("id"),member=user==null?"":user.S("member");
  if(id=="unlink"){Must(user!=null&&member!=""&&member!=actor);members.RemoveAll(x=>((D)x).S("id")==member);user.Remove("member");}
  else if(assign||id!=""){
   var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==id);
   string hash=MemberId(id);
   Must(Live()&&p!=null&&hash!=""&&hash!=actor,"Choose another connected player with a license");
   Must(member==""||member==hash,"Unlink the existing player first");
   var old=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==hash);
   Must(old==null||Grantable(Group(old.S("group")),rights));
   var linked=Linked(hash);
   if(assign){
    user=linked;
    if(user!=null)Must(user.S("name")!=account&&Grantable(Group(user.S("role")),rights));
    name=user==null?AutoName(p.S("name")):user.S("name");
   }else Must(linked==null||user==linked,"Player already has a login");
   if(op=="webCreate"&&String.IsNullOrWhiteSpace(name))name=AutoName(p.S("name"));
   member=hash;
   if(old!=null)members.Remove(old);
   members.Add(O("id",hash,"group",role,"name",p.S("name"),"f11",true));
  }
  if(user!=null){
   user["role"]=role;
   if(id!="unlink"&&member!=""){
    user["member"]=member;
    var linked=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==member);
    Must(linked!=null&&member!=actor,"Check linked player");linked["group"]=role;linked["f11"]=true;
   }
   return "Updated "+name;
  }
  Must(LoginName(name),"Invalid username");
  Must(!C.Rows("accounts").Any(u=>String.Equals(u.S("name"),name,StringComparison.OrdinalIgnoreCase)),"This username already exists");
  Must(users.Count<128,"Account limit reached");
  string password=Token().Substring(0,32);user=Account(name,password,role);
  if(member!="")user["member"]=member;
  users.Add(user);
  return O("name",name,"password",password,"role",g.S("name"),"origin",Origin);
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
   Must(Snap.Rows("players").Any(p=>p.S("ref")==a.S("actorRef")),"Player left");
   if(group!=null)rights=group;
   else{
    var ace="moderate ban announce resources resourceView restart licenses logs console".Split(' ').Where(r=>a.A("rights").Contains(r)).ToList();
    if(ace.Contains("resources"))ace.Add("resourceView");
    rights=ace.Concat(new[]{"view","players","monitor"}).Distinct().ToArray();
   }
  }
  return O("data",ActionFor("F11 "+Valid(a.S("who"),100),rights,a.Obj("request"),true,a.S("actorRef")));
 }
 static D Status(string who,string[] rights,D a,bool game,string actorRef=""){
  lock(Gate){
   Func<string,bool> can=r=>rights.Contains(r);bool live=Live();string page=a.S("page");long cursor=a.S("instance")!=""&&a.S("instance")!=Instance?0:a.N("cursor");
   var players=new L();
   if(live&&can("players"))foreach(var p in Snap.Rows("players")){
    var row=O("id",p.Get("id"),"name",p.S("name"),"ref",p.S("ref"),"ping",p.Get("ping"),"since",p.N("since"));
    if(page=="Players"&&can("licenses")&&License(p.S("ref"))!="")row["license"]=License(p.S("ref"));
    if(can("staff"))row["member"]=MemberId(p.S("ref"));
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
    "count",live?Snap.A("players").Count:0,"origin",can("staff")||can("updates")?Origin:"","host",O("total",mem.total,"free",mem.free,"cores",Environment.ProcessorCount),"players",players,
    "resources",live&&can("resourceView")?Snap.A("resources"):can("updates")?Inventory():new L(),"bans",live&&can("ban")?Snap.A("bans"):new L(),"max",live?Snap.Get("max"):0,
    "times",can("schedule")?State.A("times"):new L(),"broadcasts",can("schedule")?State.A("broadcasts"):new L(),
    "audit",can("audit")&&(page==""||page=="Activity")?State.A("audit").Take(120).ToList():new L(),
    "staff",can("staff")?StaffView(rights,game?(Linked(MemberId(actorRef))??new D()).S("name"):who,MemberId(actorRef)):null,
    "logs",can("logs")&&(page==""||page=="Console"||page=="Overview")?logs.Skip(Math.Max(0,logs.Count-limit)).ToArray():new D[0],
    "links",links,"versions",m.Get("summary"),"maintenance",can("updates")?m:null,"busy",Busy,"clock",Now(),
    "events",Events.Cast<D>().Where(x=>can("monitor")&&(x.S("kind")!="player"||can("players"))).Where(x=>x.S("kind")!="resource"||can("resourceView")).Take(page!=""&&page!="Monitor"?4:game?30:150).ToArray(),
    "peak",Peak,"bridgeAge",Ping==0?null:(object)(Now()-Ping),"countdown",Due==0?null:(object)Due,
    "samples",!can("monitor")||page!=""&&page!="Monitor"?new D[0]:Samples.Cast<D>().Skip(game?Math.Max(0,Samples.Count-30):0).Select(x=>O("time",x.Get("time"),"players",x.Get("players"),"running",can("resourceView")?x.Get("running"):null,"memory",x.Get("memory"))).ToArray());
   if(!game)state["instance"]=Instance;return state;
  }
 }
 static object ActionFor(string who,string[] rights,D a,bool game,string actorRef=""){
  var op=Valid(a.S("op"),24);Action<string> need=r=>Must(rights.Contains(r));
  if(op=="state")return Status(who,rights,a,game,actorRef);
  if(new[]{"webCreate","webRole","webRemove","groupSave","groupDelete","memberRemove","memberAssign"}.Contains(op)){
   need("staff");return StaffChange(who,rights,a,actorRef);
  }
  if("versions paths selfUpdate serverUpdate serverChannel cfgRead cfgSave cfgOptions link unlink preview apply rollback check protect compare discover".Split(' ').Contains(op)){
   need(op.StartsWith("cfg",StringComparison.Ordinal)?"cfg":"updates");return UpdateAction(who,a);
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
   if(line=="players")need("players");else if(line=="resources")need("resourceView");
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
