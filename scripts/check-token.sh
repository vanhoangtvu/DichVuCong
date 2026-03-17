#!/bin/bash

# Script kiểm tra token Zalo còn hạn không
# Có thể chạy thường xuyên để monitor

PROJECT_DIR="/home/hv/DuAn/DichVuCong/dich-vu-cong"
ENV_FILE="$PROJECT_DIR/.env"

# Đọc token từ .env
source $ENV_FILE

echo "🔍 Kiểm tra token Zalo..."
echo "Token: ${ZALO_ACCESS_TOKEN:0:50}..."

# Test token bằng API đơn giản
RESPONSE=$(curl -s -X POST "https://openapi.zalo.me/v2.0/oa/message/cs" \
  -H "Content-Type: application/json" \
  -H "access_token: $ZALO_ACCESS_TOKEN" \
  -d '{"recipient":{"user_id":"test"},"message":{"text":"test"}}')

if echo "$RESPONSE" | grep -q '"error":-216'; then
    echo "❌ Token đã hết hạn!"
    echo "Response: $RESPONSE"
    echo ""
    echo "🔄 Đang tự động làm mới..."
    /home/hv/DuAn/DichVuCong/dich-vu-cong/scripts/refresh-token.sh
elif echo "$RESPONSE" | grep -q '"error":-201'; then
    echo "✅ Token còn hạn (lỗi -201 là do user_id test không tồn tại)"
else
    echo "✅ Token hoạt động bình thường"
    echo "Response: $RESPONSE"
fi
