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
    PerformHttpRequest((cfg.docker==true and 'http://host.docker.internal:' or 'http://127.0.0.1:')..cfg.port..route,function(code,body,headers,err)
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
        declined(result.manualOnly and 'missing' or result.kind or 'unavailable')
        reply.done(formatNotice(result.kind or 'unavailable',name,result.staff,result.reason,result.expires,result.messages and result or policy))
    end
    reply.defer()
    SetTimeout(9000,function()complete(nil)end)
    SetTimeout(0,function()
        if finished then return end
        reply.update(formatNotice('checking',name))
        post('/admit',{license=key,discord=discord},function(result,code)complete(code==200 and result or nil)end)
    end)
end)

AddEventHandler('playerDropped',function()
    local id=tostring(source)
    if flight[id] then TriggerClientEvent('VxConsole:mask',-1,tonumber(id),false) end
    refs[id]=nil
    limits[id]=nil
    flight[id]=nil
end)
local function allowed(id,p)
    if GetGameTimer()>=validUntil then return false end
    local role=roles[refs[id]]
    if role then return role[p]==true end
    return IsPlayerAceAllowed(tonumber(id),res..'.'..p)
end
local selfTools={heal=true,repair=true,flip=true}
local playerTools={teleport=true,bring=true,passenger=true}
local function movement(id,op,target)
    local moved=op=='bring' and target or id
    local anchor=op=='bring' and id or target
    local ped=GetPlayerPed(tonumber(anchor))
    if not ped or ped==0 then return false end
    local pos=GetEntityCoords(ped)
    if not pos or (pos.x==0 and pos.y==0 and pos.z==0) then return false end
    TriggerClientEvent('VxConsole:move',tonumber(moved),op,tonumber(anchor),pos.x,pos.y,pos.z)
    return true
end
local function flightState(id,on)
    flight[id]=on or nil
    TriggerClientEvent('VxConsole:flight',tonumber(id),on)
    TriggerClientEvent('VxConsole:mask',-1,tonumber(id),on)
end
RegisterNetEvent('VxConsole:land',function()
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
local function handleRequest(id,request,n)
    if not tonumber(id) or tonumber(id)<=0 or type(n)~='number' or type(request)~='table' or type(request.op)~='string' then return end
    local function send(result) TriggerClientEvent('VxConsole:reply',tonumber(id),n,json.encode(result)) end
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
            TriggerClientEvent('VxConsole:utility',tonumber(id),op)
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
    for _,p in ipairs({'manualAccess','offlineBan','joinHistory','audit','reports','staffChat','moderate','ban','announce','resources','resourceView','restart','scheduleView','schedule','licenses','logs','console','teleport'}) do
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
            for _,p in ipairs({'noclip','reviveSelf','revivePlayer'}) do result.data.tools[p]=allowed(id,p) end
            for p in pairs(selfTools) do result.data.tools[p]=allowed(id,p) end
            for p in pairs(playerTools) do result.data.tools[p]=allowed(id,p) end
        end
        send(result or {error='Manager unavailable'})
    end)
end
RegisterNetEvent('VxConsole:request',function(request,n)
    handleRequest(tostring(source),request,n)
end)

