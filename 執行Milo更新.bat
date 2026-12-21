@echo off
chcp 65001 >nul
title Milo AI Autopilot Runner
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0milo\run-local.ps1" -Mode all
echo.
echo Finished! Check the "output" folder for today's Brief, Newsletter, and Pinterest Pack.
pause
