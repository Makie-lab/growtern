@echo off
rem GrowTern setup for Windows. All the steps are explained in docs\WINDOWS_SETUP.md.
setlocal
title GrowTern setup
pushd "%~dp0"
echo.
echo GrowTern setup
echo ==============
if not exist "package.json" goto not_extracted
where node >nul 2>nul
if errorlevel 1 goto no_node
node scripts\windows\check-node.mjs
if errorlevel 1 goto finish
rem npm writes node_modules\.package-lock.json when an installation has finished.
if exist "node_modules\.package-lock.json" goto run_setup
echo.
echo Installing the packages GrowTern needs. This takes a few minutes and needs the internet.
echo.
call npm ci --no-audit --no-fund
if errorlevel 1 goto npm_failed
:run_setup
echo.
call npm run -s setup:local
goto finish

:npm_failed
echo.
echo The packages could not be installed. Check the internet connection, then double-click
echo 1-Setup.cmd again. If it keeps failing, see docs\WINDOWS_SETUP.md, "Problems".
goto finish

:not_extracted
echo.
echo This file has to run from the extracted GrowTern folder, not from inside the zip file.
echo Right-click the zip file, choose "Extract All...", extract it to C:\, then
echo double-click this file in the extracted folder.
goto finish

:no_node
echo.
echo Node.js is not installed, or this window cannot find it.
echo Install the LTS version from https://nodejs.org with the default options,
echo then double-click this file again. If Node.js was installed just now, restart
echo the computer first.
goto finish

:finish
echo.
pause
