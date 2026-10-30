@echo off
REM Xóa và tạo lại CSDL từ database\schema.sql + database\seed.sql (dữ liệu mẫu)
setlocal
set MYSQL_BIN=C:\xampp\mysql\bin
set DB_USER=root
set DB_PASS=
set ROOT=%~dp0..
if "%DB_PASS%"=="" (set PASS_ARG=) else (set PASS_ARG=-p%DB_PASS%)
set /p OK=Toan bo du lieu shoestore se bi xoa. Go YES de tiep tuc: 
if /i not "%OK%"=="YES" exit /b 0
"%MYSQL_BIN%\mysql.exe" -u %DB_USER% %PASS_ARG% --default-character-set=utf8mb4 < "%ROOT%\database\schema.sql" || exit /b 1
"%MYSQL_BIN%\mysql.exe" -u %DB_USER% %PASS_ARG% --default-character-set=utf8mb4 < "%ROOT%\database\seed.sql" || exit /b 1
echo [OK] Da nap lai CSDL mau.
endlocal
