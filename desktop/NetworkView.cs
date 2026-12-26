using System;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using L=System.Collections.Generic.List<object>;
public static partial class BM {
 static object NetworkView(){
  var rows=new L();var nodes=new Dictionary<int,string>();
  var games=new Dictionary<int,string>();
  nodes[OwnerPort]="Local manager and owner";
  if(C.B("direct")||C.B("tunnel"))nodes[PanelPort]="Staff HTTPS / tunnel";
  if(AutoTls)nodes[80]="Certificate validation (shared)";
  foreach(var file in NodeFiles()){
   var n=Read(file);
   games[(int)n.N("port")]=P(n.S("root"),"vimp-server.exe");
   nodes[(int)n.N("port")]=n.S("name")+" · game";
   nodes[(int)n.N("bridgePort")]=n.S("name")+" · private bridge";
  }
  var ports=new HashSet<string>();var errors=new List<string>();
  Func<int,string,string> link=(port,proto)=>nodes.ContainsKey(port)&&(proto!="UDP"||nodes[port].EndsWith(" · game"))?nodes[port]:"";
  foreach(var proto in new[]{"TCP","UDP"}){
   try{
    var net=IPGlobalProperties.GetIPGlobalProperties();
    foreach(var ep in proto=="TCP"?net.GetActiveTcpListeners():net.GetActiveUdpListeners()){
     ports.Add(proto+ep.Port);
     rows.Add(O("kind","Socket","proto",proto,"port",ep.Port,"name",ep.Address.ToString(),"server",link(ep.Port,proto),"status",IPAddress.IsLoopback(ep.Address)?"Loopback":proto=="TCP"?"Listening":"Bound"));
    }
   }catch{errors.Add(proto+" sockets unavailable");}
  }
  int skipped=0;
  try{
   dynamic fw=Activator.CreateInstance(Type.GetTypeFromProgID("HNetCfg.FwPolicy2"));
   int current=fw.CurrentProfileTypes;
   foreach(dynamic rule in fw.Rules){
    try{
     if(!rule.Enabled||(int)rule.Direction!=1)continue;
     int code=rule.Protocol,profiles=rule.Profiles;
     string proto=code==6?"TCP":code==17?"UDP":code==256?"Any":"IP "+code;
     string port=(code==6||code==17)?rule.LocalPorts:null;
     string name=rule.Name??"",program=rule.ApplicationName??"";
     bool vx=Regex.IsMatch(name+" "+program,@"VxAdmin|VxConsole|BMConsole|VI[:\-]?MP",RegexOptions.IgnoreCase);
     bool allow=(int)rule.Action==1;
     foreach(var raw in (String.IsNullOrEmpty(port)?"*":port).Split(',')){
      int num;bool single=int.TryParse(raw.Trim(),out num);
      string server=single?link(num,proto):"";
      bool mismatch=games.ContainsKey(num)&&program!=""&&program!="*"&&!String.Equals(Environment.ExpandEnvironmentVariables(program.Trim('"')),games[num],StringComparison.OrdinalIgnoreCase);
      if(mismatch)server="Different program on "+num;
      bool previous=single&&num==C.N("previousPanelPort")&&num!=PanelPort;
      if(previous&&server=="")server="Previous panel port";
      bool review=vx&&allow&&single&&(previous||mismatch||server==""||server.Contains("private bridge")||num==OwnerPort);
      string status=(allow?"Allow":"Block")+((profiles&current)==0?" · other profile":"")+(single?(ports.Contains(proto+num)?" · in use":" · idle"):"");
      rows.Add(O("kind","Rule","proto",proto,"port",raw,"name",name,"server",server,"status",status,"review",review,"program",System.IO.Path.GetFileName(program),"vx",vx));
     }
    }catch{skipped++;}
   }
  }catch{errors.Add("Windows Firewall rules unavailable. Check Windows Firewall locally.");}
  if(skipped>0)errors.Add(skipped+" rules could not be read");
  return O("rows",rows,"warning",String.Join(" · ",errors));
 }
}
