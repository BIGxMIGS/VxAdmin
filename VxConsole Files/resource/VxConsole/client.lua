local VxConsole = VxConsole or BMConsole or {}
local active,copyFocus = false,false
local function close()
    active = false
    SetNuiFocus(false, false)
    SendNUIMessage({kind='close'})
end
local flying,untilMs,held=nil,0,{}
local vk={TAB=9,SHIFT=16,CTRL=17,ALT=18,SPACE=32,INSERT=45,HOME=36,END=35,LEFT=37,UP=38,RIGHT=39,DOWN=40}
for n=65,90 do vk[string.char(n)]=n end
for n=48,57 do vk[string.char(n)]=n end
for n=1,12 do vk['F'..n]=111+n end
local shortcuts=VxConsole.Shortcuts or {}
local defaults={panel=VxConsole.Keybind or '',switch=VxConsole.FullConsoleKey, noclip=shortcuts.noclip or '',reviveSelf=shortcuts.reviveSelf or '',revivePlayer=shortcuts.revivePlayer or ''}
if defaults.switch==nil then defaults.switch='TAB' elseif defaults.switch==false then defaults.switch='' end
local movement={forward='W',back='S',left='A',right='D',rise='Q',descend='E',fast='SHIFT'}
for name,key in pairs(movement) do defaults[name]=(VxConsole.Movement or {})[name] or key end
for name,key in pairs(defaults) do defaults[name]=key:upper() end
local function normalize(t)
    if type(t)~='table' then return nil end
    local clean,used={},{}
    for name,default in pairs(defaults) do
        local key=t[name]
        if key==nil then key=default end
        if type(key)~='string' then return nil end
        key=key:upper()
        if key~='' then
            if not vk[key] or used[key] then return nil end
            used[key]=true
        elseif movement[name] then return nil end
        clean[name]=key
    end
    return clean
end
local binds,registered={},{}
local function openPanel()
    if active then close() else TriggerServerEvent('VxConsole:request',{op='state'},0) end
end
RegisterCommand('vxconsole',openPanel,false)
local function down(key)
    if active then return end
    for name,current in pairs(binds) do
        if current==key then
            if name=='panel' then openPanel()
            elseif name=='revivePlayer' then TriggerServerEvent('VxConsole:request',{op='state'},-2)
            elseif name=='noclip' or name=='reviveSelf' then TriggerServerEvent('VxConsole:request',{op=name},-1)
            elseif flying and movement[name] then held[name]=true end
            return
        end
    end
end
local function register(key)
    if registered[key] or not vk[key] then return end
    registered[key]=true
    RegisterRawKeymap('VxConsole_'..key,function() down(key) end,function()
        for name,value in pairs(binds) do if value==key then held[name]=nil end end
    end,vk[key])
end
local function applyBindings(t)
    binds=t
    held={}
    for name,key in pairs(binds) do if name~='switch' then register(key) end end
end
local prefs=GetCurrentResourceName()=='bm_console' and 'bm_' or 'vxconsole_'
local valid,stored=pcall(json.decode,GetResourceKvpString(prefs..'keys_v1') or '{}')
local followPitch=GetResourceKvpString(prefs..'follow_pitch')~='off'
applyBindings((valid and normalize(stored)) or normalize(defaults) or {panel='F11',switch='TAB',forward='W',back='S',left='A',right='D',rise='Q',descend='E',fast='SHIFT'})
RegisterNUICallback('bindings',function(data,cb)
    if not active then cb({error='Open the staff menu first.'}) return end
    local t=normalize(data.reset and defaults or data.keys)
    if not t then cb({error='Check duplicate, unsupported or missing movement keys.'}) return end
    if data.reset then DeleteResourceKvp(prefs..'keys_v1') else SetResourceKvp(prefs..'keys_v1',json.encode(t)) end
    applyBindings(t)
    if data.reset then
        followPitch=true
        DeleteResourceKvp(prefs..'follow_pitch')
    elseif type(data.followPitch)=='boolean' then
        followPitch=data.followPitch
        SetResourceKvp(prefs..'follow_pitch',followPitch and 'on' or 'off')
    end
    cb({keys=t,followPitch=followPitch})
end)

