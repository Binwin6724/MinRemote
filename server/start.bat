@echo off
cd /d "%~dp0"
python -m pip install -q -r requirements.txt
python run_server.py %*
pause
