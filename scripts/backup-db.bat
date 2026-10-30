@echo off
REM ==========================================================
REM  Sao lưu CSDL ShoeStore bằng mysqldump của XAMPP
REM  - File lưu tại backups\shoestore_YYYYMMDD_HHMMSS.sql
REM  - Tự xóa bản cũ, giữ lại %KEEP% bản mới nhất
REM  - Lên lịch hằng ngày: xem docs\README.md (Task Scheduler)
REM ==========================================================
setlocal
set MYSQL_BIN=C:\xampp\mysql\bin
set DB_NAME=shoestore
set DB_USER=root
set DB_PASS=
set KEEP=14

set ROOT=%~dp0..
set OUT_DIR=%ROOT%\backups
if not exist "%OUT_DIR%" mkdir "%OUT_DIR%"

for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmmss"') do set TS=%%i
set OUT_FILE=%OUT_DIR%\%DB_NAME%_%TS%.sql

if "%DB_PASS%"=="" (set PASS_ARG=) else (set PASS_ARG=-p%DB_PASS%)

echo Dang sao luu %DB_NAME% -^> %OUT_FILE%
"%MYSQL_BIN%\mysqldump.exe" -u %DB_USER% %PASS_ARG% --single-transaction --routines --triggers --default-character-set=utf8mb4 --databases %DB_NAME% > "%OUT_FILE%"
if errorlevel 1 (
  echo [LOI] Sao luu that bai!
  del "%OUT_FILE%" 2>nul
  exit /b 1
)

REM Giu lai KEEP ban moi nhat
for /f "skip=%KEEP% eol=: delims=" %%f in ('dir /b /o-d "%OUT_DIR%\%DB_NAME%_*.sql"') do del "%OUT_DIR%\%%f"

echo [OK] Da sao luu: %OUT_FILE%
endlocal
