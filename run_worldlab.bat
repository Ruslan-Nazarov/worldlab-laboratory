@echo off
setlocal
pushd "%~dp0" || exit /b 1
if /I "%~1"=="--portable" (
  if not exist "release\WorldLab-Portable-1.1.0-x64.exe" goto :failed
  start "" "release\WorldLab-Portable-1.1.0-x64.exe"
  goto :finish
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm ci || goto :failed
)
call npm run build || goto :failed
call "node_modules\.bin\install-electron.cmd" || goto :failed
call "node_modules\.bin\electron.cmd" . %*
set "result=%errorlevel%"
popd
exit /b %result%
:failed
popd
exit /b 1
:finish
popd
exit /b 0
