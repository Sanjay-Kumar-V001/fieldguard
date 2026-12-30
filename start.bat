@echo off
cd /d "%~dp0"
where node >nul 2>nul && goto node
echo Node.js not found. Starting Python static server (camera & local visual check will still work).
start "" cmd /c "timeout /t 1 /nobreak >nul && start http://localhost:3000"
py -m http.server 3000 || python -m http.server 3000
goto end
:node
start "" cmd /c "timeout /t 1 /nobreak >nul && start http://localhost:3000"
node server.js
:end
pause
