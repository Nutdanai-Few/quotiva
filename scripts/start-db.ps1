# สตาร์ท MySQL instance ของ Quotiva (แยกจาก MySQL80 ตัวเดิม)
# instance นี้: data dir แยก, port 3307, ไม่ใช่ Windows service
$base = "C:\Program Files\MySQL\MySQL Server 8.0"
$data = Join-Path $PSScriptRoot "..\.mysql\data" | Resolve-Path
Write-Host "เริ่ม MySQL (Quotiva) ที่ port 3307 ..." -ForegroundColor Cyan
& "$base\bin\mysqld.exe" --no-defaults --basedir="$base" --datadir="$data" --port=3307 --console
