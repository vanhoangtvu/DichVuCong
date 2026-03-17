/**
 * ================================================================
 * TRAIN SCRIPT — Load dữ liệu vào RAG Vector Store
 * ================================================================
 * Chạy: npm run train
 * Hoặc: ts-node src/scripts/train.ts
 */

import { VectorStore, DocumentLoader } from '../rag';
import * as path from 'path';

async function main() {
  console.log('🚀 Bắt đầu train RAG...\n');

  // Khởi tạo vector store
  const vectorStore = new VectorStore('./data/vector-store.json');
  const loader = new DocumentLoader(vectorStore);

  // Xóa dữ liệu cũ (nếu muốn train lại từ đầu)
  console.log('🗑️  Xóa dữ liệu cũ...');
  vectorStore.clear();

  // Load từ thư mục training data
  const trainingDir = path.join(__dirname, '../../data/training');
  console.log(`📂 Load dữ liệu từ: ${trainingDir}`);
  
  try {
    await loader.loadFromDirectory(trainingDir);
    console.log('✅ Train thành công!');
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      console.log('⚠️  Thư mục training chưa tồn tại. Tạo mẫu...\n');
      
      // Tạo dữ liệu mẫu
      await loader.loadFromText(
        `Dịch vụ công là gì?
Dịch vụ công là các dịch vụ do cơ quan nhà nước cung cấp cho người dân và doanh nghiệp.
Bao gồm: cấp giấy tờ, đăng ký kinh doanh, đăng ký xe, khai sinh, khai tử, v.v.

Cách tra cứu hồ sơ:
1. Truy cập cổng dịch vụ công
2. Đăng nhập bằng tài khoản
3. Chọn "Tra cứu hồ sơ"
4. Nhập mã hồ sơ hoặc số CMND

Thời gian xử lý:
- Cấp CMND: 7-10 ngày làm việc
- Đăng ký kinh doanh: 3-5 ngày làm việc
- Đăng ký xe: 1-2 ngày làm việc`,
        'sample_data'
      );

      console.log('✅ Đã tạo dữ liệu mẫu!');
      console.log('\n📝 Hướng dẫn:');
      console.log('   1. Tạo thư mục: data/training/');
      console.log('   2. Thêm file .txt, .md, .json vào thư mục');
      console.log('   3. Chạy lại: npm run train\n');
    } else {
      throw err;
    }
  }

  console.log('\n✨ Hoàn tất! Vector store đã sẵn sàng.');
}

main().catch(console.error);
