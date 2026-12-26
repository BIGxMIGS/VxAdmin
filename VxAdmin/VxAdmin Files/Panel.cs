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
// Discord integration. Only the server bridge supplies player identifiers.
 static D Community=new D();
 static string CommunityFile,DiscordStatus="";
 static long DiscordRetry,NextDiscord;
 static bool DiscordChecking;
 static readonly SemaphoreSlim DiscordSlots=new SemaphoreSlim(3);
 static readonly Dictionary<string,D> DiscordCache=new Dictionary<string,D>();
 static readonly D DefaultMessages=O(
  "checking","Checking access for $user…",
  "unlinked","$user, VI:MP did not send a verified Discord ID. Quit the game, update your client, check Settings → Discord account in the launcher and launch directly into this server.",
  "whitelist","$user, you need a whitelist role to join. $invite",
  "blocked","Access denied by $Staff. $reason",
  "unavailable","Access checks are temporarily unavailable. Please try again shortly.",
  "ban","$user, you were banned by $Staff. $reason · $duration",
  "kick","$user, you were kicked by $Staff. $reason",
  "warn","Warning from $Staff · $reason",
  "message","$Staff · $reason");
 static bool Snow(string id){return Regex.IsMatch(id,@"\A[1-9][0-9]{15,19}\z");}
 static string DiscordId(string raw){return raw.StartsWith("discord:",StringComparison.Ordinal)&&Snow(raw.Substring(8))?raw.Substring(8):"";}
 static D Templates(D c){
  var d=new D();
  foreach(var k in DefaultMessages.Keys)d[k]=c.Obj("messages").S(k)==""?DefaultMessages.S(k):c.Obj("messages").S(k);
  return d;
 }
 static D Policy(D c){return O("enabled",c.B("enabled"),"messages",Templates(c),"invite",c.S("invite"));}
 static void LoadCommunity(){
  CommunityFile=P(Priv,"community.json");
  Community=File.Exists(CommunityFile)?Read(Safe(CommunityFile)):new D();
 }
 static void SaveCommunity(D next){
  // A stale bridge must never bypass an enabled gate. Enable locally first and disable last.
  var path=Safe(P(Target,"bridge.json"));var pair=Read(path);Must(pair.S("key")==Key,"Check bridge pairing");
  bool gate=RequireGate(next);
  if(gate&&!pair.B("gate"))Save(path,pair.Set("gate",true));
  Save(CommunityFile,next);Community=next;
  if(!gate&&pair.B("gate"))Save(path,pair.Set("gate",false));
 }
 static string DiscordSecret(string value,bool protect){
  try{
   byte[] salt=U.GetBytes(Key);
   if(protect)return Convert.ToBase64String(ProtectedData.Protect(U.GetBytes(value),salt,DataProtectionScope.CurrentUser));
   return U.GetString(ProtectedData.Unprotect(Convert.FromBase64String(value),salt,DataProtectionScope.CurrentUser));
  }catch{throw new Notice("Re-enter the bot token under the Windows account running VxAdmin.");}
 }
 static object DiscordGet(D cfg,string member){
  string guild=cfg.S("guild");
  Must(Snow(guild)&&(member==""||Snow(member))&&cfg.S("secret")!="","Connect Discord first.");
  Must(Now()>=Interlocked.Read(ref DiscordRetry),"Discord rate limit. Try again shortly.");
  Must(DiscordSlots.Wait(1000),"Discord is busy. Try again shortly.");
  try{
   string url="https://discord.com/api/v10/guilds/"+guild+(member==""?"/roles":"/members/"+member);
   var req=(HttpWebRequest)WebRequest.Create(url);
   req.AllowAutoRedirect=false;req.Timeout=4500;req.ReadWriteTimeout=4500;
   req.UserAgent="DiscordBot (https://github.com/BIGxMIGS/VxAdmin, "+Version+")";
   req.Headers[HttpRequestHeader.Authorization]="Bot "+DiscordSecret(cfg.S("secret"),false);
   using(var response=(HttpWebResponse)req.GetResponse())
   using(var stream=response.GetResponseStream())return Parse(U.GetString(Bounded(stream,1500000)));
  }catch(WebException e){
   using(var response=e.Response as HttpWebResponse){
    int code=response==null?0:(int)response.StatusCode;
    if(code==429){
     double t;if(!double.TryParse(response.Headers["Retry-After"],NumberStyles.Float,CultureInfo.InvariantCulture,out t))t=15;
     Interlocked.Exchange(ref DiscordRetry,Now()+(long)(Math.Max(1,t)*1000));
     throw new Notice("Discord rate limit. Try again shortly.");
    }
    if(code==404&&member!="")return null;
    throw new Notice(code==401||code==403||code==404?"Check the bot token, server ID and bot membership.":"Discord is unavailable. Try again shortly.");
   }
  }catch(Notice){throw;}catch{throw new Notice("Discord returned an invalid response.");}
  finally{DiscordSlots.Release();}
 }
 static L DiscordRoles(D cfg){
  var rows=DiscordGet(cfg,"") as L;Must(rows!=null,"Invalid Discord role list");
  return rows.OfType<D>().Where(x=>Snow(x.S("id"))&&x.S("id")!=cfg.S("guild"))
   .OrderByDescending(x=>x.N("position")).Select(x=>(object)O("id",x.S("id"),"name",Cut(x.S("name"),100))).ToList();
 }
 static L VerifiedRoles(D cfg,string id){
  var m=DiscordGet(cfg,id) as D;
  if(m==null||m.B("pending"))return new L();
  Must(m.Obj("user").S("id")==id&&m.Get("roles") is L,"Discord membership could not be verified.");
  return m.A("roles").OfType<string>().Where(Snow).Cast<object>().ToList();
 }
 static string DiscordGroup(string player){
  string id=DiscordId(Snap.Obj("discord").S(player));
  D cached;if(id==""||!DiscordCache.TryGetValue(id,out cached)||cached.N("until")<=Now())return "";
  foreach(var role in Community.Rows("roles")){
   if(!cached.A("roles").Contains(role.S("id")))continue;
   var g=Staff.Rows("groups").FirstOrDefault(x=>x.S("discord")==role.S("id")&&x.S("guild")==Community.S("guild"));
   if(g!=null)return g.S("id");
  }
  return "";
 }
 static void RefreshDiscord(){
  lock(Gate){
   var cfg=Community;long now=Now();
   if(!Live()||DiscordChecking||now<NextDiscord||now<Interlocked.Read(ref DiscordRetry)||cfg.S("secret")==""||
    cfg.A("allowed").Count==0&&!Staff.Rows("groups").Any(g=>g.S("discord")!=""&&g.S("guild")==cfg.S("guild")))return;
   var ids=new HashSet<string>(Snap.Rows("players").Select(p=>DiscordId(Snap.Obj("discord").S(p.S("ref")))).Where(Snow));
   foreach(var old in DiscordCache.Keys.Where(k=>!ids.Contains(k)).ToArray())DiscordCache.Remove(old);
   string id=ids.Where(k=>!DiscordCache.ContainsKey(k)||DiscordCache[k].N("next")<=now)
    .OrderBy(k=>DiscordCache.ContainsKey(k)?DiscordCache[k].N("next"):0).FirstOrDefault();
   if(id==null)return;
   DiscordChecking=true;NextDiscord=now+450;
   Background(()=>{
    L roles=null;
    try{roles=VerifiedRoles(cfg,id);}catch{}
    lock(Gate){
     DiscordChecking=false;
     if(Community.S("guild")!=cfg.S("guild")||Community.S("secret")!=cfg.S("secret"))return;
     DiscordCache[id]=O("roles",roles??new L(),"until",roles==null?0:Now()+90000,"next",Now()+(roles==null?15000:45000));
     DiscordStatus=roles==null?"Verification unavailable":"Connected";
    }
   });
  }
 }
 static bool ActiveBan(D b){return b.N("expires")==0||b.N("expires")>Now();}
 static bool RequireGate(D cfg){return cfg.B("enabled")||cfg.Rows("offlineBans").Any(ActiveBan);}
 static string PlayerKey(string license){
  return Regex.IsMatch(license,@"\Alicense:[a-zA-Z0-9]{1,120}\z")?Hash(Key+"\0"+license):"";
 }
 static D Known(string key){
  if(key=="")return null;
  return State.Rows("directory").FirstOrDefault(x=>x.S("key")==key);
 }
 static string CleanName(string name){
  name=Regex.Replace(name,@"[\x00-\x1f\x7f]"," ").Trim();
  return name==""?"Unknown player":Cut(name,80);
 }
 static void TrackPlayers(D before,D next,long time){
  var people=State.A("directory");var attempts=State.A("attempts");
  var prior=new HashSet<string>(before.Rows("players").Select(x=>x.S("ref")));
  var connected=new HashSet<string>(next.Rows("players").Select(x=>x.S("ref")));
  bool changed=false;
  foreach(var p in before.Rows("players").Where(x=>!connected.Contains(x.S("ref")))){
   var last=Known(PlayerKey(before.Obj("licenses").S(p.S("ref"))));
   if(last!=null){
    last["seen"]=time;changed=true;
    D cache;
    if(DiscordCache.TryGetValue(DiscordId(before.Obj("discord").S(p.S("ref"))),out cache)&&cache.N("until")>time){
     var relevant=cache.A("roles").Where(r=>Community.A("allowed").Contains(r)).ToList();
     if(relevant.Count>0)last.Set("roles",relevant).Set("verified",cache.N("until")-90000).Set("guild",Community.S("guild"));
    }
   }
  }
  var updates=new List<D>();
  foreach(var entry in next.Rows("attempts").Take(100)){
   string kind=entry.S("kind");
   if(!new[]{"blocked","unlinked","unavailable","whitelist","ban","missing"}.Contains(kind))continue;
   updates.Add(O("key",PlayerKey(entry.S("license")),"name",CleanName(entry.S("name")),"kind",kind));
  }
  foreach(var p in next.Rows("players").Where(x=>!prior.Contains(x.S("ref"))))
   updates.Add(O("key",PlayerKey(next.Obj("licenses").S(p.S("ref"))),"name",CleanName(p.S("name")),"kind","joined"));
  foreach(var row in updates){
   string key=row.S("key");
   if(key!=""){
    var old=people.OfType<D>().FirstOrDefault(x=>x.S("key")==key);
    if(old!=null)people.Remove(old);
    var record=row.S("kind")=="joined"||old==null?new D():old;
    people.Insert(0,record.Set("key",key).Set("name",row.S("name")).Set("seen",time).Set("joined",row.S("kind")=="joined"||old!=null&&old.B("joined")));
   }
   attempts.Insert(0,row.Set("time",time));changed=true;
  }
  if(!changed)return;
  if(people.Count>2500)people.RemoveRange(2500,people.Count-2500);
  if(attempts.Count>300)attempts.RemoveRange(300,attempts.Count-300);
  State.Set("directory",people).Set("attempts",attempts);
  Save(StateFile,State);
 }
 static L AccessRoster(){
  var rows=new D();
  foreach(var m in Staff.Rows("members")){
   var g=Group(m.S("group"));if(g!=null)rows[m.S("id")]=O("name",m.S("name"),"key",m.S("id"),"group",g.S("name"));
  }
  foreach(var e in Community.Rows("entries")){
   var row=rows.Obj(e.S("hash"));
   rows[e.S("hash")]=row.Set("name",e.S("name")).Set("key",e.S("hash")).Set("manual",e.B("allow")?"Allowed":"Blocked").Set("staff",e.S("staff")).Set("reason",e.S("reason"));
  }
  // Historical role checks are display-only. Admission always verifies again.
  foreach(var p in State.Rows("directory").Where(x=>x.N("verified")>0&&x.S("guild")==Community.S("guild")).Take(100)){
   var names=Community.Rows("roles").Where(r=>Community.A("allowed").Contains(r.S("id"))&&p.A("roles").Contains(r.S("id"))).Select(r=>"@"+r.S("name")).ToArray();
   if(names.Length==0)continue;
   string key=p.S("key");
   rows[key]=rows.Obj(key).Set("key",key).Set("name",p.S("name")).Set("roles",String.Join(", ",names)).Set("verified",p.N("verified"));
  }
  if(Live())foreach(var p in Snap.Rows("players")){
   string id=p.S("ref"),key=MemberId(id);if(key=="")continue;
   var row=rows.Obj(key);D cached;
   if(DiscordCache.TryGetValue(DiscordId(Snap.Obj("discord").S(id)),out cached)&&cached.N("until")>Now()){
    var names=Community.Rows("roles").Where(r=>Community.A("allowed").Contains(r.S("id"))&&cached.A("roles").Contains(r.S("id"))).Select(r=>"@"+r.S("name")).ToArray();
    if(names.Length>0)row["roles"]=String.Join(", ",names);
    var g=Group(DiscordGroup(id));if(g!=null&&row.S("group")=="")row["group"]=g.S("name")+" (Discord)";
   }
   if(row.Count>0)rows[key]=row.Set("name",p.S("name")).Set("key",key).Set("online",true);
  }
  return rows.Values.OfType<D>().OrderByDescending(x=>x.B("online")).ThenBy(x=>x.S("name")).Cast<object>().ToList();
 }
 static object OfflineAction(string who,D a){
  lock(Gate){
   string op=a.S("op"),key=a.S("key");
   var active=Community.Rows("offlineBans").Where(ActiveBan).ToList();
   var online=new HashSet<string>(Snap.Rows("players").Where(x=>Live()).Select(p=>MemberId(p.S("ref"))));
   if(op=="offlineSearch"){
    string q=Cut(a.S("query").Trim(),80);
    return State.Rows("directory").Where(p=>!online.Contains(p.S("key"))&&(p.S("name").IndexOf(q,StringComparison.OrdinalIgnoreCase)>=0||p.S("key").StartsWith(q,StringComparison.OrdinalIgnoreCase)))
     .OrderByDescending(p=>p.N("seen")).Skip((int)Math.Max(0,Math.Min(10000,a.N("offset")))).Take(40).Select(p=>O("key",p.S("key"),"name",p.S("name"),"seen",p.N("seen"),"joined",p.B("joined"),"banned",active.Any(b=>b.S("key")==p.S("key")))).ToArray();
   }
   Must(!Busy&&!Pending,"Wait for maintenance to finish.");
   string detail;
   if(op=="offlineBan"){
    var player=Known(key);Must(player!=null&&!online.Contains(key),"Player online or record unavailable. Refresh Players.");
    Must(!active.Any(b=>b.S("key")==key),"Already banned.");
    int hours;Must(int.TryParse(Convert.ToString(a.Get("hours")),out hours)&&hours>=0&&hours<=87600,"Invalid ban duration.");
    string reason=Valid(a.S("text"));
    Must(active.Count<1000,"Offline ban list full.");
    active.Add(O("key",key,"ref",Token(),"name",player.S("name"),"staff",who,"text",reason,"expires",hours==0?0:Now()+hours*3600000L));
    detail=player.S("name")+" · "+(hours==0?"Permanent":hours+"h")+" · "+reason;
   }else{
    var ban=active.FirstOrDefault(b=>b.S("ref")==a.S("ref"));Must(ban!=null,"Ban already revoked or expired.");
    active.Remove(ban);detail=ban.S("name");
   }
   var next=(D)Parse(Json(Community));
   next.Set("offlineBans",active.Cast<object>().ToList()).Set("revision",Token());
   SaveCommunity(next);Audit(who,op+" "+detail);
   return op=="offlineBan"?"Offline ban saved":"Offline ban revoked";
  }
 }

 static D Admission(D a){
  D cfg;lock(Gate){cfg=Community;}
  var result=Policy(cfg).Set("staff",cfg.S("changedBy")==""?"Server":cfg.S("changedBy"));
  string key=PlayerKey(a.S("license"));
  var ban=cfg.Rows("offlineBans").FirstOrDefault(b=>b.S("key")==key&&ActiveBan(b));
  if(ban!=null)return result.Set("kind","ban").Set("staff",ban.S("staff")).Set("reason",ban.S("text")).Set("expires",ban.N("expires"));
  if(key==""&&cfg.Rows("offlineBans").Any(ActiveBan))return result.Set("kind","unavailable");
  if(!cfg.B("enabled"))return result.Set("allow",true);
  string license=a.S("license"),id=DiscordId(a.S("discord"));
  var entry=cfg.Rows("entries").FirstOrDefault(x=>license!=""&&x.S("hash")==Hash(Key+"\0"+license));
  if(entry!=null)return result.Set("allow",entry.B("allow")).Set("kind","blocked").Set("staff",entry.S("staff")).Set("reason",entry.S("reason"));
  if(cfg.A("allowed").Count==0)return result.Set("kind","whitelist").Set("manualOnly",true);
  if(id=="")return result.Set("kind","unlinked");
  try{
   var roles=VerifiedRoles(cfg,id);
   lock(Gate){
    if(cfg!=Community)return result.Set("kind","unavailable");
    DiscordCache[id]=O("roles",roles,"until",Now()+90000,"next",Now()+45000);
    return result.Set("kind","whitelist").Set("allow",cfg.A("allowed").Any(r=>roles.Contains(r)));
   }
  }catch{return result.Set("kind","unavailable");}
 }
 static D CommunityView(string[] rights,string page){
  var c=Community;var view=O("revision",c.S("revision"));
  if(rights.Contains("whitelist")||rights.Contains("owner"))
   view.Set("enabled",c.B("enabled")).Set("allowed",c.A("allowed")).Set("roles",c.A("roles"));
  if(page=="Whitelist"){
   view["enabled"]=c.B("enabled");
   if(rights.Contains("whitelist")||rights.Contains("manualAccess"))view.Set("entries",c.A("entries")).Set("roster",AccessRoster());
   if(rights.Contains("joinHistory")){
    var recent=State.Rows("attempts").Where(x=>!x.B("dismissed")&&x.N("time")>=Now()-172800000L&&(x.S("kind")=="whitelist"||x.S("kind")=="unlinked"||x.S("kind")=="missing")).ToArray();
    foreach(var row in recent)if(row.S("attemptId")=="")row["attemptId"]=Id();
    view["attempts"]=recent;
   }
  }
  if(rights.Contains("owner"))
   view.Set("guild",c.S("guild")).Set("connected",c.S("secret")!="").Set("status",DiscordStatus).Set("checked",c.N("checked"));
  if(rights.Contains("messages"))view.Set("messages",Templates(c)).Set("defaults",DefaultMessages).Set("invite",c.S("invite"));
  return view;
 }
 static object CommunityAction(string who,string[] rights,D a,bool game){
  string op=a.S("op");
  bool bot=op=="discordConnect"||op=="discordRefresh"||op=="discordRemove";
  Must(rights.Contains(bot?"owner":op=="saveMessages"?"messages":op=="saveWhitelist"?"whitelist":"manualAccess"));
  D cfg,next;string summary="";
  lock(Gate){
   cfg=Community;Must(a.S("revision")==cfg.S("revision"),"Settings changed. Refresh and try again.");
   next=(D)Parse(Json(cfg));
  }
  if(bot){
   Must(!game||op=="discordRefresh","Configure the bot in the owner web panel.");
   if(op=="discordRemove"){
    Must(!cfg.B("enabled")&&cfg.A("allowed").Count==0,"Turn off the whitelist and clear its Discord roles first.");
    next.Remove("secret");next.Remove("roles");next.Remove("guild");next.Remove("checked");
   }else{
    if(op=="discordConnect"){
     string token=a.S("token").Trim(),guild=a.S("guild").Trim();
     Must(Snow(guild)&&Regex.IsMatch(token,@"\A[A-Za-z0-9._-]{20,256}\z"),"Enter the Discord server ID and raw bot token.");
     Must(cfg.S("guild")==""||cfg.S("guild")==guild,"Disconnect the previous server first.");
     next.Set("guild",guild).Set("secret",DiscordSecret(token,true));
    }
    next.Set("roles",DiscordRoles(next)).Set("checked",Now());
   }
  }else if(op=="saveMessages"){
   var edits=a.Obj("messages");var templates=new D();
   foreach(string k in DefaultMessages.Keys){
    string value=edits.S(k).Replace("\r","").Trim();
    Must(value.Length>0&&value.Length<=400&&!Regex.IsMatch(value,@"[\x00-\x09\x0b-\x1f\x7f]"),"Use 1–400 characters per message.");
    templates[k]=value;
   }
   string invite=a.S("invite").Trim();Must(invite==""||Regex.IsMatch(invite,@"\Ahttps://(?:discord\.gg/|discord\.com/invite/)[A-Za-z0-9_-]{2,100}\z"),"Enter a Discord invite URL or leave it blank.");
   next.Set("messages",templates).Set("invite",invite);
  }else if(op=="saveWhitelist"){
   var roles=a.A("allowed").Distinct().ToList();
   Must(roles.All(id=>cfg.Rows("roles").Any(r=>r.S("id")==id as string)),"Refresh Discord roles and select available roles.");
   Must(!a.B("enabled")||roles.Count>0||cfg.Rows("entries").Any(x=>x.B("allow")),"Add an allowed license or Discord role before enabling.");
   next.Set("allowed",roles).Set("enabled",a.B("enabled")).Set("changedBy",who);
  }else{
   var entries=next.A("entries");string hash=a.S("hash");
   if(op=="accessRemove"){
    summary=entries.OfType<D>().Where(e=>e.S("hash")==hash).Select(e=>e.S("name")).FirstOrDefault();
    Must(entries.RemoveAll(x=>((D)x).S("hash")==hash)>0,"Entry not found");
   }else{
    Must(op=="accessAdd");string license=a.S("license").Trim(),name=a.S("name");
    if(a.S("known")!="")lock(Gate){
     hash=a.S("known");Must(Regex.IsMatch(hash,@"\A[a-f0-9]{64}\z"),"Select a player.");
     var person=Known(hash)??AccessRoster().OfType<D>().FirstOrDefault(e=>e.S("key")==hash);
     Must(person!=null,"Player record expired. Refresh the whitelist.");
     name=person.S("name");
    }else{
     if(a.S("ref")!="")lock(Gate){
      var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==a.S("ref"));Must(Live()&&p!=null,"Player left");
      license=License(a.S("ref"));name=p.S("name");
     }
     hash=PlayerKey(license);Must(hash!="","Enter a valid license.");
    }
    summary=(a.B("allow")?"Allowed ":"Blocked ")+name;
    entries.RemoveAll(x=>((D)x).S("hash")==hash);
    Must(entries.Count<500,"Manual list full");
    entries.Add(O("hash",hash,"name",Valid(name,80),"allow",a.B("allow"),"staff",who,"reason",a.S("reason")==""?"":Valid(a.S("reason"),180)));
   }
   Must(!cfg.B("enabled")||cfg.A("allowed").Count>0||entries.OfType<D>().Any(x=>x.B("allow")),"Keep an allowed entry or turn off the whitelist first.");
   next["entries"]=entries;
  }
  lock(Gate){
   Must(!Busy&&!Pending&&Community==cfg,"Wait for maintenance or refresh the panel.");
   if(op=="discordRemove")Must(!Staff.Rows("groups").Any(g=>g.S("discord")!=""),"Unlink Discord roles in Staff first.");
   next["revision"]=Token();SaveCommunity(next);
   if(bot){DiscordCache.Clear();DiscordStatus=op=="discordRemove"?"":"Connected";}
   Audit(who,op+(summary==""?"":" · "+summary));return "Saved";
  }
 }

 static D Capabilities=O("jailTime","Adjust jail time","healPlayer","Heal player","armourPlayer","Give armour","coords","Copy coordinates","staffOnline","Staff online","jailView","Jail history","jail","Admin jail","jailEdit","Edit locations","jailRelease","Release player","banView","View bans","warnings","View warnings","serverBuild","Manage VI:MP updates",
  "resourceBrowse","Find new resources","resourceCheck","Refresh local resources","resourceSetup","Edit resource settings",
  "resourceFolder","Open Local Resource Folder","resourceUpdates","Manage resource links and updates",
  "resourceStart","Start script","resourceRestart","Restart script","resourceStop","Stop script","installResources","Install approved resources","noReload","No reload","steadyCam","Reduce camera shake","giveWeapon","Give weapons to self","refill","Refill current weapon","world","Change server time and weather","god","God mode","stamina","Unlimited stamina","ammo","Unlimited ammo","wash","Wash vehicle","spawnCar","Spawn vehicles","joinHistory","View join attempts","manualAccess","Grant or block manual access","offlineBan","Search and ban offline players","reports","Manage reports","staffChat","Staff chat","whitelist","Manage whitelist rules","messages","Customize messages","players","View players","monitor","View server history","resourceView","View resources","staff","Manage staff and web logins","power","Start and stop server","scheduleView","Show restart schedule","schedule","Show and edit restart schedule","audit","View staff logs","updates","Manage updates and server folders","cfg","Edit server.cfg on the web","open","Open staff menu","logs","Read live console","console","Type and run console commands","restart","Restart server and manage countdowns","announce","Announcements","moderate","Message, warn and kick","ban","Ban and unban","licenses","View player licenses","noclip","Noclip","reviveSelf","Revive self","revivePlayer","Revive others","teleport","Go to player","bring","Bring player","passenger","Join vehicle","heal","Heal self","repair","Repair vehicle","flip","Flip vehicle");
 static string License(string id){string license=Snap.Obj("licenses").S(id);return Regex.IsMatch(license,@"^license:[a-zA-Z0-9]{1,120}$")?license:"";}
 static string MemberId(string id){string license=License(id);return license==""?"":Hash(Key+"\0"+license);}
 static string[] Assigned(string id){
  string hash=MemberId(id);
  var m=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==hash);
  if(m==null){
   var automatic=Group(DiscordGroup(id));
   return automatic==null?null:Rights(automatic).Concat(new[]{"open"}).Distinct().ToArray();
  }
  var g=Staff.Rows("groups").FirstOrDefault(x=>x.S("id")==m.S("group"));
  return g!=null&&m.B("f11")?Rights(g).Concat(new[]{"open"}).Distinct().ToArray():Rights(g);
 }
 static D Group(string id){return Staff.Rows("groups").FirstOrDefault(g=>g.S("id")==id);}
 static D Linked(string id){return id==""?null:C.Rows("accounts").FirstOrDefault(u=>u.S("member")==id);}
 static string[] Rights(D g){
  if(g==null)return new string[0];
  var r=g.S("id")=="owner"?Capabilities.Keys.ToList():g.A("rights").OfType<string>().Where(Capabilities.ContainsKey).ToList();
  if(r.Contains("updates"))r.AddRange(new[]{"resourceUpdates","serverBuild"});
  if(r.Contains("jail")||r.Contains("jailEdit")||r.Contains("jailTime")||r.Contains("jailRelease"))r.Add("jailView");
  if(r.Contains("jail")||r.Contains("staffOnline"))r.Add("players");
  if(r.Contains("ban"))r.Add("banView");
  if(r.Contains("resourceUpdates"))r.Add("resourceCheck");
  if(r.Contains("installResources"))r.Add("resourceBrowse");
  if(r.Any(x=>x.StartsWith("resource",StringComparison.Ordinal)))r.Add("resourceView");
  if(r.Contains("console"))r.Add("logs");
  if(r.Contains("schedule"))r.Add("scheduleView");
  if(r.Any(x=>new[]{"whitelist","manualAccess","moderate","ban","licenses","teleport","passenger","bring","revivePlayer","healPlayer","armourPlayer","staff"}.Contains(x)))r.Add("players");
  if(g.S("id")=="owner")r.Add("owner");
  r.Add("view");return r.Distinct().ToArray();
 }
 static string[] WebRights(D user){return Rights(Group(user.S("role")));}
 static void InitRoles(){
  const string mod="open staffOnline jailView warnings banView players logs monitor moderate announce teleport reports staffChat joinHistory";
  const string oldAdmin=mod+" jail ban licenses resourceView scheduleView noclip reviveSelf revivePlayer heal bring passenger repair flip wash spawnCar manualAccess audit";
  const string senior=" jailRelease resourceBrowse resourceCheck resourceStart resourceRestart resourceStop god stamina ammo noReload steadyCam giveWeapon refill world restart schedule console whitelist offlineBan messages";
  const string admin=oldAdmin+" coords healPlayer armourPlayer";
  const string head=admin+senior+" jailTime";
  if(C.ContainsKey("staff")){
   Staff=C.Obj("staff");Must(Group("owner")!=null,"Staff configuration incomplete");
  }else{
   Staff=State.Obj("staff");
   foreach(string k in new[]{"members","groups"})if(!Staff.ContainsKey(k))Staff[k]=new L();
   foreach(var g in Staff.Rows("groups"))foreach(string k in new[]{"players","monitor"})if(!g.A("rights").Contains(k))g.A("rights").Add(k);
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
  if(!Staff.B("deskVersion")){
   foreach(var g in Staff.Rows("groups").Where(x=>new[]{"moderator","admin","headAdmin"}.Contains(x.S("id"))&&x.A("rights").Contains("moderate"))){
    foreach(string key in new[]{"reports","staffChat"})if(!g.A("rights").Contains(key))g.A("rights").Add(key);
   }
   Staff["deskVersion"]=true;Backup(Config);Save(Config,C);
  }
  if(!Staff.B("directoryVersion")){
   foreach(var g in Staff.Rows("groups")){
    var r=g.A("rights");
    if(r.Contains("whitelist")&&!r.Contains("manualAccess"))r.Add("manualAccess");
   }
   Staff["directoryVersion"]=true;Backup(Config);Save(Config,C);
  }
  if(!Staff.B("defaults311")){
   foreach(var g in Staff.Rows("groups")){
    bool seniorRole=g.S("id")=="headAdmin"&&g.S("name")=="Head Admin";
    if(!seniorRole&&(g.S("id")!="admin"||g.S("name")!="Admin"))continue;
    var prior=(seniorRole?oldAdmin+senior:oldAdmin).Split(' ');
    if(new HashSet<string>(prior).SetEquals(g.A("rights").OfType<string>()))
     g["rights"]=(seniorRole?head:admin).Split(' ').Cast<object>().ToList();
   }
   Staff["defaults311"]=true;Backup(Config);Save(Config,C);
  }
  if(!State.B("exitMigration")){
   var exits=State.A("exits");
   foreach(var p in State.Rows("areas").Where(x=>x.ContainsKey("ex"))){
    exits.Add(O("id",p.S("id"),"name",p.S("name"),"x",p.Get("ex"),"y",p.Get("ey"),"z",p.Get("ez")));
   }
   State.Set("exits",exits).Set("exitMigration",true);
   Save(StateFile,State);
  }
  bool converted=false;
  foreach(var g in Staff.Rows("groups")){
   var keys=g.A("rights");
   if(!keys.Remove("resources"))continue;
   foreach(var k in new[]{"resourceStart","resourceRestart","resourceStop"})if(!keys.Contains(k))keys.Add(k);
   converted=true;
  }
  if(converted){Backup(Config);Save(Config,C);}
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
   "discord",rights.Contains("owner")?g.S("discord"):"","assign",Grantable(g,rights),"edit",g.S("id")!="owner"&&Grantable(g,rights))).ToArray();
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
  if(op=="discordMap"){
   Must(rights.Contains("owner")&&g!=null);
   string roleId=a.S("discord");Must(group!="owner"||roleId==""||a.B("confirmed"),"Confirm Owner access first.");
   Must(roleId==""||Community.Rows("roles").Any(r=>r.S("id")==roleId),"Select an available Discord role.");
   Must(roleId==""||!Staff.Rows("groups").Any(x=>x!=g&&x.S("discord")==roleId),"This Discord role is already assigned.");
   g.Set("discord",roleId).Set("guild",roleId==""?"":Community.S("guild"));
   DiscordCache.Clear();return "Discord mapping saved · "+g.S("name");
  }
  if(op=="groupSave"){
   Must(group==""||group!="owner"&&Grantable(g,rights)&&(g.S("discord")==""||rights.Contains("owner")));
   var r=a.A("rights").Distinct().ToList();
   Must((a.Get("rights") is L||a.Get("rights") is D&&a.Obj("rights").Count==0)&&r.All(k=>k is string&&Capabilities.ContainsKey((string)k)),"Invalid permissions");
   Must(!r.Contains("offlineBan")||r.Contains("ban"),"Offline bans also require Ban and unban.");
   name=Valid(name,36);
   Must(!Staff.Rows("groups").Any(x=>x!=g&&x.S("name").Equals(name,StringComparison.OrdinalIgnoreCase)),"Group name in use");
   if(g==null){Must(Staff.A("groups").Count<64,"Group limit reached");g=O("id",Token());Staff.A("groups").Add(g);}
   if(!r.Contains("open"))r.Add("open");
   g.Set("name",name).Set("rights",r);Must(Grantable(g,rights));return "Saved group "+name;
  }
  if(op=="groupDelete"){
   Must(group!="owner"&&Grantable(g,rights)&&g.S("discord")=="","Unlink the Discord role first.");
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
  TrackPlayers(Snap,next,t);Snap=next;Ping=t;Peak=Math.Max(Peak,players);
  if(Samples.Count==0||t-((D)Samples.Last()).N("time")>=30000){
   Samples.Add(O("time",t,"players",players,"running",Snap.Rows("resources").Count(r=>r.S("state")=="started"),"memory",Memory().load));
   if(Samples.Count>120)Samples.RemoveAt(0);
  }
 }
