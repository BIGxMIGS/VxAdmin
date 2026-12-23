@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BM Console
pushd "%~dp0" || exit /b 1
echo.
echo   BM Console
echo   Starting your VI:MP server. Keep this window open.
echo.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command ^
 "$ErrorActionPreference='Stop'; try {" ^
 "if(Test-Path -LiteralPath '.\BM Console Files\start.mjs'){" ^
 "$node='.\BM Console Files\node.exe'; $entry='.\BM Console Files\start.mjs';" ^
 "$hash=[Security.Cryptography.SHA256]::Create(); $file=[IO.File]::OpenRead((Resolve-Path -LiteralPath $node).Path); try{$actual=[BitConverter]::ToString($hash.ComputeHash($file)).Replace('-','')}finally{$file.Dispose();$hash.Dispose()}; if($actual -ne 'B1ACE379282A421FDD144E7B4B6870BEC23DABA268F8919E3405B307D7C5500E'){throw 'The support files are missing or damaged. Extract the complete bm_console.zip from Releases.'}" ^
 "}else{" ^
 "$node=(Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source;" ^
 "if(!$node){throw 'Download bm_console.zip from Releases and extract the whole folder.'};" ^
 "$entry=if(Test-Path -LiteralPath '.\start.mjs'){'.\start.mjs'}else{'.\service.mjs'}" ^
 "};if(!(Test-Path -LiteralPath $entry)){throw 'Extract the whole bm_console folder and try again.'};" ^
 "& $node $entry --desktop --start; exit $LASTEXITCODE" ^
 "}catch{Write-Host $_.Exception.Message; exit 1}"
if errorlevel 1 goto failed
popd
exit /b 0
:failed
echo.
echo   BM Console could not start. See the message above.
pause
popd
exit /b 1
