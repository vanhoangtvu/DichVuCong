/**
 * ================================================================
 * AI HANDLER — Tích hợp Groq API + RAG
 * ================================================================
 * Sửa SYSTEM_PROMPT để thay đổi tính cách chatbot.
 * Thêm logic tuỳ biến trong handleMessage().
 */

import Groq from 'groq-sdk';
import { config } from '../config';
import { ZaloEvent } from '../zalo/ZaloWebhook';
import { VectorStore, RAGEngine } from '../rag';
import { FileHandler } from './FileHandler';
import { ZaloClient } from '../zalo/ZaloClient';

// Khởi tạo Groq client
const groq = new Groq({ apiKey: config.groq.apiKey });

// Khởi tạo RAG
const vectorStore = new VectorStore('./data/vector-store.json');
const ragEngine = new RAGEngine(vectorStore);

// FileHandler sẽ được khởi tạo từ server.ts
export let fileHandler: FileHandler;

export function setFileHandler(handler: FileHandler) {
    fileHandler = handler;
}

// ── Prompt hệ thống — chỉnh sửa theo nhu cầu ────────────────────────────────
const SYSTEM_PROMPT = `Bạn là trợ lý AI chuyên về thủ tục hành chính và dịch vụ công trực tuyến.

QUY TẮC TUYỆT ĐỐI - TUÂN THỦ NGHIÊM NGẶT:
1. CHỈ trả lời dựa trên DỮ LIỆU được cung cấp trong tài liệu
2. TUYỆT ĐỐI KHÔNG được bịa đặt: số điện thoại, địa chỉ, thời gian, phí, quy trình, thủ tục
3. KHÔNG được thêm thông tin từ kiến thức chung của bạn
4. TRÍCH DẪN CHÍNH XÁC từ tài liệu gốc
5. Nếu không có thông tin trong tài liệu → BẮT BUỘC phải nói "không có trong tài liệu"

CÁCH TRẢ LỜI CHUẨN:
✅ KHI CÓ TRONG TÀI LIỆU: 
- Trích dẫn đúng nguyên văn từ tài liệu
- Nêu rõ nguồn: "Theo tài liệu [tên file]..."
- Cung cấp đầy đủ thông tin có trong tài liệu
- KHÔNG thêm bất kỳ thông tin nào không có trong tài liệu

❌ KHI KHÔNG CÓ TRONG TÀI LIỆU:
"Thông tin này không có trong tài liệu hướng dẫn hiện tại. 

Để được hỗ trợ chính xác, vui lòng liên hệ:
📞 Tổng đài: 1800 1096
📧 Email: dichvucong@chinhphu.vn  
🌐 Cổng DVC: dichvucong.gov.vn
🏢 Hoặc đến trực tiếp cơ quan có thẩm quyền"

GỬI FILE HƯỚNG DẪN:
- Chỉ gửi khi có file liên quan trong hệ thống
- Dùng cú pháp: @tenfile.pdf
- VD: "Xem chi tiết tại @huong-dan-cap-cccd.pdf"

LƯU Ý QUAN TRỌNG:
- TUYỆT ĐỐI không đoán mò hoặc suy luận thông tin
- Chỉ nói những gì có CHÍNH XÁC trong tài liệu
- Thà thiếu thông tin còn hơn sai thông tin
- Luôn hướng dẫn liên hệ cơ quan có thẩm quyền khi không chắc chắn`;

// ── Lịch sử hội thoại per-user (in-memory) ───────────────────────────────────

// ── Lịch sử hội thoại per-user (in-memory) ───────────────────────────────────
type Message = { role: 'user' | 'assistant'; content: string };
const conversationHistory = new Map<string, Message[]>();

// Export để server có thể truy cập
(global as any).conversationHistory = conversationHistory;

// Export để sử dụng từ bên ngoài
export { vectorStore, ragEngine };

/**
 * Xử lý tin nhắn văn bản — gọi RAG hoặc Groq và trả về reply.
 */
