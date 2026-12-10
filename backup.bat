@echo off
rem ============================================================
rem Cadangan database MySQL + folder uploads (Windows / XAMPP)
rem 1) Salin backup.config.bat.contoh menjadi backup.config.bat dan isi
rem 2) Klik ganda file ini, atau jadwalkan lewat Task Scheduler:
rem    schtasks /create /tn "Backup E-Surat" /tr "%~f0" /sc daily /st 20:00
rem Hasil: %DEST%\TANGGAL_JAM\database.sql + uploads\ + backup.log
rem ============================================================
setlocal
set WEB=%~dp0
if not exist "%WEB%backup.config.bat" (
  echo backup.config.bat belum ada. Salin dari backup.config.bat.contoh lalu isi.
  pause & exit /b 1
)
call "%WEB%backup.config.bat"
for /f %%i in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HHmm"') do set TS=%%i
mkdir "%DEST%\%TS%" 2>nul
set OUT=%DEST%\%TS%\database.sql
if "%DBPASS%"=="" (
  "%XAMPP%\mysql\bin\mysqldump.exe" -u %DBUSER% --single-transaction --databases %DB% > "%OUT%"
) else (
  "%XAMPP%\mysql\bin\mysqldump.exe" -u %DBUSER% -p%DBPASS% --single-transaction --databases %DB% > "%OUT%"
)
if errorlevel 1 (
  echo [%date% %time%] GAGAL membuat dump database >> "%DEST%\backup.log"
  echo GAGAL: dump database tidak berhasil. Periksa user/password pada backup.config.bat
  del "%OUT%" 2>nul
  pause & exit /b 1
)
for %%A in ("%OUT%") do if %%~zA LSS 1000 (
  echo [%date% %time%] GAGAL: file dump terlalu kecil >> "%DEST%\backup.log"
  echo GAGAL: file dump tidak lengkap.
  pause & exit /b 1
)
if exist "%WEB%uploads" xcopy "%WEB%uploads" "%DEST%\%TS%\uploads\" /E /I /Y /Q >nul
forfiles /p "%DEST%" /d -%SIMPAN_HARI% /c "cmd /c if @isdir==TRUE rmdir /s /q @path" 2>nul
if defined DEST2 (
  robocopy "%DEST%\%TS%" "%DEST2%\%TS%" /E /R:2 /W:5 /NFL /NDL /NJH /NJS >nul
  if errorlevel 8 (echo [%date% %time%] GAGAL salin ke DEST2 >> "%DEST%\backup.log") else (echo [%date% %time%] Salinan kedua OK >> "%DEST%\backup.log")
)
echo [%date% %time%] OK %TS% >> "%DEST%\backup.log"
echo Cadangan selesai: %DEST%\%TS%
echo Uji pemulihan secara berkala dengan restore.bat pada database/komputer percobaan.
pause
