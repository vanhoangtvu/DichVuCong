import Groq from 'groq-sdk';
import { VectorStore } from './VectorStore';
import { config } from '../config';

export class RAGEngine {
  private groq: Groq;
  private vectorStore: VectorStore;

  constructor(vectorStore: VectorStore) {
    this.groq = new Groq({ apiKey: config.groq.apiKey });
    this.vectorStore = vectorStore;
  }

  async query(question: string, systemPrompt?: string): Promise<string> {
    // Retrieve relevant documents
    console.log(`[RAG] Tìm kiếm documents cho: "${question}"`);
    const relevantDocs = await this.vectorStore.search(question, 5);
    console.log(`[RAG] Tìm thấy ${relevantDocs.length} documents liên quan`);
    
    // Build context from retrieved documents
    const context = relevantDocs
      .map((doc, i) => {
        const preview = doc.content.substring(0, 100);
        console.log(`[RAG] Doc ${i + 1}: ${preview}...`);
        return `[Tài liệu ${i + 1}]\n${doc.content}`;
      })
      .join('\n\n---\n\n');

    // Generate response with context
    const prompt = systemPrompt || 'Bạn là trợ lý AI chuyên nghiệp về dịch vụ công.';
    
    const completion = await this.groq.chat.completions.create({
      model: config.groq.model,
      messages: [
        { role: 'system', content: prompt },
        { 
          role: 'user', 
          content: `DỮ LIỆU TÀI LIỆU:
${context}

---

CÂU HỎI: ${question}

QUY TẮC TRẢ LỜI BẮT BUỘC:
1. CHỈ sử dụng thông tin CÓ SẴN trong DỮ LIỆU TÀI LIỆU ở trên
2. TRÍCH DẪN CHÍNH XÁC từ tài liệu, KHÔNG được thêm thông tin từ kiến thức chung
3. KHÔNG được bịa đặt số liệu, thời gian, địa điểm, quy trình
4. Nếu tài liệu KHÔNG đề cập → Trả lời: "Thông tin này không có trong tài liệu. Vui lòng liên hệ: Tổng đài 1800 1096 | Email: dichvucong@chinhphu.vn"
5. Nếu tài liệu CÓ thông tin → Trả lời ĐÚNG theo tài liệu, trích dẫn từng bước

Trả lời:`
        }
      ],
      temperature: 0.1,
      max_tokens: 1024,
    });

    return completion.choices[0]?.message?.content || 'Không thể tạo câu trả lời.';
  }
}
