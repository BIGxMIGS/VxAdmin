@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BM Console - VI:MP
pushd "%~dp0" || exit /b 1
echo BM Console - Keep this window open while the server is running.
if not exist "start.mjs" if not exist "service.mjs" goto missing
call :findnode
if defined NODE_EXE goto launch
echo Node.js 22 or newer is required.
if not exist "%LOCALAPPDATA%\Microsoft\WindowsApps\winget.exe" goto manual
"%SystemRoot%\System32\choice.exe" /C YN /M "Install Node.js LTS with Windows Package Manager"
if not "%errorlevel%"=="1" goto manual
"%LOCALAPPDATA%\Microsoft\WindowsApps\winget.exe" install --id OpenJS.NodeJS.LTS --exact --source winget --interactive
call :findnode
if not defined NODE_EXE goto manual
:launch
if not exist "start.mjs" goto legacy
"%NODE_EXE%" "start.mjs" --desktop
goto finished
:legacy
"%NODE_EXE%" "service.mjs" --start --desktop
:finished
if errorlevel 1 goto failed
popd
exit /b 0
:findnode
set "NODE_EXE="
if exist "%ProgramFiles%\nodejs\node.exe" call :checknode "%ProgramFiles%\nodejs\node.exe"
if defined NODE_EXE exit /b
for %%I in (node.exe) do if not "%%~$PATH:I"=="" call :checknode "%%~$PATH:I"
exit /b
:checknode
"%~1" -e "process.exit(parseInt(process.versions.node,10)>=22?0:1)" >nul 2>&1
if not errorlevel 1 set "NODE_EXE=%~1"
exit /b
:manual
echo Install Node.js LTS from https://nodejs.org/ then reopen this launcher.
goto failed
:missing
echo Extract the entire bm_console folder before starting.
:failed
echo BM Console could not start. Check the messages above.
pause
popd
exit /b 1
