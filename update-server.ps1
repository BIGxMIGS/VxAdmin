param(
 [Parameter(Mandatory=$true)][string]$Root,
 [Parameter(Mandatory=$true)][string]$Archive,
 [Parameter(Mandatory=$true)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$Digest,
 [Parameter(Mandatory=$true)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$Before,
 [Parameter(Mandatory=$true)][ValidatePattern('^v\d+\.\d+\.\d+(-beta\.\d+)?$')][string]$Tag
)
$ErrorActionPreference='Stop'
$exe=Join-Path $Root 'vimp-server.exe'
$work=Join-Path $Root 'server-updates'
[void][IO.Directory]::CreateDirectory($work)
if((Get-Item -LiteralPath $work).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Linked update directory'}
$lock=[IO.File]::Open((Join-Path $work 'lock'),'OpenOrCreate','ReadWrite','None')
$id=[Guid]::NewGuid().ToString('N')
$candidate=Join-Path $work "$id.tmp"
$meta=Join-Path $work "$id.json"
$state=Join-Path $work 'installed.json'
$backup=Join-Path $work "vimp-server-before-$Tag-$id.bak"
try{
 if((Get-FileHash -LiteralPath $Archive).Hash -ne $Digest){throw 'Bad archive digest'}
 if((Get-FileHash -LiteralPath $exe).Hash -ne $Before){throw 'Current executable changed'}
 if(Test-Path -LiteralPath $state){
  if((Get-Content -LiteralPath $state -Raw|ConvertFrom-Json).hash -ne $Before){throw 'Metadata mismatch'}
 }
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($Archive)
 try{
  $valid=@("VI-MP-server-$Tag-win64/vimp-server.exe","VI-MP-$Tag-windows-x64/vimp-server.exe")
  $entries=@($zip.Entries | Where-Object {$valid -ccontains $_.FullName})
  if($entries.Count -ne 1 -or $entries[0].Length -lt 1048576 -or $entries[0].Length -gt 134217728){throw 'Unexpected archive'}
  [IO.Compression.ZipFileExtensions]::ExtractToFile($entries[0],$candidate,$false)
 }finally{$zip.Dispose()}
 $hash=(Get-FileHash -LiteralPath $candidate).Hash
 @{version=$Tag.Substring(1);hash=$hash} | ConvertTo-Json | Set-Content -LiteralPath $meta -Encoding ASCII
 if((Get-FileHash -LiteralPath $exe).Hash -ne $Before){throw 'Server changed'}
 [IO.File]::Replace($candidate,$exe,$backup)
 try{
  if((Get-FileHash -LiteralPath $exe).Hash -ne $hash){throw 'Post-install check failed'}
  if(Test-Path -LiteralPath $state){[IO.File]::Replace($meta,$state,"$backup.json")}
  else{[IO.File]::Move($meta,$state)}
 }catch{
  [IO.File]::Replace($backup,$exe,"$backup.failed")
  throw
 }
}finally{
 $lock.Dispose()
 if([IO.File]::Exists($candidate)){[IO.File]::Delete($candidate)}
 if([IO.File]::Exists($meta)){[IO.File]::Delete($meta)}
}
