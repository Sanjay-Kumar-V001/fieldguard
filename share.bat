@echo off
cd /d "%~dp0"
echo Starting FieldGuard and creating a public HTTPS link...
echo Keep this window open while others view the site.
echo.
if not defined PORT set PORT=3001
start "FieldGuard Server" cmd /c "node server.js"
timeout /t 2 /nobreak >nul
echo Connecting HTTPS tunnel (copy the https://...lhr.life URL below):
echo.
ssh -T -o ServerAliveInterval=30 -o StrictHostKeyChecking=accept-new -R 80:127.0.0.1:%PORT% nokey@localhost.run
pause
