@echo off
setlocal EnableExtensions DisableDelayedExpansion
title VxAdmin
pushd "%~dp0" || exit /b 1
set "sys=%SystemRoot%\System32"
if exist "%SystemRoot%\Sysnative\curl.exe" set "sys=%SystemRoot%\Sysnative"
if exist "VxAdmin Files\Start.ps1" goto legacy
set "app=VxAdmin Files\Launcher\VxAdmin.Windows.exe"
set "zip=VxAdmin-Windows-BAT-v0.1.1.zip"
set "url=https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.4/%zip%"
set "archiveHash=4e03737ac049a6e99308d90f6ea979eac84840a33898d931325a02c173b153b7"
set "appHash=64ea8a1a205a19ea6f8f1acb16d902a7e644752e562339b7fc27cc8c85582e6f"
if exist "%app%" goto verify
if exist "VxAdmin Files\Launcher\installed-011.txt" goto missing
for %%F in (curl.exe tar.exe certutil.exe findstr.exe) do if not exist "%sys%\%%F" goto manual
echo Downloading the VxAdmin Windows application from GitHub...
set "stage=%TEMP%\VxAdmin-%RANDOM%-%RANDOM%-%RANDOM%"
mkdir "%stage%" || goto failed
"%sys%\curl.exe" --fail --show-error --silent --location --proto "=https" --proto-redir "=https" --connect-timeout 15 --max-time 120 --output "%stage%\setup.zip" "%url%" || goto failed
call :hash "%stage%\setup.zip" "%archiveHash%" || goto invalid
"%sys%\tar.exe" -xf "%stage%\setup.zip" -C "%stage%" || goto failed
if not exist "VxAdmin Files\Launcher" mkdir "VxAdmin Files\Launcher" || goto failed
if not exist "Start VxAdmin.bat" copy /-y "%stage%\VxAdmin\Start VxAdmin.bat" "Start VxAdmin.bat" >nul || goto failed
for %%F in ("READ ME.txt" "LICENSE.md") do if not exist "%%~F" copy /-y "%stage%\VxAdmin\%%~F" "%%~F" >nul
copy /-y "%stage%\VxAdmin\%app%" "%app%" >nul || goto failed
echo VxAdmin Windows 0.1.1>"VxAdmin Files\Launcher\installed-011.txt"
:verify
call :hash "%app%" "%appHash%" || goto invalid
echo VxAdmin - Keep this window and the setup app open while running.
:launch
".\%app%"
set "rc=%errorlevel%"
if "%rc%"=="35" goto launch
if not "%rc%"=="0" goto failed
popd
exit /b 0
:hash
"%sys%\certutil.exe" -hashfile "%~1" SHA256 | "%sys%\findstr.exe" /i /x /l "%~2" >nul
exit /b %errorlevel%
:legacy
echo For v0.3.x put this BAT in a new folder and choose Upgrade VxAdmin.
goto stop
:manual
echo This PC needs the manual ZIP. Extract the entire folder and open Start VxAdmin.bat.
echo %url%
goto stop
:missing
echo The installed app is missing. Review any Windows warning before reinstalling.
goto stop
:invalid
echo Could not verify the official VxAdmin download. Setup stopped.
goto stop
:failed
echo VxAdmin could not finish. Check the message above and your connection to GitHub.
:stop
pause
popd
exit /b 1
