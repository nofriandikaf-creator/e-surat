@echo off
rem Menjalankan pengingat disposisi + pengiriman notifikasi email/WhatsApp (cron_pengingat.php).
rem Jadwalkan tiap 15 menit lewat Task Scheduler (jalankan sekali di Command Prompt):
rem   schtasks /create /tn "Pengingat E-Surat" /tr "\"%~f0\"" /sc minute /mo 15
setlocal
set PHP=C:\xampp\php\php.exe
if not exist "%PHP%" (
  echo php.exe tidak ditemukan di %PHP%. Ubah baris "set PHP=" pada file ini.
  exit /b 1
)
"%PHP%" "%~dp0cron_pengingat.php" >> "%~dp0pengingat.log" 2>&1