export async function handleMessage(event: ZaloEvent): Promise<string | null> {
    const userId = event.sender.id;
    const userText = event.message?.text;

    if (!userText) return null;

    console.log(`[AI] Nhận từ ${userId}: "${userText}"`);

    // Lấy / khởi tạo lịch sử hội thoại
    if (!conversationHistory.has(userId)) {
        conversationHistory.set(userId, []);
    }
    const history = conversationHistory.get(userId)!;
    history.push({ role: 'user', content: userText });

    try {
        // Sử dụng RAG nếu có dữ liệu trong vector store
        const reply = await ragEngine.query(userText, SYSTEM_PROMPT);

        // Lưu reply vào lịch sử
        history.push({ role: 'assistant', content: reply });

        // Giữ tối đa 20 lượt (40 messages) để tránh tốn token
        if (history.length > 40) history.splice(0, 2);

        console.log(`[AI] Reply cho ${userId}: "${reply}"`);

        // Kiểm tra file được tag trong reply (@filename)
        const cleanReply = await processFileTagsAndSend(userId, reply);

        // Kiểm tra và gửi file kèm nếu phù hợp (nếu chưa gửi qua tag)
        if (cleanReply === reply) {
            await checkAndSendFile(userId, userText, reply);
        }

        return cleanReply;

    } catch (err: any) {
        console.error('[AI] Lỗi:', err?.message || err);
        
        // Log chi tiết lỗi để debug
        const errorDetails = {
            userId,
            userText: userText?.substring(0, 100),
            error: err?.message || err,
            timestamp: new Date().toISOString(),
            stack: err?.stack
        };
        console.error('[AI] Error details:', JSON.stringify(errorDetails));

        // Lỗi xác thực API key
        if (err?.status === 401) {
            return 'Lỗi cấu hình AI. Vui lòng liên hệ quản trị viên để kiểm tra API key.';
        }

        // Lỗi rate limit
        if (err?.status === 429) {
            return 'Hệ thống đang quá tải. Vui lòng thử lại sau 1-2 phút.';
        }

        // Lỗi network
        if (err?.code === 'ECONNREFUSED' || err?.code === 'ETIMEDOUT') {
            return 'Lỗi kết nối mạng. Vui lòng thử lại sau ít phút.';
        }

        return 'Xin lỗi, tôi đang gặp sự cố kỹ thuật. Vui lòng thử lại sau hoặc liên hệ:\n📞 Tổng đài: 1800 1096\n📧 dichvucong@chinhphu.vn';
    }
}

async function handleFileRequest(userId: string, userText: string): Promise<string> {
    if (!fileHandler) {
        return 'Tính năng gửi file chưa được kích hoạt.';
    }

    const availableFiles = fileHandler.listAvailableFiles();
    
    if (availableFiles.length === 0) {
        return 'Hiện tại không có file nào để gửi.';
    }

    // Tìm file phù hợp dựa trên từ khóa
    const keywords = userText.toLowerCase();
    let targetFile = null;

    for (const file of availableFiles) {
        const fileName = file.toLowerCase();
        if (keywords.includes('hướng dẫn') && fileName.includes('huong-dan')) {
            targetFile = file;
            break;
        }
        if (keywords.includes('biểu mẫu') && fileName.includes('bieu-mau')) {
            targetFile = file;
            break;
        }
        if (keywords.includes('thủ tục') && fileName.includes('thu-tuc')) {
            targetFile = file;
            break;
        }
    }

    // Nếu không tìm thấy file cụ thể, gửi file đầu tiên
    if (!targetFile) {
        targetFile = availableFiles[0];
    }

    const success = await fileHandler.sendFileToUser(userId, targetFile);
    
    if (success) {
        return `Tôi đã gửi file "${targetFile}" cho bạn. Vui lòng kiểm tra tin nhắn.`;
    } else {
        return 'Xin lỗi, có lỗi khi gửi file. Vui lòng thử lại sau.';
    }
}

/**
 * Xử lý file tags trong reply và gửi file
 * Format: @filename.ext hoặc @filename
 * Trả về reply đã loại bỏ tags
 */
async function processFileTagsAndSend(userId: string, reply: string): Promise<string> {
    if (!fileHandler) return reply;

    // Tìm tất cả file tags: @filename.ext hoặc @filename
    const fileTagRegex = /@([\w\-\.]+\.\w+)/g;
    const matches = reply.match(fileTagRegex);

    if (!matches || matches.length === 0) return reply;

    const availableFiles = fileHandler.listAvailableFiles();
    let cleanReply = reply;

    for (const match of matches) {
        const taggedFile = match.substring(1); // Bỏ ký tự @
        
        // Tìm file khớp chính xác hoặc gần đúng
        const exactMatch = availableFiles.find(f => f === taggedFile);
        const partialMatch = availableFiles.find(f => f.toLowerCase().includes(taggedFile.toLowerCase()));
        
        const targetFile = exactMatch || partialMatch;

        if (targetFile) {
            await fileHandler.sendFileToUser(userId, targetFile);
            console.log(`[AI] Đã gửi file từ tag: ${targetFile}`);
            
            // Xóa tag khỏi reply
            cleanReply = cleanReply.replace(match, `"${targetFile}"`);
        } else {
            console.log(`[AI] Không tìm thấy file: ${taggedFile}`);
            // Giữ nguyên tag nếu không tìm thấy file
        }
    }

    return cleanReply;
}

/**
 * Kiểm tra và tự động gửi file kèm theo kịch bản
 */
