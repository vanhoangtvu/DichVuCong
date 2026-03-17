# Hướng dẫn tích hợp RAG vào Zalo OA Chatbot

## Tổng quan
RAG (Retrieval-Augmented Generation) đã được tích hợp để chatbot có thể trả lời dựa trên dữ liệu riêng của bạn.

## Cấu trúc mới

```
src/
├── rag/
│   ├── VectorStore.ts      # Lưu trữ và tìm kiếm vector embeddings
│   ├── DocumentLoader.ts   # Load và chunk documents
│   ├── RAGEngine.ts        # Kết hợp retrieval + generation
│   └── index.ts
├── ai/
│   └── AiHandler.ts        # Đã tích hợp RAG
└── scripts/
    └── train.ts            # Script train dữ liệu

data/
├── training/               # Đặt file training data (.txt, .md, .json)
│   ├── faq.md
│   └── README.md
└── vector-store.json       # Vector database (tự động tạo)
```

## Cách sử dụng

### 1. Chuẩn bị dữ liệu training

Tạo các file trong `data/training/`:

**Ví dụ: `data/training/dich-vu-cong.txt`**
```
Dịch vụ công là gì?
Dịch vụ công là các dịch vụ do cơ quan nhà nước cung cấp...

Cách tra cứu hồ sơ:
1. Truy cập dichvucong.gov.vn
2. Đăng nhập tài khoản
...
```

### 2. Train dữ liệu

```bash
npm run train
```

Script sẽ:
- Đọc tất cả file trong `data/training/`
- Chia nhỏ thành chunks (500 ký tự/chunk)
- Tạo embeddings và lưu vào `data/vector-store.json`

### 3. Chạy chatbot

```bash
npm run dev
```

Chatbot sẽ tự động:
- Tìm kiếm 3 documents liên quan nhất với câu hỏi
- Gửi context + câu hỏi cho Groq AI
- Trả lời dựa trên dữ liệu đã train

## API Endpoints mới

### Train từ API (optional)

Thêm vào `server.ts` nếu muốn train qua API:

```typescript
import { vectorStore, ragEngine } from './ai/AiHandler';
import { DocumentLoader } from './rag';

app.post('/api/train', async (req, res) => {
  const { text, id } = req.body;
  const loader = new DocumentLoader(vectorStore);
  await loader.loadFromText(text, id);
  res.json({ success: true });
});
```

## Cách hoạt động

1. **User gửi câu hỏi** → Zalo webhook
2. **VectorStore.search()** → Tìm 3 documents liên quan (cosine similarity)
3. **RAGEngine.query()** → Gửi context + câu hỏi cho Groq
4. **Groq AI** → Trả lời dựa trên context
5. **ZaloClient** → Gửi reply về user

## Tùy chỉnh

### Thay đổi số documents retrieve

Trong `src/rag/RAGEngine.ts`:
```typescript
const relevantDocs = await this.vectorStore.search(question, 5); // 3 → 5
```

### Thay đổi chunk size

Trong `src/rag/DocumentLoader.ts`:
```typescript
const chunks = this.chunkText(content, 1000); // 500 → 1000
```

### Sử dụng embedding API thực (OpenAI, Cohere)

Thay thế hàm `generateEmbedding()` trong `VectorStore.ts`:

```typescript
private async generateEmbedding(text: string): Promise<number[]> {
  // Gọi OpenAI Embeddings API
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: text
    })
  });
  const data = await response.json();
  return data.data[0].embedding;
}
```

## Lưu ý

- Embedding hiện tại dùng character frequency (đơn giản, không cần API)
- Để độ chính xác cao hơn, dùng OpenAI/Cohere embeddings
- Vector store lưu trong file JSON (production nên dùng vector DB: Pinecone, Weaviate, Qdrant)
- Dữ liệu training nên rõ ràng, có cấu trúc câu hỏi-trả lời

## Troubleshooting

**Lỗi: Cannot find module '../rag'**
```bash
npm run build
```

**Chatbot không trả lời đúng**
- Kiểm tra dữ liệu training có liên quan không
- Tăng số documents retrieve (3 → 5)
- Cải thiện prompt trong `SYSTEM_PROMPT`

**Train lại từ đầu**
```bash
npm run train  # Script tự động xóa dữ liệu cũ
```
