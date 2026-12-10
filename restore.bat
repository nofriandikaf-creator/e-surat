@echo off
rem ============================================================
rem Memulihkan cadangan. PERINGATAN: database yang ada akan DITIMPA.
rem Pemakaian: restore.bat "C:\Users\Anda\Backup-Dokumen\2026-12-02_2000"
rem Sebaiknya diuji dulu di komputer lain / database percobaan.
rem ============================================================
setlocal
set WEB=%~dp0
if "%~1"=="" (echo Isi folder cadangan, contoh: restore.bat "D:\Backup\2026-12-02_2000" & pause & exit /b 1)
if not exist "%~1\database.sql" (echo File database.sql tidak ditemukan di folder tersebut. & pause & exit /b 1)
call "%WEB%backup.config.bat"
set /p OK=Ketik YA untuk menimpa database %DB% dengan cadangan ini: 
if /i not "%OK%"=="YA" (echo Dibatalkan. & pause & exit /b 1)
echo Masukkan password user ADMIN MySQL (root) bila diminta.
"%XAMPP%\mysql\bin\mysql.exe" -u root -p < "%~1\database.sql"
if errorlevel 1 (echo GAGAL memulihkan database. & pause & exit /b 1)
if exist "%~1\uploads" xcopy "%~1\uploads" "%WEB%uploads\" /E /I /Y /Q >nul
echo Pemulihan selesai. Login dan periksa data.
pause
