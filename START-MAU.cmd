@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo First run: installing Electron, this takes a minute...
  call npm.cmd install
  if errorlevel 1 (
    echo Could not install the packages. Read the error above.
    pause
    exit /b 1
  )
)
call npm.cmd start
pause
