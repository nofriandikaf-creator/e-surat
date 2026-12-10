@echo off
rem ============================================================
rem Menaikkan nomor versi file JS/CSS di semua halaman HTML (?v=...)
rem agar browser pengguna mengambil file terbaru, bukan salinan lama (cache).
rem JALANKAN SETIAP KALI Anda mengubah app-*.js, style.css, atau qr.js.
rem Klik ganda file ini. Versi baru = tanggal dan jam saat ini.
rem ============================================================
setlocal
cd /d "%~dp0"
powershell -NoProfile -Command "$v=Get-Date -Format yyyyMMddHHmm; $u=New-Object System.Text.UTF8Encoding($false); Get-ChildItem -Filter *.html | ForEach-Object { $t=[IO.File]::ReadAllText($_.FullName); $n=[regex]::Replace($t,'\?v=[0-9a-z]+','?v='+$v); if ($n -ne $t) { [IO.File]::WriteAllText($_.FullName,$n,$u) } }; Write-Host ('Versi baru: '+$v)"
echo Selesai. Muat ulang halaman di browser (Ctrl+F5 bila perlu).
pause
