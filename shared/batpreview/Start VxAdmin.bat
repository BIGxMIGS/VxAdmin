@echo off
setlocal EnableExtensions DisableDelayedExpansion
title VxAdmin
pushd "%~dp0" || exit /b 1
set "ps=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if exist "%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe" set "ps=%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe"
echo VxAdmin - Leave this window open. Close the setup app to shut down.
:launch
"%ps%" -NoLogo -NoProfile -STA -File ".\VxAdmin Files\Launcher\Start.ps1"
set "rc=%errorlevel%"
if "%rc%"=="35" goto launch
if not "%rc%"=="0" pause
popd
exit /b %rc%