RegisterNetEvent('VxConsole:notice', function(title, text, sound, locale, system, reconnect)
    SendNUIMessage({kind='notice', locale=locale, system=system, title=title, text=text, sound=sound, reconnect=reconnect==true, alertFile=VxConsole.AlertFile, volume=tonumber(VxConsole.AlertVolume) or 0.45})
end)
RegisterNetEvent('VxConsole:reconnect',function(origin)
    local endpoint=GetCurrentServerEndpoint and GetCurrentServerEndpoint() or ''
    SendNUIMessage({kind='reconnect',origin=origin,endpoint=endpoint})
end)
RegisterNetEvent('VxConsole:reply', function(id, payload)
    local result = json.decode(payload)
    if id==-1 then
        SendNUIMessage({kind='notice', title='VxConsole', text=result.error or result.data})
        return
    end
    if id == 0 or id == -2 or id == -3 then
        if result.error then
            SendNUIMessage({kind='notice', title='VxConsole', text=result.error})
            return
        end
        active = true
        SetNuiFocus(true, true)
        SendNUIMessage({kind='open',payload=payload,keys=binds,volume=tonumber(VxConsole.AlertVolume) or 0.45,alertFile=VxConsole.AlertFile,followPitch=followPitch,focusPlayer=id==-2,mini=id~=-3 and (id==-2 or VxConsole.MiniFirst~=false)})
    elseif active then
        SendNUIMessage({kind='reply', id=id, payload=payload})
    end
end)
RegisterNUICallback('api', function(data, cb)
    if active then TriggerServerEvent('VxConsole:request', data.request, data.id) end
    cb({ok=true})
end)
RegisterNUICallback('close', function(_, cb) close() cb({ok=true}) end)
AddEventHandler('onResourceStop', function(name)
    if name == GetCurrentResourceName() and (active or copyFocus) then close() end
end)

-- Replicate only server-approved flight, including newly streamed player entities.
local other,masked={},{}
local selfAlpha=math.floor(math.max(0,math.min(100,tonumber(VxConsole.NoclipSelfOpacity) or 30))*255/100+0.5)
local function reveal(id)
    local record=masked[id]
    masked[id]=nil
    if not record then return end
    pcall(function()
        local ped=record.ped
        if not DoesEntityExist(ped) or GetEntityModel(ped)~=record.model then return end
        if GetEntityAlpha(ped)~=record.applied then return end
        if record.alpha==255 then ResetEntityAlpha(ped)
        else SetEntityAlpha(ped,record.alpha,false) end
    end)
end
local function hide(id,ped)
    if VxConsole.InvisibleNoclip==false then return end
    if not ped or ped==0 or not DoesEntityExist(ped) then reveal(id) return end
    local model=GetEntityModel(ped)
    local previous=masked[id]
    if previous and (previous.ped~=ped or previous.model~=model) then reveal(id) end
    local alpha=GetEntityAlpha(ped)
    if not masked[id] then masked[id]={ped=ped,alpha=alpha,model=model} end
    local target=id=='self' and selfAlpha or 0
    if alpha~=target then SetEntityAlpha(ped,target,false) end
    masked[id].applied=GetEntityAlpha(ped)
end
RegisterNetEvent('VxConsole:mask',function(id,on)
    id=tonumber(id)
    if not id or id==GetPlayerServerId(PlayerId()) then return end
    if on then other[id]=GetGameTimer()+12000
    else other[id]=nil reveal(id) end
end)
CreateThread(function()
    while true do
        for id,expires in pairs(other) do
            if GetGameTimer()>expires then other[id]=nil reveal(id)
            else
                local index=GetPlayerFromServerId(id)
                if index and index>=0 and index~=PlayerId() and GetPlayerServerId(index)==id then
                    pcall(hide,id,GetPlayerPed(index))
                else reveal(id) end
            end
        end
        Wait(next(other) and 100 or 250)
    end
end)

local forward
local function land(report)
    forward=nil
    reveal('self')
    if flying and DoesEntityExist(flying) then
        SetEntityCollision(flying,true,true,false)
        FreezeEntityPosition(flying,false)
    end
    flying=nil
    held={}
    if report then TriggerServerEvent('VxConsole:land') end
    SendNUIMessage({kind='flight',on=false})
