#!/usr/bin/env bash
# deploy.sh - Cài đặt Nginx + Node.js service cho davictory.io.vn
# Chạy: chmod +x deploy.sh && sudo ./deploy.sh
set -euo pipefail

PROJECT_DIR="/home/hv/DuAn/DichVuCong/dich-vu-cong"
ZALO_VERIFIER_FILE="/home/hv/DuAn/DichVuCong/zalo_verifierP_YOEORA4WDJ-CGlb_Lg6tFzi2QVYsHmEJWr.html"
NGINX_CONF="$PROJECT_DIR/deploy/nginx/dich-vu-cong.conf"
NGINX_AVAILABLE="/etc/nginx/sites-available/dich-vu-cong.conf"
NGINX_ENABLED="/etc/nginx/sites-enabled/dich-vu-cong.conf"
SERVICE_FILE="$PROJECT_DIR/deploy/systemd/dich-vu-cong.service"

echo "=========================================="
echo "  Deploy davictory.io.vn Zalo OA Bot"
echo "=========================================="

# 1. Copy file xác thực Zalo vào /var/www/html
echo ""
echo "[1/5] Copy file xác thực Zalo..."
cp "$ZALO_VERIFIER_FILE" /var/www/html/
echo "  ✅ /var/www/html/$(basename $ZALO_VERIFIER_FILE)"

# 2. Cài Nginx config
echo ""
echo "[2/5] Cài Nginx config..."
cp "$NGINX_CONF" "$NGINX_AVAILABLE"
if [[ ! -L "$NGINX_ENABLED" ]]; then
  ln -s "$NGINX_AVAILABLE" "$NGINX_ENABLED"
  echo "  ✅ Đã tạo symlink sites-enabled"
else
  echo "  ℹ️  Symlink đã tồn tại"
fi

# Xóa default nếu còn
if [[ -L /etc/nginx/sites-enabled/default ]]; then
  rm /etc/nginx/sites-enabled/default
  echo "  ✅ Đã xóa nginx default site"
fi

# 3. Test & reload Nginx
echo ""
echo "[3/5] Test và reload Nginx..."
nginx -t
systemctl reload nginx
echo "  ✅ Nginx đã reload"

# 4. Cài systemd service
echo ""
echo "[4/5] Cài systemd service..."
cp "$SERVICE_FILE" /etc/systemd/system/dich-vu-cong.service
systemctl daemon-reload
systemctl enable dich-vu-cong
systemctl restart dich-vu-cong
sleep 2
systemctl status dich-vu-cong --no-pager
echo "  ✅ Service đã khởi động"

# 5. Mở firewall
echo ""
echo "[5/5] Mở firewall..."
ufw allow 80/tcp || true
ufw allow 443/tcp || true
ufw reload || true
echo "  ✅ Đã mở port 80 và 443"

echo ""
echo "=========================================="
echo " Deploy xong! Kiểm tra:"
echo "   curl https://davictory.io.vn/api/health"
echo "   curl https://davictory.io.vn/zalo_verifierP_YOEORA4WDJ-CGlb_Lg6tFzi2QVYsHmEJWr.html"
echo "=========================================="
