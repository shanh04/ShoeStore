@echo off
REM ==========================================================
REM  Phục hồi CSDL ShoeStore từ file sao lưu
REM  Cách dùng:  scripts\restore-db.bat                (lấy bản mới nhất trong backups\)
REM              scripts\restore-db.bat duong\dan.sql  (chỉ định file)
REM  CẢNH BÁO: dữ liệu hiện tại sẽ bị GHI ĐÈ.
REM ==========================================================
setlocal
set MYSQL_BIN=C:\xampp\mysql\bin
set DB_NAME=shoestore
set DB_USER=root
set DB_PASS=

set ROOT=%~dp0..
set IN_FILE=%~1
if "%IN_FILE%"=="" (
  for /f "eol=: delims=" %%f in ('dir /b /o-d "%ROOT%\backups\%DB_NAME%_*.sql" 2^>nul') do (
    set IN_FILE=%ROOT%\backups\%%f
    goto found
  )
  echo [LOI] Khong tim thay file sao luu trong backups\
  exit /b 1
)
:found
if not exist "%IN_FILE%" (
  echo [LOI] Khong ton tai: %IN_FILE%
  exit /b 1
)

echo Se phuc hoi tu: %IN_FILE%
echo Du lieu hien tai cua %DB_NAME% se bi GHI DE.
set /p OK=Go YES de tiep tuc: 
if /i not "%OK%"=="YES" (
  echo Da huy.
  exit /b 0
)

if "%DB_PASS%"=="" (set PASS_ARG=) else (set PASS_ARG=-p%DB_PASS%)
REM File sao luu tao bang --databases nen da co CREATE DATABASE + USE
"%MYSQL_BIN%\mysql.exe" -u %DB_USER% %PASS_ARG% --default-character-set=utf8mb4 -e "DROP DATABASE IF EXISTS %DB_NAME%;"
"%MYSQL_BIN%\mysql.exe" -u %DB_USER% %PASS_ARG% --default-character-set=utf8mb4 < "%IN_FILE%"
if errorlevel 1 (
  echo [LOI] Phuc hoi that bai!
  exit /b 1
)
echo [OK] Da phuc hoi %DB_NAME%.
endlocal
