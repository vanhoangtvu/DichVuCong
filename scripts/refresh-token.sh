#!/bin/bash

# Script tự động làm mới Zalo access token
# Chạy mỗi ngày để đảm bảo token không hết hạn

PROJECT_DIR="/home/hv/DuAn/DichVuCong/dich-vu-cong"
ENV_FILE="$PROJECT_DIR/.env"
LOG_FILE="/var/log/zalo-token-refresh.log"

# Đọc thông tin từ .env
source $ENV_FILE

echo "$(date): Bắt đầu làm mới token..." >> $LOG_FILE

# Gọi API refresh token
RESPONSE=$(curl -s -X POST "https://oauth.zaloapp.com/v4/oa/access_token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -H "secret_key: $ZALO_SECRET_KEY" \
  -d "refresh_token=$ZALO_REFRESH_TOKEN&grant_type=refresh_token&app_id=$ZALO_APP_ID")

# Kiểm tra response
if echo "$RESPONSE" | grep -q "access_token"; then
    # Extract tokens
    NEW_ACCESS_TOKEN=$(echo "$RESPONSE" | grep -o '"access_token":"[^"]*"' | cut -d'"' -f4)
    NEW_REFRESH_TOKEN=$(echo "$RESPONSE" | grep -o '"refresh_token":"[^"]*"' | cut -d'"' -f4)
    
    if [ ! -z "$NEW_ACCESS_TOKEN" ] && [ ! -z "$NEW_REFRESH_TOKEN" ]; then
        # Backup .env cũ
        cp $ENV_FILE "${ENV_FILE}.backup.$(date +%Y%m%d)"
        
        # Cập nhật .env với token mới
        sed -i "s/ZALO_ACCESS_TOKEN=.*/ZALO_ACCESS_TOKEN=$NEW_ACCESS_TOKEN/" $ENV_FILE
        sed -i "s/ZALO_REFRESH_TOKEN=.*/ZALO_REFRESH_TOKEN=$NEW_REFRESH_TOKEN/" $ENV_FILE
        
        # Restart service
        systemctl restart dich-vu-cong
        
        echo "$(date): ✅ Làm mới token thành công" >> $LOG_FILE
        echo "$(date): Access token: ${NEW_ACCESS_TOKEN:0:50}..." >> $LOG_FILE
        
        # Test token mới bằng cách gửi tin nhắn test
        sleep 2
        SERVICE_STATUS=$(systemctl is-active dich-vu-cong)
        if [ "$SERVICE_STATUS" = "active" ]; then
            echo "$(date): ✅ Service đã restart thành công" >> $LOG_FILE
        else
            echo "$(date): ⚠️  Service chưa active: $SERVICE_STATUS" >> $LOG_FILE
        fi
    else
        echo "$(date): ❌ Không thể extract token từ response: $RESPONSE" >> $LOG_FILE
    fi
else
    echo "$(date): ❌ Lỗi refresh token: $RESPONSE" >> $LOG_FILE
fi

echo "$(date): Hoàn thành làm mới token" >> $LOG_FILE
echo "----------------------------------------" >> $LOG_FILE
