# Canlı veritabanının şemasını prisma/schema.prisma ile karşılaştırır (yalnızca okur, hiçbir şey değiştirmez).
$url = Read-Host "Canli DIRECT_URL adresini yapistir (Session pooler, 5432)"
$url = $url.Trim()
$env:DATABASE_URL = $url
$env:DIRECT_URL = $url
Set-Location (Split-Path -Parent $PSScriptRoot)
Write-Host "`n--- Canli veritabaninda EKSIK olanlar (bos ise sema guncel) ---`n"
npx prisma migrate diff --from-url $url --to-schema-datamodel prisma/schema.prisma --script
Write-Host "`n--- bitti ---"
