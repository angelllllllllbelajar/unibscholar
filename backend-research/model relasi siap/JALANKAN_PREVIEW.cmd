@echo off
cd /d "%~dp0"
python server.py --model model.json --port 8768
pause
