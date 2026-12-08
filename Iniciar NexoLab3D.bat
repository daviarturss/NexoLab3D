@echo off
title NexoLab3D - Gestao Financeira 3D
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"

echo ==================================================
echo   Iniciando NexoLab3D - Gestao Financeira 3D
echo   Acesse em: http://localhost:3000
echo   (Mantenha esta janela aberta enquanto usar)
echo ==================================================
echo.

start "" /b cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
call npm.cmd run dev
pause
