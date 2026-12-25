@echo off
setlocal EnableExtensions DisableDelayedExpansion
title VxAdmin
pushd "%~dp0VxAdmin Files" || goto missing
set "VX_ACTION=desktop"
for %%A in (login setup language account start panel) do if /i "%~1"=="%%A" set "VX_ACTION=%%A"
set "ps=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if exist "%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe" set "ps=%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe"
"%ps%" -NoLogo -NoProfile -STA -ExecutionPolicy Bypass -File ".\Start.ps1"
set "rc=%errorlevel%"
if not "%rc%"=="35" goto finished
"%ps%" -NoLogo -NoProfile -STA -ExecutionPolicy Bypass -File ".\Start.ps1"
set "rc=%errorlevel%"
:finished
if not "%rc%"=="0" pause
popd
exit /b %rc%
:missing
echo Extract the entire VxAdmin folder and keep the launcher beside VxAdmin Files.
pause
exit /b 1
