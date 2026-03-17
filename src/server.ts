import express, { Request, Response } from 'express';
import path from 'path';
import { config } from './config';
import { zalo } from './zalo/ZaloClient';
import { verifyMac, isWebhookVerification, parseZaloEvent, ZaloEvent } from './zalo/ZaloWebhook';
import { handleMessage, handleFollow, handleImage, handleUserFile, setFileHandler } from './ai/AiHandler';
import { FileHandler } from './ai/FileHandler';

// Khởi tạo FileHandler
const fileHandler = new FileHandler(zalo);
setFileHandler(fileHandler);

const app = express();
app.use(express.json({
    verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
}));
app.use(express.urlencoded({ extended: true }));

// ── Serve static files (public/) ──────────────────────────────────────────────
// Bao gồm file xác thực Zalo: /zalo_verifierXXX.html
app.use(express.static(path.join(__dirname, '../public')));

// ── Serve files publicly ──────────────────────────────────────────────────────
app.use('/files', express.static(path.join(__dirname, '../data/files')));

// ── Knowledge Management API ──────────────────────────────────────────────────
import knowledgeRouter from './api/knowledge';
app.use('/api/knowledge', knowledgeRouter);

// ── File Management API ───────────────────────────────────────────────────────
import filesRouter from './api/files';
app.use('/api/files', filesRouter);

// ── Logging middleware ────────────────────────────────────────────────────────
app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// ════════════════════════════════════════════════════════════════════════════
// WEBHOOK ENDPOINT
// ════════════════════════════════════════════════════════════════════════════

/**
 * GET /webhook — Xác thực webhook với Zalo (khi đăng ký webhook lần đầu)
 * Zalo sẽ gửi GET request với query ?hub.challenge=xxx
 */
app.get('/webhook', (req: Request, res: Response) => {
    const query = req.query as Record<string, string>;

    if (isWebhookVerification(query)) {
        console.log('[Webhook] Xác thực webhook thành công');
        return res.status(200).send(query['hub.challenge']);
    }

    return res.status(200).json({ status: 'ok' });
});

/**
 * POST /webhook — Nhận sự kiện từ Zalo OA
 */
