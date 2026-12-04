@echo off
rem Starts GrowTern with the made-up placeholder data at http://localhost:3001 (never study data).
rem The first time, it creates the placeholder data. Close this window to stop it.
setlocal
title GrowTern placeholder data - http://localhost:3001
pushd "%~dp0"
if not exist "package.json" goto not_extracted
where node >nul 2>nul
if errorlevel 1 goto no_node
node scripts\windows\check-node.mjs
if errorlevel 1 goto finish
if not exist "node_modules\.package-lock.json" goto not_setup
if not exist ".env" goto not_setup
call npm run -s start:local -- --placeholder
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

:not_setup
echo.
echo GrowTern is not set up on this computer yet. Double-click 1-Setup.cmd first.
goto finish

:finish
echo.
pause
