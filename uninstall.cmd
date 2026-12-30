@echo off
setlocal
set "FOLDER=%LOCALAPPDATA%\ChemFormatter"

echo Removing the ChemFormatter web add-in for the current user...
"%SystemRoot%\System32\reg.exe" query "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v 8f0a3c52-6d1e-4b7a-9c35-2e7f41b8d960 >nul 2>&1 || goto files
"%SystemRoot%\System32\reg.exe" delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v 8f0a3c52-6d1e-4b7a-9c35-2e7f41b8d960 /f >nul || goto failed
:files
if exist "%FOLDER%\manifest.xml" del "%FOLDER%\manifest.xml"
rem This removes the folder only when it is empty.
if exist "%FOLDER%" rmdir "%FOLDER%" 2>nul

echo.
echo Done. Close Word, Excel, and PowerPoint, and open them again.
pause
exit /b 0

:failed
echo.
echo Failed to remove the registration.
pause
exit /b 1
