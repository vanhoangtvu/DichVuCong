# Hướng dẫn sử dụng giao diện quản lý Knowledge Base

## Truy cập

Mở trình duyệt và truy cập:
```
http://localhost:3000/admin.html
```

Hoặc từ xa (nếu đã setup domain):
```
https://your-domain.com/admin.html
```

## Tính năng

### 1. Dashboard thống kê
- **Tài liệu đã train**: Số lượng file đã upload
- **Chunks trong vector store**: Tổng số đoạn văn bản đã được index
- **Lần train gần nhất**: Thời gian train cuối cùng

### 2. Upload file
**Cách 1: Kéo thả**
- Kéo file PDF/TXT/MD vào vùng upload
- Hệ thống tự động xử lý và train

**Cách 2: Click chọn**
- Click nút "Chọn file"
- Chọn một hoặc nhiều file
- Hệ thống tự động xử lý

**Định dạng hỗ trợ:**
- `.pdf` - File PDF (tự động extract text)
- `.txt` - File text thuần
- `.md` - File Markdown

**Giới hạn:**
- Kích thước tối đa: 10MB/file
- Có thể upload nhiều file cùng lúc

### 3. Quản lý tài liệu
- Xem danh sách tài liệu đã train
- Thông tin: tên file, số chunks, kích thước, ngày upload
- Xóa tài liệu không cần thiết

## Quy trình train AI

1. **Upload file** → Hệ thống extract text
2. **Chunking** → Chia nhỏ thành đoạn 500 ký tự
3. **Embedding** → Tạo vector cho mỗi chunk
4. **Index** → Lưu vào vector store
5. **Ready** → AI có thể trả lời dựa trên dữ liệu mới

## Ví dụ sử dụng

### Upload hướng dẫn thủ tục
1. Chuẩn bị file PDF hướng dẫn (VD: huong-dan-cap-cccd.pdf)
2. Kéo thả vào giao diện
3. Đợi xử lý (vài giây)
4. Thành công! AI giờ có thể trả lời về CCCD

### Upload FAQ
1. Tạo file `faq.txt` với nội dung câu hỏi - trả lời
2. Upload qua giao diện
3. AI tự động học từ FAQ

### Upload tài liệu dài
1. File PDF nhiều trang (VD: quy-trinh-noi-bo.pdf)
2. Upload - hệ thống tự động chia nhỏ
3. AI có thể trả lời về bất kỳ phần nào trong tài liệu

## API Endpoints

Nếu muốn tích hợp vào hệ thống khác:

### Upload file
```bash
curl -X POST http://localhost:3000/api/knowledge/upload \
  -F "file=@document.pdf"
```

### List documents
```bash
curl http://localhost:3000/api/knowledge/list
```

### Delete document
```bash
curl -X DELETE http://localhost:3000/api/knowledge/delete/{id}
```

## Lưu ý

- Dữ liệu được lưu trong `data/vector-store.json`
- Metadata trong `data/knowledge-metadata.json`
- File upload tạm trong `data/uploads/` (tự động xóa sau khi xử lý)
- Backup định kỳ 2 file JSON trên để không mất dữ liệu

## Troubleshooting

**Lỗi upload:**
- Kiểm tra định dạng file (.pdf, .txt, .md)
- Kiểm tra kích thước < 10MB
- Xem log: `sudo journalctl -u dich-vu-cong -f`

**AI không trả lời đúng:**
- Kiểm tra file đã upload thành công chưa
- Nội dung file có liên quan đến câu hỏi không
- Thử upload thêm dữ liệu chi tiết hơn

**Xóa tất cả và train lại:**
```bash
cd /home/hv/DuAn/DichVuCong/dich-vu-cong
rm data/vector-store.json data/knowledge-metadata.json
npm run train  # Train lại từ data/training/
```
