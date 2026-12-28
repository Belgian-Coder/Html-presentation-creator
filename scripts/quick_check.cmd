@echo off
rem The quick checks, for the factory: a build computer's SSH session may have no "python" on its PATH.
set "PY=python"
for %%p in ("%USERPROFILE%\.local\bin\python3.11.exe" "%USERPROFILE%\.local\bin\python3.12.exe") do if exist %%p set "PY=%%~p"
"%PY%" -B test.py --quick
exit /b %errorlevel%