-- Chat commands resolve the current session on the server, then use the menu's permission checks.
local commands={
    tp={'teleport','<id | x,y,z>'},bring={'bring','<id>'},tpcar={'passenger','<id>'},
    coords={'open',''},noclip={'noclip',''},heal={'heal',''},fix={'repair',''},flip={'flip',''},
    revive={'reviveSelf','[id]'},warn={'moderate','<id> <reason>'},dm={'moderate','<id> <message>'},
    announce={'announce','<message>'},vxhelp={'open',''}
}
local function runStaffCommand(src,cmd,args)
    local id=tostring(src)
    if not tonumber(src) or tonumber(src)<=0 then return end
    local function tell(text)
        TriggerClientEvent('VxConsole:notice',tonumber(src),'Staff tools',text,nil,cfg and cfg.locale,false)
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
    if cmd=='coords' then
        TriggerClientEvent('VxConsole:utility',tonumber(id),'coords')
        return
    end
    if cmd=='tp' or cmd=='bring' or cmd=='revive' or cmd=='tpcar' then
        text=text:match('^"(.*)"$') or text
        if cmd=='revive' and text=='' then return handleRequest(id,{op='reviveSelf'},-1) end
        if text:match('^%d+$') then
            local target=tostring(tonumber(text))
            local op=({tp='teleport',bring='bring',tpcar='passenger',revive='revivePlayer'})[cmd]
            if target==id and cmd=='revive' then op='reviveSelf' end
            return handleRequest(id,{op=op,target=target,ref=refs[target]},-1)
        end
        if cmd~='tp' then return usage() end
        local x,y,z=text:match('^%s*([^,%s]+)%s*,%s*([^,%s]+)%s*,%s*([^,%s]+)%s*$')
        if not x then x,y,z=text:match('^%s*(%S+)%s+(%S+)%s+(%S+)%s*$') end
        local function coordinate(s)
            if not s or not s:match('^[+-]?[%d%.]+$') then return end
            local n=tonumber(s)
            if n and math.abs(n)<=100000 then return n end
        end
        x,y,z=coordinate(x),coordinate(y),coordinate(z)
        if not x or not y or not z then return usage() end
        if (limits[id] or 0)>GetGameTimer() then return tell('Please wait a moment') end
        limits[id]=GetGameTimer()+250
        TriggerClientEvent('VxConsole:move',tonumber(id),'coordinates',0,x,y,z)
        print(('Staff #%s requested a coordinate teleport'):format(id))
        return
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
    if j.op=='reportPing' then
        for id in pairs(refs) do
            if allowed(id,'open') and allowed(id,'reports') then
                TriggerClientEvent('VxConsole:notice',tonumber(id),'Reports',j.text,nil,cfg.locale,false)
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
        return TriggerClientEvent('VxConsole:notice',-1,restart and 'Server restart' or 'Server announcement',j.text,restart and 'restart' or 'announce',cfg.locale,j.system or restart)
    elseif j.op=='unban' then
        for i,b in ipairs(bans) do if b.ref==j.ref then table.remove(bans,i) persist() return end end
        error('Ban no longer active')
    end
    local id
    for k,v in pairs(refs) do if v==j.ref then id=k break end end
    assert(id and GetPlayerName(id),'Player left')
    if j.op=='reportNotify' then
        if j.staff and not (allowed(id,'open') and allowed(id,'reports')) then return end
        TriggerClientEvent('VxConsole:notice',tonumber(id),'Reports',j.text,nil,cfg.locale,false)
        TriggerClientEvent('chat:addMessage',tonumber(id),{args={'VxConsole',j.text}})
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
    elseif j.op=='warn' or j.op=='message' then TriggerClientEvent('VxConsole:notice',tonumber(id),j.op=='warn' and 'Staff warning' or 'Staff message',formatNotice(j.op,GetPlayerName(id),j.actor,j.text),nil,cfg.locale,false) end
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
        players[#players+1]={id=id,reportStaff=IsPlayerAceAllowed(tonumber(id),res..'.open') and IsPlayerAceAllowed(tonumber(id),res..'.reports'),name=GetPlayerName(id),ping=GetPlayerPing and GetPlayerPing(id) or nil,ref=ref(id)}
    end
    for i,b in ipairs(bans) do public[i]={ref=b.ref,name=b.name,text=b.text,expires=b.expires} end
    local done=false
    local recent=attempts
    attempts={}
    local results=pending
    pending={}
    post('/sync',{staffSync=true,attempts=recent,players=players,discord=discord,licenses=licenses,resources=resources,bans=public,max=GetConvarInt('sv_maxclients',64),results=results},function(jobs,code)
        done=true
        if code~=200 or not jobs then
            for i=#recent,1,-1 do if #attempts<100 then table.insert(attempts,1,recent[i]) end end
            reloadPair() return
        end
        for _,j in ipairs(jobs) do
            if j.op=='staffSync' then
                roles=j.roles or {}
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
print('^5  VxConsole   ^7'..(reloadPair() and cfg.origin and cfg.origin..'/' or 'Waiting for manager pairing'))
print('^5=========================================================^7')
CreateThread(function()
    while true do
        local ok,err=pcall(sync)
        if not ok then print('VxConsole sync error: '..tostring(err)) end
        Wait(ok and 900 or 5000)
    end
end)
