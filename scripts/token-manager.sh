#!/bin/bash

# Script quản lý token Zalo - sử dụng thủ công

case "$1" in
    "check")
        echo "🔍 Kiểm tra token hiện tại..."
        /home/hv/DuAn/DichVuCong/dich-vu-cong/scripts/check-token.sh
        ;;
    "refresh")
        echo "🔄 Làm mới token..."
        sudo /home/hv/DuAn/DichVuCong/dich-vu-cong/scripts/refresh-token.sh
        echo "📋 Log làm mới:"
        sudo tail -5 /var/log/zalo-token-refresh.log
        ;;
    "logs")
        echo "📋 Log làm mới token:"
        sudo tail -20 /var/log/zalo-token-refresh.log
        echo ""
        echo "📋 Log kiểm tra token:"
        sudo tail -20 /var/log/zalo-token-check.log 2>/dev/null || echo "Chưa có log kiểm tra"
        ;;
    "status")
        echo "📊 Trạng thái hệ thống:"
        echo "Service: $(systemctl is-active dich-vu-cong)"
        echo "Cron jobs:"
        sudo crontab -l | grep -E "(refresh-token|check-token)"
        ;;
    *)
        echo "🛠️  Quản lý token Zalo OA"
        echo ""
        echo "Sử dụng:"
        echo "  $0 check     - Kiểm tra token hiện tại"
        echo "  $0 refresh   - Làm mới token ngay"
        echo "  $0 logs      - Xem log"
        echo "  $0 status    - Xem trạng thái"
        echo ""
        echo "Tự động:"
        echo "  - Làm mới mỗi ngày lúc 2:00 AM"
        echo "  - Kiểm tra mỗi 6 giờ"
        ;;
esac
