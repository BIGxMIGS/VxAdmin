$ErrorActionPreference='Stop'
try{
 $base=Split-Path $PSScriptRoot
 $launcher=Join-Path $base 'Start VxAdmin.bat'
 if(!(Test-Path -LiteralPath $launcher)) {throw 'Extract the complete VxAdmin folder into Documents.'}
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 $codes=@('en','es','de','ru','fr','pt','it','pl','nl')
 $names=@('English','Español','Deutsch','Русский','Français','Português','Italiano','Polski','Nederlands')
 $pref=Join-Path $PSScriptRoot 'private\language.txt'
 $env:VX_LANGUAGE=''
 $idx=0
 if(Test-Path -LiteralPath $pref){
  $idx=[Math]::Max(0,[array]::IndexOf($codes,[IO.File]::ReadAllText($pref).Trim()))
 }
 $cfg=Join-Path $PSScriptRoot 'private\config.json'
 if($env:VX_ACTION -eq 'desktop' -and !(Test-Path -LiteralPath $cfg)){
  Write-Host "`n  VxAdmin" -ForegroundColor Cyan
  for($i=0;$i -lt $names.Length;$i++){Write-Host ('  {0}  {1}' -f ($i+1),$names[$i])}
  do {
   [Console]::Write('  1-9 [1] > ')
   $choice=[Console]::ReadLine()
   if($null -eq $choice){exit 1}
   $choice=$choice.Trim()
  }until($choice -match '^[1-9]?$')
  if($choice){$idx=[int]$choice-1}else{$idx=0}
  $env:VX_LANGUAGE=$codes[$idx]
 }
 $ui=ConvertFrom-Json -InputObject @'
{"Use an existing server":["Use an existing server", "Usar un servidor existente", "Vorhandenen Server verwenden", "Использовать существующий сервер", "Utiliser un serveur existant", "Usar servidor existente", "Usa un server esistente", "Użyj istniejącego serwera", "Bestaande server gebruiken"],"One server": ["One server", "Un servidor", "Ein Server", "Один сервер", "Un serveur", "Um servidor", "Un server", "Jeden serwer", "Eén server"], "Multiple servers": ["Multiple servers", "Varios servidores", "Mehrere Server", "Несколько серверов", "Plusieurs serveurs", "Vários servidores", "Più server", "Kilka serwerów", "Meerdere servers"], "Choose 1 or 2": ["Choose 1 or 2", "Elige 1 o 2", "Wähle 1 oder 2", "Выберите 1 или 2", "Choisissez 1 ou 2", "Escolha 1 ou 2", "Scegli 1 o 2", "Wybierz 1 lub 2", "Kies 1 of 2"], "Keep this window open. Restart with Start VxAdmin.bat.": ["Keep this window open. Restart with Start VxAdmin.bat.", "Mantén abierta esta ventana. Reinicia con Start VxAdmin.bat.", "Dieses Fenster offen lassen. Neustart über Start VxAdmin.bat.", "Не закрывайте окно. Для повторного запуска используйте Start VxAdmin.bat.", "Gardez cette fenêtre ouverte. Relancez avec Start VxAdmin.bat.", "Mantenha esta janela aberta. Reinicie com Start VxAdmin.bat.", "Lascia aperta questa finestra. Riavvia con Start VxAdmin.bat.", "Nie zamykaj okna. Uruchom ponownie przez Start VxAdmin.bat.", "Houd dit venster open. Start opnieuw met Start VxAdmin.bat."], "Desktop shortcut created.": ["Desktop shortcut created.", "Acceso directo creado.", "Desktopverknüpfung erstellt.", "Ярлык создан на рабочем столе.", "Raccourci créé sur le bureau.", "Atalho criado no ambiente de trabalho.", "Collegamento creato sul desktop.", "Utworzono skrót na pulpicie.", "Snelkoppeling op het bureaublad gemaakt."]}
'@
 $env:VX_EXISTING=''
 $env:VX_CONTROL=''
 $multiple=$false
 if(Test-Path -LiteralPath $cfg){
  $settings=Get-Content -LiteralPath $cfg -Raw -Encoding UTF8 | ConvertFrom-Json
  $multiple=$settings.dockerOnly -eq $true
  Remove-Variable settings
 }elseif($env:VX_ACTION -eq 'desktop'){
  Write-Host ''
  Write-Host $names[$idx] -ForegroundColor Cyan
  Write-Host ('  1  '+$ui.'One server'[$idx])
  Write-Host ('  2  '+$ui.'Multiple servers'[$idx])
  Write-Host ('  3  '+$ui.'Use an existing server'[$idx])
  Write-Host ''
  do {
   [Console]::Write('  '+'1-3'+' [1] > ')
   $pick=[Console]::ReadLine()
   if($null -eq $pick){throw 'Setup cancelled.'}
   $pick=$pick.Trim()
  } while ($pick -notin '','1','2','3')
  if($pick -eq '3'){
   $env:VX_EXISTING='1'
   Write-Host ('  '+$ui.'Use an existing server'[$idx]) -ForegroundColor Cyan
   Write-Host ('  1  VxAdmin — '+$ui.'One server'[$idx])
   Write-Host ('  2  VxAdmin + VxServer Manager — '+$ui.'Multiple servers'[$idx])
   do{
    [Console]::Write('  1-2 [1] > ')
    $answer=[Console]::ReadLine()
    if($null -eq $answer){throw 'Setup cancelled.'}
    $answer=$answer.Trim()
   }while($answer -notin '','1','2')
   if($answer -eq '2'){$env:VX_CONTROL='1'}
  }
  $multiple=$pick -eq '2'
 }
 $desktop=[Environment]::GetFolderPath('DesktopDirectory')
 if($desktop -and $env:VX_ACTION -eq 'desktop'){
  try{
   $link=Join-Path $desktop 'VxAdmin.lnk'
   if(!(Test-Path -LiteralPath $link)){
    $shortcut=(New-Object -ComObject WScript.Shell).CreateShortcut($link)
    $shortcut.TargetPath=$launcher
    $shortcut.WorkingDirectory=$base
    $shortcut.Description='Open VxAdmin'
    $shortcut.Save()
    Write-Host ($ui.'Desktop shortcut created.'[$idx])
   }
  }catch{Write-Host 'Desktop shortcut unavailable. Keep using Start VxAdmin.bat.'}
 }
 [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
 $source=$PSScriptRoot
 $units=@('Core','Access','Panel','Editor','Resources','Maintenance','Host')
 if($multiple){
  $source=Join-Path $PSScriptRoot 'Manager'
  $units+=@('Distribution','Locations')
 }
 $files=$units | ForEach-Object { if($_ -eq 'Maintenance'){Join-Path $PSScriptRoot 'Maintenance.cs'}else{Join-Path $source ($_+'.cs')} }
 Add-Type -Path $files -ReferencedAssemblies System.Web.Extensions,System.Net.Http,System.IO.Compression,System.Security,System,System.Core,System.Xml
 Write-Host ($ui.'Keep this window open. Restart with Start VxAdmin.bat.'[$idx]) -ForegroundColor Cyan
 exit [BM]::Run($source,$env:VX_ACTION)
}catch{Write-Host $_.Exception.Message -ForegroundColor Yellow;exit 1}
