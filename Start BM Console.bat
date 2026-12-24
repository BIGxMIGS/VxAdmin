@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BM Console
pushd "%~dp0" || exit /b 1
if exist "BM Console Files\Core.cs" cd /d "BM Console Files"
if not exist "Core.cs" if exist "runtime\Core.cs" cd /d "runtime"
if not exist "Core.cs" goto missing
echo.
echo   BM Console   /   VI:MP
echo   Starting the panel. Keep this window open.
echo.
set "BM_ACTION=desktop"
for %%A in (setup login account remove deploy panel start) do if /i "%~1"=="%%A" set "BM_ACTION=%%A"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command ^
 "$ErrorActionPreference='Stop'; try {" ^
 "$folder=[Environment]::CurrentDirectory; $source=@('Core','Access','Host','Panel','Maintenance','Resources','Editor') | ForEach-Object { [IO.Path]::Combine($folder,$_+'.cs') };" ^
 "if([IO.File]::Exists([IO.Path]::Combine($folder,'Legacy.cs'))){$source+=[IO.Path]::Combine($folder,'Legacy.cs')};" ^
 "Add-Type -Path $source -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml;" ^
 "exit [BM]::Run($folder,$env:BM_ACTION)" ^
 "} catch { Write-Host ('Could not load BM Console. '+$_.Exception.Message); exit 1 }"
if errorlevel 1 goto failed
popd
exit /b 0
:missing
echo   Place BM Console Files next to Start BM Console.bat and try again.
:failed
echo.
pause
popd
exit /b 1
