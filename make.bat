@echo off
rem Runs make.py on Windows. Without Python it offers to fetch a copy into the folder tools.
setlocal
cd /d "%~dp0"
set "PY=%~dp0tools\python\tools\python.exe"
if exist "%PY%" goto run
set "PY=py"
py -3 -c "import sys; sys.exit(sys.version_info < (3, 8))" >nul 2>nul && goto run
set "PY=python"
python -c "import sys; sys.exit(sys.version_info < (3, 8))" >nul 2>nul && goto run

echo This needs Python, which is not on this computer.
echo It can fetch a copy into the folder tools: a 15 MB download, about 60 MB on disk.
echo Nothing is installed. Delete that folder to remove it.
set "YES="
set /p "YES=Fetch it? (y/n) "
if /i not "%YES%"=="y" exit /b 1
if not exist tools mkdir tools
curl.exe -fL --retry 3 -o tools\python.zip https://api.nuget.org/v3-flatcontainer/python/3.13.17/python.3.13.17.nupkg || goto failed
certutil -hashfile tools\python.zip SHA256 | findstr /i dce409744b088f94c6e37ba41f8100c384c27e029e843237364c602d30d475e5 >nul || goto failed
if not exist tools\python mkdir tools\python
tar.exe -xf tools\python.zip -C tools\python || goto failed
del tools\python.zip
set "PY=%~dp0tools\python\tools\python.exe"

:run
"%PY%" make.py %*
set "CODE=%ERRORLEVEL%"
if "%~1"=="" pause
exit /b %CODE%

:failed
echo Python could not be fetched. Check the internet connection and try again.
if exist tools\python.zip del tools\python.zip
if "%~1"=="" pause
exit /b 1