async function webhookHandler(req: Request, res: Response): Promise<Response | void> {
    try {
        const body = req.body as Record<string, unknown>;
        const rawBody = (req as Request & { rawBody?: string }).rawBody;

        // Xác thực MAC (có thể tắt trong dev bằng cách bỏ qua)
        const mac = (req.headers['mac'] || req.headers['x-mac'] || req.headers['x-zalo-signature'] || body.mac) as string;
        if (config.zalo.oaSecretKey) {
            if (!mac) {
                if (config.zalo.enforceMac) {
                    console.warn('[Webhook] Thiếu MAC, từ chối request');
                    return res.status(401).json({ error: 'Missing MAC' });
                }
                console.warn('[Webhook] Không có MAC - bỏ qua xác thực vì ZALO_ENFORCE_MAC=false');
            } else if (!verifyMac(body, mac, rawBody)) {
                console.warn('[Webhook] MAC không hợp lệ, bỏ qua request');
                return res.status(401).json({ error: 'Invalid MAC' });
            }
        }

        // Parse sự kiện
        const event: ZaloEvent = parseZaloEvent(body);
        const userId = event.sender?.id;
        const eventName = event.event_name;

        console.log(`[Webhook] Sự kiện: ${eventName} từ userId: ${userId}`);

        // Trả về 200 ngay để Zalo không gửi lại (xử lý async bên dưới)
        res.status(200).json({ message: 'ok' });

        // Xử lý sự kiện bất đồng bộ
        await processEvent(event);

    } catch (err) {
        console.error('[Webhook] Lỗi xử lý:', err);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}

app.post('/webhook', webhookHandler);

/**
 * POST / — Alias webhook để hỗ trợ trường hợp cấu hình nhầm URL gốc domain.
 */
app.post('/', webhookHandler);

/**
 * GET / — Trả về 200 để kiểm tra kết nối nhanh từ bên thứ ba.
 */
app.get('/', (_req: Request, res: Response) => {
    return res.status(200).json({ status: 'ok', message: 'Webhook server is running' });
});

/**
 * Xử lý sự kiện từ Zalo và gửi reply nếu cần.
 */
async function processEvent(event: ZaloEvent): Promise<void> {
    const userId = event.sender?.id;
    if (!userId) return;

    let reply: string | null = null;

    switch (event.event_name) {
        case 'follow':
            reply = await handleFollow(event);
            break;

        case 'user_send_text':
            reply = await handleMessage(event);
            break;

        case 'user_send_image':
            reply = await handleImage(event);
            break;

        case 'user_send_file':
            reply = await handleUserFile(event);
            break;

        case 'user_send_sticker':
            reply = '😄';
            break;

        case 'user_send_location':
            reply = 'Tôi đã nhận được vị trí của bạn!';
            break;

        case 'unfollow':
            console.log(`[Bot] Người dùng ${userId} đã hủy quan tâm OA`);
            break;

        default:
            console.log(`[Bot] Sự kiện không xử lý: ${event.event_name}`);
    }

    // Gửi reply nếu có
    if (reply && userId) {
        try {
            await zalo.sendTextMessage(userId, reply, 'cs');
            console.log(`[Bot] Đã gửi reply cho ${userId}`);
        } catch (err) {
            console.error(`[Bot] Lỗi gửi tin nhắn cho ${userId}:`, err);
        }
    }
}

// ════════════════════════════════════════════════════════════════════════════
// OAUTH CALLBACK — Nhận code sau khi OA admin cấp quyền
// ════════════════════════════════════════════════════════════════════════════

/**
 * GET /oauth/callback — Zalo redirect về đây sau khi admin cấp quyền cho app
 * Query: ?code=xxx&oa_id=xxx
 * Dùng code để đổi lấy access_token + refresh_token mới
 */
app.get('/oauth/callback', async (req: Request, res: Response) => {
    const { code, oa_id, state } = req.query as Record<string, string>;

    console.log('[OAuth] Nhận callback từ Zalo, code:', code, '| oa_id:', oa_id);

    if (!code) {
        return res.status(400).send('<h2>❌ Thiếu code từ Zalo</h2>');
    }

    try {
        const axios = (await import('axios')).default;

        // Zalo yêu cầu secret_key gửi qua header, không phải body
        const formData = new URLSearchParams();
        formData.append('app_id', config.zalo.appId);
        formData.append('code', code);
        formData.append('grant_type', 'authorization_code');

        const tokenRes = await axios.post(
            'https://oauth.zaloapp.com/v4/oa/access_token',
            formData.toString(),
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'secret_key': config.zalo.secretKey,
                }
            }
        );

        console.log('[OAuth] Full response:', JSON.stringify(tokenRes.data));

        // Zalo có thể trả về dạng flat hoặc nested trong .data
        const d = tokenRes.data?.data || tokenRes.data;
        const access_token = d?.access_token;
        const refresh_token = d?.refresh_token;

        console.log('[OAuth] access_token:', access_token);
        console.log('[OAuth] refresh_token:', refresh_token);

        return res.status(200).send(`
            <html><body style="font-family:sans-serif;max-width:700px;margin:40px auto;padding:20px">
            <h2>✅ Cấp quyền thành công!</h2>
            <p><b>OA ID:</b> ${oa_id || 'N/A'}</p>
            <p><b>Full API response:</b></p>
            <pre style="background:#eee;padding:10px;border-radius:5px;font-size:12px">${JSON.stringify(tokenRes.data, null, 2)}</pre>
            <p>Cập nhật .env với giá trị trên. Sau đó restart: <code>sudo systemctl restart dich-vu-cong</code></p>
            </body></html>
        `);
    } catch (err: any) {
        const errData = err.response?.data || err.message;
        console.error('[OAuth] Lỗi:', errData);
        return res.status(500).send(`<pre>Loi: ${JSON.stringify(errData, null, 2)}</pre>`);
    }
});

// ════════════════════════════════════════════════════════════════════════════
// API NỘI BỘ — Gửi tin nhắn chủ động
// ════════════════════════════════════════════════════════════════════════════


/**
 * POST /api/send — Gửi tin nhắn văn bản chủ động
 * Body: { userId: string, message: string, type?: 'cs'|'transaction'|'promotion' }
 */
app.post('/api/send', async (req: Request, res: Response) => {
    const { userId, message, type = 'cs' } = req.body;

    if (!userId || !message) {
        return res.status(400).json({ error: 'Thiếu userId hoặc message' });
    }

    try {
        const result = await zalo.sendTextMessage(userId, message, type);
        return res.json({ success: true, result });
    } catch (err: any) {
        console.error('[API] Lỗi gửi tin nhắn:', err.message);
        return res.status(500).json({ error: err.message });
    }
});

