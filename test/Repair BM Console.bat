@echo off
setlocal EnableExtensions DisableDelayedExpansion
title BM Console - Updater repair
pushd "%~dp0" || exit /b 1
echo.
echo   BM Console 0.2.0 / 0.2.1 - one-time updater repair
echo   Stop VI:MP and close the BM Console manager first.
echo   Only Maintenance.cs will be backed up and replaced.
echo.
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command ^
 "$ErrorActionPreference='Stop'; $lease=$null; $tmp=$null; try {" ^
 "$root=[Environment]::CurrentDirectory; $fix=Join-Path $root 'Updater.fix';" ^
 "$matchesFound=@(@('BM Console Files','runtime','.') | ForEach-Object {Join-Path $root $_} | Where-Object { [IO.File]::Exists((Join-Path $_ 'Core.cs')) -and [IO.File]::Exists((Join-Path $_ 'Maintenance.cs')) });" ^
 "if($matchesFound.Count -ne 1){throw 'Extract both repair files beside Start BM Console.bat. Expected a single BM Console installation.'};" ^
 "$folder=[IO.Path]::GetFullPath($matchesFound[0]); $priv=Join-Path $folder 'private';" ^
 "if((Split-Path $folder -Leaf) -eq 'runtime' -and [IO.File]::Exists((Join-Path $root 'private\config.json'))){$priv=Join-Path $root 'private'};" ^
 "if(![IO.File]::Exists((Join-Path $priv 'config.json'))){throw 'No configured installation found. Use the full ZIP for new installations.'};" ^
 "$dest=Join-Path $folder 'Maintenance.cs';$core=Join-Path $folder 'Core.cs';" ^
 "foreach($p in @($folder,$priv,$dest,$fix,$core)){if([IO.File]::GetAttributes($p) -band [IO.FileAttributes]::ReparsePoint){throw 'Linked paths are unsupported.'}};" ^
 "function Digest([string]$path){$sha=[Security.Cryptography.SHA256]::Create();try{[BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($path))).Replace('-','')}finally{$sha.Dispose()}};" ^
 "$new='838954720444a82e253d77e55d8c4ec4a28718961ec097f4c550df6bcd090c86';$old='FC75A3A7764D41725B38029FAE7FB4C1EE2ECCDC1EBAB48ADEF6A076480AE5D6';" ^
 "try{$lease=[IO.File]::Open((Join-Path $priv 'panel.lock'),'OpenOrCreate','Write','None')}catch{throw 'Close the running manager and try again. Check folder permissions.'};" ^
 "if((Digest $fix) -ne $new){throw 'Invalid repair file. Download the repair ZIP again.'};" ^
 "if((Digest $dest) -eq $new){Write-Host 'Updater already repaired.'}else{" ^
 "if([IO.File]::ReadAllText($core) -notmatch 'Version=\x220\.2\.[01]\x22' -or (Digest $dest) -ne $old){throw 'Unrecognized or modified updater. Nothing replaced.'};" ^
 "$id=[guid]::NewGuid().ToString('N');$backup=Join-Path $priv ('Maintenance-before-repair-'+$id+'.bak');$tmp=$dest+'.'+$id+'.tmp';" ^
 "[IO.File]::Copy($fix,$tmp);if((Digest $tmp) -ne $new -or (Digest $dest) -ne $old){throw 'Files changed during repair.'};" ^
 "[IO.File]::Replace($tmp,$dest,$backup);if((Digest $dest) -ne $new){[IO.File]::Replace($backup,$dest,$null);throw 'Verification failed. Original restored.'};" ^
 "Write-Host 'Updater repaired. Backup:' $backup};" ^
 "Write-Host 'Open the panel with the game stopped. In Settings click Check now, then Update console. Restart the panel when done.';exit 0" ^
 "}catch{Write-Host $_.Exception.Message;exit 1}finally{if($lease){$lease.Dispose()};if($tmp -and [IO.File]::Exists($tmp)){[IO.File]::Delete($tmp)}}"
set "rc=%errorlevel%"
popd
pause
exit /b %rc%
