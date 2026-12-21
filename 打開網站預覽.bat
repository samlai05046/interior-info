@echo off
chcp 65001 >nul
title AtelierAI Local Preview
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0milo\preview-server.ps1"
pause
