# Dịch Vụ Công - Zalo OA Chatbot

🤖 **Chatbot AI thông minh cho dịch vụ công trực tuyến**

## ✨ Tính năng chính

- 🧠 **AI RAG System** - Trả lời dựa trên tài liệu đã train
- 📱 **Zalo OA Integration** - Tích hợp đầy đủ Zalo Official Account
- 📄 **File Management** - Gửi/nhận file PDF, hình ảnh
- 🎛️ **React Admin Panel** - Giao diện quản lý hiện đại
- 🔄 **Auto Token Refresh** - Tự động làm mới token Zalo
- 🚀 **Production Ready** - Sẵn sàng triển khai

## 🛠️ Công nghệ sử dụng

- **Backend**: Node.js + TypeScript + Express
- **AI**: Groq (Llama 4 Scout 17B) + RAG
- **Frontend**: React + Webpack
- **Database**: JSON-based Vector Store
- **Deployment**: Nginx + SSL + Systemd

## 🚀 Cài đặt

```bash
# Clone repository
git clone git@github.com:vanhoangtvu/DichVuCong.git
cd DichVuCong

# Cài đặt dependencies
npm install

# Cấu hình environment
cp .env.example .env
# Điền thông tin Zalo OA và Groq API key

# Build project
npm run build
npm run build:admin

# Chạy development
npm run dev

# Hoặc chạy production
npm start
```

## 📋 Cấu hình

Tạo file `.env` với các thông tin:

```env
# Zalo OA Configuration
ZALO_ACCESS_TOKEN=your_access_token
ZALO_REFRESH_TOKEN=your_refresh_token
ZALO_SECRET_KEY=your_secret_key
ZALO_APP_ID=your_app_id
ZALO_OA_SECRET_KEY=your_oa_secret_key

# AI Configuration
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile

# Server
PORT=3000
```

## 📚 Hướng dẫn sử dụng

1. **Upload tài liệu**: Truy cập `/admin/` để upload file training
2. **Quản lý người dùng**: Xem danh sách và gửi file cho user
3. **Monitor hệ thống**: Dashboard thống kê real-time

## 🔧 Deployment

```bash
# Chạy script tự động
./deploy/deploy.sh your-domain.com

# Hoặc thủ công
npm run build
sudo systemctl restart dich-vu-cong
```

## 📖 Tài liệu

- [Hướng dẫn RAG](RAG_GUIDE.md)
- [Hướng dẫn Admin](ADMIN_GUIDE.md)
- [Deployment](README.md#deployment)

## 🤝 Đóng góp

1. Fork repository
2. Tạo feature branch
3. Commit changes
4. Push và tạo Pull Request

## 📄 License

MIT License - Xem file [LICENSE](LICENSE) để biết thêm chi tiết.

---

**Phát triển bởi**: Nguyễn Văn Hoàng  
**Email**: contact@example.com
