local VxAdmin = VxAdmin or VxConsole or BMConsole or {}
local active = false
local guarding,guardUntil=false,0
local function blockPause()
    DisableControlAction(0,199,true)
    DisableControlAction(0,200,true)
end
local function guardMenu()
    if guarding or type(DisableControlAction)~='function' then return end
    guarding=true
    blockPause()
    CreateThread(function()
        while active or GetGameTimer()<guardUntil do
            blockPause()
            Wait(0)
        end
        guarding=false
    end)
end
local function close()
    if guarding then guardUntil=GetGameTimer()+300 blockPause() end
    active = false
    SetNuiFocus(false, false)
    SendNUIMessage({kind='close'})
end
local flying,untilMs,held=nil,0,{}
local vk={TAB=9,SHIFT=16,CTRL=17,ALT=18,SPACE=32,INSERT=45,HOME=36,END=35,LEFT=37,UP=38,RIGHT=39,DOWN=40}
for n=65,90 do vk[string.char(n)]=n end
for n=48,57 do vk[string.char(n)]=n end
for n=96,105 do vk['NUMPAD'..(n-96)]=n end
for name,code in pairs({
    BACK=8,ENTER=13,CAPSLOCK=20,PAGEUP=33,PAGEDOWN=34,DELETE=46,
    NUMPADMULTIPLY=106,NUMPADADD=107,NUMPADSUBTRACT=109,NUMPADDECIMAL=110,NUMPADDIVIDE=111,
    NUMLOCK=144,SCROLLLOCK=145,SEMICOLON=186,EQUAL=187,COMMA=188,MINUS=189,PERIOD=190,
    SLASH=191,BACKQUOTE=192,BRACKETLEFT=219,BACKSLASH=220,BRACKETRIGHT=221,QUOTE=222,INTLBACKSLASH=226
}) do vk[name]=code end
for n=1,24 do vk['F'..n]=111+n end
local shortcuts=VxAdmin.Shortcuts or {}
local defaults={panel=VxAdmin.Keybind or '',switch=VxAdmin.FullConsoleKey, noclip=shortcuts.noclip or '',reviveSelf=shortcuts.reviveSelf or '',revivePlayer=shortcuts.revivePlayer or ''}
if defaults.switch==nil then defaults.switch='TAB' elseif defaults.switch==false then defaults.switch='' end
local movement={forward='W',back='S',left='A',right='D',rise='Q',descend='E',fast='SHIFT'}
for name,key in pairs(movement) do defaults[name]=(VxAdmin.Movement or {})[name] or key end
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
        end
        clean[name]=key
    end
    return clean
end
local binds,registered={},{}
local function openPanel()
    if active then close() else TriggerServerEvent('VxAdmin:request',{op='state'},0) end
end
RegisterCommand('vxadmin',openPanel,false)
local function down(key)
    if active then return end
    for name,current in pairs(binds) do
        if current==key then
            if name=='panel' then openPanel()
            elseif name=='revivePlayer' then TriggerServerEvent('VxAdmin:request',{op='state'},-2)
            elseif name=='noclip' or name=='reviveSelf' then TriggerServerEvent('VxAdmin:request',{op=name},-1)
            elseif flying and movement[name] then held[name]=true end
            return
        end
    end
end
local function register(key)
    if registered[key] or not vk[key] then return end
    registered[key]=true
    RegisterRawKeymap('VxAdmin_'..key,function() down(key) end,function()
        for name,value in pairs(binds) do if value==key then held[name]=nil end end
    end,vk[key])
end
local function applyBindings(t)
    binds=t
    held={}
    for name,key in pairs(binds) do if name~='switch' then register(key) end end
