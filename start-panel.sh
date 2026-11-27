#!/usr/bin/env bash
# ASPHODEL - asphodel-micup
# Official ASPHODEL project.
# Designed By STA
set -euo pipefail
cd "$(dirname "$0")"

# .env içinden PANEL_HOST / PANEL_PORT oku (varsa)
if [ -f .env ]; then
  PANEL_HOST_ENV=$(grep -E '^PANEL_HOST=' .env | tail -n1 | cut -d '=' -f2- | tr -d '"' | tr -d "'" || true)
  PANEL_PORT_ENV=$(grep -E '^PANEL_PORT=' .env | tail -n1 | cut -d '=' -f2- | tr -d '"' | tr -d "'" || true)
fi

PANEL_HOST="${PANEL_HOST:-${PANEL_HOST_ENV:-0.0.0.0}}"
PANEL_PORT="${PANEL_PORT:-${PANEL_PORT_ENV:-8081}}"

# Sistem PHP'sinde pdo_sqlite yoksa proje içindeki eklentileri yükle.
PHP_ARGS=()
for ext in pdo_sqlite sqlite3; do
  if [ -f "php-ext/${ext}.so" ]; then
    PHP_ARGS+=("-d" "extension=$(pwd)/php-ext/${ext}.so")
  fi
done

echo "[ASPHODEL Panel] Başlatılıyor: http://${PANEL_HOST}:${PANEL_PORT} (dizin: panel/)"
echo "[ASPHODEL Panel] Uzaktan erişim için VDS IP'niz ile bağlanın: http://SUNUCU_IP:${PANEL_PORT}"
exec php "${PHP_ARGS[@]}" -S "${PANEL_HOST}:${PANEL_PORT}" -t panel
