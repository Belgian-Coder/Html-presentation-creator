@echo off
rem The quick checks, for the factory: a build computer's SSH session may have no "python" on its PATH.
for %%p in ("%USERPROFILE%\.local\bin\python3.12.exe" "%USERPROFILE%\.local\bin\python3.11.exe") do if exist %%p (
  %%p -B test.py --quick
  exit /b
)
python -B test.py --quick
