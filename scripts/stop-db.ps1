# หยุด MySQL instance ของ Quotiva (port 3307) ที่รันแบบ standalone
# หยุด process ตรง ๆ (เลี่ยง mysqladmin ที่พิมพ์ warning ออก stderr)
$stopped = $false
Get-CimInstance Win32_Process -Filter "Name='mysqld.exe'" | Where-Object {
  $_.CommandLine -and ($_.CommandLine -match 'port=3307' -or $_.CommandLine -match '\.mysql')
} | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  Write-Host "หยุด mysqld (PID $($_.ProcessId)) แล้ว" -ForegroundColor Yellow
  $stopped = $true
}
if (-not $stopped) { Write-Host "ไม่พบ mysqld standalone ของ Quotiva ที่รันอยู่" -ForegroundColor Gray }