// Only the bridge can enter the player inbox. Its owner comes from the live snapshot.
 static D Desk;
 static string DeskPath(){return Safe(P(Priv,"support.json"));}
 const int ChatWindow=60,ChatRetention=1200;
 // Existing messages predate sequence numbers. Number those rows by their original position.
 static long ChatEnd(L chat){
  return chat.Count==0?0:Math.Max(chat.Count,((D)chat.Last()).N("seq"));
 }
 static void ChatPage(D state,L chat,string identity,long requested,bool owner=false){
  long last=ChatEnd(chat),first=last-chat.Count+1;
  long latest=Math.Max(first,last-ChatWindow+1);
  long start=requested<=0?latest:Math.Min(latest,Math.Max(first,requested));
  var rows=new L();
  for(long seq=start;seq<=last&&rows.Count<ChatWindow;seq++)
   rows.Add(Bubble((D)chat[(int)(seq-first)],identity,"",owner).Set("seq",seq));
  state.Set("chat",rows).Set("chatOlder",start>first).Set("chatNewer",start+rows.Count<=last);
 }
 static D Support(){
  if(Desk==null)Desk=File.Exists(DeskPath())?Read(DeskPath()):O("tickets",new L(),"chat",new L(),"serial",0);
  return Desk;
 }
 static string StaffIdentity(string who,string actor){
  var member=actor!=""?MemberId(actor):(User(who)??new D()).S("member");
  if(member!="")return member;
  return actor!=""?"session:"+actor:"web:"+Hash(who);
 }
 static bool Guest(D ticket,string id,string scope){
  return ticket.Rows("participants").Any(g=>g.S("member")==id&&g.S("scope")==scope);
 }
 static bool PersonalAccess(D ticket,string id){
  return id!=""&&(ticket.S("member")==id||Guest(ticket,id,"player"));
 }
 static bool ReportStaff(D player){
  var rights=Assigned(player.S("ref"));
  return rights==null?player.B("reportStaff"):rights.Contains("open")&&rights.Contains("reports");
 }
 static bool Available(D t,string id,string self){
  return id!=""&&id!=self&&id!=t.S("member")&&id!=t.S("assigned")&&!t.Rows("participants").Any(g=>g.S("member")==id);
 }
 static string MessageKey(D m){
  return Hash(Json(new object[]{m.N("time"),m.S("who"),m.S("author"),m.S("kind"),m.S("text"),m.N("seq")}));
 }
 static D Bubble(D m,string id,string reporter,bool owner=false){
  var author=m.S("author");
  if(author==""&&m.S("kind")=="player")author=reporter;
  var row=O("who",m.S("who"),"kind",m.S("kind"),"time",m.N("time"),"text",m.S("text"),"own",author!=""&&id==author);
  if(m.B("removed"))row["removed"]=true;
  else if(owner&&m.S("kind")!="event")row["removeKey"]=MessageKey(m);
  return row;
 }
 static object RemoveMessage(D request,string actor){
  long number=request.N("ticket"),seq=request.N("seq");
  Must(number>=0&&request.S("key").Length==64,"Invalid message");
  var db=Support();var ticket=number==0?null:db.Rows("tickets").FirstOrDefault(t=>t.N("id")==number);
  Must(number==0||ticket!=null,"Report unavailable.");
  var rows=ticket==null?db.A("chat"):ticket.A("thread");
  int index=-1;
  if(ticket==null){
   long last=ChatEnd(rows);
   if(seq>last-rows.Count&&seq<=last)index=(int)(rows.Count-1-(last-seq));
  }else index=rows.FindIndex(x=>MessageKey((D)x)==request.S("key"));
  Must(index>=0,"Message unavailable.");
  var message=(D)rows[index];
  Must(!message.B("removed")&&message.S("kind")!="event"&&MessageKey(message)==request.S("key"),"Message unavailable.");
  var copy=(D)Parse(Json(message));
  rows[index]=copy.Set("text","").Set("removed",true);
  try{Save(DeskPath(),db);}catch{rows[index]=message;throw;}
  Audit(actor,"Removed message from "+(number==0?"staff chat #"+seq:"report #"+number)+" sent at "+message.N("time"));
  return true;
 }
 static D Alerts(string identity,bool staff,long seen){
  var db=Support();string key=Hash((staff?"staff:":"player:")+identity);
  var read=db.Obj("read");long last=read.N(key);
  var items=db.Rows("notifications").Where(n=>staff?(n.S("to")=="staff"||n.S("to")=="staff:"+identity):n.S("to")==identity).Take(30).ToArray();
  if(seen>last&&items.Any(n=>n.N("id")==seen)){
   ThrottleDesk("read:"+key,500);
   var marks=new D();
   foreach(var pair in read)if(read.N(pair.Key)>db.N("alertSerial")-300)marks[pair.Key]=pair.Value;
   marks[key]=seen;
   var previous=db.Get("read");db["read"]=marks;
   try{Save(DeskPath(),db);}catch{db["read"]=previous;throw;}
   last=seen;
  }
  return O("read",last,"items",items.Select(n=>O("id",n.N("id"),"ticket",n.N("ticket"),"time",n.N("time"),"text",n.S("text"))).ToArray());
 }
 static D Inbox(D a,string identity,bool staff,bool owner=false){
  var db=Support();var rows=new L();D selected=null;
  foreach(var t in db.Rows("tickets").Where(x=>staff||PersonalAccess(x,identity)).OrderByDescending(x=>x.N("updated"))){
   var row=O("id",t.N("id"),"title",t.S("title"),"category",t.S("category"),"status",t.S("status"),"reporter",t.S("reporter"),"agent",t.S("agent"),"updated",t.N("updated"),"mine",staff&&identity==t.S("assigned"));
   row["helper"]=staff&&Guest(t,identity,"staff")&&t.S("status")=="Claimed";
   rows.Add(row);
   if(t.N("id")==a.N("ticket")){
    selected=(D)Parse(Json(row));row=selected;
    if(staff&&Live()){
     var online=Snap.Rows("players").FirstOrDefault(p=>MemberId(p.S("ref"))==t.S("member"));
     if(online!=null)row["ref"]=online.S("ref");
    }
    bool manage=staff&&t.S("status")=="Claimed"&&(owner||row.B("mine"));
    row["canManage"]=manage;
    row["participants"]=t.Rows("participants").Select(g=>O("name",g.S("name"),"scope",g.S("scope"),"token",manage?g.S("token"):"")).ToArray();
    if(manage&&Live())row["candidates"]=Snap.Rows("players").Where(p=>Available(t,MemberId(p.S("ref")),identity))
     .Select(p=>O("name",p.S("name"),"id",p.Get("id"),"ref",p.S("ref"),"scope",ReportStaff(p)?"staff":"player")).ToArray();
    row["thread"]=t.Rows("thread").Where(m=>staff||m.S("kind")!="note").Select(m=>Bubble(m,identity,t.S("member"),staff&&owner)).ToArray();
   }
  }
  return O("rows",rows,"selected",selected);
 }
 static readonly Dictionary<string,long> DeskLimits=new Dictionary<string,long>();
 static void ThrottleDesk(string key,long ms){
  long now=Now(),until;
  Must(!DeskLimits.TryGetValue(key,out until)||until<=now,"Please wait before sending again.");
  if(DeskLimits.Count>500)foreach(var k in DeskLimits.Where(x=>x.Value<=now).Select(x=>x.Key).ToArray())DeskLimits.Remove(k);
  DeskLimits[key]=now+ms;
 }
 static object PlayerInbox(D envelope){
  var actor=envelope.S("actorRef");var player=Snap.Rows("players").FirstOrDefault(p=>p.S("ref")==actor);
  var identity=MemberId(actor);
  Must(Live()&&player!=null&&identity!="","Reconnect with a VI:MP license to open reports.");
  var a=envelope.Obj("request");
  if(a.S("action")=="read")return O("data",O("personal",true,"locale",Locale,"rights",new[]{"personal"},"who",player.S("name"),"phase","My reports","live",true,"alerts",Alerts(identity,false,a.N("seen")),"desk",Inbox(a,identity,false)));
  Must(a.S("action")=="create"||a.S("action")=="reply");
  return O("data",TicketChange(a,identity,player.S("name"),false,false));
 }
 static object TicketChange(D a,string identity,string who,bool staff,bool owner){
  var db=Support();string action=a.S("action");long now=Now();
  var next=O("notifications",db.A("notifications"),"alertSerial",db.N("alertSerial"),"read",db.Obj("read"),"serial",db.N("serial"),"chat",db.A("chat"),"tickets",new L(db.A("tickets")));
  var tickets=next.A("tickets");string text="",kind=staff?"staff":"player";
  if(action=="chat"){
   Must(staff);text=Valid(a.S("text"),800);
   ThrottleDesk("chat:"+identity,600);
   var chat=new L(db.A("chat"));chat.Add(O("seq",ChatEnd(chat)+1,"author",identity,"who",who,"time",now,"text",text,"kind","staff"));
   if(chat.Count>ChatRetention)chat.RemoveRange(0,chat.Count-ChatRetention);
   next["chat"]=chat;Save(DeskPath(),next);Desk=next;return true;
  }
  D t,guest=null;
  if(action=="create"){
   Must(!staff);
   string category=Valid(a.S("category"),40);
   Must(new[]{"Player report","Bug report","General assistance","Lost item","Vehicle issue","Rule violation","Other"}.Contains(category),"Choose a report category.");
   Must(db.Rows("tickets").Count(x=>x.S("member")==identity&&x.S("status")!="Closed")<3,"You already have three active reports.");
   if(tickets.Count>=150){
    var oldest=db.Rows("tickets").Where(x=>x.S("status")=="Closed").OrderBy(x=>x.N("updated")).FirstOrDefault();
    Must(oldest!=null,"Report queue full. Contact staff.");tickets.Remove(oldest);next["notifications"]=db.Rows("notifications").Where(n=>n.N("ticket")!=oldest.N("id")).Cast<object>().ToList();
   }
   text=Valid(a.S("text"),800);
   t=O("id",db.N("serial")+1,"status","Open","member",identity,"title",Valid(a.S("title"),80),"category",category,"reporter",who,"thread",new L());
   next["serial"]=t.N("id");tickets.Add(t);
  }else{
   var original=db.Rows("tickets").FirstOrDefault(x=>x.N("id")==a.N("ticket"));
   Must(original!=null&&(staff||PersonalAccess(original,identity)),"Report unavailable.");
   t=(D)Parse(Json(original));tickets[tickets.IndexOf(original)]=t;
   bool mine=t.S("assigned")==identity,open=t.S("status")=="Open",closed=t.S("status")=="Closed";
   if(action=="reply"||action=="note"){
    Must(!closed&&(action=="note"?staff:!staff||mine||(!open&&Guest(t,identity,"staff"))),"Claim the report before replying.");
    text=Valid(a.S("text"),800);if(action=="note")kind="note";
   }else{
    Must(staff);kind="event";
    if((action=="add"||action=="remove")&&!closed&&!open&&(mine||owner)){
     var guests=t.A("participants");t["participants"]=guests;
     if(action=="add"){
      var target=Live()?Snap.Rows("players").FirstOrDefault(p=>p.S("ref")==a.S("ref")):null;
      Must(target!=null&&guests.Count<20,"Player unavailable or report full.");
      var member=MemberId(target.S("ref"));
      var scope=ReportStaff(target)?"staff":"player";
      Must(Available(t,member,identity)&&scope==a.S("scope"),"Participant or role changed. Refresh the report.");
      guest=O("scope",scope,"name",target.S("name"),"member",member,"token",Token());
      guests.Add(guest);
      text="added "+guest.S("name")+(scope=="staff"?" as staff":" as a player");
     }else{
      guest=t.Rows("participants").FirstOrDefault(g=>g.S("token")==a.S("token"));
      Must(guest!=null,"Participant unavailable.");guests.Remove(guest);
      text="removed "+guest.S("name")+" from the report";
     }
    }
    else if(action=="claim"&&open){
     t["participants"]=t.Rows("participants").Where(g=>g.S("member")!=identity).Cast<object>().ToList();
     t.Set("assigned",identity).Set("agent",who).Set("status","Claimed");text="Claimed the report";}
    else if(action=="release"&&!closed&&!open&&(mine||owner)){t.Set("assigned","").Set("agent","").Set("status","Open");text="Released the report";}
    else if(action=="close"&&!closed&&(open||mine||owner)){t["status"]="Closed";text="Closed the report";}
    else if(action=="reopen"&&closed){
     Must(db.Rows("tickets").Count(x=>x.S("member")==t.S("member")&&x.S("status")!="Closed")<3,"Player already has three active reports.");
     t.Set("assigned","").Set("agent","").Set("status","Open");text="Reopened the report";
    }else throw new Notice("Report changed or assigned to another staff member.");
   }
  }
  ThrottleDesk((action=="create"?"create:":"ticket:")+identity,action=="create"?10000:staff?100:1500);
  var thread=t.A("thread");thread.Add(O("author",identity,"kind",kind,"time",now,"who",who,"text",text));
  if(thread.Count>60)thread.RemoveAt(1);
  if(kind!="note")t["updated"]=now;
  var recipients=new HashSet<string>();
  string label=action=="create"?"New report":action=="add"?"Added to report":staff?"Staff reply":"Player reply";
  if(action=="remove"){
   string removed=(guest.S("scope")=="staff"?"staff:":"")+guest.S("member");
   next["notifications"]=db.Rows("notifications").Where(n=>n.N("ticket")!=t.N("id")||n.S("to")!=removed).Cast<object>().ToList();
  }
  if(action=="create"||action=="reply"||action=="add"){
   if(action=="add")recipients.Add((guest.S("scope")=="staff"?"staff:":"")+guest.S("member"));
   else{
    if(!staff)recipients.Add("staff");
    if(action=="reply"){
     recipients.Add(t.S("member"));
     foreach(var g in t.Rows("participants"))recipients.Add((g.S("scope")=="staff"?"staff:":"")+g.S("member"));
     if(t.S("assigned")!="")recipients.Add("staff:"+t.S("assigned"));
    }
    recipients.Remove(identity);recipients.Remove("staff:"+identity);
    if(!staff)recipients.RemoveWhere(k=>k.StartsWith("staff:"));
   }
   var alerts=new L(next.A("notifications"));long seq=db.N("alertSerial");
   foreach(var dest in recipients)alerts.Insert(0,O("id",++seq,"to",dest,"ticket",t.N("id"),"time",now,"text",label+" #"+t.N("id")+" · "+t.S("title")));
   next.Set("notifications",alerts.Take(300).ToList()).Set("alertSerial",seq);
  }
  Save(DeskPath(),next);Desk=next;
  if(Live()&&Jobs.Count<48&&kind!="note"){
   if(!staff)Job("reportPing",O("text","Report #"+t.N("id")+(action=="create"?" opened":" · new reply")),"Reports");
   foreach(var target in Snap.Rows("players")){
    if(Jobs.Count>=48)break;
    string member=MemberId(target.S("ref"));
    bool helper=recipients.Contains("staff:"+member);
    if(helper||recipients.Contains(member)){
     Job("reportNotify",O("ref",target.S("ref"),"staff",helper,"text",label+" #"+t.N("id")+(helper?" · F11 Reports":" · /vxreport")),"Reports");
    }else if(staff&&action!="reply"&&action!="add"&&member==t.S("member"))
     Job("message",O("ref",target.S("ref"),"text","Report #"+t.N("id")+" updated · /vxreport"),"Reports");
   }
  }
  return t.N("id");
 }

 static object Bridge(string route,D a){
  if(route=="/admit"){
   Must(Running(),"Server offline");
   var decision=Admission(a);
   if(!decision.B("allow")&&(decision.S("kind")=="whitelist"||decision.S("kind")=="unlinked")&&a.S("name")!=""){
    lock(Gate){
     var attempt=O("name",a.S("name"),"license",a.S("license"),"kind",decision.B("manualOnly")?"missing":decision.S("kind"));
     var empty=new D();TrackPlayers(empty,O("attempts",new L{attempt}),Now());
     decision["recorded"]=true;
    }
   }
   return decision;
  }
  string[] rights;
  lock(Gate){
   Must(Running(),"Server offline");
   if(route=="/inbox")return PlayerInbox(a);
   if(route=="/sync"){
    foreach(string k in new[]{"players","resources","bans","results"})if(a.Get(k) is D&&a.Obj(k).Count==0)a[k]=new L();
    Must(a.Get("players") is L&&a.Get("resources") is L&&a.Get("bans") is L);
    Observe(a);
    foreach(string r in a.A("results").OfType<string>())Log("Bridge • "+r);
    var jobs=Jobs.Cast<D>().Where(x=>x.N("until")>=Now()).ToList();Jobs.Clear();
    if(a.B("staffSync")){
     var roles=new D();
     foreach(var p in Snap.Rows("players")){var r=Assigned(p.S("ref"));if(r!=null)roles[p.S("ref")]=r.ToDictionary(k=>k,k=>true);}
     var confined=new D();
     foreach(var p in Snap.Rows("players")){
      var id=p.S("ref");var key=MemberId(id);
      var j=State.Rows("jails").FirstOrDefault(x=>x.N("until")>Now()&&x.S("member")==key);
      if(j!=null)confined[id]=O("id",j.S("id"),"who",j.S("who"),"area",j.Obj("area"),"seconds",1+(j.N("until")-Now())/1000,"reason",j.S("reason"));
     }
     jobs.Insert(0,O("op","staffSync","jails",confined,"roles",roles,"locale",Locale,"policy",Policy(Community)));
    }
    return jobs;
   }
   Must(route=="/staff"&&Live());var group=Assigned(a.S("actorRef"));Must(group==null||group.Contains("open"));
   Must(Snap.Rows("players").Any(p=>p.S("ref")==a.S("actorRef")),"Player left");
   Must(!a.B("mapped")||group!=null,"Access changed");
   if(group!=null)rights=group;
   else{
    var ace="jail jailTime jailView jailEdit jailRelease coords healPlayer armourPlayer world joinHistory manualAccess offlineBan audit reports staffChat moderate ban announce resources resourceView restart schedule scheduleView licenses logs console".Split(' ').Where(r=>a.A("rights").Contains(r)).ToList();
    if(ace.Contains("resources"))ace.AddRange(new[]{"resourceView","resourceStart","resourceRestart","resourceStop"});
    if(ace.Any(k=>k.StartsWith("jail")))ace.Add("jailView");
    if(ace.Contains("ban"))ace.Add("banView");
    if(ace.Contains("schedule"))ace.Add("scheduleView");
    rights=ace.Concat(new[]{"view","players","monitor"}).Distinct().ToArray();
   }
  }
  return O("data",ActionFor("F11 "+Valid(a.S("who"),100),rights,a.Obj("request"),true,a.S("actorRef")));
 }
 // Count distinct accounts and linked game identities, never expose a login or session ID.
 static long FleetSeen=0;
 static L OnlineStaff(L players){
  var found=new Dictionary<string,D>(StringComparer.OrdinalIgnoreCase);
  foreach(var p in players.OfType<D>().Where(p=>p.B("onStaff"))){
   string key=MemberId(p.S("ref"));
   found[key!=""?key:"game:"+p.S("ref")]=O("name",p.S("name"),"id",p.Get("id"),"game",true);
  }
  long cutoff=Now()-60000;
  var accounts=Sessions.Where(x=>x.N("panelSeen")>=cutoff&&Active(x)).Select(x=>x.S("name")).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
  if(FleetSeen>=cutoff)accounts.Add("Fleet owner");
  foreach(string account in accounts){
   var u=User(account);if(u==null)continue;
   var g=Group(u.S("role"));if(g==null)continue;
   var member=u.S("member");string key=member!=""?member:"web:"+account;
   D row;
   if(!found.TryGetValue(key,out row)){
    var link=member==""?null:Staff.Rows("members").FirstOrDefault(x=>x.S("id")==member);
    row=O("name",link==null?"":link.S("name"));found[key]=row;
   }
   row.Set("web",true).Set("role",g.S("name"));
  }
  return found.Values.Cast<object>().ToList();
 }
 static D Status(string who,string[] rights,D a,bool game,string actorRef=""){
  lock(Gate){
   Func<string,bool> can=r=>rights.Contains(r);bool live=Live();string page=a.S("page");long cursor=a.S("instance")!=""&&a.S("instance")!=Instance?0:a.N("cursor");
   var players=new L();
   if(live&&can("players"))foreach(var p in Snap.Rows("players")){
    var row=O("id",p.Get("id"),"name",p.S("name"),"ref",p.S("ref"),"ping",p.Get("ping"),"since",p.N("since"));
    if(can("staffOnline"))row["onStaff"]=p.B("aceStaff")||(Assigned(p.S("ref"))??new string[0]).Contains("open");
    if(can("staff"))row["member"]=MemberId(p.S("ref"));
    players.Add(row);
   }
   var m=Maintenance();var mem=Memory();var links=new L();
   if(can("resourceCheck"))foreach(var link in State.Rows("links")){
    var item=new D();foreach(var k in "name repo tag latest extra error checked folder partial source".Split(' '))item[k]=link.Get(k);
    if(can("resourceUpdates"))item["backup"]=link.Obj("previous").S("id");
    else item=O("name",link.S("name"),"tag",link.S("tag"),"latest",link.S("latest"),"source",link.S("source"),"error",link.S("error")==""?"":"Check failed");
    links.Add(item);
   }
   var logs=Logs.Cast<D>().Where(x=>x.N("id")>cursor).ToList();int limit=game?40:400;
   string phase=Retry>0?"Recovering":Stopping?"Stopping":Manager!=""&&Identity==""?"Checking":!Running()?"Offline":live?"Online":"Waiting for bridge";
   var state=O("world",live?Snap.Obj("world"):null,"listing",ListingStatus(),"locale",Locale,"who",who,"rights",rights,"live",live,"phase",phase,"uptime",Running()?Math.Max(1,(Now()-Started)/1000):0,
    "count",live?Snap.A("players").Count:0,"origin",can("staff")||can("updates")?Origin:"","host",O("total",mem.total,"free",mem.free,"cores",Environment.ProcessorCount),"players",players,
    "resources",live&&can("resourceView")?Snap.A("resources"):can("resourceView")?Inventory():new L(),"bans",live&&can("banView")?Snap.A("bans"):new L(),"max",live?Snap.Get("max"):0,
    "times",can("scheduleView")?State.A("times"):new L(),"broadcasts",can("schedule")?State.A("broadcasts"):new L(),
    "audit",new L(),
    "community",can("owner")||can("messages")||can("whitelist")||can("manualAccess")||can("joinHistory")?CommunityView(rights,page):null,
    "staff",can("staff")?StaffView(rights,game?(Linked(MemberId(actorRef))??new D()).S("name"):who,MemberId(actorRef)):null,
    "logs",can("logs")&&(page==""||page=="Console"||page=="Overview")?logs.Skip(Math.Max(0,logs.Count-limit)).ToArray():new D[0],
    "links",links,"versions",m.Get("summary"),"maintenance",can("updates")?m:can("serverBuild")?O("serverPolicy",m.Get("serverPolicy"),"nativeWindows",m.B("nativeWindows"),"running",m.B("running"),"checking",m.B("checking"),"channel",Channel(),"version",InstalledVersion(),"serverTag",m.S("serverTag"),"serverNote",m.S("serverNote"),"summary",m.Get("summary")):null,"busy",Busy,"clock",Now(),
    "events",Events.Cast<D>().Where(x=>can("monitor")&&(x.S("kind")!="player"||can("players"))).Where(x=>x.S("kind")!="resource"||can("resourceView")).Take(page!=""&&page!="Monitor"&&page!="Activity"?4:game?30:150).ToArray(),
    "peak",Peak,"bridgeAge",Ping==0?null:(object)(Now()-Ping),"countdown",Due==0?null:(object)Due,
    "samples",!can("monitor")||page!=""&&page!="Monitor"?new D[0]:Samples.Cast<D>().Skip(game?Math.Max(0,Samples.Count-30):0).Select(x=>O("time",x.Get("time"),"players",x.Get("players"),"running",can("resourceView")?x.Get("running"):null,"memory",x.Get("memory"))).ToArray());
   if(page=="Settings"&&!game&&can("owner"))state["usageChoice"]=ReportChoice();
   if(page=="Resources"&&can("resourceView"))IncludeCommands(state);
   if(can("updates")||can("serverBuild")||can("resourceCheck")||can("resourceBrowse"))state["github"]=GitStatus();
   if(can("staffOnline"))state["onlineStaff"]=OnlineStaff(players);
   if(can("jailView")){
    state["areas"]=State.A("areas");state["exits"]=State.A("exits");
    if(page=="Jail")state["jails"]=State.Rows("jails").Select(j=>O("id",j.S("id"),"name",j.S("name"),"area",j.Obj("area").S("name"),"exit",j.Obj("area").S("exit"),"changes",j.A("changes"),"reason",j.S("reason"),"who",j.S("who"),"until",j.N("until"),"time",j.N("time"))).ToArray();
   }
   if(page=="Warnings"&&can("warnings"))state["warnings"]=State.Rows("playerHistory").Where(x=>x.S("op")=="warn").Take(300)
    .Select(x=>O("time",x.N("time"),"who",x.S("who"),"text",x.S("text"),"name",x.S("name")!=""?x.S("name"):(Known(x.S("member"))??new D()).S("name"))).ToArray();
   if(page=="Bans"&&can("banView"))
    state["offlineBans"]=Community.Rows("offlineBans").Where(ActiveBan).Select(b=>O("name",b.S("name"),"ref",b.S("ref"),"text",b.S("text"),"staff",b.S("staff"),"expires",b.N("expires"))).ToArray();
   if(page=="Activity"&&can("audit")){
    state["audit"]=State.Rows("audit").Select(x=>{
     string entry=x.S("event");
     if(entry.StartsWith("message ",StringComparison.Ordinal))entry=entry.Split(new[]{" • "},StringSplitOptions.None)[0];
     return O("time",x.N("time"),"who",x.S("who"),"event",entry);
    }).ToArray();
    if(can("reports"))state["reportEvents"]=Support().Rows("tickets").SelectMany(t=>t.Rows("thread")
     .Where(msg=>msg.S("kind")=="event").Select(msg=>O("time",msg.N("time"),"actor",msg.S("who"),"detail",msg.S("text")+" #"+t.N("id"))))
     .OrderByDescending(e=>e.N("time")).ToArray();
    if(can("joinHistory"))state["connections"]=State.Rows("attempts").Select(t=>O("time",t.N("time"),"name",t.S("name"),"kind",t.S("kind"))).ToArray();
    var records=new List<D>();
    foreach(var log in (D[])state["audit"]){
     string message=log.S("event");
     string category=Regex.IsMatch(message,"^(ban|warn|unban|kick|message|offlineBan|offlineRevoke|Added)")?"Moderation":
      Regex.IsMatch(message,"^(access|saveWhitelist|saveMessages|discord|group|web|member)")?"Access":
      Regex.IsMatch(message,"^(resource|refresh|apply|rollback|link|unlink|Installed)")?"Resources":"Staff";
     records.Add(O("time",log.N("time"),"actor",log.S("who"),"kind",category,"detail",message));
    }
    if(can("reports"))foreach(var e in (D[])state["reportEvents"])records.Add(e.Set("kind","Reports"));
    if(can("joinHistory"))foreach(var e in (D[])state["connections"])records.Add(O("time",e.N("time"),"kind","Connections","actor",e.S("name"),"detail",e.S("kind")));
    foreach(var e in Events.Cast<D>()){
     string kind=e.S("kind");
     if(!can("monitor")||kind=="resource"&&!can("resourceView")||kind=="player"&&(!can("players")||can("joinHistory")&&e.S("message")=="Joined"))continue;
     records.Add(O("time",e.N("time"),"actor",e.S("label"),"detail",e.S("message"),"kind",kind=="player"?"Connections":kind=="resource"?"Resources":"Server"));
    }
    string filter=a.S("category"),search=Cut(a.S("search"),120);
    var result=records.Where(x=>(filter==""||filter=="All"||filter==x.S("kind"))&&x.N("time")>=a.N("from")&&x.N("time")<a.N("to",long.MaxValue)
     &&(x.S("actor")+" "+x.S("detail")+" "+x.S("kind")).IndexOf(search,StringComparison.OrdinalIgnoreCase)>=0).OrderByDescending(x=>x.N("time")).ToArray();
    state.Remove("reportEvents");state.Remove("connections");state["audit"]=new L();state["events"]=new L();
    state.Set("timeline",result.Skip((int)Math.Min(100000,Math.Max(0,a.N("offset")))).Take(40).ToArray()).Set("matches",result.Length).Set("requestKey",Cut(a.S("requestKey"),64));
   }
   if(can("reports")){
    state["alerts"]=Alerts(StaffIdentity(who,actorRef),true,a.N("seen"));
    state["openReports"]=Support().Rows("tickets").Count(t=>t.S("status")=="Open");
    if(page=="Reports")state["desk"]=Inbox(a,StaffIdentity(who,actorRef),true,can("owner"));
   }
   if(can("staffChat")){
    var chat=Support().A("chat");
    state["chatTime"]=chat.Count==0?0:((D)chat.Last()).N("time");
    if(page=="Staff chat")ChatPage(state,chat,StaffIdentity(who,actorRef),a.N("chatStart"),can("owner"));
   }
   if(!game)state["instance"]=Instance;
   return state;
  }
 }
