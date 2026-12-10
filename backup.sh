#!/bin/bash
# Cadangan database MySQL + folder uploads untuk hosting/VPS Linux.
# Pasang di cron (contoh tiap hari 20:00):  0 20 * * * /bin/bash /var/www/e-surat/backup.sh
# Isi variabel di bawah (atau buat file backup.config.sh yang di-source otomatis).
DB=dokumen_pengadaan
DBUSER=esurat_backup
DBPASS=GANTI_PASSWORD_BACKUP
DEST="$HOME/backup-esurat"      # sebaiknya di disk/volume lain
DEST2=""                         # salinan kedua, contoh: user@server-lain:/backup/esurat  (rsync lewat SSH)
SIMPAN_HARI=30
WEB="$(cd "$(dirname "$0")" && pwd)"
[ -f "$WEB/backup.config.sh" ] && . "$WEB/backup.config.sh"
TS=$(date +%Y-%m-%d_%H%M)
mkdir -p "$DEST/$TS" || exit 1
if ! mysqldump -u "$DBUSER" -p"$DBPASS" --single-transaction --databases "$DB" > "$DEST/$TS/database.sql" || [ "$(stat -c %s "$DEST/$TS/database.sql")" -lt 1000 ]; then
  echo "[$(date)] GAGAL dump database" >> "$DEST/backup.log"; rm -rf "$DEST/$TS"; exit 1
fi
[ -d "$WEB/uploads" ] && cp -a "$WEB/uploads" "$DEST/$TS/uploads"
find "$DEST" -mindepth 1 -maxdepth 1 -type d -mtime +"$SIMPAN_HARI" -exec rm -rf {} +
if [ -n "$DEST2" ]; then
  rsync -a "$DEST/$TS" "$DEST2/" && echo "[$(date)] Salinan kedua OK" >> "$DEST/backup.log" || echo "[$(date)] GAGAL salin ke DEST2" >> "$DEST/backup.log"
fi
echo "[$(date)] OK $TS" >> "$DEST/backup.log"
