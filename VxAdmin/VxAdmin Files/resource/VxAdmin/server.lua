local res=GetCurrentResourceName()
local cfg
local function reloadPair()
    local ok,value=pcall(json.decode,LoadResourceFile(res,'bridge.json') or '')
    if not ok or type(value)~='table' or type(value.port)~='number' or type(value.key)~='string' then return false end
    cfg=value
    return true
end
local roles,validUntil={},0
local pending,refs,limits,flight={}, {}, {}, {}
local seq=0
local function nextRef()
    seq=seq+1
    return tostring(os.time())..'-'..tostring(GetGameTimer())..'-'..tostring(seq)
end
local function ref(id)
    refs[id]=refs[id] or nextRef()
    return refs[id]
end
local function post(route,data,cb)
    PerformHttpRequest('http://127.0.0.1:'..cfg.port..route,function(code,body,headers,err)
        local ok,result=pcall(json.decode,body or err or '')
        if not ok or type(result)~='table' then cb(nil,code) else cb(result,code) end
    end,'POST',json.encode(data),{['Content-Type']='application/json',Authorization='Bearer '..cfg.key},{followLocation=false})
end
local bans=json.decode(GetResourceKvpString('bans') or '[]')
local function persist() SetResourceKvp('bans',json.encode(bans)) end
local function prune()
    for i=#bans,1,-1 do
        if bans[i].expires>0 and bans[i].expires<=os.time()*1000 then table.remove(bans,i) persist() end
    end
