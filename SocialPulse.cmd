@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title SocialPulse
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24, then open SocialPulse again.
  pause
  exit /b 1
)
node.exe scripts\launch.js
if errorlevel 1 (
  pause
  exit /b 1
)
