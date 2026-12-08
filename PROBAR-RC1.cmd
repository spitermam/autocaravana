@echo off
cd /d "%~dp0"
py -3 audit\probar.py --red-local
if errorlevel 1 pause
