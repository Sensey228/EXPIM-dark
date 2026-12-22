@echo off
setlocal
cd /d "%~dp0"
set "EXE=.venv\Scripts\python.exe"
if exist "%EXE%" goto install
py -3 -c "import sys;sys.exit(sys.version_info < (3,11))" >nul 2>&1
if errorlevel 1 goto fallback
py -3 -m venv .venv
if errorlevel 1 goto fail
goto install
:fallback
python -c "import sys;sys.exit(sys.version_info < (3,11))" >nul 2>&1
if errorlevel 1 goto missing
python -m venv .venv
if errorlevel 1 goto fail
:install
"%EXE%" -c "import flask" >nul 2>&1
if not errorlevel 1 goto start
"%EXE%" -m pip install -r requirements.txt
if errorlevel 1 goto fail
:start
"%EXE%" launch.py
if errorlevel 1 goto fail
exit /b 0
:missing
echo Please install Python 3.11+ with pip and add it to PATH.
:fail
echo See README.md for manual setup.
pause
exit /b 1

