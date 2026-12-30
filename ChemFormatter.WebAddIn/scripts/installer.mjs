// Creates the scripts that add the add-in to Office on Windows, and remove it, without Node.js.
// Office reads the location of the manifest from the registry. It is per user and needs no administrator.
import { ID } from "./manifest.mjs";

const KEY = String.raw`HKCU\Software\Microsoft\Office\16.0\WEF\Developer`;

// The messages are in ASCII, because cmd.exe reads files in the code page of each computer.
export const createInstallScript = baseUrl => toCmd(String.raw`
@echo off
setlocal
set "FOLDER=%LOCALAPPDATA%\ChemFormatter"
set "MANIFEST=%FOLDER%\manifest.xml"

echo Installing the ChemFormatter web add-in for the current user...
if not exist "%FOLDER%" mkdir "%FOLDER%" || goto failed
"%SystemRoot%\System32\curl.exe" -fsSL -o "%MANIFEST%.new" "${new URL("manifest.xml", baseUrl).href}" || goto failed
move /y "%MANIFEST%.new" "%MANIFEST%" >nul || goto failed
"%SystemRoot%\System32\reg.exe" add "${KEY}" /v ${ID} /t REG_SZ /d "%MANIFEST%" /f >nul || goto failed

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
`);

export const createUninstallScript = () => toCmd(String.raw`
@echo off
setlocal
set "FOLDER=%LOCALAPPDATA%\ChemFormatter"

echo Removing the ChemFormatter web add-in for the current user...
"%SystemRoot%\System32\reg.exe" query "${KEY}" /v ${ID} >nul 2>&1 || goto files
"%SystemRoot%\System32\reg.exe" delete "${KEY}" /v ${ID} /f >nul || goto failed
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
`);

// cmd.exe can miss labels in files with LF line endings.
const toCmd = text => text.trimStart().replace(/\r?\n/g, "\r\n");
