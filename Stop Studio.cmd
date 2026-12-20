@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$listener = Get-NetTCPConnection -LocalPort 3000 -State Listen -LocalAddress 127.0.0.1 -ErrorAction SilentlyContinue; if ($listener) { $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $listener.OwningProcess); if ($proc.Name -eq 'node.exe' -and $proc.CommandLine -match ' local\.mjs$') { Stop-Process -Id $proc.ProcessId } }"
