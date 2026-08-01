# ติดตั้ง MySQL (Quotiva) เป็น Windows Service — ต้องรันด้วยสิทธิ์ Administrator
# วิธีรัน: คลิกขวา PowerShell -> Run as Administrator แล้วสั่ง:
#   cd D:\Project\Mook\Quotiva
#   pnpm db:install-service
#
# หมายเหตุ: ไม่ตั้ง $ErrorActionPreference='Stop' เพราะ native exe (mysqld) มักพิมพ์
# ข้อความออก stderr ซึ่งจะทำให้สคริปต์ล้มโดยไม่จำเป็นบน Windows PowerShell 5.1

$serviceName = 'Quotiva-MySQL'
$base = 'C:\Program Files\MySQL\MySQL Server 8.0'
$mysqld = "$base\bin\mysqld.exe"
$defaults = (Join-Path $PSScriptRoot 'quotiva-mysql.ini' | Resolve-Path).Path

# --- ตรวจสิทธิ์ Admin ---
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host "ต้องรันด้วยสิทธิ์ Administrator — เปิด PowerShell แบบ 'Run as Administrator' ก่อน" -ForegroundColor Red
  exit 1
}

# --- หยุด mysqld standalone บน 3307 (ถ้ามี) โดยหยุด process ตรง ๆ กัน port ชน ---
# เลือกเฉพาะ process ที่ command line ชี้ไป .mysql/data หรือ port 3307 (ไม่แตะ MySQL80)
$standalone = Get-CimInstance Win32_Process -Filter "Name='mysqld.exe'" | Where-Object {
  $_.CommandLine -and ($_.CommandLine -match 'port=3307' -or $_.CommandLine -match '\.mysql')
}
foreach ($p in $standalone) {
  Write-Host "หยุด mysqld standalone (PID $($p.ProcessId)) ..." -ForegroundColor Yellow
  Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
}
if ($standalone) { Start-Sleep -Seconds 3 }

# --- ถ้ามี service เดิมชื่อเดียวกัน ลบก่อน ---
if (Get-Service -Name $serviceName -ErrorAction SilentlyContinue) {
  Write-Host "พบ service เดิม — หยุดและลบก่อน..." -ForegroundColor Yellow
  Stop-Service -Name $serviceName -Force -ErrorAction SilentlyContinue
  & $mysqld --remove $serviceName | Out-Null
  Start-Sleep -Seconds 2
}

# --- ติดตั้ง service ---
Write-Host "ติดตั้ง service '$serviceName' ..." -ForegroundColor Cyan
& $mysqld --install $serviceName --defaults-file="$defaults" | Out-Null
Start-Sleep -Seconds 2

if (-not (Get-Service -Name $serviceName -ErrorAction SilentlyContinue)) {
  Write-Host "ติดตั้ง service ไม่สำเร็จ — ดู error ด้านบน" -ForegroundColor Red
  exit 1
}

# --- ตั้งเริ่มอัตโนมัติตอน boot แล้วสตาร์ท ---
Set-Service -Name $serviceName -StartupType Automatic
Start-Service -Name $serviceName -ErrorAction SilentlyContinue
Start-Sleep -Seconds 4

$svc = Get-Service -Name $serviceName
if ($svc.Status -eq 'Running') {
  Write-Host ""
  Write-Host "สำเร็จ: service '$serviceName' สถานะ = Running, StartType = Automatic" -ForegroundColor Green
  Write-Host "MySQL จะรันเองทุกครั้งที่เปิดเครื่อง ไม่ต้องสตาร์ทเองอีก" -ForegroundColor Green
} else {
  Write-Host "service ติดตั้งแล้วแต่ยังไม่ Running (สถานะ = $($svc.Status)) — ดู .mysql\error.log" -ForegroundColor Yellow
}
