# Canli veritabanini prisma/schema.prisma ile esitler (yalnizca ekleme yapar) ve migration gecmisini kaydeder.
$url = (Read-Host "Canli DIRECT_URL adresini yapistir (Session pooler, 5432)").Trim()
$env:DATABASE_URL = $url
$env:DIRECT_URL = $url
Set-Location (Split-Path -Parent $PSScriptRoot)

$sql = Join-Path $env:TEMP "planora-prod-sync.sql"
Write-Host "`n1/3 Fark hesaplaniyor..."
npx prisma migrate diff --from-url $url --to-schema-datamodel prisma/schema.prisma --script | Out-File -Encoding ascii $sql
if ($LASTEXITCODE -ne 0) { Write-Host "Fark hesaplanamadi, durduruldu."; exit 1 }

Write-Host "`n2/3 Canli veritabanina uygulaniyor..."
npx prisma db execute --url $url --file $sql
if ($LASTEXITCODE -ne 0) { Write-Host "Uygulanamadi, durduruldu."; exit 1 }

Write-Host "`n3/3 Migration gecmisi kaydediliyor..."
Get-ChildItem prisma\migrations -Directory | Sort-Object Name | ForEach-Object {
  npx prisma migrate resolve --applied $_.Name
}
Write-Host "`n--- Son durum ---"
npx prisma migrate status
Remove-Item $sql -ErrorAction SilentlyContinue
