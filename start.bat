@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo   Водный баланс — локальный сервер
echo   Откроется в браузере: http://localhost:8765
echo   Чтобы остановить — закройте это окно (Ctrl+C)
echo.

start "" "http://localhost:8765"

where py >nul 2>&1
if %errorlevel%==0 (
  py -m http.server 8765
  goto :end
)

where python >nul 2>&1
if %errorlevel%==0 (
  python -m http.server 8765
  goto :end
)

where node >nul 2>&1
if %errorlevel%==0 (
  npx --yes serve -l 8765
  goto :end
)

echo Не найден Python или Node.js.
echo Откройте index.html двойным щелчком в этой папке.
pause

:end
