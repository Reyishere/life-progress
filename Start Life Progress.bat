@echo off
rem Starts the Life Progress app: runs the local server and opens it in your browser.
cd /d "%~dp0"

set "PY=python"
where python >nul 2>nul || set "PY=py"
where %PY% >nul 2>nul || (
  echo Python was not found. Install it from https://www.python.org and try again.
  pause
  exit /b 1
)

rem Start the server in its own minimized window (does nothing if it's already running).
start "Life Progress server" /min %PY% serve.py

rem Give the server a moment, then open the app.
timeout /t 1 /nobreak >nul
start "" "http://localhost:8765"