end
local prefs=GetCurrentResourceName()=='bm_console' and 'bm_' or 'vxadmin_'
local valid,stored=pcall(json.decode,GetResourceKvpString(prefs..'keys_v1') or '{}')
local followPitch=GetResourceKvpString(prefs..'follow_pitch')~='off'
applyBindings((valid and normalize(stored)) or normalize(defaults) or {panel='F11',switch='TAB',forward='W',back='S',left='A',right='D',rise='Q',descend='E',fast='SHIFT'})
RegisterNUICallback('bindings',function(data,cb)
    if not active then cb({error='Open the staff menu first.'}) return end
    local t=normalize(data.reset and defaults or data.keys)
    if not t then cb({error='Check duplicate or unsupported keys.'}) return end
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

RegisterNetEvent('VxAdmin:notice', function(title, text, sound, locale, system)
    SendNUIMessage({kind='notice', locale=locale, system=system, title=title, text=text, sound=sound, alertFile=VxAdmin.AlertFile, volume=tonumber(VxAdmin.AlertVolume) or 0.45})
end)
RegisterNetEvent('VxAdmin:reply', function(id, payload)
    local result = json.decode(payload)
    if id==-1 then
        SendNUIMessage({kind='notice', title='VxAdmin', text=result.error or result.data})
        return
    end
    if id == 0 or id == -2 or id == -3 or id == -4 or id == -5 then
        if result.error then
            SendNUIMessage({kind='notice', title='VxAdmin', text=result.error})
            return
        end
        active = true
        guardMenu()
        SetNuiFocus(true, true)
        SendNUIMessage({kind='open',pad=id==-4 or id==-5,payload=payload,availableKeys=vk,keys=binds,volume=tonumber(VxAdmin.AlertVolume) or 0.45,alertFile=VxAdmin.AlertFile,followPitch=followPitch,focusPlayer=id==-2,mini=id==-5 or (id~=-4 and id~=-3 and (id==-2 or VxAdmin.MiniFirst~=false))})
    elseif active then
        SendNUIMessage({kind='reply', id=id, payload=payload})
    end
end)
RegisterNUICallback('api', function(data, cb)
    if active then TriggerServerEvent('VxAdmin:request', data.request, data.id) end
    cb({ok=true})
end)
RegisterNUICallback('close', function(_, cb) close() cb({ok=true}) end)
AddEventHandler('onResourceStop', function(name)
    if name == GetCurrentResourceName() and active then close() end
end)

-- Replicate only server-approved flight, including newly streamed player entities.
local other,masked={},{}
local selfAlpha=math.floor(math.max(0,math.min(100,tonumber(VxAdmin.NoclipSelfOpacity) or 30))*255/100+0.5)
local function reveal(id)
    local record=masked[id]
    masked[id]=nil
    if not record then return end
    pcall(function()
        local entity=record.entity
        if not DoesEntityExist(entity) or GetEntityModel(entity)~=record.model then return end
        if GetEntityAlpha(entity)~=record.applied then return end
        if record.alpha==255 then ResetEntityAlpha(entity)
        else SetEntityAlpha(entity,record.alpha,false) end
    end)
end
local function hide(id,entity)
    if VxAdmin.InvisibleNoclip==false then return end
    if not entity or entity==0 or not DoesEntityExist(entity) then reveal(id) return end
    local model=GetEntityModel(entity)
    local previous=masked[id]
    if previous and (previous.entity~=entity or previous.model~=model) then reveal(id) end
    local alpha=GetEntityAlpha(entity)
    if not masked[id] then masked[id]={entity=entity,alpha=alpha,model=model} end
    local target=(id=='self' or id=='self:vehicle') and selfAlpha or 0
    if alpha~=target then SetEntityAlpha(entity,target,false) end
    masked[id].applied=GetEntityAlpha(entity)
end
local function revealPair(id)
    reveal(id)
    reveal(id..':vehicle')
end
local function maskRemote(id)
    local index=GetPlayerFromServerId(id)
    if not index or index<0 or index==PlayerId() or GetPlayerServerId(index)~=id then return revealPair(id) end
    local ped=GetPlayerPed(index)
    if not ped or ped==0 or not DoesEntityExist(ped) then return revealPair(id) end
    hide(id,ped)
    local car=GetVehiclePedIsIn(ped,false)
    if car and car~=0 and DoesEntityExist(car) and GetPedInVehicleSeat(car,-1)==ped then
        hide(id..':vehicle',car)
    else reveal(id..':vehicle') end
end
RegisterNetEvent('VxAdmin:mask',function(id,on)
    id=tonumber(id)
    if not id or id==GetPlayerServerId(PlayerId()) then return end
    if on then
        other[id]=GetGameTimer()+12000
        if not pcall(maskRemote,id) then revealPair(id) end
    else other[id]=nil revealPair(id) end
end)
CreateThread(function()
    while true do
        for id,expires in pairs(other) do
            if GetGameTimer()>expires then other[id]=nil revealPair(id)
            elseif not pcall(maskRemote,id) then revealPair(id) end
        end
        Wait(next(other) and 100 or 250)
    end
end)

-- Only move the driver's vehicle. Keep the ped seated and restore the original
-- physics flags on the same entity, including when the staff lease expires.
local forward,body
local function restoreBody()
    local old=body
    body=nil
    if not old or not DoesEntityExist(old.id) or GetEntityModel(old.id)~=old.model then return end
    local ok,pos=pcall(GetEntityCoords,old.id,false)
    if ok and pos then pcall(RequestCollisionAtCoord,pos) end
    if not old.noCollision then pcall(SetEntityCollision,old.id,true,true,false) end
    if not old.frozen then pcall(FreezeEntityPosition,old.id,false) end
end
local function land(report)
    forward=nil
    revealPair('self')
    pcall(restoreBody)
    flying=nil
    held={}
    if report then TriggerServerEvent('VxAdmin:land') end
    SendNUIMessage({kind='flight',on=false})
end
local function startFlight()
    local ped=PlayerPedId()
    if ped==0 or not DoesEntityExist(ped) then return land(true) end
    local car=GetVehiclePedIsIn(ped,false)
    if car~=0 and (not DoesEntityExist(car) or GetPedInVehicleSeat(car,-1)~=ped) then
        land(true)
        SendNUIMessage({kind='notice',title='Noclip',text='Only the driver can use vehicle noclip.'})
        return
    end
    local entity=car~=0 and car or ped
    if body and (flying~=ped or body.id~=entity or body.model~=GetEntityModel(entity)) then return land(true) end
    if not body then
        body={id=entity,model=GetEntityModel(entity),frozen=IsEntityFrozen(entity),noCollision=GetEntityCollisionDisabled(entity)}
        if car~=0 and not body.frozen then SetEntityVelocity(car,vector3(0.0,0.0,0.0)) end
    end
    flying=ped
    untilMs=GetGameTimer()+12000
    SendNUIMessage({kind='flight',on=true,keys=binds})
end
RegisterNetEvent('VxAdmin:flight',function(on)
    if not on then return land(false) end
    local ok,err=pcall(startFlight)
    if not ok then land(true) print('VxAdmin noclip unavailable: '..tostring(err)) end
end)
local function axis(a,b) return (held[a] and 1 or 0)-(held[b] and 1 or 0) end
local function cameraBearing(pos,stickLook)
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
        if stickLook or not bearing or aim.x*bearing.x+aim.y*bearing.y>0.94 then return aim,pitch end
    end
    return bearing or forward or vector3(0.0,1.0,0.0),pitch
end
local function fly()
    if not body or flying~=PlayerPedId() or not DoesEntityExist(flying) or GetGameTimer()>untilMs then return land(true) end
    local p=body.id
    if not DoesEntityExist(p) or GetEntityModel(p)~=body.model then return land(true) end
    local car=GetVehiclePedIsIn(flying,false)
    if p~=flying then
        if car~=p or GetPedInVehicleSeat(p,-1)~=flying then return land(true) end
        hide('self:vehicle',p)
    elseif car~=0 then return land(true) end
    hide('self',flying)
    FreezeEntityPosition(p,true)
    SetEntityCollision(p,false,false,false)
    if active then held={} return end
    local f,r,u=axis('forward','back'),axis('right','left'),axis('rise','descend')
    local stickLook=false
    if type(GetGamepadAxes)=='function' then
        local x,y,rx,ry=GetGamepadAxes()
        if x and y then
            local mag=math.sqrt(x*x+y*y)
            if mag>0.18 then
                local scale=(math.min(1,mag)-0.18)/(0.82*mag)
                f,r=f+y*scale,r+x*scale
            end
            -- GTA already rotates the camera with the right stick. Follow its
            -- rendered rotation without applying a second camera movement.
            stickLook=rx and ry and rx*rx+ry*ry>0.04
        end
    end
    if f==0 and r==0 and u==0 then return end
    local pos=GetEntityCoords(p,false)
    local pitch
    forward,pitch=cameraBearing(pos,stickLook)
    local right=vector3(forward.y,-forward.x,0.0)
    local direction=forward*(f*math.cos(pitch))+right*r+vector3(0.0,0.0,u+f*math.sin(pitch))
    local speed=held.fast and (tonumber(VxAdmin.NoclipFastSpeed) or 35) or (tonumber(VxAdmin.NoclipSpeed) or 10)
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
            if not ok then land(true) print('VxAdmin noclip stopped: '..tostring(err)) end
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
    if not ok then feedback('Action unavailable on this client.') print('VxAdmin staff action: '..tostring(err)) end
end
local lastJailWarning,jailed=-10000,false
RegisterNetEvent('VxAdmin:sentence',function(seconds,who,locale,report,move,escaped,x,y,z)
    jailed=(tonumber(seconds) or 0)>0
    local warn=escaped and GetGameTimer()-lastJailWarning>3500
    if warn then lastJailWarning=GetGameTimer() end
    SendNUIMessage({kind='sentence',seconds=seconds,who=who,locale=locale,report=report,warn=warn})
    if not move then return end
    if flying then land(true) end
    local ped=PlayerPedId()
    if GetVehiclePedIsIn(ped,false)~=0 then ClearPedTasksImmediately(ped,true,true) end
    place(ped,vector3(x,y,z))
end)
RegisterNUICallback('readPosition',function(_,cb)
    if not active then cb({}) return end
    local p=GetEntityCoords(PlayerPedId(),false)
    cb({x=p.x,y=p.y,z=p.z})
end)
-- Stream collision at the map marker without moving the player during the probe.
local waypointFocus=false
local function clearWaypointFocus()
    if waypointFocus then pcall(ClearFocus) end
    waypointFocus=false
end
AddEventHandler('onResourceStop',function(name)
    if name==GetCurrentResourceName() then clearWaypointFocus() end
end)
local function toWaypoint(ped)
    if not IsWaypointActive() then return feedback('Set a waypoint on the map first.') end
    local marker=GetWaypointCoords()
    if not marker or (marker.x==0 and marker.y==0) or not (math.abs(marker.x)<=100000 and math.abs(marker.y)<=100000) then
        return feedback('Set a waypoint on the map first.')
    end
    local probe=vector3(marker.x,marker.y,50.0)
    local function findGround()
        for attempt=1,50 do
            if PlayerPedId()~=ped or jailed or not IsWaypointActive() or GetVehiclePedIsIn(ped,false)~=0 then return end
            local current=GetWaypointCoords()
            if not current or math.abs(current.x-marker.x)>0.1 or math.abs(current.y-marker.y)>0.1 then return end
            RequestCollisionAtCoord(probe)
            local found,z=GetGroundZFor_3dCoord(marker.x,marker.y,1000.0)
            if found and z and z > -50 and z < 1000 then return vector3(marker.x,marker.y,z+0.8) end
            if attempt==1 and SetFocusPosAndVel and ClearFocus then
                waypointFocus=true
                SetFocusPosAndVel(probe,vector3(0.0,0.0,0.0))
            end
            Wait(100)
        end
    end
    local ok,pos=pcall(findGround)
    clearWaypointFocus()
    if not ok or not pos then return feedback('Waypoint unavailable. Try another location.') end
    place(ped,pos)
    feedback('Teleported to waypoint.')
end
RegisterNetEvent('VxAdmin:move',function(op,target,x,y,z)
    if op~='waypoint' and op~='coordinates' and op~='teleport' and op~='bring' and op~='passenger' then return end
    perform(function()
        local ped=PlayerPedId()
        if GetVehiclePedIsIn(ped,false)~=0 then feedback('Exit your current vehicle first.') return end
        if op=='waypoint' then return toWaypoint(ped) end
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
    local focused=active or data.on==true
    SetNuiFocus(focused,focused)
    cb({ok=true})
end)
RegisterNetEvent('VxAdmin:utility',function(op)
    perform(function()
        local ped=PlayerPedId()
        local car=GetVehiclePedIsIn(ped,false)
        if op=='coords' then
            local pos=GetEntityCoords(ped,false)
            SendNUIMessage({kind='coordinates',text=('%.3f, %.3f, %.3f'):format(pos.x,pos.y,pos.z)})
        elseif op=='refill' then
            local ok=RefillAmmoInCurrentPedWeapon(ped)
            feedback(ok and 'Ammo refilled.' or 'Equip a weapon first.')
        elseif op=='healthOnly' then
            SetEntityHealth(ped,GetEntityMaxHealth(ped,false),0,false,false)
        elseif op=='armour' then
            local changed=false
            for i=0,5 do
                -- VI:MP combat sync uses per-part armour, -1 when no piece is worn.
                local value=ViGetPedVital(ped,i)
                if value and value>=0 then
                    N_0xd4074d363491668f(ped,math.max(100.0,value),i,false)
                    changed=true
                end
            end
            SendNUIMessage({kind='armourResult',ok=changed})
        elseif op=='heal' then
            SetEntityHealth(ped,GetEntityMaxHealth(ped,false),0,false,false)
            if ViGetPedVitalMax and ViSetPedVital then
                for i=0,5 do
                    local max=ViGetPedVitalMax(ped,i)
                    if max and max>0 then ViSetPedVital(ped,max,i) end
                end
            end
            feedback('Health restored.')
        elseif op=='repair' or op=='flip' or op=='wash' then
            if car==0 or GetPedInVehicleSeat(car,-1)~=ped then feedback('You must be driving.') return end
            if op=='wash' then
                SetVehicleDirtLevel(car,0.0)
                feedback('Vehicle washed.')
            elseif op=='repair' then
                SetVehiclePetrolTankHealth(car,1000.0)
                for wheel=0,7 do SetVehicleTyreFixed(car,wheel) end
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


--[=[
Weapon identifiers adapted from ViceHook menu/weaponlist.h via VI:MP Trainer.
Vehicle identifiers adapted from ViceHook menu/spawnlist.h f08ca1f via VI:MP Trainer, regrouped by model name.

MIT License

Copyright (c) 2026 Ethan Aldrich

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


Weather identifiers adapted from Kerosene via vimp-timeweather 1.0.0.

MIT License

Copyright (c) 2026 ACDevkit and the Kerosene contributors (https://github.com/ACDevkit/Kerosene, https://kerosene.gg)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
]=]
-- Permission leases lapse if the bridge or the staff session goes away.
local flags={}
local lastPed,expires,previousWeapon=0,0,nil
local function clearAmmo(ped)
    if previousWeapon and ped~=0 and DoesEntityExist(ped) then
        SetPedInfiniteAmmo(ped,false,previousWeapon)
    end
    previousWeapon=nil
end
local function clearEffects(ped)
    clearAmmo(ped)
    if ped~=0 and DoesEntityExist(ped) then
        if flags.god then SetEntityInvincible(ped,false) SetEntityCanBeDamaged(ped,true) end
        if flags.noReload then SetPedInfiniteAmmoClip(ped,false) end
    end
end
local function effects(god,stamina,ammo,noReload,steadyCam)
    if flags.god and not god or flags.noReload and not noReload then clearEffects(lastPed)
    elseif flags.ammo and not ammo then clearAmmo(lastPed) end
    flags.god,flags.stamina,flags.ammo=god==true,stamina==true,ammo==true
    flags.noReload,flags.steadyCam=noReload==true,steadyCam==true
    expires=GetGameTimer()+6000
end
RegisterNetEvent('VxAdmin:effects',effects)
AddEventHandler('onResourceStop',function(name)
    if name==GetCurrentResourceName() then clearEffects(lastPed) end
end)
CreateThread(function()
    while true do
        if flags.god or flags.ammo or flags.stamina or flags.noReload or flags.steadyCam then
            if GetGameTimer()>=expires then effects(false,false,false,false,false) end
            local ped=PlayerPedId()
            if lastPed~=ped then clearEffects(lastPed) lastPed=ped end
            if ped~=0 and DoesEntityExist(ped) then
                if flags.god then SetEntityInvincible(ped,true) SetEntityCanBeDamaged(ped,false) end
                if flags.stamina then RestorePedStamina(ped,100.0) end
                if flags.noReload then SetPedInfiniteAmmoClip(ped,true) end
                if flags.ammo then
                    local armed,weapon=GetCurrentPedWeapon(ped,true)
                    local current=armed and weapon~=0 and weapon or nil
                    if previousWeapon~=current then
                        clearAmmo(ped)
                        if current then SetPedInfiniteAmmo(ped,true,current) previousWeapon=current end
                    end
                end
                if flags.steadyCam and IsPedShooting(ped) then StopGameplayCamShaking(true) end
            end
            Wait(0)
        else Wait(150) end
    end
end)

-- ViceHook menu/weaponlist.h via VI:MP Trainer, MIT notice above. Only catalog IDs cross the UI boundary.
local weaponIds={["63701876"]=0x63701876,["29EB8AE0"]=0x29EB8AE0,["362C337E"]=0x362C337E,["58A6DAA2"]=0x58A6DAA2,["5875B5DC"]=0x5875B5DC,["7F0243FE"]=0x7F0243FE,["9FCAD864"]=0x9FCAD864,["A0F6D6A7"]=0xA0F6D6A7,["63900E61"]=0x63900E61,["B0942FB7"]=0xB0942FB7,["796A1F2A"]=0x796A1F2A,["A96D4140"]=0xA96D4140,["40C2BFB8"]=0x40C2BFB8,["78F78BAD"]=0x78F78BAD,["5EA6E528"]=0x5EA6E528,["3B209582"]=0x3B209582,["42A2194A"]=0x42A2194A,["9B877501"]=0x9B877501,["EDDA1BF8"]=0xEDDA1BF8,["241C85A2"]=0x241C85A2,["817F229B"]=0x817F229B,["73C0E6BD"]=0x73C0E6BD,["F238661C"]=0xF238661C,["2E40179C"]=0x2E40179C,["A4C51AAE"]=0xA4C51AAE,["218CBD7D"]=0x218CBD7D,["8A47693C"]=0x8A47693C,["62315124"]=0x62315124,["6EE185AC"]=0x6EE185AC,["DD26FA33"]=0xDD26FA33,["E33BF980"]=0xE33BF980,["3A7F4DE1"]=0x3A7F4DE1,["F6A49C8C"]=0xF6A49C8C,["D20C3144"]=0xD20C3144,["A13BCF8E"]=0xA13BCF8E,["298D4E30"]=0x298D4E30,["1CDD313E"]=0x1CDD313E,["01B42DD9"]=0x01B42DD9,["5DD5E66D"]=0x5DD5E66D,["B371B958"]=0xB371B958,["E685E32F"]=0xE685E32F,["ACBF3E81"]=0xACBF3E81,["CF339C0D"]=0xCF339C0D,["77080F3E"]=0x77080F3E,["5694B416"]=0x5694B416,["F6F083A9"]=0xF6F083A9,["2F824957"]=0x2F824957,["13A8DC79"]=0x13A8DC79,["3DB03763"]=0x3DB03763,["C4E9D4ED"]=0xC4E9D4ED,["D1882243"]=0xD1882243,["F2FB85F4"]=0xF2FB85F4,["9C7767FE"]=0x9C7767FE,["7115D13A"]=0x7115D13A,["1FEF3CBD"]=0x1FEF3CBD,["5DDF8E20"]=0x5DDF8E20,["9A605B86"]=0x9A605B86,["82ACE2D4"]=0x82ACE2D4,["C24E18BF"]=0xC24E18BF,["517AB3F0"]=0x517AB3F0,["25EAE03C"]=0x25EAE03C,["CECD88AB"]=0xCECD88AB,["F591E1D5"]=0xF591E1D5,["A856495A"]=0xA856495A,["29E48687"]=0x29E48687,["304358ED"]=0x304358ED,["E9578D10"]=0xE9578D10,["8D6185FC"]=0x8D6185FC,["98E79C22"]=0x98E79C22,["3BB4EDF6"]=0x3BB4EDF6,["F59F9D17"]=0xF59F9D17,["573FE73A"]=0x573FE73A,["D5B28DE0"]=0xD5B28DE0,["92B24A47"]=0x92B24A47,["4969611C"]=0x4969611C,["D39BACD9"]=0xD39BACD9,["EC26DA4A"]=0xEC26DA4A,["BB98E9A9"]=0xBB98E9A9,["1F1A340C"]=0x1F1A340C,["6B992EEE"]=0x6B992EEE,["ED6E6008"]=0xED6E6008,["72E7B75C"]=0x72E7B75C,["2EDAFB4B"]=0x2EDAFB4B,["DC972F17"]=0xDC972F17,["2ADA4BA0"]=0x2ADA4BA0,["25DCBACC"]=0x25DCBACC,["FB1F3128"]=0xFB1F3128,["57DF654F"]=0x57DF654F,["CD41EFD4"]=0xCD41EFD4,["027DF103"]=0x027DF103,["44B3E022"]=0x44B3E022,["A17B7528"]=0xA17B7528,["3DEF9F33"]=0x3DEF9F33,["C64CC482"]=0xC64CC482,["8A545EC9"]=0x8A545EC9,["6531E559"]=0x6531E559,["9B1C613C"]=0x9B1C613C,["A120AF7B"]=0xA120AF7B,["A6023444"]=0xA6023444,["EBA4BBDE"]=0xEBA4BBDE,["A2FB1CAE"]=0xA2FB1CAE,["D17E2826"]=0xD17E2826,["665A20B5"]=0x665A20B5,["CCCA787D"]=0xCCCA787D,["300AEA9F"]=0x300AEA9F,["0208AC5F"]=0x0208AC5F,["2B14D923"]=0x2B14D923,["1D1EABBB"]=0x1D1EABBB,["6D3C24F6"]=0x6D3C24F6,["7B806ACE"]=0x7B806ACE,["C35C9BF1"]=0xC35C9BF1,["48281305"]=0x48281305,["B77A8708"]=0xB77A8708,["B46F4EFE"]=0xB46F4EFE,["74FBF8D2"]=0x74FBF8D2,["9BFBEA47"]=0x9BFBEA47,["535741A4"]=0x535741A4}
RegisterNetEvent('VxAdmin:giveWeapon',function(key)
    perform(function()
        local item=weaponIds[key]
        local ped=PlayerPedId()
        if not item or not ped or ped==0 then return end
        local ok=GiveWeaponToPed(ped,item,120)
        feedback(ok and 'Weapon added to your wheel.' or 'The game refused this weapon.')
    end)
end)

-- Native model IDs stay in Lua so JavaScript never rounds a 64-bit value.
local vehicleIds={
    ["ambulance"]=0x3B0670BEA7102573,
    ["ambulance2"]=0x4987C27AFC041E6D,
    ["aphid"]=0x64C00B97DCD65192,
    ["bmx"]=0x70D54E4D43616BCB,
    ["cruiser"]=0xC90B5928E300DA7F,
    ["crusher"]=0x475005FA83394E3E,
    ["eboost"]=0x8EA8FC103C513F9A,
    ["erode"]=0x80E3E11FE143AFD4,
    ["lombike"]=0x51FE21298AB08763,
    ["mobilityscooter"]=0x3CBD42C50F146E14,
    ["nimbe"]=0xA4E829B7E368EF47,
    ["scorcher"]=0xB8A9409BD69C586C,
    ["tribike"]=0xC6886898E7AAE4AF,
    ["wheelchair"]=0x7F6580222551992E,
    ["cretacean"]=0xEB823EA1DAEE0460,
    ["fortune"]=0x14B868D41CBF2B96,
    ["hemming"]=0x743D62FABE07D567,
    ["inflatableflamingo"]=0x3B2B126772B99471,
    ["inflatabletowring"]=0xB65A13C589DAA389,
    ["kayak"]=0x590417B30B283C70,
    ["marquis"]=0xBACEFD457E065833,
    ["bombora"]=0xC82C4ABAAC7897A2,
    ["dinghy"]=0xCA0D7CD291657C2A,
    ["lurepredator"]=0x4788466D317AC90C,
    ["skivvy"]=0xAF87F68524660D3C,
    ["tao"]=0xFA7E8F53297907DC,
    ["blade500"]=0x0AF5430C4343839E,
    ["clarion"]=0xE8C66FF6F335D9C2,
    ["nepa"]=0x32C29D59D28ACF7A,
    ["rhode"]=0x9B5FFA9D722EF2D7,
    ["speeder700gt"]=0xEED924E131E0F119,
    ["squalo"]=0x1894B0C683E7E218,
    ["azure"]=0x56A1339AB42CC155,
    ["seashark"]=0x22E9AE3CD4DC5EFF,
    ["sedna"]=0x5C11A6E01395A464,
    ["airgator"]=0x10880FEC5B245C35,
    ["seacab"]=0x00408EADCA42BEF4,
    ["flatdeck"]=0xC5BD523449A93C6F,
    ["pontoon"]=0x786497C08FD081F8,
    ["calder"]=0x7929BE798B1D0469,
    ["dibnah"]=0x253F459366E7DC59,
    ["seaenchantress"]=0x1D607A69053F1E1D,
    ["shasa"]=0x59428F74A4FF74E6,
    ["torlan"]=0x132AA45AE110FEDB,
    ["yakuruna"]=0x13BE53D008CE965F,
    ["airbus"]=0xEEBAE6AD3830E800,
    ["bus2"]=0x684A6B97B6B0AC27,
    ["coach"]=0x49BCB0CD2D5CEE43,
    ["rentalbus"]=0x8FDCF2BD589C7CA0,
    ["shuttle"]=0xC38702A78B32861B,
    ["devanity"]=0xE0E74980BEB45423,
    ["impaler6"]=0x263BED25BE0A4AFA,
    ["manana"]=0x3FF96578A9E94CCE,
    ["parkland"]=0xB0BE6E84D970FC62,
    ["sentinelclassic2"]=0x4956E53AFB9AE09A,
    ["stanier55"]=0xE5735C4129014981,
    ["sungrazer"]=0x4491DD0C59FF2889,
    ["woodland"]=0x78BDE0055076A5DE,
    ["akane"]=0x81C17FD1616D25F4,
    ["blista2"]=0x2C2AED8CDC208C27,
    ["vigero3"]=0x30034415462A23E1,
    ["zion2"]=0x460AE9E4BC7992D1,
    ["arcturus"]=0x6CA96923A869BA29,
    ["cypher"]=0x321B763D05866BAD,
    ["dominator7"]=0xC9B18CF6B7CCF553,
    ["drafter"]=0x23C17EE8ED35894A,
    ["fr36"]=0xD8AD81C94214C243,
    ["futo"]=0x4C4015FEB328AF2C,
    ["penumbra"]=0xF213540D1A44A7F7,
    ["penumbraff"]=0xAB82B7E169E2278E,
    ["vectre"]=0xCAD62DB35E82D608,
    ["hermes"]=0xD15B07BA93B816BD,
    ["hustler"]=0x2F81C06CC0A606B0,
    ["slamvan"]=0xC5101D817A676095,
    ["raiden"]=0xF2126B1FE8E6E83C,
    ["schutzen"]=0x2334AD44ED971FF4,
    ["emerus"]=0x9132B1FA6B156C7C,
    ["thrax"]=0x98616824B640027A,
    ["zorrusso"]=0xE2DB600C92AC9F01,
    ["jubilee"]=0xDFEDAFE6AF0544CA,
    ["paragon"]=0xD97CB42A0C5CC67D,
    ["windsor2"]=0xE35F4C932B2E9C3F,
    ["buccaneer"]=0x5E9E7A5F19DC7A1A,
    ["chino"]=0x6B51DDE796318472,
    ["deviant"]=0xA6476A758597B199,
    ["dominator"]=0x01A1AE9AB2380F78,
    ["dominator9"]=0x72D7BF7ED381CA0C,
    ["dominatorclassic"]=0x5C47104599AA0B25,
    ["gauntlet4"]=0x1E4C5B339626C217,
    ["gauntlet5"]=0x89A0FB6C8537830E,
    ["phoenix"]=0x7D409A35DAD5745B,
    ["ruiner"]=0xFD7543F31248CA3A,
    ["stallion"]=0x48AE8B3AD2BCF538,
    ["transgressor"]=0x72439F02BA1A9AC3,
    ["tulip"]=0x3D45E1E69EC09232,
    ["tulip2"]=0x606B327520962239,
    ["vamos"]=0x4D2A4F546914F0A4,
    ["bandito"]=0xAE4C6DB4025AB2FE,
    ["bfinjection4"]=0xE1548070616D0EAA,
    ["bison4"]=0x6034E585C058FD02,
    ["dominatorbuggy"]=0x10B562DEC1E138AA,
    ["marshall"]=0x218ED6596DF2B209,
    ["mesa"]=0xBFB1B6CF400D352A,
    ["outlaw"]=0x047F7E807B407545,
    ["swamp"]=0x1064EA864C37F874,
    ["wastelander"]=0x37BBC46694970469,
    ["bison"]=0x81BDC927EE9C8D03,
    ["bison1800"]=0x090032E09079F6FE,
    ["bison3800"]=0x8F3AF4A6D6096AE5,
    ["bison900"]=0x9F29DF31FB88898F,
    ["bobcatxl"]=0x5003005B5D442414,
    ["caracara4x4"]=0x72FF33CB56CBAFCB,
    ["contender"]=0xDEAC79748CD8CB2C,
    ["crawler"]=0xAEBBE86DFF3FAC68,
    ["declasse500"]=0xB9B9435DF4F32CE5,
    ["ganado"]=0x65A46D35B8A9CFAD,
    ["kamacho"]=0x42DC813EB4C33611,
    ["montagnepu"]=0xF8725D4D916C3935,
    ["picador"]=0x0BF60E4074345147,
    ["rancher"]=0xFDC2384703533C75,
    ["rebel"]=0xE6D023B848F1A02C,
    ["reclaimer"]=0x2C53994D504CB073,
    ["reclaimerclassic"]=0x272CFEA2B47C0A26,
    ["riata"]=0x1798B68C10F9C5D6,
    ["riataclassic"]=0xFD9FB6022CD2E727,
    ["sandkingxt"]=0x0BC314DB3E5FF14F,
    ["walton"]=0xB74B3DC9EF39491E,
    ["yosemite"]=0x3A3B70BC9FAEDEE9,
    ["yosemite1500"]=0x896C98E9E590C2EB,
    ["animus"]=0xDA58F0E6EFC40711,
    ["asterope2"]=0x3E06C57806FDECD2,
    ["bogan"]=0xF2AE22B4FF884488,
    ["buffalo"]=0x4A107770FE63D53A,
    ["buffalo6"]=0x006FB8715D528CAE,
    ["chavosxs"]=0x08B52B6B0C6D8F2C,
    ["emperor"]=0x8DB3B5E206EACA67,
    ["feroci"]=0x096412BE222F408B,
    ["greta"]=0x1A57DBC37E9F7092,
    ["grouse"]=0xD9B8ECE077B55D68,
    ["impaler5"]=0xA8F68CE7E46E0D83,
    ["intruder"]=0xF859BABFBA9680C7,
    ["lowline"]=0xE72C86983FEF4C16,
    ["meritlx"]=0xD955DFF62D34D472,
    ["pmp700"]=0x3907B800D6180FB1,
    ["primo"]=0x334A71C4C0F2E29E,
    ["schafter3"]=0x503D4B6178ED53FF,
    ["schafters"]=0xFC18BB001EEEAB2F,
    ["stanier"]=0x72373068D9E0599E,
    ["stanierg2"]=0xBF0A70C52349C98F,
    ["sugoi"]=0x370BE17E0B6B7ED5,
    ["sultan"]=0x17E47FD641C94862,
    ["tailgater2"]=0x973E6181F0D879DD,
    ["vstr"]=0xFD47A5EC186F2E11,
    ["willard"]=0xB30F87FE30CA5AC0,
    ["banshee"]=0x4892BE1F9E76DE37,
    ["carbonizzare"]=0xAB50F48174204E80,
    ["comet7"]=0xF061C09618DF81F2,
    ["cometretro"]=0xD13C87879EDBAE35,
    ["coquette"]=0xEAAF21F38026627D,
    ["coquette4"]=0x96F79E5E3405B7E9,
    ["elegy"]=0xD3A19CECE719C563,
    ["growler"]=0x45F41128D3E3CCE2,
    ["italirsx"]=0xFC18EF4CCE88602D,
    ["jugular"]=0x910B1F8191B0BE04,
    ["neon"]=0xE37CF089BDAFE9F0,
    ["cheetah2"]=0xA7F6AF9F0637077C,
    ["coquette2"]=0xD71B36A1BD18A62C,
    ["infernus2"]=0x541613F9417C82BA,
    ["lasso"]=0xEBFC100021CE01E2,
    ["mambagt"]=0x7BC49229355A3150,
    ["wymankitcar"]=0x4D7D198C1208432D,
    ["furia"]=0x53A3F4AE497E0C3B,
    ["tempesta"]=0xC5DFEB180225A12A,
    ["vitello"]=0xB6D4DCD1E5ACCBE0,
    ["aleutian"]=0x96CED66C211414ED,
    ["allander"]=0xF6A2671DB763F034,
    ["astron"]=0x233129AD7F008CCF,
    ["baller2"]=0xAC66DA55BED1EB5F,
    ["baller8"]=0x40992EE4E6B8203D,
    ["cavalcade3"]=0xE10EC77986103679,
    ["dorado"]=0x109C27150483CB0F,
    ["dubsta"]=0x2E0B7176D1978A5C,
    ["granger"]=0x1226EFAFEE3CCE80,
    ["granger3600lx"]=0xEAA63C6E490A96D5,
    ["gresleyxt"]=0x879E06ECBD2569E2,
    ["hellion"]=0xFDF0D712CD97F52C,
    ["landstalker2"]=0x0969E976D376E60B,
    ["montagne"]=0xAB8A9425D879B1C4,
    ["montagnexl"]=0xA50F1E0137DD851F,
    ["reblagts"]=0x98DF87F7F6F8963D,
    ["toros"]=0xA01897A6CC17886A,
    ["xls"]=0x4BAA0F622BBAB2AD,
    ["coastguard"]=0x12AD0BECCB5DE87C,
    ["bulldozer"]=0xDB4399E43A1C19DE,
    ["crane"]=0xF93024C990FA5BEE,
    ["digger"]=0xC5D7B9CD1CA9D5DE,
    ["dump"]=0x14A504B2366C4081,
    ["telehandler"]=0xE335F1738A073FEB,
    ["baletrailer"]=0x36A5593334CF0B3A,
    ["furrowtc2350"]=0xEF09B242B682B9A9,
    ["graintrailer"]=0xE629C6719A92536F,
    ["sprayer"]=0x87B4C6DC5B0F23AE,
    ["spreader"]=0x93081C85322F5E40,
    ["tractor2"]=0x384976E3228FB145,
    ["firetruk2"]=0x9F174535F0776A5B,
    ["216cstreamer"]=0xA10BB1F7EDA7D841,
    ["buzzard"]=0x964E35F77D2E6F77,
    ["dodo"]=0xAFBE251620DAF34D,
    ["duster"]=0xA44599A225B944EE,
    ["duster2"]=0x01707A893E970344,
    ["dzy"]=0xBDA59CADE99A8DD5,
    ["dzy200"]=0xA63BAA8E11CBBCFF,
    ["dzy80"]=0x82626DC593D0A997,
    ["jet"]=0x719E595BD68E4625,
    ["jet2"]=0xC4B9356855245200,
    ["mallard"]=0xF9C61F0E90752BED,
    ["mammatus"]=0x67A1CBFE0ADDFD54,
    ["maverick"]=0x7261F9EAA39B720E,
    ["nimbus"]=0xE083106878133705,
    ["seasparrow"]=0xA71A14DE62ABC578,
    ["shamal"]=0xA12D0ADFB58E0BC1,
    ["supervolito"]=0x1B71D2901009EB57,
    ["swift"]=0x82DB2B6C2C21A79A,
    ["volatus"]=0xD1AC77F0E14DBC67,
    ["airtug"]=0xF5CCDB992CA0BFD0,
    ["forklift"]=0x1E24E10BAA8F013A,
    ["ripley"]=0x61E7A0A5901B7F5C,
    ["apc"]=0x3E44C05A19E2EBBD,
    ["cargobob"]=0x27169B29EB40B641,
    ["lazer"]=0x6C0088BE0B1440A1,
    ["patriot3"]=0x4F973E5E23201EB3,
    ["rhino"]=0x833F7939ECB6A4E3,
    ["ridgway"]=0x4F0A932DE35A0E73,
    ["valkyrie"]=0x8BE72B3190F3264E,
    ["alvinov1"]=0x303FCE14BF767611,
    ["avarus"]=0x94A0AD092C470C9D,
    ["carbonrs"]=0x736D06980A834213,
    ["cliffhanger"]=0x0664E3ECEF2012C2,
    ["double"]=0xBBE573F0B7DA49A8,
    ["enduro"]=0xC63881012176A9D4,
    ["esskey"]=0x87B6C9B709DD0B2F,
    ["fcr"]=0xC7F646CD87F9A2F4,
    ["lectro"]=0x3E6C5CF47EB6609D,
    ["manchez"]=0x502184DCCEADEC47,
    ["nightblade2"]=0xA31EFFE428B7274C,
    ["pulsebike"]=0x036FE6FD0A3959A0,
    ["ragno"]=0x5CC62112F58B4E42,
    ["sanchez"]=0x10D323D555AC74DB,
    ["sfb1000"]=0x074C429DDE950BC5,
    ["sovereign107"]=0x9E726DFFC8D22DEC,
    ["zombieb"]=0xABC6A0AF403D7B74,
    ["brigade"]=0x813B4B530E463889,
    ["crake"]=0x785D0AEFE4DFABBB,
    ["polmav"]=0x58FC7079F9A30ABA,
    ["riot"]=0x0BB9FDEFC4BDE3DB,
    ["blast"]=0xFDA9BEA1D416F987,
    ["blazer4"]=0xF72D33977C9E3BBB,
    ["verus"]=0x4B82320CC5293143,
    ["stockade"]=0xBD6121AD56729DC4,
    ["freighttrailer"]=0x1D8B67FC5923E749,
    ["quadtrailer"]=0x2E6077A8514A5F6C,
    ["traileradvert"]=0x812159B63354BDF5,
    ["trailerbaggage1"]=0x95419D130DB9CFC8,
    ["trailerbaggage2"]=0x5206C866C9A12887,
    ["trailerboats1"]=0xC6046E50D9AAB079,
    ["trailerboats2"]=0xB237161F01B3A9AD,
    ["trailerboats3"]=0x3D4C96A3B2BD14FE,
    ["trailerboats4"]=0x5E5E5958D4AD69D2,
    ["trailerboats5"]=0xE9C20F736C4ECA84,
    ["trailerbox"]=0x8AB3B730A31FA764,
    ["trailercar"]=0x1AE7FB9402B19C09,
    ["trailerfood"]=0xC7D11853C8F8DDBD,
    ["trailerfuel"]=0x4B07DB8965F39AB4,
    ["trailergenerator"]=0x482842F930E9CB85,
    ["trailergooseneck"]=0x524EE43F28963650,
    ["trailerjetfuel"]=0xDB8CB92A4CBA3353,
    ["trailerlivestock"]=0x590D9A862B150F3B,
    ["trailermotorbike"]=0xDDAEB6DEB3F0CBDA,
    ["trailers"]=0xFE29572E616C25AD,
    ["trailersmall"]=0x7D26ACDBD3BCB481,
    ["trailersmoker"]=0xFD51227D82ADB62F,
    ["trailertip"]=0x8FFF5E427EB5B1CE,
    ["traileruld1"]=0x8970C692A0DAE75C,
    ["traileruld2"]=0x15A062E3FD993486,
    ["trailerwyman"]=0x7B4E1D9F1CB85552,
    ["airmule"]=0x36D5B35F2DB4DECF,
    ["freight"]=0x9C1EF98E53D915CF,
    ["freightcar"]=0x9D6CE81487AAFE39,
    ["freightgrain"]=0x64784D26585B4C19,
    ["metromule"]=0xFC6D3606FCE5C4B4,
    ["metrotrain2"]=0x0D9CA116D9C1B64A,
    ["tankercar"]=0xDDED95FD84DEC483,
    ["train"]=0xB93E52D4DD9036FF,
    ["traincar2"]=0x2B33B0680B745963,
    ["benson"]=0xB1AABBE379E6C06B,
    ["biff"]=0xDDEF8843112B2F92,
    ["guardiantx2"]=0xA3BA78A119B73731,
    ["hauler"]=0xA2D98D0BFF75BABB,
    ["mb210"]=0x449A8943A9DA8B26,
    ["mule"]=0x2E5F37F8732E594F,
    ["packer"]=0xD9DFB2A33DCC6CD0,
    ["phantom3"]=0xEFA16C1FC306C197,
    ["rubble"]=0xA8E5B3B75595F855,
    ["tiptruck"]=0x81641535832FBD74,
    ["towtruck"]=0x3F0D910B190DB6FC,
    ["caddy"]=0x7859CDC26928CE2D,
    ["caddy2"]=0xB961DE72C18EDF77,
    ["golfcarthotrod"]=0xB59FFDA014CF5C1A,
    ["iota"]=0x585D8E38D55ED8B4,
    ["muckspreader"]=0xF3482F1C2BBA4F6F,
    ["boxville"]=0xEFBDE46D13A6E565,
    ["burrito"]=0x6D2E53BDC0867BE1,
    ["journey"]=0x21D5061307A28EDC,
    ["minivan"]=0xAFB9906D03F76A66,
    ["moocher"]=0x071F190F26C024CC,
    ["rumpo"]=0xF1F7FF01F23FE089,
    ["shifter"]=0x72B512241F9BB986,
    ["speedo"]=0xFBE64412FD712CE6,
    ["spritz"]=0xCECE28CC3ED61D3E,
    ["taco"]=0x17CBD2686317A450,
    ["trotter"]=0x2559BA9E0E35B891,
    ["vivanite"]=0xBCAF15C845737BDD,
    ["voyager"]=0x2D3AD15FD56BCBC0,
    ["youga2"]=0x9694FFEC76339500,
    ["yougaxl"]=0x96E180FBD7265F71,
}
RegisterNetEvent('VxAdmin:spawnCar',function(name)
    perform(function()
        local model=vehicleIds[name]
        local ped=PlayerPedId()
        if not model or ped==0 or flying then feedback('Leave noclip and try again.') return end
        local current=GetVehiclePedIsIn(ped,false)
        local anchor=current~=0 and current or ped
        local at=GetEntityCoords(anchor,false)
        local h=GetEntityHeading(anchor)
        local angle=current~=0 and h or h+math.pi/2
        local distance=current~=0 and 6.0 or 4.5
        local car=CreateVehicle(model,at.x+math.cos(angle)*distance,at.y+math.sin(angle)*distance,at.z,h,true,false)
        if not car or car==0 then feedback('Could not spawn '..name) return end
        SetPedIntoVehicle(ped,car,-1)
        SetVehicleEngineOn(car,true,true,false)
        feedback('Spawned '..name)
    end)
end)

-- VI:MP XInput masks. Keep the server's normal permission checks on every shortcut.
if type(GetGamepadButtons)=='function' then
    CreateThread(function()
        local previous,repeatAt,blocked=nil,0,false
        local directions={[1]='up',[2]='down',[4]='left',[8]='right'}
        local function send(action) SendNUIMessage({kind='pad',action=action}) end
        while true do
            local buttons=GetGamepadButtons()
            if buttons and previous then
                local pressed=buttons & ~previous
                local d=buttons & 15
                if d==0 then blocked=false end
                if buttons & 256 ~= 0 and d~=0 then
                    blocked=true
                    if pressed & 271 ~= 0 and (active or not ((IsNuiFocused and IsNuiFocused()) or (IsPauseMenuActive and IsPauseMenuActive()))) then
                        if d==1 then
                            if active then send('noclip') else TriggerServerEvent('VxAdmin:request',{op='noclip'},-1) end
                        elseif d==2 or d==4 then
                            if active then send(d==2 and 'full' or 'mini')
                            else TriggerServerEvent('VxAdmin:request',{op='state'},d==2 and -4 or -5) end
                        end
                    end
                elseif active then
                    if pressed & 8192 ~= 0 then send('back')
                    elseif pressed & 4096 ~= 0 then send('enter')
                    elseif not blocked and directions[d] and (pressed & 15 ~= 0 or GetGameTimer()>=repeatAt) then
                        send(directions[d])
                        repeatAt=GetGameTimer()+(pressed & 15 ~= 0 and 360 or 115)
                    end
                end
            else blocked=true end
            previous=buttons
            Wait(buttons and 0 or 120)
        end
    end)
end
