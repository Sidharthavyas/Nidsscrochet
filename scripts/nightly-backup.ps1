# scripts/nightly-backup.ps1
# Run by Windows Task Scheduler ("Nidsscrochet nightly DB backup"). Backs up
# the database into C:\Users\<you>\nidsscrochet-backups (on this laptop only,
# deliberately NOT OneDrive or any cloud folder), keeps the 14 newest
# backups and appends the output to backup.log there. Needs .env.local
# (MONGODB_URI) in the repository folder, which is never committed.

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$out  = Join-Path $env:USERPROFILE 'nidsscrochet-backups'
New-Item -ItemType Directory -Force -Path $out | Out-Null
$log  = Join-Path $out 'backup.log'

Set-Location $repo
"=== $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ===" | Out-File -FilePath $log -Append -Encoding utf8
& node scripts/backup-db.mjs --out $out --keep 14 *>&1 | Out-File -FilePath $log -Append -Encoding utf8
"exit code $LASTEXITCODE" | Out-File -FilePath $log -Append -Encoding utf8
exit $LASTEXITCODE
