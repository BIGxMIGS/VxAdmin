local res=GetCurrentResourceName()
local cfg=json.decode(assert(LoadResourceFile(res,'bridge.json'),'Missing private bridge config'))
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
AddEventHandler('playerConnecting',function(name,deny)
    local key=GetPlayerIdentifierByType(source,'license')
    prune()
    for _,b in ipairs(bans) do
        if key and b.key==key then
            deny('Banned: '..b.text)
            CancelEvent()
            return
        end
    end
end)
AddEventHandler('playerDropped',function()
    local id=tostring(source)
    if flight[id] then TriggerClientEvent('bm_console:mask',-1,tonumber(id),false) end
    refs[id]=nil
    limits[id]=nil
    flight[id]=nil
end)
local function allowed(id,p) return IsPlayerAceAllowed(tonumber(id),'bm_console.'..p) end
local function flightState(id,on)
    flight[id]=on or nil
    TriggerClientEvent('bm_console:flight',tonumber(id),on)
    TriggerClientEvent('bm_console:mask',-1,tonumber(id),on)
end
RegisterNetEvent('bm_console:land',function()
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
RegisterNetEvent('bm_console:request',function(request,n)
    local id=tostring(source)
    if not tonumber(id) or tonumber(id)<=0 or type(n)~='number' or type(request)~='table' or type(request.op)~='string' then return end
    local function send(result) TriggerClientEvent('bm_console:reply',tonumber(id),n,json.encode(result)) end
    if (limits[id] or 0)>GetGameTimer() then return end
    limits[id]=GetGameTimer()+(request.op=='state' and 30 or 250)
    if not allowed(id,'open') then return send({error='ACE access denied'}) end
    local ok,encoded=pcall(json.encode,request)
    if not ok or #encoded>1600 then return end
    local op=request.op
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
    for _,p in ipairs({'moderate','ban','announce','resources','restart','licenses'}) do
        if allowed(id,p) then rights[#rights+1]=p end
    end
    post('/staff',{rights=rights,who=GetPlayerName(id)..' #'..id,request=request},function(result)
        if refs[id]~=session or not allowed(id,'open') then return end
        for _,p in ipairs(rights) do if not allowed(id,p) then return end end
        if result and result.data and type(result.data)=='table' then
            -- Preserve JSON empty arrays across the Lua NUI boundary.
            result.data.game=true
            result.data.selfId=id
            result.data.flying=flight[id]==true
            result.data.tools={}
            for _,p in ipairs({'noclip','reviveSelf','revivePlayer'}) do result.data.tools[p]=allowed(id,p) end
        end
        send(result or {error='Manager unavailable'})
    end)
end)
local function execute(j)
    if j.op=='resource' then
        local valid={start=true,stop=true,restart=true,ensure=true}
        assert(valid[j.verb] and j.name:match('^[%w_%-][%w_%.%-]*$') and j.name:lower()~=res)
        return ExecuteCommand(j.verb..' '..j.name)
    elseif j.op=='refresh' then return ExecuteCommand('refresh')
    elseif j.op=='console' then
        assert(j.text:match('^[%w_%-]+$') and ({status=true,resources=true,players=true})[j.text])
        return ExecuteCommand(j.text)
    elseif j.op=='announce' then return TriggerClientEvent('bm_console:notice',-1,'Server announcement',j.text)
    elseif j.op=='unban' then
        for i,b in ipairs(bans) do if b.ref==j.ref then table.remove(bans,i) persist() return end end
        error('Ban no longer active')
    end
    local id
    for k,v in pairs(refs) do if v==j.ref then id=k break end end
    assert(id and GetPlayerName(id),'Player left')
    if j.op=='ban' then
        local key=assert(GetPlayerIdentifierByType(id,'license'),'No license')
        bans[#bans+1]={key=key,name=GetPlayerName(id),ref=nextRef(),text=j.text,expires=j.hours>0 and (os.time()+j.hours*3600)*1000 or 0}
        persist()
    end
    if j.op=='kick' or j.op=='ban' then DropPlayer(id,j.op..': '..j.text)
    elseif j.op=='warn' or j.op=='message' then TriggerClientEvent('bm_console:notice',tonumber(id),j.op=='warn' and 'Staff warning' or 'Staff message',j.text) end
end
local function sync()
    prune()
    local resources,players,public,licenses={},{},{},{}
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
        players[#players+1]={id=id,name=GetPlayerName(id),ping=GetPlayerPing and GetPlayerPing(id) or nil,ref=ref(id)}
    end
    for i,b in ipairs(bans) do public[i]={ref=b.ref,name=b.name,text=b.text,expires=b.expires} end
    local done=false
    local results=pending
    pending={}
    post('/sync',{players=players,licenses=licenses,resources=resources,bans=public,max=GetConvarInt('sv_maxclients',64),results=results},function(jobs,code)
        done=true
        if code~=200 or not jobs then return end
        for _,j in ipairs(jobs) do
            if os.time()*1000<j['until'] then
                local ok,err=pcall(execute,j)
                pending[#pending+1]=j.op..(ok and ' dispatched' or ' failed: '..tostring(err))
            end
        end
    end)
    while not done do Wait(100) end
end
print('^5=========================================================^7')
print('^5  BM CONSOLE   ^7'..cfg.origin..'/')
print('^5=========================================================^7')
CreateThread(function()
    while true do
        local ok,err=pcall(sync)
        if not ok then print('bm_console sync error: '..tostring(err)) end
        Wait(ok and 900 or 5000)
    end
end)
