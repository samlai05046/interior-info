@echo off
chcp 65001 >nul
title AtelierAI - 設定免費 Gemini 鎖匙
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0milo\set-key.ps1"
pause
