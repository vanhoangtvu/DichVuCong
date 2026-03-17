import * as crypto from 'crypto';
import { config } from '../config';

// Các loại sự kiện từ Zalo OA
export type ZaloEventName =
    | 'follow'
    | 'unfollow'
    | 'user_send_text'
    | 'user_send_image'
    | 'user_send_file'
    | 'user_send_sticker'
    | 'user_send_gif'
    | 'user_send_location'
    | 'user_click_button'
    | 'user_click_link'
    | 'user_received_message'
    | 'user_seen_message';

// Cấu trúc sự kiện chuẩn từ Zalo Webhook
export interface ZaloEvent {
    app_id: string;
    sender: { id: string };
    recipient: { id: string };
    event_name: ZaloEventName;
    timestamp: number;
    message?: {
        msg_id?: string;
        text?: string;
        attachments?: Array<{
            type: 'file' | 'image' | 'sticker';
            payload: {
                url?: string;
                size?: string;
                name?: string;
                checksum?: string;
                type?: string;
                [key: string]: unknown;
            };
        }>;
        location?: {
            name: string;
            address: string;
            lat: number;
            lng: number;
        };
    };
    mac?: string;
}

/**
 * Xác thực chữ ký MAC từ Zalo để đảm bảo request hợp lệ.
 * @param body Dữ liệu JSON từ body request
 * @param mac Chữ ký MAC trong header hoặc body
 * @param oaSecretKey OA Secret Key (mặc định lấy từ config)
 */
export function verifyMac(
    body: Record<string, unknown>,
    mac: string,
    rawBody?: string,
    oaSecretKey: string = config.zalo.oaSecretKey
): boolean {
    if (!oaSecretKey || !mac) return false;
    const payload = rawBody || JSON.stringify(body);
    const calculated = crypto
        .createHmac('sha256', oaSecretKey)
        .update(payload)
        .digest('hex');

    try {
        return crypto.timingSafeEqual(Buffer.from(calculated), Buffer.from(mac));
    } catch {
        return false;
    }
}

/**
 * Kiểm tra request có phải là xác thực webhook từ Zalo không (GET challenge).
 */
export function isWebhookVerification(query: Record<string, string>): boolean {
    return 'hub.challenge' in query;
}

/**
 * Parse body từ Zalo POST request thành ZaloEvent.
 */
export function parseZaloEvent(body: Record<string, unknown>): ZaloEvent {
    // Một số callback có thể bọc payload ở trường data (JSON string)
    const nested = body.data;
    if (typeof nested === 'string') {
        try {
            return JSON.parse(nested) as ZaloEvent;
        } catch {
            // fallback về body gốc
        }
    }

    return body as unknown as ZaloEvent;
}