/**
 * POST /api/send-image — Gửi hình ảnh chủ động
 * Body: { userId: string, imageUrl: string }
 */
app.post('/api/send-image', async (req: Request, res: Response) => {
    const { userId, imageUrl } = req.body;

    if (!userId || !imageUrl) {
        return res.status(400).json({ error: 'Thiếu userId hoặc imageUrl' });
    }

    try {
        const result = await zalo.sendImageMessage(userId, imageUrl);
        return res.json({ success: true, result });
    } catch (err: any) {
        return res.status(500).json({ error: err.message });
    }
});

/**
 * GET /api/users — Lấy danh sách người dùng
 */
app.get('/api/users', (req, res) => {
    try {
        const conversationHistory = (global as any).conversationHistory;
        
        if (!conversationHistory || conversationHistory.size === 0) {
            return res.json({ users: [] });
        }

        const users = Array.from(conversationHistory.entries()).map((entry: any) => {
            const [userId, messages] = entry;
            const lastMessage = messages[messages.length - 1];
            return {
                id: userId,
                lastMessage: lastMessage?.content || 'Không có tin nhắn',
                messageCount: messages.length,
                lastActive: new Date().toISOString() // Tạm thời dùng thời gian hiện tại
            };
        });

        res.json({ users });
    } catch (error: any) {
        console.error('Get users error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/send-file-to-recent — Gửi file cho user vừa nhắn
 */
app.post('/api/send-file-to-recent', async (req, res) => {
    try {
        const { fileName } = req.body;
        
        if (!fileName) {
            return res.status(400).json({ error: 'Thiếu fileName' });
        }

        if (!fileHandler) {
            return res.status(500).json({ error: 'FileHandler chưa được khởi tạo' });
        }

        // Lấy user ID từ lịch sử hội thoại gần nhất
        const conversationHistory = (global as any).conversationHistory;
        if (!conversationHistory || conversationHistory.size === 0) {
            return res.status(404).json({ error: 'Không có user nào nhắn tin gần đây' });
        }

        // Lấy user ID cuối cùng
        const userIds = Array.from(conversationHistory.keys());
        const lastUserId = userIds[userIds.length - 1] as string;

        const success = await fileHandler.sendFileToUser(lastUserId, fileName);
        
        if (success) {
            res.json({ 
                success: true, 
                message: `Đã gửi file ${fileName} cho user ${lastUserId}`,
                userId: lastUserId
            });
        } else {
            res.status(500).json({ 
                success: false, 
                error: 'Không thể gửi file' 
            });
        }
    } catch (error: any) {
        console.error('Send file to recent user error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/health — Kiểm tra server đang chạy
 */
app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        config: {
            hasAccessToken: !!config.zalo.accessToken,
            hasRefreshToken: !!config.zalo.refreshToken,
            hasOaSecretKey: !!config.zalo.oaSecretKey,
            enforceMac: config.zalo.enforceMac,
            port: config.server.port,
        },
    });
});

// ════════════════════════════════════════════════════════════════════════════
// KHỞI ĐỘNG SERVER
// ════════════════════════════════════════════════════════════════════════════
const PORT = config.server.port;

app.listen(PORT, () => {
    console.log('');
    console.log('-------------------------------------------');
    console.log('  Zalo OA Chatbot Server');
    console.log(`  Running on port: ${PORT}`);
    console.log('-------------------------------------------');
    console.log('  POST /webhook  -- Nhan su kien Zalo');
    console.log('  GET  /webhook  -- Xac thuc webhook');
    console.log('  POST /api/send -- Gui tin nhan');
    console.log('  GET  /api/health -- Health check');
    console.log('  GET  /admin.html -- Quan ly knowledge base');
    console.log('-------------------------------------------');
    console.log('');

    if (!config.zalo.accessToken) {
        console.warn('[WARN] ZALO_ACCESS_TOKEN chua duoc cau hinh trong .env');
    }
    if (!config.zalo.oaSecretKey) {
        console.warn('[WARN] ZALO_OA_SECRET_KEY chua duoc cau hinh (MAC validation se bi bo qua)');
    }
    if (!config.zalo.refreshToken) {
        console.warn('[WARN] ZALO_REFRESH_TOKEN chua duoc cau hinh (khi access token het han, bot co the ngung gui tin)');
    }
});

export default app;
