@echo off
setlocal
pushd "%~dp0" || exit /b 1
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.15 or newer and reopen this window.
  pause
  exit /b 1
)
if not exist "node_modules\@napi-rs\canvas\package.json" (
  call npm.cmd ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node.exe cli.js start --open
set "result=%errorlevel%"
if not "%result%"=="0" pause
popd
exit /b %result%
