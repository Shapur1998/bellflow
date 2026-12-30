#!/usr/bin/env bash
set -euo pipefail

# WAL-safe online SQLite backup for BellFlow running in Docker
# Example cron (daily at 03:30):
# 30 3 * * * /opt/bellflow/backup-sqlite.sh >> /var/log/bellflow-backup.log 2>&1

CONTAINER_NAME="${CONTAINER_NAME:-bellflow-app-1}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/bellflow}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/bellflow-${STAMP}.db"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

docker exec "${CONTAINER_NAME}" sqlite3 /data/bellflow.db ".backup '/tmp/bellflow-backup.db'"
docker cp "${CONTAINER_NAME}:/tmp/bellflow-backup.db" "${OUT_FILE}"
docker exec "${CONTAINER_NAME}" rm -f /tmp/bellflow-backup.db

gzip -9 "${OUT_FILE}"
chmod 600 "${OUT_FILE}.gz"

find "${BACKUP_DIR}" -name 'bellflow-*.db.gz' -type f -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -Iseconds)] Backup complete: ${OUT_FILE}.gz"