end
local defaults={
    checking='Checking access for $user…',
    unavailable='Access checks are temporarily unavailable. Please try again shortly.',
    whitelist='$user, you need a whitelist role to join. $invite',
    unlinked='$user, VI:MP did not send a verified Discord ID. Quit the game, update your client, check Settings → Discord account in the launcher and launch directly into this server.',
    blocked='Access denied by $Staff. $reason',
    ban='$user, you were banned by $Staff. $reason · $duration',
    kick='$user, you were kicked by $Staff. $reason',
    warn='Warning from $Staff · $reason',message='$Staff · $reason'
}
local policy={}
local function formatNotice(kind,name,staff,reason,expires,settings)
    local conf=settings or policy
    local template=(conf.messages or {})[kind] or defaults[kind] or defaults.unavailable
    local duration='Permanent'
    if expires and expires>0 then
        local minutes=math.max(1,math.ceil((expires/1000-os.time())/60))
        local parts={}
        if minutes>=1440 then parts[#parts+1]=math.floor(minutes/1440)..'d' end
        if minutes%1440>=60 then parts[#parts+1]=math.floor(minutes%1440/60)..'h' end
        if minutes%60>0 then parts[#parts+1]=(minutes%60)..'m' end
        duration=table.concat(parts,' ')
    end
    local vars={user=name or 'Player',staff=staff or 'Server',reason=reason or '',invite=conf.invite or '',duration=duration}
    return (template:gsub('%$([A-Za-z]+)',function(tag)return vars[tag:lower()] end))
end
local function discordOf(id)
    local value=GetPlayerIdentifierByType(tonumber(id),'discord')
    if type(value)=='string' and value:match('^discord:%d+$') then return value end
end
local attempts={}
AddEventHandler('playerConnecting', function(name,deny,reply)
    local id=tonumber(source)
    local key=GetPlayerIdentifierByType(id,'license')
    local function declined(kind)
        if #attempts>=100 then table.remove(attempts,1) end
        attempts[#attempts+1]={name=name,license=key,kind=kind}
    end
    prune()
    for _,b in ipairs(bans) do
        if key and b.key==key then
            declined('ban')
            deny(formatNotice('ban',name,b.staff,b.text,b.expires))
            CancelEvent()
            return
        end
    end
    -- Read the persisted flag before the first sync as well as on resource restarts.
    if not reloadPair() then
        declined('unavailable')
        deny(formatNotice('unavailable',name))
        CancelEvent()
        return
    end
    if not cfg.gate and not policy.enabled then return end
    if not reply or not reply.defer then
        declined('unavailable')
        deny(formatNotice('unavailable',name))
        CancelEvent()
        return
    end
    local discord=discordOf(id)
    local finished=false
    local function complete(result)
        if finished then return end
        finished=true
        if result and result.allow==true then return reply.done() end
        result=result or {}
        if not result.recorded then declined(result.manualOnly and 'missing' or result.kind or 'unavailable') end
        reply.done(formatNotice(result.kind or 'unavailable',name,result.staff,result.reason,result.expires,result.messages and result or policy))
    end
    reply.defer()
    SetTimeout(9000,function()complete(nil)end)
    SetTimeout(0,function()
        if finished then return end
        reply.update(formatNotice('checking',name))
        post('/admit',{name=name,license=key,discord=discord},function(result,code)complete(code==200 and result or nil)end)
    end)
end)

AddEventHandler('playerDropped',function()
    local id=tostring(source)
    if flight[id] then TriggerClientEvent('VxAdmin:mask',-1,tonumber(id),false) end
    refs[id]=nil
    limits[id]=nil
    flight[id]=nil
end)
local confined={}
local function allowed(id,p)
    if GetGameTimer()>=validUntil then return false end
    local role=roles[refs[id]]
    if role then return role[p]==true end
    return IsPlayerAceAllowed(tonumber(id),res..'.'..p)
end
local powers,spawnAfter={},{}
local switches={god=true,stamina=true,ammo=true,noReload=true,steadyCam=true}
local weaponKeys={}
for id in ('63701876 29EB8AE0 362C337E 58A6DAA2 5875B5DC 7F0243FE 9FCAD864 A0F6D6A7 63900E61 B0942FB7 796A1F2A A96D4140 40C2BFB8 78F78BAD 5EA6E528 3B209582 42A2194A 9B877501 EDDA1BF8 241C85A2 817F229B 73C0E6BD F238661C 2E40179C A4C51AAE 218CBD7D 8A47693C 62315124 6EE185AC DD26FA33 E33BF980 3A7F4DE1 F6A49C8C D20C3144 A13BCF8E 298D4E30 1CDD313E 01B42DD9 5DD5E66D B371B958 E685E32F ACBF3E81 CF339C0D 77080F3E 5694B416 F6F083A9 2F824957 13A8DC79 3DB03763 C4E9D4ED D1882243 F2FB85F4 9C7767FE 7115D13A 1FEF3CBD 5DDF8E20 9A605B86 82ACE2D4 C24E18BF 517AB3F0 25EAE03C CECD88AB F591E1D5 A856495A 29E48687 304358ED E9578D10 8D6185FC 98E79C22 3BB4EDF6 F59F9D17 573FE73A D5B28DE0 92B24A47 4969611C D39BACD9 EC26DA4A BB98E9A9 1F1A340C 6B992EEE ED6E6008 72E7B75C 2EDAFB4B DC972F17 2ADA4BA0 25DCBACC FB1F3128 57DF654F CD41EFD4 027DF103 44B3E022 A17B7528 3DEF9F33 C64CC482 8A545EC9 6531E559 9B1C613C A120AF7B A6023444 EBA4BBDE A2FB1CAE D17E2826 665A20B5 CCCA787D 300AEA9F 0208AC5F 2B14D923 1D1EABBB 6D3C24F6 7B806ACE C35C9BF1 48281305 B77A8708 B46F4EFE 74FBF8D2 9BFBEA47 535741A4'):gmatch('%S+') do weaponKeys[id]=true end
local models={}
for key in ('ambulance ambulance2 aphid bmx cruiser crusher eboost erode lombike mobilityscooter nimbe scorcher tribike wheelchair cretacean fortune hemming inflatableflamingo inflatabletowring kayak marquis bombora dinghy lurepredator skivvy tao blade500 clarion nepa rhode speeder700gt squalo azure seashark sedna airgator seacab flatdeck pontoon calder dibnah seaenchantress shasa torlan yakuruna airbus bus2 coach rentalbus shuttle devanity impaler6 manana parkland sentinelclassic2 stanier55 sungrazer woodland akane blista2 vigero3 zion2 arcturus cypher dominator7 drafter fr36 futo penumbra penumbraff vectre hermes hustler slamvan raiden schutzen emerus thrax zorrusso jubilee paragon windsor2 buccaneer chino deviant dominator dominator9 dominatorclassic gauntlet4 gauntlet5 phoenix ruiner stallion transgressor tulip tulip2 vamos bandito bfinjection4 bison4 dominatorbuggy marshall mesa outlaw swamp wastelander bison bison1800 bison3800 bison900 bobcatxl caracara4x4 contender crawler declasse500 ganado kamacho montagnepu picador rancher rebel reclaimer reclaimerclassic riata riataclassic sandkingxt walton yosemite yosemite1500 animus asterope2 bogan buffalo buffalo6 chavosxs emperor feroci greta grouse impaler5 intruder lowline meritlx pmp700 primo schafter3 schafters stanier stanierg2 sugoi sultan tailgater2 vstr willard banshee carbonizzare comet7 cometretro coquette coquette4 elegy growler italirsx jugular neon cheetah2 coquette2 infernus2 lasso mambagt wymankitcar furia tempesta vitello aleutian allander astron baller2 baller8 cavalcade3 dorado dubsta granger granger3600lx gresleyxt hellion landstalker2 montagne montagnexl reblagts toros xls coastguard bulldozer crane digger dump telehandler baletrailer furrowtc2350 graintrailer sprayer spreader tractor2 firetruk2 216cstreamer buzzard dodo duster duster2 dzy dzy200 dzy80 jet jet2 mallard mammatus maverick nimbus seasparrow shamal supervolito swift volatus airtug forklift ripley apc cargobob lazer patriot3 rhino ridgway valkyrie alvinov1 avarus carbonrs cliffhanger double enduro esskey fcr lectro manchez nightblade2 pulsebike ragno sanchez sfb1000 sovereign107 zombieb brigade crake polmav riot blast blazer4 verus stockade freighttrailer quadtrailer traileradvert trailerbaggage1 trailerbaggage2 trailerboats1 trailerboats2 trailerboats3 trailerboats4 trailerboats5 trailerbox trailercar trailerfood trailerfuel trailergenerator trailergooseneck trailerjetfuel trailerlivestock trailermotorbike trailers trailersmall trailersmoker trailertip traileruld1 traileruld2 trailerwyman airmule freight freightcar freightgrain metromule metrotrain2 tankercar train traincar2 benson biff guardiantx2 hauler mb210 mule packer phantom3 rubble tiptruck towtruck caddy caddy2 golfcarthotrod iota muckspreader boxville burrito journey minivan moocher rumpo shifter speedo spritz taco trotter vivanite voyager youga2 yougaxl'):gmatch('%S+') do models[key]=true end
local skies={}
for key in ('am_highpressure am_highpressure_cool am_clear am_clear_cool am_sunny am_scattered_clouds am_clouds am_mixed am_mixed_heavy am_overcast_light am_overcast_bright am_overcast am_haze am_haze_cool am_veryhaze am_misty am_patchymist am_fog am_veryfoggy am_seafog am_drizzle am_shower am_heavyshowera am_heavyshowerb am_rain am_heavyrain am_convection am_thunder am_thunder_lightning am_thunder_storm am_tropical_storm am_hurricane sandstorm highpressure sunny misty fog clouds overcastdark drizzle rain thunder thunderstorm hurricane shower'):gmatch('%S+') do skies[key]=true end
local function grantEffects(id)
    local flags=powers[id]
    if not flags then return end
    if not GetPlayerName(id) then powers[id]=nil return end
    for mode in pairs(flags) do
        if not allowed(id,'open') or not allowed(id,mode) then flags[mode]=nil end
    end
    TriggerClientEvent('VxAdmin:effects',tonumber(id),flags.god==true,flags.stamina==true,flags.ammo==true,flags.noReload==true,flags.steadyCam==true)
    if not next(flags) then powers[id]=nil end
end
AddEventHandler('playerDropped',function()
    local id=tostring(source)
    powers[id],spawnAfter[id]=nil,nil
end)
CreateThread(function()
    while true do
        Wait(2000)
        for id in pairs(powers) do grantEffects(id) end
    end
end)

-- Prefer the resource's authoritative exports. Otherwise VI:MP distributes its native world to joining and connected clients.
local anchor,baseline,priorClock=0,720,nil
local function worldInfo()
    if GetResourceState('vimp-trainer')=='started' and type(GlobalState.vimpTrainerWorld)=='table' then
        return {blocked='The trainer controls time and weather.'}
    end
    if GetResourceState('vimp-timeweather')=='started' then
        local w=exports['vimp-timeweather']:GetWorld()
        return {hour=w.hour,minute=w.minute,weather=w.weather,provider='vimp-timeweather',cycle=w.cycle==true,frozen=w.frozen==true}
    end
    local enabled=GetConvar('vimp_world','on'):lower()
    if enabled=='off' or enabled=='0' or enabled=='false' or enabled=='no' then return {blocked='Enable vimp_world in server.cfg to sync players.'} end
    local now=GetVimpServerTime()
    local clock=GetConvar('vimp_time','12:00')
    local rate=GetConvarInt('vimp_time_scale',2000)
    if priorClock~=clock then
        local h,m=clock:match('^(%d+):(%d+)$')
        baseline=(tonumber(h) or tonumber(clock) or 12)*60+(tonumber(m) or 0)
        anchor=priorClock and now or 0
        priorClock=clock
    end
    local minutes=baseline+(rate>0 and math.floor((now-anchor)/rate) or 0)
    if clock=='real' then minutes=math.floor(os.time()/60)+GetConvarInt('vimp_time_utc_offset',0)*60 end
    local weather=GetConvar('vimp_weather','am_sunny')
    return {hour=math.floor(minutes/60)%24,minute=minutes%60,weather=weather:match('^%s*([%w_]+)') or 'none',
        provider='VI:MP',cycle=weather:find(',',1,true)~=nil,frozen=rate==0 and clock~='real',noClock=clock=='off'}
end
local function readWorld()
    local ok,w=pcall(worldInfo)
    return ok and w or {blocked='Unable to read the world controller.'}
end
local function changeWorld(j)
    local w=readWorld()
    assert(not w.blocked and w.provider==j.provider,'World controller changed')
    assert(type(j.hour)=='number' and j.hour%1==0 and j.hour>=0 and j.hour<24)
    assert(type(j.minute)=='number' and j.minute%1==0 and j.minute>=0 and j.minute<60)
    assert(j.weather=='' or skies[j.weather] or (j.weather=='auto' and w.provider=='vimp-timeweather'))
    if w.provider=='vimp-timeweather' then
        local tw=exports['vimp-timeweather']
        if j.setTime then
            tw:SetTime(j.hour,j.minute)
            local applied=tw:GetWorld()
            assert(applied.hour==j.hour and applied.minute==j.minute,'Check Config.RealTime in vimp-timeweather')
        end
        if j.weather~='' then assert(tw:SetWeather(j.weather),'Weather rejected') end
    else
        if j.setTime then
            local stamp=('%02d:%02d'):format(j.hour,j.minute)
            SetConvar('vimp_time',stamp)
            priorClock,anchor,baseline=stamp,GetVimpServerTime(),j.hour*60+j.minute
        end
        if j.weather~='' then SetConvar('vimp_weather',j.weather) end
    end
end

local selfTools={coords=true,giveWeapon=true,refill=true,wash=true,spawnCar=true,heal=true,repair=true,flip=true}
local playerTools={teleport=true,bring=true,passenger=true}
local function movement(id,op,target)
    local moved=op=='bring' and target or id
    if confined[refs[moved]] then return false end
    local anchor=op=='bring' and id or target
    local ped=GetPlayerPed(tonumber(anchor))
    if not ped or ped==0 then return false end
    local pos=GetEntityCoords(ped)
    if not pos or (pos.x==0 and pos.y==0 and pos.z==0) then return false end
    TriggerClientEvent('VxAdmin:move',tonumber(moved),op,tonumber(anchor),pos.x,pos.y,pos.z)
    return true
end
local function flightState(id,on)
    flight[id]=on or nil
    TriggerClientEvent('VxAdmin:flight',tonumber(id),on)
    TriggerClientEvent('VxAdmin:mask',-1,tonumber(id),on)
end
RegisterNetEvent('VxAdmin:land',function()
    local id=tostring(source)
    if flight[id] then flightState(id,false) end
end)
CreateThread(function()
    while true do
        Wait(4000)
        for id in pairs(flight) do
            if not GetPlayerName(id) then flight[id]=nil
            else flightState(id,allowed(id,'open') and allowed(id,'noclip')) end
        end
    end
end)
local function parsePosition(text)
    if type(text)~='string' or #text>128 then return end
    local x,y,z=text:match('^%s*([^,%s]+)%s*,%s*([^,%s]+)%s*,%s*([^,%s]+)%s*$')
    if not x then x,y,z=text:match('^%s*(%S+)%s+(%S+)%s+(%S+)%s*$') end
    local function coordinate(s)
        if not s or not s:match('^[+-]?[%d%.]+$') then return end
        local n=tonumber(s)
        if n and math.abs(n)<=100000 then return n end
    end
    x,y,z=coordinate(x),coordinate(y),coordinate(z)
    if not x or not y or not z then return nil end
    return x,y,z
end
local function handleRequest(id,request,n)
    if not tonumber(id) or tonumber(id)<=0 or type(n)~='number' or type(request)~='table' or type(request.op)~='string' then return end
    local function send(result) TriggerClientEvent('VxAdmin:reply',tonumber(id),n,json.encode(result)) end
    if (limits[id] or 0)>GetGameTimer() then return send({error='Please wait a moment'}) end
    limits[id]=GetGameTimer()+(request.op=='state' and 30 or 250)
    if request.op=='inbox' then
        if not cfg or not refs[id] then return send({error='Waiting for the game bridge. Try again shortly.'}) end
        local session=refs[id]
        local clean={action=request.action,ticket=tonumber(request.ticket),seen=tonumber(request.seen),title=request.title,category=request.category,text=request.text}
        for k,v in pairs(clean) do
            if k~='ticket' and k~='seen' and (type(v)~='string' or #v>3200) then return send({error='Invalid report'}) end
        end
        if clean.action=='read' then limits[id]=GetGameTimer()+200 end
        return post('/inbox',{actorRef=session,request=clean},function(result)
            if refs[id]==session then send(result or {error='Report service unavailable'}) end
        end)
    end
    if not allowed(id,'open') then return send({error='ACE access denied'}) end
    local ok,encoded=pcall(json.encode,request)
    if not ok or #encoded>20000 then return send({error='Request too large'}) end
    local op=request.op
    if confined[refs[id]] and (op=='noclip' or op=='spawnCar') then return send({error='Admin jail'}) end
if switches[op] then
        if not allowed(id,op) then return send({error='Staff access denied'}) end
        powers[id]=powers[id] or {}
        local enabled=not powers[id][op]
        powers[id][op]=enabled or nil
        grantEffects(id)
        print(('Staff #%s %s %s'):format(id,op,enabled and 'on' or 'off'))
        return send({data={enabled=enabled}})
    end
    if op=='giveWeapon' then
        local item=request.item
        if not allowed(id,op) or type(item)~='string' or not weaponKeys[item] then
            return send({error='Weapon unavailable or access denied'})
        end
        TriggerClientEvent('VxAdmin:giveWeapon',tonumber(id),item)
        print(('Staff #%s requested weapon %s'):format(id,item))
        return send({data='Weapon requested'})
    end
    if op=='spawnCar' then
        if not allowed(id,op) or type(request.model)~='string' or not models[request.model] then return send({error='Vehicle unavailable or access denied'}) end
        if flight[id] then return send({error='Turn off noclip first.'}) end
        if (spawnAfter[id] or 0)>GetGameTimer() then return send({error='Wait before spawning another vehicle.'}) end
        spawnAfter[id]=GetGameTimer()+3500
        TriggerClientEvent('VxAdmin:spawnCar',tonumber(id),request.model)
        print(('Staff #%s requested a %s'):format(id,request.model))
        return send({data='Vehicle requested'})
    end

    if op=='coordinates' or op=='waypoint' then
        if not allowed(id,'teleport') or confined[refs[id]] then return send({error='Staff access denied'}) end
        if op=='waypoint' then
            TriggerClientEvent('VxAdmin:move',tonumber(id),'waypoint')
            print(('Staff #%s requested a waypoint teleport'):format(id))
            if n~=-1 then send({data='Request sent'}) end
            return
        end
        local x,y,z=parsePosition(request.position)
        if not x then return send({error='Invalid coordinates'}) end
        TriggerClientEvent('VxAdmin:move',tonumber(id),'coordinates',0,x,y,z)
        print(('Staff #%s requested a coordinate teleport'):format(id))
        return send({data='Request sent'})
    end
    if selfTools[op] or playerTools[op] then
        if not allowed(id,op) then return send({error='Staff access denied'}) end
        local target=tostring(request.target)
        if playerTools[op] then
            if not target:match('^%d+$') or target==id or not refs[target] or refs[target]~=request.ref or not GetPlayerName(target) then
                return send({error='Player no longer available.'})
            end
            local ok,moved=pcall(movement,id,op,target)
            if not ok or not moved then return send({error='Target position unavailable.'}) end
        else
            TriggerClientEvent('VxAdmin:utility',tonumber(id),op)
        end
        print(('Staff #%s requested %s%s'):format(id,op,playerTools[op] and ' # '..target or ''))
        return send({data='Request sent'})
    end
    if op=='noclip' or op=='reviveSelf' or op=='revivePlayer' then
        if not allowed(id,op) then return send({error='ACE access denied'}) end
        if op=='noclip' then
            local on=not flight[id]
            flightState(id,on)
            print(('Staff #%s noclip %s'):format(id,on and 'on' or 'off'))
            return send({data=on and 'Noclip on' or 'Noclip off'})
        end
        local target=id
        if op=='revivePlayer' then
            target=tostring(request.target)
            if not target:match('^%d+$') or target==id or not refs[target] or refs[target]~=request.ref or not GetPlayerName(target) then
                return send({error='Choose a connected player other than yourself.'})
            end
        end
        if GetResourceState('vimp-death')~='started' then return send({error='Start vimp-death to use revive.'}) end
        local success,revived=pcall(function() return exports['vimp-death']:Revive(tonumber(target)) end)
        if not success or not revived then return send({error='Revive unavailable. Check player and vimp-death.'}) end
        print(('Staff #%s requested revive for #%s'):format(id,target))
        return send({data='Revive sent to #'..target})
    end
    local session,rights=ref(id),{}
    for _,p in ipairs({'jail','jailView','jailTime','jailEdit','jailRelease','healPlayer','armourPlayer','coords','world','manualAccess','offlineBan','joinHistory','audit','reports','staffChat','moderate','ban','announce','resources','resourceView','restart','scheduleView','schedule','licenses','logs','console','teleport'}) do
        if allowed(id,p) then rights[#rights+1]=p end
    end
    if allowed(id,'console') and not allowed(id,'logs') then
        for i,p in ipairs(rights) do if p=='console' then table.remove(rights,i) break end end
    end
    post('/staff',{actorRef=session,mapped=roles[session]~=nil,rights=rights,who=GetPlayerName(id)..' #'..id,request=request},function(result)
        if refs[id]~=session or not allowed(id,'open') then return end
        for _,p in ipairs(rights) do if not allowed(id,p) then return end end
        if op=='state' and result and result.data and type(result.data)=='table' then
            -- Preserve JSON empty arrays across the Lua NUI boundary.
            result.data.game=true
            result.data.selfId=id
            result.data.flying=flight[id]==true
            result.data.tools={}
            result.data.effects=powers[id] or {}
            for p in pairs(switches) do result.data.tools[p]=allowed(id,p) end
            for _,p in ipairs({'noclip','reviveSelf','revivePlayer','healPlayer','armourPlayer'}) do result.data.tools[p]=allowed(id,p) end
            for p in pairs(selfTools) do result.data.tools[p]=allowed(id,p) end
            for p in pairs(playerTools) do result.data.tools[p]=allowed(id,p) end
        end
        send(result or {error='Manager unavailable'})
    end)
end
RegisterNetEvent('VxAdmin:request',function(request,n)
    handleRequest(tostring(source),request,n)
end)

-- Chat commands resolve the current session on the server, then use the menu's permission checks.
local commands={
    adminjail={'jail','<id> <minutes> <reason>'},tp={'teleport','[id | x y z | x,y,z]'},bring={'bring','<id>'},tpcar={'passenger','<id>'},
    coords={'coords',''},noclip={'noclip',''},heal={'heal',''},fix={'repair',''},flip={'flip',''},
    revive={'reviveSelf','[id]'},warn={'moderate','<id> <reason>'},dm={'moderate','<id> <message>'},
    announce={'announce','<message>'},vxhelp={'open',''}
}
local function runStaffCommand(src,cmd,args)
    local id=tostring(src)
    if not tonumber(src) or tonumber(src)<=0 then return end
    local function tell(text)
        TriggerClientEvent('VxAdmin:notice',tonumber(src),'Staff tools',text,nil,cfg and cfg.locale,false)
    end
    if not allowed(id,'open') then return tell('Staff access denied') end
    local function usage()return tell('/'..cmd..' '..commands[cmd][2])end
    local function permitted(name)
        return allowed(id,commands[name][1]) or (name=='revive' and allowed(id,'revivePlayer'))
    end
    if not permitted(cmd) then return tell('Staff access denied') end
    if cmd=='vxhelp' then
        local names={}
        for name in pairs(commands) do
            if permitted(name) then names[#names+1]='/'..name end
        end
        table.sort(names)
        return tell(table.concat(names,'  ·  '))
    end
    local text=table.concat(args,' '):match('^%s*(.-)%s*$')
    if #text>256 then return usage() end
    if cmd=='adminjail' then
        local target,minutes,reason=text:match('^(%d+)%s+(%d+)%s+(.+)$')
        if not target or not refs[target] then return usage() end
        return handleRequest(id,{op='jail',ref=refs[target],minutes=minutes,text=reason},-1)
    end
    if cmd=='coords' then
        TriggerClientEvent('VxAdmin:utility',tonumber(id),'coords')
        return
    end
    if cmd=='tp' or cmd=='bring' or cmd=='revive' or cmd=='tpcar' then
        text=text:match('^"(.*)"$') or text
        if cmd=='tp' and text=='' then return handleRequest(id,{op='waypoint'},-1) end
        if cmd=='revive' and text=='' then return handleRequest(id,{op='reviveSelf'},-1) end
        if text:match('^%d+$') then
            local target=tostring(tonumber(text))
            local op=({tp='teleport',bring='bring',tpcar='passenger',revive='revivePlayer'})[cmd]
            if target==id and cmd=='revive' then op='reviveSelf' end
            return handleRequest(id,{op=op,target=target,ref=refs[target]},-1)
        end
        if cmd~='tp' then return usage() end
        return handleRequest(id,{op='coordinates',position=text},-1)
    end
    if cmd=='dm' or cmd=='warn' then
        local target,message=text:match('^(%d+)%s+(.+)$')
        if not target or not refs[target] or not GetPlayerName(tonumber(target)) then return usage() end
        return handleRequest(id,{op=cmd=='dm' and 'message' or 'warn',ref=refs[target],text=message},-1)
    end
    if cmd=='announce' and text~='' then return handleRequest(id,{op='announce',text=text},-1) end
    if text~='' or cmd=='announce' then return usage() end
    handleRequest(id,{op=commands[cmd][1]},-1)
end
for name in pairs(commands) do
    RegisterCommand(name,function(src,args)runStaffCommand(src,name,args)end,false)
end

local function openInbox(src)
    if tonumber(src) and tonumber(src)>0 then handleRequest(tostring(src),{op='inbox',action='read'},-3) end
end
RegisterCommand('vxreport',openInbox,false)
-- Leave the JDM command alone on installations with both resources.
if not GetResourceState or not ({started=true,starting=true,stopped=true})[GetResourceState('jdm_admin')] then
    RegisterCommand('report',openInbox,false)
end
local function execute(j)
    if j.op=='world' then return changeWorld(j) end
    if j.op=='reportPing' then
        for id in pairs(refs) do
            if allowed(id,'open') and allowed(id,'reports') then
                TriggerClientEvent('VxAdmin:notice',tonumber(id),'Reports',j.text,nil,cfg.locale,false)
            end
        end
        return
    end
    if j.op=='resource' then
        local valid={start=true,stop=true,restart=true,ensure=true}
        assert(valid[j.verb] and j.name:match('^[%w_%-][%w_%.%-]*$') and j.name:lower()~=res)
        return ExecuteCommand(j.verb..' '..j.name)
    elseif j.op=='refresh' then return ExecuteCommand('refresh')
    elseif j.op=='console' then
        assert(j.text:match('^[%w_%-]+$') and ({status=true,resources=true,players=true})[j.text])
        return ExecuteCommand(j.text)
    elseif j.op=='announce' then
        local restart=j.sound=='restart'
        return TriggerClientEvent('VxAdmin:notice',-1,restart and 'Server restart' or 'Server announcement',j.text,restart and 'restart' or 'announce',cfg.locale,j.system or restart)
    elseif j.op=='unban' then
        for i,b in ipairs(bans) do if b.ref==j.ref then table.remove(bans,i) persist() return end end
        error('Ban no longer active')
    end
    local id
    for k,v in pairs(refs) do if v==j.ref then id=k break end end
    assert(id and GetPlayerName(id),'Player left')
    if j.op=='healPlayer' or j.op=='armourPlayer' then
        return TriggerClientEvent('VxAdmin:utility',tonumber(id),j.op=='healPlayer' and 'healthOnly' or 'armour')
    elseif j.op=='revivePlayer' then
        assert(GetResourceState('vimp-death')=='started' and exports['vimp-death']:Revive(tonumber(id)),'Revive unavailable')
        return
    elseif playerTools[j.op] then
        for actor,session in pairs(refs) do
            if session==j.actorRef and GetPlayerName(actor) then
                assert(movement(actor,j.op,id),'Movement unavailable')
                return
            end
        end
        error('Staff player left')
    end
    if j.op=='reportNotify' then
        if j.staff and not (allowed(id,'open') and allowed(id,'reports')) then return end
        TriggerClientEvent('VxAdmin:notice',tonumber(id),'Reports',j.text,nil,cfg.locale,false)
        TriggerClientEvent('chat:addMessage',tonumber(id),{args={'VxAdmin',j.text}})
        return
    end
    local expires
    if j.op=='ban' then
        local key=assert(GetPlayerIdentifierByType(id,'license'),'No license')
        expires=j.hours>0 and (os.time()+j.hours*3600)*1000 or 0
        bans[#bans+1]={key=key,name=GetPlayerName(id),ref=nextRef(),text=j.text,expires=expires,staff=j.actor}
        persist()
    end
    if j.op=='kick' or j.op=='ban' then DropPlayer(id,formatNotice(j.op,GetPlayerName(id),j.actor,j.text,expires))
    elseif j.op=='warn' or j.op=='message' then TriggerClientEvent('VxAdmin:notice',tonumber(id),j.op=='warn' and 'Staff warning' or 'Staff message',formatNotice(j.op,GetPlayerName(id),j.actor,j.text),nil,cfg.locale,false) end
end
-- Optional server natives vary by VI:MP build. Missing readings stay unknown.
local function reading(fn,id)
    if type(fn)~='function' then return nil end
    local ok,value=pcall(fn,id)
    if ok and type(value)=='number' and value>=0 and value<1000000 then return value end
end
local function samplePlayer(row,id)
    row.bucket=reading(GetPlayerRoutingBucket,id)
    local ped=GetPlayerPed(id)
    if not ped or ped==0 then return end
    row.health=reading(GetEntityHealth,ped)
    row.maxHealth=reading(GetEntityMaxHealth,ped)
    row.armour=reading(GetPedArmour,ped)
    row.maxArmour=reading(GetPlayerMaxArmour,id)
    local pos=GetEntityCoords(ped)
    if pos then row.coords=('%.3f, %.3f, %.3f'):format(pos.x,pos.y,pos.z) end
end

local function sync()
    if not cfg and not reloadPair() then return end
    prune()
    local resources,players,public,licenses,discord={},{},{},{},{}
    for i=0,GetNumResources()-1 do
        local name=GetResourceByFindIndex(i)
        if name then resources[#resources+1]={name=name,state=GetResourceState(name),version=GetResourceMetadata(name,'version',0) or ''} end
    end
    for _,id in ipairs(GetPlayers()) do
        id=tostring(id)
        local license=GetPlayerIdentifierByType(tonumber(id),'license')
        if type(license)=='string' and #license<=128 and license:match('^license:[%w]+$') then
            licenses[ref(id)]=license
        end
        discord[ref(id)]=discordOf(id)
        players[#players+1]={id=id,aceStaff=IsPlayerAceAllowed(tonumber(id),res..'.open'),reportStaff=IsPlayerAceAllowed(tonumber(id),res..'.open') and IsPlayerAceAllowed(tonumber(id),res..'.reports'),name=GetPlayerName(id),ping=GetPlayerPing and GetPlayerPing(id) or nil,ref=ref(id)}
        pcall(samplePlayer,players[#players],tonumber(id))
    end
    for i,b in ipairs(bans) do public[i]={ref=b.ref,name=b.name,text=b.text,expires=b.expires} end
    local done=false
    local recent=attempts
    attempts={}
    local results=pending
    pending={}
    post('/sync',{world=readWorld(),staffSync=true,attempts=recent,players=players,discord=discord,licenses=licenses,resources=resources,bans=public,max=GetConvarInt('sv_maxclients',64),results=results},function(jobs,code)
        done=true
        if code~=200 or not jobs then
            for i=#recent,1,-1 do if #attempts<100 then table.insert(attempts,1,recent[i]) end end
            reloadPair() return
        end
        for _,j in ipairs(jobs) do
            if j.op=='staffSync' then
                roles=j.roles or {}
                local current=j.jails or {}
                for id,key in pairs(refs) do
                    if not licenses[key] and confined[key] then current[key]=confined[key] end
                    local sentence=current[key]
                    if sentence then
                        local a=sentence.area
                        local first=not confined[key] or confined[key].id~=sentence.id
                        if flight[id] then flightState(id,false) end
                        local ped=GetPlayerPed(tonumber(id))
                        local pos=ped and ped~=0 and GetEntityCoords(ped)
                        local outside=pos and (pos.x-a.x)^2+(pos.y-a.y)^2+(pos.z-a.z)^2>(a.radius or 20)^2
                        local report=GetResourceState('jdm_admin')=='started' and '/vxreport' or '/report'
                        TriggerClientEvent('VxAdmin:sentence',tonumber(id),sentence.seconds,sentence.who,j.locale,report,first or outside or false,not first and outside or false,a.x,a.y,a.z)
                    elseif confined[key] then
                        local a=confined[key].area
                        TriggerClientEvent('VxAdmin:sentence',tonumber(id),0,'',j.locale,'',true,false,a.ex,a.ey,a.ez)
                    end
                end
                confined=current
                policy=j.policy or {}
                cfg.locale=j.locale or 'en'
                validUntil=GetGameTimer()+6500
            elseif os.time()*1000<j['until'] then
                local ok,err=pcall(execute,j)
                pending[#pending+1]=j.op..(ok and ' dispatched' or ' failed: '..tostring(err))
            end
        end
    end)
    while not done do Wait(100) end
end
print('^5=========================================================^7')
print('^5  VxAdmin   ^7'..(reloadPair() and cfg.origin and cfg.origin..'/' or 'Waiting for manager pairing'))
print('^5=========================================================^7')
CreateThread(function()
    while true do
        local ok,err=pcall(sync)
        if not ok then print('VxAdmin sync error: '..tostring(err)) end
        Wait(ok and 900 or 5000)
    end
end)