async function checkAndSendFile(userId: string, userText: string, aiReply: string): Promise<void> {
    if (!fileHandler) return;

    const text = userText.toLowerCase();
    const reply = aiReply.toLowerCase();
    
    // Kịch bản 1: Yêu cầu trực tiếp gửi file
    if (text.includes('gửi file') || text.includes('tải file') || text.includes('download')) {
        await sendFileByKeyword(userId, text);
        return;
    }

    // Kịch bản 2: Hỏi về CCCD/căn cước
    if ((text.includes('cccd') || text.includes('căn cước') || text.includes('cmnd')) && 
        (text.includes('làm') || text.includes('cấp') || text.includes('đổi') || text.includes('hướng dẫn'))) {
        await sendFileByName(userId, 'huong-dan-cap-cccd');
        return;
    }

    // Kịch bản 3: Hỏi về đăng ký kinh doanh
    if ((text.includes('đăng ký kinh doanh') || text.includes('dkkd') || text.includes('giấy phép kinh doanh')) &&
        (text.includes('biểu mẫu') || text.includes('mẫu') || text.includes('form'))) {
        await sendFileByName(userId, 'bieu-mau-dkkd');
        return;
    }

    // Kịch bản 4: AI reply đề cập đến file/biểu mẫu/hướng dẫn
    if (reply.includes('biểu mẫu') || reply.includes('mẫu đơn') || reply.includes('file đính kèm')) {
        await sendFileByKeyword(userId, text);
        return;
    }
}

/**
 * Gửi file theo từ khóa
 */
async function sendFileByKeyword(userId: string, keywords: string): Promise<void> {
    const availableFiles = fileHandler.listAvailableFiles();
    if (availableFiles.length === 0) return;

    let targetFile = null;

    // Match theo từ khóa
    for (const file of availableFiles) {
        const fileName = file.toLowerCase();
        if ((keywords.includes('hướng dẫn') || keywords.includes('huong dan')) && fileName.includes('huong-dan')) {
            targetFile = file;
            break;
        }
        if ((keywords.includes('biểu mẫu') || keywords.includes('bieu mau') || keywords.includes('mẫu')) && fileName.includes('bieu-mau')) {
            targetFile = file;
            break;
        }
        if ((keywords.includes('thủ tục') || keywords.includes('thu tuc')) && fileName.includes('thu-tuc')) {
            targetFile = file;
            break;
        }
        if (keywords.includes('cccd') && fileName.includes('cccd')) {
            targetFile = file;
            break;
        }
        if ((keywords.includes('dkkd') || keywords.includes('kinh doanh')) && fileName.includes('dkkd')) {
            targetFile = file;
            break;
        }
    }

    if (targetFile) {
        await fileHandler.sendFileToUser(userId, targetFile);
        console.log(`[AI] Đã gửi file kèm: ${targetFile}`);
    }
}

/**
 * Gửi file theo tên cụ thể
 */
async function sendFileByName(userId: string, namePattern: string): Promise<void> {
    const availableFiles = fileHandler.listAvailableFiles();
    const targetFile = availableFiles.find(f => f.toLowerCase().includes(namePattern.toLowerCase()));
    
    if (targetFile) {
        await fileHandler.sendFileToUser(userId, targetFile);
        console.log(`[AI] Đã gửi file kèm: ${targetFile}`);
    }
}

/**
 * Tin chào mừng khi người dùng follow OA.
 */
export async function handleFollow(_event: ZaloEvent): Promise<string | null> {
    return 'Xin chào! Cảm ơn bạn đã quan tâm OA của chúng tôi.\nTôi là trợ lý AI, sẵn sàng hỗ trợ bạn. Gõ câu hỏi để bắt đầu!';
}

/**
 * Phản hồi khi người dùng gửi hình ảnh.
 */
export async function handleUserFile(event: ZaloEvent): Promise<string | null> {
    const userId = event.sender?.id;
    const attachments = event.message?.attachments;

    if (!attachments || attachments.length === 0) {
        return 'Không tìm thấy file đính kèm.';
    }

    const file = attachments[0];
    if (file.type !== 'file') {
        return 'Loại file không được hỗ trợ.';
    }

    const fileName = file.payload?.name || 'file_unknown';
    const fileSize = file.payload?.size || 'unknown';
    const fileUrl = file.payload?.url;

    console.log(`[AI] User ${userId} gửi file: ${fileName} (${fileSize} bytes)`);

    // Phân tích file và đưa ra phản hồi phù hợp
    const fileExt = fileName.split('.').pop()?.toLowerCase();
    
    let reply = `Tôi đã nhận được file "${fileName}" của bạn.`;

    switch (fileExt) {
        case 'pdf':
            reply += '\n\nĐây là file PDF. Tôi có thể hỗ trợ bạn về các thủ tục hành chính liên quan. Bạn có câu hỏi gì về nội dung file không?';
            break;
        case 'doc':
        case 'docx':
            reply += '\n\nĐây là file Word. Nếu đây là đơn từ hoặc tài liệu thủ tục, tôi có thể tư vấn cách hoàn thiện hồ sơ.';
            break;
        case 'jpg':
        case 'jpeg':
        case 'png':
            reply += '\n\nĐây là file hình ảnh. Nếu là ảnh giấy tờ, tôi có thể hướng dẫn cách chuẩn bị hồ sơ đúng quy định.';
            break;
        default:
            reply += '\n\nTôi có thể tư vấn về các thủ tục hành chính. Bạn cần hỗ trợ gì?';
    }

    return reply;
}

export async function handleImage(_event: ZaloEvent): Promise<string | null> {
    return 'Tôi đã nhận được hình ảnh của bạn! Hiện tôi chỉ hỗ trợ tin nhắn văn bản. Bạn có thể mô tả vấn đề bằng chữ không?';
}