static void RecordPlayer(string id,string who,string op,string text){
  lock(Gate){
   var key=MemberId(id);if(key=="")return;
   var list=State.A("playerHistory");State["playerHistory"]=list;
   list.Insert(0,O("name",(Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==id)??new D()).S("name"),"member",key,"time",Now(),"who",who,"op",op,"text",text));
   if(list.Count>2000)list.RemoveAt(list.Count-1);
  }
 }
 static object Profile(string who,string[] rights,D a){
  lock(Gate){
   Func<string,bool> can=k=>rights.Contains(k);
   Must(can("players"));string id=a.S("ref");
   bool offline=a.S("offlineKey")!="";
   if(offline)Must(can("offlineBan")&&can("ban")&&id=="");
   var p=offline?Known(a.S("offlineKey")):Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==id);
   Must(p!=null&&(offline||Live()),"Player left");
   string hash=offline?p.S("key"):MemberId(id);
   if(offline)Must(!Live()||!Snap.Rows("players").Any(x=>MemberId(x.S("ref"))==hash),"Player online. Refresh Players.");
   if(a.S("op")=="playerNote"){
    Must(can("moderate"));Must(hash!="","License unavailable");
    var note=Valid(a.S("text"),240);
    if(offline){
     var list=State.A("playerHistory");State["playerHistory"]=list;
     list.Insert(0,O("name",p.S("name"),"member",hash,"time",Now(),"who",who,"op","note","text",note));
     if(list.Count>2000)list.RemoveAt(list.Count-1);
    }else RecordPlayer(id,who,"note",note);
    try{Audit(who,"Added player note · "+p.S("name"));}catch{State.A("playerHistory").RemoveAt(0);throw;}
    return "Note saved";
   }
   var d=O("name",p.S("name"),"id",p.Get("id"),"ref",id,"ping",p.Get("ping"),"since",p.N("since"),"clock",Now(),
      "notes",hash!=""&&can("moderate"));
   if(offline){
    d.Set("offlineKey",hash).Set("seen",p.N("seen")).Set("joined",p.B("joined"));
    var ban=Community.Rows("offlineBans").FirstOrDefault(x=>ActiveBan(x)&&x.S("key")==hash);
    if(ban!=null)d.Set("banRef",ban.S("ref")).Set("banText",ban.S("text"));
   }else{
    if(can("licenses"))d.Set("license",License(id)).Set("discord",DiscordId(Snap.Obj("discord").S(id)));
    foreach(var k in new[]{"bucket","health","maxHealth","armour","maxArmour"})d[k]=p.Get(k);
    if(can("teleport"))d["coords"]=p.S("coords");
    var member=(User(who)??new D()).S("member");
    d["canMove"]=member!=""&&hash!=member&&Snap.Rows("players").Any(x=>MemberId(x.S("ref"))==member);
   }
   if(can("staff")){
    var m=Staff.Rows("members").FirstOrDefault(x=>x.S("id")==hash);
    var g=Group(m==null?(offline?"":DiscordGroup(id)):m.S("group"));
    if(g!=null)d.Set("group",g.S("name")).Set("source",m==null?"Discord":"Manual");
    else if(!offline&&p.B("aceStaff"))d.Set("group","ACE").Set("source","Server");
   }
   if(hash!=""&&can("jailView")){
    var jail=State.Rows("jails").FirstOrDefault(x=>x.S("member")==hash&&x.N("until")>Now());
    if(jail!=null)d.Set("sentence",jail.S("id")).Set("until",jail.N("until"));
   }
   if(can("whitelist")||can("manualAccess")){
    var entry=Community.Rows("entries").FirstOrDefault(x=>x.S("hash")==hash);
    d["access"]=entry==null?"No override":entry.B("allow")?"Allowed":"Blocked";
   }
   if(hash!=""&&(can("moderate")||can("audit")||can("banView")||can("jailView")||can("warnings"))){
    d["history"]=State.Rows("playerHistory").Where(x=>x.S("member")==hash&&(can("audit")||can(x.S("op")=="ban"?"banView":x.S("op")=="jail"?"jailView":x.S("op")=="warn"?"warnings":"moderate")))
      .Take(60).Select(x=>O("time",x.N("time"),"who",x.S("who"),"op",x.S("op"),"text",x.S("text"))).ToArray();
   }
   return d;
  }
 }

 static object ActionFor(string who,string[] rights,D a,bool game,string actorRef=""){
  var op=Valid(a.S("op"),24);Action<string> need=r=>Must(rights.Contains(r));
  if(op.StartsWith("lib",StringComparison.Ordinal)){Must(!game,"Web panel only");need(op=="libList"||op=="libInfo"?"resourceBrowse":op=="libConfig"||op=="libSave"?"resourceSetup":"installResources");if(a.B("start"))need("resourceStart");return LibraryAction(who,a,rights.Contains("owner"));}
  if(op=="offlineSearch"||op=="offlineBan"||op=="offlineRevoke"){
   need("ban");need("offlineBan");return OfflineAction(who,a);
  }
  if(op=="dismissAttempt"){
   need("manualAccess");need("joinHistory");
   lock(Gate){
    var id=Valid(a.S("id"),64);
    var row=State.Rows("attempts").FirstOrDefault(x=>x.S("attemptId")==id);
    Must(row!=null,"No matching entries.");
    row["dismissed"]=true;Save(StateFile,State);Audit(who,"dismissAttempt "+row.S("name"));return "Saved";
   }
  }
  if(op=="removeMessage"){
   need("owner");lock(Gate)return RemoveMessage(a,who);
  }
  if(op=="desk"){
   need(a.S("action")=="chat"?"staffChat":"reports");
   lock(Gate)return TicketChange(a,StaffIdentity(who,actorRef),who,true,rights.Contains("owner"));
  }
  if(op=="profile"||op=="playerNote")return Profile(who,rights,a);
  if(op=="usageSave"){Must(!game);need("owner");return SaveReport(a);}
  if(op=="resourceCommands"){need("resourceView");return ResourceCommands(a.S("name"));}
  if(op=="state")return Status(who,rights,a,game,actorRef);
  if(new[]{"discordConnect","discordRefresh","discordRemove","saveWhitelist","accessAdd","accessRemove","saveMessages"}.Contains(op))return CommunityAction(who,rights,a,game);
  if(new[]{"discordMap","webCreate","webRole","webRemove","groupSave","groupDelete","memberRemove","memberAssign"}.Contains(op)){
   need("staff");return StaffChange(who,rights,a,actorRef);
  }
  if("serverVerify serverPolicy panelPolicy versions paths selfUpdate serverUpdate serverChannel cfgRead cfgSave cfgOptions link unlink preview apply rollback check protect compare discover".Split(' ').Contains(op)){
   if(op.StartsWith("cfg",StringComparison.Ordinal)){
    need("cfg");Must(!game,"Editor only available in web panel");
    if(op=="cfgOptions"&&a.B("history"))lock(OptionsLock)return RecentGuide(a.B("refresh"));
   }else if(op=="serverVerify"||op=="serverUpdate"){Must(!game,"Web panel only");need("serverBuild");}
   else if(op=="serverChannel"||op=="serverPolicy"||op=="versions"&&a.S("target")=="server")need("serverBuild");
   else if(op=="panelPolicy"){Must(!game);need("updates");need("owner");}
   else if(op=="check"){need("resourceCheck");lock(Gate)NextCommandScan=Math.Min(NextCommandScan,Now());}
   else if("link unlink preview apply rollback protect compare discover".Split(' ').Contains(op)){Must(!game,"Web panel only");need("resourceUpdates");}
   else need("updates");
   return UpdateAction(who,a);
  }
  if(new[]{"healPlayer","armourPlayer","teleport","bring","passenger","revivePlayer"}.Contains(op)){
   need(op);lock(Gate){
    string target=Valid(a.S("ref"),90);
    var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==target);
    Must(Live()&&p!=null,"Player left");
    if(op=="teleport"||op=="bring"||op=="passenger"){
     Must(!game);
     var member=(User(who)??new D()).S("member");
     var actor=Snap.Rows("players").FirstOrDefault(x=>member!=""&&MemberId(x.S("ref"))==member);
     Must(actor!=null&&actor.S("ref")!=target,"Player unavailable");
     actorRef=actor.S("ref");
    }
    Job(op,O("ref",target,"actorRef",actorRef),who);
    Audit(who,op+" "+p.S("name"));return "Request sent";
   }
  }
  if(op=="jailSave"||op=="jail"||op=="jailRelease"||op=="jailTime"){
   lock(Gate){
    string table=op=="jailSave"&&a.B("exitPoint")?"exits":"areas";var areas=State.A(table);var list=State.A("jails");string detailJ;
    if(op=="jailSave"){
     need("jailEdit");
     var old=areas.OfType<D>().FirstOrDefault(x=>x.S("id")==a.S("id"));
     Must(old!=null||a.S("id")==""&&areas.Count<32,"Invalid location");
     var area=O("name",Valid(a.S("name"),50),"id",old==null?Id():old.S("id"));
     foreach(string k in (table=="areas"?"x y z radius":"x y z").Split(' ')){
      double v;
      Must(double.TryParse(a.S(k),System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out v)&&Math.Abs(v)<=20000&&(k!="radius"||v>=2&&v<=500),"Invalid coordinates or radius");
      area[k]=v;
     }
     if(old!=null)areas[areas.IndexOf(old)]=area;else areas.Add(area);
     State[table]=areas;detailJ=table+" "+area.S("name");
    }else if(op=="jailRelease"||op=="jailTime"){
     need(op);var j=list.OfType<D>().FirstOrDefault(x=>x.S("id")==a.S("id")&&x.N("until")>Now());
     Must(j!=null,"Sentence ended");
     string reason=Valid(a.S("text"),180);
     long before=j.N("until"),after=Now();
     if(op=="jailTime"){
      int delta;Must(int.TryParse(a.S("minutes"),out delta)&&delta!=0&&delta>=-1440&&delta<=1440,"Invalid adjustment");
      after=before+delta*60000L;
      Must(after>Now()&&after<=Now()+1440*60000L,"Invalid adjustment");
     }
     var changes=j.A("changes");
     changes.Insert(0,O("who",who,"reason",reason,"time",Now(),"before",before,"after",after,"release",op=="jailRelease"));
     j.Set("until",after).Set("changes",changes);
     detailJ=j.S("name")+" "+j.S("id")+" "+before+" -> "+after+" "+reason;
     var history=State.A("playerHistory");
     history.Insert(0,O("member",j.S("member"),"name",j.S("name"),"op","jail","text",op+" "+(op=="jailTime"?a.S("minutes")+" min ":"")+reason,"who",who,"time",Now()));
     if(history.Count>2000)history.RemoveAt(history.Count-1);State["playerHistory"]=history;
    }else{
     need("jail");var id=a.S("ref");var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==id);
     Must(Live()&&p!=null&&actorRef!=id,"Player unavailable");
     var key=MemberId(id);Must(key!=""&&!list.OfType<D>().Any(x=>x.S("member")==key&&x.N("until")>Now()),"License unavailable or already jailed");
     var area=areas.OfType<D>().FirstOrDefault(x=>a.S("area")==""||x.S("id")==a.S("area"));
     Must(area!=null,"Configure a jail location first");
     var exit=State.Rows("exits").FirstOrDefault(x=>x.S("id")==a.S("exitId")) ??
       (a.S("exitId")==""?State.Rows("exits").FirstOrDefault(x=>x.S("id")==area.S("id"))??State.Rows("exits").FirstOrDefault():null);
     Must(exit!=null,"Configure an exit point first");
     area=(D)Parse(Json(area));
     foreach(var k in new[]{"x","y","z"})area["e"+k]=exit.Get(k);
     area["exit"]=exit.S("name");
     int minutes;Must(int.TryParse(a.S("minutes"),out minutes)&&minutes>=1&&minutes<=1440,"1–1440 minutes");
     var reason=Valid(a.S("text"),180);
     list.Insert(0,O("id",Id(),"member",key,"name",p.S("name"),"area",area,"reason",reason,"who",who,"time",Now(),"until",Now()+minutes*60000L));
     var ended=list.OfType<D>().LastOrDefault(x=>x.N("until")<=Now());if(list.Count>500&&ended!=null)list.Remove(ended);
     State["jails"]=list;detailJ=p.S("name")+" "+area.S("name")+" -> "+exit.S("name")+" "+minutes+" min "+reason;RecordPlayer(id,who,op,detailJ);
    }
    Save(StateFile,State);Audit(who,op+" "+detailJ);return "Saved";
   }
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
   // Empty Lua tables can arrive as JSON objects after an F11 round trip.
   if(game)foreach(string key in new[]{"times","broadcasts"})
    if(a.Get(key) is D&&a.Obj(key).Count==0)a[key]=new L();
   Must(a.Get("times") is L&&a.Get("broadcasts") is L&&a.A("times").Count<=24&&a.A("broadcasts").Count<=24,"Limit 24 entries per list");
   var times=a.A("times").Cast<string>().Select(time).Distinct().OrderBy(x=>x).ToList();
   var broadcasts=a.A("broadcasts").Cast<D>().Select(b=>(object)O("time",time(b.S("time")),"text",Valid(b.S("text")))).ToList();
   lock(Gate){State["times"]=times.Cast<object>().ToList();State["broadcasts"]=broadcasts;}detail=String.Join(", ",times);
}else if(op=="world"){
   need("world");
   var w=Snap.Obj("world");
   var provider=a.S("provider");var h=a.S("hour");var m=a.S("minute");var weather=a.S("weather");
   Must(Live()&&w.S("blocked")==""&&w.S("provider")==provider&&(provider=="VI:MP"||provider=="vimp-timeweather"),"World controller not available");
   Must(Regex.IsMatch(h,@"\A(?:[01]\d|2[0-3])\z")&&Regex.IsMatch(m,@"\A[0-5][0-9]\z"),"Use 24-hour time");
   Must(weather==""||(weather=="auto"&&provider=="vimp-timeweather")||"am_highpressure am_highpressure_cool am_clear am_clear_cool am_sunny am_scattered_clouds am_clouds am_mixed am_mixed_heavy am_overcast_light am_overcast_bright am_overcast am_haze am_haze_cool am_veryhaze am_misty am_patchymist am_fog am_veryfoggy am_seafog am_drizzle am_shower am_heavyshowera am_heavyshowerb am_rain am_heavyrain am_convection am_thunder am_thunder_lightning am_thunder_storm am_tropical_storm am_hurricane sandstorm highpressure sunny misty fog clouds overcastdark drizzle rain thunder thunderstorm hurricane shower".Split(' ').Contains(weather),"Invalid weather");
   Must(a.B("setTime")||weather!="","No change");
   detail=(a.B("setTime")?h+":"+m:"keep time")+" "+weather;
   Job("world",O("provider",provider,"hour",int.Parse(h),"minute",int.Parse(m),"setTime",a.B("setTime"),"weather",weather),who);
   response="World change queued";

  }else if(op=="announce"){need("announce");detail=Valid(a.S("text"));Job(op,O("text",detail),who);}
  else if(op=="resource"){
   string name=Valid(a.S("name"),100),verb=a.S("verb");
   need(verb=="stop"?"resourceStop":verb=="restart"?"resourceRestart":"resourceStart");
   if(verb=="ensure")need("resourceRestart");
   Must(new[]{"start","stop","ensure","restart"}.Contains(verb)&&Regex.IsMatch(name,@"^[\w-][\w.-]*$")&&!OwnResource(name)&&Snap.Rows("resources").Any(r=>r.S("name")==name),"Invalid or protected resource");
   Job(op,O("name",name,"verb",verb),who);detail=verb+" "+name;
  }else if(op=="refresh"){Must(rights.Contains("resourceCheck")||rights.Contains("resourceStart"));Job(op,new D(),who);}
  else if(new[]{"kick","warn","message","ban"}.Contains(op)){
   need(op=="ban"?"ban":"moderate");var p=Snap.Rows("players").FirstOrDefault(x=>x.S("ref")==a.S("ref"));Must(p!=null,"Player left");
   string text=Valid(a.S("text"));int hours=0;
   if(a.Get("hours")!=null)Must(int.TryParse(Convert.ToString(a.Get("hours")),out hours)&&hours>=0&&hours<=87600,"Invalid duration");
   Job(op,O("ref",p.S("ref"),"text",text,"hours",hours),who);
   if(op!="message")RecordPlayer(p.S("ref"),who,op,text);
   detail=p.S("name")+" #"+p.Get("id")+(op=="message"?"":" • "+text);
  }else if(op=="unban"){need("ban");string target=Valid(a.S("ref"),80);var entry=Snap.Rows("bans").FirstOrDefault(x=>x.S("ref")==target);Must(entry!=null,"Ban no longer active.");detail=entry.S("name");Job(op,O("ref",target),who);}
  else throw new Notice("Unknown operation");
  Audit(who,op+" "+detail);return response;
 }

}
