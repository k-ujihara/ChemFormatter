@echo off
setlocal
set "FOLDER=%LOCALAPPDATA%\ChemFormatter"
set "MANIFEST=%FOLDER%\manifest.xml"

echo Installing the ChemFormatter web add-in for the current user...
if not exist "%FOLDER%" mkdir "%FOLDER%" || goto failed
"%SystemRoot%\System32\curl.exe" -fsSL -o "%MANIFEST%.new" "https://k-ujihara.github.io/ChemFormatter/4.0.0/manifest.xml" || goto failed
move /y "%MANIFEST%.new" "%MANIFEST%" >nul || goto failed
"%SystemRoot%\System32\reg.exe" add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v 8f0a3c52-6d1e-4b7a-9c35-2e7f41b8d960 /t REG_SZ /d "%MANIFEST%" /f >nul || goto failed

echo.
echo Done. Close Word, Excel, and PowerPoint, and open them again.
echo If the ChemFormatter tab does not appear, choose Home - Add-ins - ChemFormatter.
pause
exit /b 0

:failed
if exist "%MANIFEST%.new" del "%MANIFEST%.new"
echo.
echo Failed. Check the Internet connection and try again.
pause
exit /b 1