end
RegisterNetEvent('VxConsole:flight',function(on)
    if not on then land(false) return end
    local ped=PlayerPedId()
    if ped==0 or not DoesEntityExist(ped) or GetVehiclePedIsIn(ped,false)~=0 then
        land(true)
        SendNUIMessage({kind='notice',title='Noclip',text='Exit your vehicle first.'})
        return
    end
    if flying and flying~=ped then land(false) end
    flying=ped
    untilMs=GetGameTimer()+12000
    SendNUIMessage({kind='flight',on=true,keys=binds})
end)
local function axis(a,b) return (held[a] and 1 or 0)-(held[b] and 1 or 0) end
local function cameraBearing(pos)
    -- Cross-check rendered yaw against the lens-to-player bearing. Some clients
    -- expose a stale gameplay rotation even as the third-person camera orbits.
    local lens=GetFinalRenderedCamCoord and GetFinalRenderedCamCoord() or GetGameplayCamCoord()
    local delta=pos-lens
    local flat=vector3(delta.x,delta.y,0.0)
    local bearing=#flat>0.35 and flat/#flat or nil
    local rot=GetFinalRenderedCamRot and GetFinalRenderedCamRot(2)
    local pitch=0.0
    if followPitch then
        local view=rot or (GetGameplayCamRot and GetGameplayCamRot(2))
        if view then pitch=math.max(-math.pi/2,math.min(math.pi/2,view.x))
        else pitch=math.atan(delta.z,#flat) end
    end
    if not rot and not bearing and GetGameplayCamRot then rot=GetGameplayCamRot(2) end
    if rot then
        local yaw=rot.z
        local aim=vector3(-math.sin(yaw),math.cos(yaw),0.0)
        if not bearing or aim.x*bearing.x+aim.y*bearing.y>0.94 then return aim,pitch end
    end
    return bearing or forward or vector3(0.0,1.0,0.0),pitch
end
local function fly()
    local p=flying
    if p~=PlayerPedId() or not DoesEntityExist(p) or GetVehiclePedIsIn(p,false)~=0 or GetGameTimer()>untilMs then land(true) return end
    hide('self',p)
    FreezeEntityPosition(p,true)
    SetEntityCollision(p,false,false,false)
    if active then held={} return end
    local f,r,u=axis('forward','back'),axis('right','left'),axis('rise','descend')
    if f==0 and r==0 and u==0 then return end
    local pos=GetEntityCoords(p,false)
    local pitch
    forward,pitch=cameraBearing(pos)
    local right=vector3(forward.y,-forward.x,0.0)
    local direction=forward*(f*math.cos(pitch))+right*r+vector3(0.0,0.0,u+f*math.sin(pitch))
    local speed=held.fast and (tonumber(VxConsole.NoclipFastSpeed) or 35) or (tonumber(VxConsole.NoclipSpeed) or 10)
    local dt=math.min(0.05,GetFrameTime())
    local step=dt*math.max(1,math.min(speed,100))/math.max(1,#direction)
    -- SetEntityCoords can add a vertical entity offset on every horizontal step.
    local target=pos+direction*step
    SetEntityCoordsNoOffset(p,target,false,false,false,-1.0)
    -- VI:MP headings are radians. Turn by the shortest arc and hold when vertical.
    if direction.x^2+direction.y^2>0.0001 then
        local heading=GetEntityHeading(p)
        local angle=math.atan(-direction.x,direction.y)
        local turn=(angle-heading+math.pi)%(2*math.pi)-math.pi
        local limit=dt*math.pi*6
        SetEntityHeading(p,(heading+math.max(-limit,math.min(limit,turn)))%(2*math.pi))
    end
end
CreateThread(function()
    while true do
        if flying then
            local ok,err=pcall(fly)
            if not ok then land(true) print('VxConsole noclip stopped: '..tostring(err)) end
            Wait(0)
        else Wait(150) end
    end
end)
AddEventHandler('onResourceStop',function(name)
    if name==GetCurrentResourceName() then
        if flying then land(false) end
        for id in pairs(masked) do reveal(id) end
    end
end)



-- Server-authorized staff actions. Passenger warp never selects the driver's seat.
local moving,stagedPed
AddEventHandler('onResourceStop',function(name)
    if name==GetCurrentResourceName() and stagedPed then FreezeEntityPosition(stagedPed,false) end
end)
local function feedback(text)
    SendNUIMessage({kind='notice',title='Staff tools',text=text})
end
local function place(ped,pos)
    RequestCollisionAtCoord(pos)
    SetEntityCoordsNoOffset(ped,pos,false,false,false,-1.0)
end
local function perform(action)
    if moving then feedback('Wait for the current move to finish.') return end
    moving=true
    local ok,err=pcall(action)
    moving=false
    if not ok then feedback('Action unavailable on this client.') print('VxConsole staff action: '..tostring(err)) end
end
RegisterNetEvent('VxConsole:move',function(op,target,x,y,z)
    if op~='coordinates' and op~='teleport' and op~='bring' and op~='passenger' then return end
    perform(function()
        local ped=PlayerPedId()
        if GetVehiclePedIsIn(ped,false)~=0 then feedback('Exit your current vehicle first.') return end
        local start=GetEntityCoords(ped,false)
        if op=='coordinates' then
            place(ped,vector3(x,y,z))
            feedback(('Teleported to %.2f, %.2f, %.2f'):format(x,y,z))
            return
        end
        local near=vector3(x+1.5,y,z+0.4)
        if op~='passenger' then
            place(ped,near)
            feedback(op=='bring' and 'Moved to staff.' or 'Teleported to player.')
            return
        end
        if flying then feedback('Turn off noclip before joining a vehicle.') return end
        local staged=false
        local function join()
            local deadline=GetGameTimer()+4500
            repeat
                local index=GetPlayerFromServerId(target)
                if index and index>=0 and GetPlayerServerId(index)==target then
                    local otherPed=GetPlayerPed(index)
                    if otherPed~=0 and DoesEntityExist(otherPed) then
                        local car=GetVehiclePedIsIn(otherPed,false)
                        if car~=0 and DoesEntityExist(car) then
                            for seat=0,6 do
                                if IsVehicleSeatFree(car,seat) then
                                    SetPedIntoVehicle(ped,car,seat)
                                    Wait(150)
                                    if GetVehiclePedIsIn(ped,false)==car then return true end
                                end
                            end
                            return false,'No available passenger seat.'
                        end
                    end
                elseif not staged then
                    staged=true;stagedPed=ped
                    FreezeEntityPosition(ped,true)
                    place(ped,near)
                end
                Wait(100)
            until GetGameTimer()>deadline or PlayerPedId()~=ped
            return false,'Player or vehicle unavailable.'
        end
        local ok,joined,reason=pcall(join)
        if staged then
            if not ok or not joined then pcall(place,ped,start) end
            FreezeEntityPosition(ped,false)
            stagedPed=nil
        end
        if ok and joined then feedback('Joined as a passenger.')
        else feedback(reason or 'Unable to enter vehicle.') end
    end)
end)
RegisterNUICallback('coordinateFocus',function(data,cb)
    copyFocus=data.on==true
    local focused=active or copyFocus
    SetNuiFocus(focused,focused)
    cb({ok=true})
end)
RegisterNetEvent('VxConsole:utility',function(op)
    perform(function()
        local ped=PlayerPedId()
        local car=GetVehiclePedIsIn(ped,false)
        if op=='coords' then
            local pos=GetEntityCoords(ped,false)
            SendNUIMessage({kind='coordinates',text=('%.3f, %.3f, %.3f'):format(pos.x,pos.y,pos.z)})
        elseif op=='heal' then
            SetEntityHealth(ped,GetEntityMaxHealth(ped,false),0,false,false)
            if ViGetPedVitalMax and ViSetPedVital then
                for i=0,5 do
                    local max=ViGetPedVitalMax(ped,i)
                    if max and max>0 then ViSetPedVital(ped,max,i) end
                end
            end
            feedback('Health restored.')
        elseif op=='repair' or op=='flip' then
            if car==0 or GetPedInVehicleSeat(car,-1)~=ped then feedback('You must be driving.') return end
            if op=='repair' then
                SetVehicleFixed(car)
                SetVehicleEngineHealth(car,1000.0)
                SetVehicleBodyHealth(car,1000.0)
                feedback('Vehicle repaired.')
            else
                local rot=GetEntityRotation(car,2)
                SetEntityRotation(car,vector3(0.0,0.0,rot.z),2,true)
                feedback('Vehicle upright.')
            end
        end
    end)
end)

