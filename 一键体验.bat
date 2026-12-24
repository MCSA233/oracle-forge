@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 or newer is required.
  echo Download: https://nodejs.org/
  echo.
  pause
  exit /b 1
)
node scripts\demo.mjs
if errorlevel 1 goto fail
node scripts\demo2.mjs
if errorlevel 1 goto fail
echo.
echo Both demos passed. Read README.zh-CN.md for the plain-language guide.
echo.
pause
exit /b 0
:fail
echo.
echo Demo failed. Read the message above.
pause
exit /b 1
