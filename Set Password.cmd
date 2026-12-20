@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$link = node server.mjs --reset; if ($link -match '^http://127\.0\.0\.1:3000/admin\?token=[a-f0-9]{64}$') { Start-Process -FilePath $link }; Write-Output $link"
echo Use this private link while the studio is running. It expires in 20 minutes.
pause
