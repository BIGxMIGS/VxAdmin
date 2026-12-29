@echo off
setlocal EnableExtensions DisableDelayedExpansion
title VxAdmin
pushd "%~dp0" || exit /b 1
set "app=.\VxAdmin Files\Launcher\VxAdmin.Windows.exe"
if not exist "%app%" (
    echo VxAdmin.Windows.exe is missing. Extract the entire official ZIP before running setup.
    pause
    popd
    exit /b 1
)
echo VxAdmin - Leave this window open. Close the setup app to shut down.
:launch
"%app%"
set "rc=%errorlevel%"
if "%rc%"=="35" goto launch
if not "%rc%"=="0" (
    echo VxAdmin could not start or exited with an error. Code %rc%.
    pause
)
popd
exit /b %rc%
