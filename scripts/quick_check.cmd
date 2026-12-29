@echo off
rem The quick checks, for the factory: a build computer's SSH session may have no "python" on its PATH.
setlocal
set "PY=python"
for %%p in ("%USERPROFILE%\.local\bin\python3.11.exe" "%USERPROFILE%\.local\bin\python3.12.exe") do if exist %%p set "PY=%%~p"
rem Tests start "python" themselves: without one on the PATH, add this interpreter's folder for this run only.
where python >nul 2>nul
if errorlevel 1 for /f "delims=" %%d in ('call "%PY%" -c "import os,sys;print(os.path.dirname(sys._base_executable))"') do set "PATH=%%d;%PATH%"
"%PY%" -B test.py --quick
exit /b %errorlevel%
