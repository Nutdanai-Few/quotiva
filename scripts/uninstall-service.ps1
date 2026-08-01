# ถอน Windows Service ของ Quotiva MySQL — ต้องรันด้วยสิทธิ์ Administrator
# (ข้อมูลใน .mysql/data ยังอยู่ครบ ไม่ถูกลบ)
$ErrorActionPreference = 'Stop'
$serviceName = 'Quotiva-MySQL'
$mysqld = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe'

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { Write-Host "ต้องรันด้วยสิทธิ์ Administrator" -ForegroundColor Red; exit 1 }

if (Get-Service -Name $serviceName -ErrorAction SilentlyContinue) {
  Stop-Service -Name $serviceName -Force -ErrorAction SilentlyContinue
  & $mysqld --remove $serviceName
  Write-Host "ถอน service '$serviceName' แล้ว (ข้อมูลยังอยู่ครบ)" -ForegroundColor Green
} else {
  Write-Host "ไม่พบ service '$serviceName'" -ForegroundColor Yellow
}
