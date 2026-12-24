@echo off
setlocal EnableExtensions DisableDelayedExpansion
title VxConsole
pushd "%~dp0" || exit /b 1
if exist "BM Console Files\private\config.json" if exist "VxConsole Files\Core.cs" goto duplicate
if not exist "VxConsole Files\Core.cs" if exist "BM Console Files\Core.cs" cd /d "BM Console Files"
if exist "VxConsole Files\Core.cs" cd /d "VxConsole Files"
if not exist "Core.cs" if exist "runtime\Core.cs" cd /d "runtime"
if not exist "Core.cs" goto missing
echo.
echo   VxConsole   /   VI:MP
echo   Windows   /   0.2.12
echo.
set "VX_ACTION=desktop"
for %%A in (setup network language login account remove deploy panel start) do if /i "%~1"=="%%A" set "VX_ACTION=%%A"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command ^
 "$ErrorActionPreference='Stop'; try { [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);" ^
 "$folder=[Environment]::CurrentDirectory; $source=@('Core','Access','Host','Panel','Maintenance','Resources','Editor') | ForEach-Object { [IO.Path]::Combine($folder,$_+'.cs') };" ^
 "if([IO.File]::Exists([IO.Path]::Combine($folder,'Legacy.cs'))){$source+=[IO.Path]::Combine($folder,'Legacy.cs')};" ^
 "Add-Type -Path $source -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml;" ^
 "exit [VxConsole]::Run($folder,$env:VX_ACTION)" ^
 "} catch { Write-Host ('Could not load VxConsole. '+$_.Exception.Message); exit 1 }"
if errorlevel 1 goto failed
popd
exit /b 0
:missing
echo   Place VxConsole Files next to Start VxConsole.bat and try again.
:failed
echo.
pause
popd
exit /b 1

:duplicate
echo   Existing installation found. Keep the original files folder and use the in-panel update.
goto failed
