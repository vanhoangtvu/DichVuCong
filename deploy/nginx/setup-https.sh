#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <domain> [app_port]"
  echo "Example: $0 bot.example.com 3000"
  exit 1
fi

DOMAIN="$1"
APP_PORT="${2:-3000}"
PROJECT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
TEMPLATE_PATH="$PROJECT_DIR/deploy/nginx/dich-vu-cong.conf"
TARGET_AVAILABLE="/etc/nginx/sites-available/dich-vu-cong.conf"
TARGET_ENABLED="/etc/nginx/sites-enabled/dich-vu-cong.conf"

if [[ ! -f "$TEMPLATE_PATH" ]]; then
  echo "Template not found: $TEMPLATE_PATH"
  exit 1
fi

echo "[1/7] Render nginx config for domain: $DOMAIN"
TMP_FILE="$(mktemp)"
sed \
  -e "s|your-domain.com|$DOMAIN|g" \
  -e "s|proxy_pass http://127.0.0.1:3000;|proxy_pass http://127.0.0.1:$APP_PORT;|g" \
  "$TEMPLATE_PATH" > "$TMP_FILE"

echo "[2/7] Install nginx site config"
sudo cp "$TMP_FILE" "$TARGET_AVAILABLE"
rm -f "$TMP_FILE"

if [[ ! -L "$TARGET_ENABLED" ]]; then
  sudo ln -s "$TARGET_AVAILABLE" "$TARGET_ENABLED"
fi

echo "[3/7] Open firewall for 80/443 (if UFW enabled)"
sudo ufw allow 80/tcp || true
sudo ufw allow 443/tcp || true

echo "[4/7] Test nginx config"
sudo nginx -t

echo "[5/7] Reload nginx"
sudo systemctl reload nginx

echo "[6/7] Issue/renew Let's Encrypt certificate"
sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "admin@$DOMAIN" --redirect || {
  echo "Certbot non-interactive failed. Retry manually:"
  echo "  sudo certbot --nginx -d $DOMAIN"
  exit 1
}

echo "[7/7] Final nginx test + reload"
sudo nginx -t
sudo systemctl reload nginx

echo "Done. Verify: https://$DOMAIN/api/health"
