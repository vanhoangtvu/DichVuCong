import axios from 'axios';
import FormData from 'form-data';
import { config } from '../config';

const BASE_URL_V3 = 'https://openapi.zalo.me/v3.0/oa';
const BASE_URL_V2 = 'https://openapi.zalo.me/v2.0/oa';
const ARTICLE_URL = 'https://openapi.zalo.me/v2.0';

export type MessageType = 'cs' | 'transaction' | 'promotion';

export class ZaloClient {
    private accessToken: string;

    constructor(accessToken?: string) {
        this.accessToken = accessToken || config.zalo.accessToken;
    }

    private headers() {
        return {
            access_token: this.accessToken,
            'Content-Type': 'application/json',
        };
    }

    // ========== GỬI TIN NHẮN ==========

    /** Gửi tin nhắn văn bản */
    async sendTextMessage(userId: string, text: string, type: MessageType = 'cs') {
        const payload = {
            recipient: { user_id: userId },
            message: { text },
        };

        // Thử v2.0 trước (hỗ trợ OA dịch vụ công / OA đặc biệt)
        try {
            const res = await axios.post(
                `${BASE_URL_V2}/message`,
                payload,
                { headers: this.headers() }
            );
            if (res.data?.error === 0) {
                console.log(`[ZaloClient] v2.0 gửi thành công cho ${userId}`);
                return res.data;
            }
            // Nếu v2.0 lỗi, thử v3.0
            console.warn(`[ZaloClient] v2.0 error ${res.data?.error}, thử v3.0...`);
        } catch (e: any) {
            console.warn(`[ZaloClient] v2.0 thất bại: ${e.message}, thử v3.0...`);
        }

        // Fallback: v3.0
        try {
            const res = await axios.post(
                `${BASE_URL_V3}/message/${type}`,
                payload,
                { headers: this.headers() }
            );
            if (res.data?.error === 0) {
                console.log(`[ZaloClient] v3.0 gửi thành công cho ${userId}`);
            } else {
                console.error(`[ZaloClient] v3.0 error ${res.data?.error}: ${res.data?.message}`);
            }
            return res.data;
        } catch (e: any) {
            console.error(`[ZaloClient] v3.0 thất bại: ${e.response?.data || e.message}`);
            throw e;
        }
    }

    /** Gửi tin nhắn hình ảnh bằng URL */
    async sendImageMessage(userId: string, imageUrl: string, type: MessageType = 'cs') {
        const res = await axios.post(
            `${BASE_URL_V3}/message/${type}`,
            {
                recipient: { user_id: userId },
                message: {
                    attachment: {
                        type: 'template',
                        payload: {
                            template_type: 'media',
                            elements: [{ media_type: 'image', url: imageUrl }],
                        },
                    },
                },
            },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Gửi tin nhắn hình ảnh bằng attachment_id đã upload */
    async sendImageMessageById(userId: string, imageId: string, type: MessageType = 'cs') {
        const res = await axios.post(
            `${BASE_URL_V3}/message/${type}`,
            {
                recipient: { user_id: userId },
                message: {
                    attachment: {
                        type: 'template',
                        payload: {
                            template_type: 'media',
                            elements: [{ media_type: 'image', attachment_id: imageId }],
                        },
                    },
                },
            },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Gửi tin nhắn file bằng token đã upload */
    async sendFileMessage(userId: string, fileToken: string, type: MessageType = 'cs') {
        const res = await axios.post(
            `${BASE_URL_V3}/message/${type}`,
            {
                recipient: { user_id: userId },
                message: {
                    attachment: { type: 'file', payload: { token: fileToken } },
                },
            },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Gửi tin nhắn danh sách (list card) */
    async sendListMessage(
        userId: string,
        title: string,
        elements: Array<{ title: string; subtitle?: string; imageUrl?: string; url?: string }>,
        type: MessageType = 'cs'
    ) {
        const res = await axios.post(
            `${BASE_URL_V3}/message/${type}`,
            {
                recipient: { user_id: userId },
                message: {
                    attachment: {
                        type: 'template',
                        payload: {
                            template_type: 'list',
                            elements: elements.map((e) => ({
                                title: e.title,
                                subtitle: e.subtitle || '',
                                image_url: e.imageUrl || '',
                                default_action: { type: 'oa.open.url', url: e.url || 'https://zalo.me' },
                            })),
                            buttons: [{ title, type: 'oa.open.url', payload: { url: 'https://zalo.me' } }],
                        },
                    },
                },
            },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Kiểm tra trạng thái tin nhắn đã gửi */
    async getMessageStatus(messageId: string) {
        const res = await axios.post(
            `${BASE_URL_V3}/message/status`,
            { message_id: messageId },
            { headers: this.headers() }
        );
        return res.data;
    }

    // ========== QUẢN LÝ NGƯỜI DÙNG ==========

    /** Lấy thông tin OA */
    async getOAProfile() {
        const res = await axios.get(`${BASE_URL_V3}/getoa`, { headers: this.headers() });
        return res.data;
    }

    /** Lấy thông tin người theo dõi */
    async getFollowerInfo(userId: string) {
        const res = await axios.get(`${BASE_URL_V3}/user/detail`, {
            params: { data: JSON.stringify({ user_id: userId }) },
            headers: this.headers(),
        });
        return res.data;
    }

    /** Lấy danh sách người theo dõi */
    async getFollowers(offset = 0, count = 50) {
        const res = await axios.get(`${BASE_URL_V3}/user/getlist`, {
            params: {
                data: JSON.stringify({ offset, count: Math.min(count, 50), is_follower: 'true' }),
            },
            headers: this.headers(),
        });
        return res.data;
    }

    /** Cập nhật thông tin người theo dõi */
    async updateFollowerInfo(
        userId: string,
        info: { name?: string; phone?: string; email?: string; address?: string; city?: string; birthday?: string }
    ) {
        const res = await axios.post(
            `${BASE_URL_V3}/user/update`,
            { data: JSON.stringify({ user_id: userId, shared_info: info }) },
            { headers: this.headers() }
        );
        return res.data;
    }

    // ========== HỘI THOẠI ==========

    /** Lấy danh sách hội thoại gần đây */
    async getRecentChat(offset = 0, count = 10) {
        const res = await axios.get(`${BASE_URL_V2}/listrecentchat`, {
            params: { data: JSON.stringify({ offset, count: Math.min(count, 10) }) },
            headers: this.headers(),
        });
        return res.data;
    }

    /** Lấy lịch sử hội thoại với người dùng */
    async getConversation(userId: string, offset = 0, count = 10) {
        const res = await axios.get(`${BASE_URL_V2}/conversation`, {
            params: { data: JSON.stringify({ user_id: userId, offset, count: Math.min(count, 10) }) },
            headers: this.headers(),
        });
        return res.data;
    }

    // ========== UPLOAD MEDIA ==========

    /** Upload hình ảnh bằng URL */
    async uploadImageFromUrl(imageUrl: string) {
        const res = await axios.post(
            `${BASE_URL_V3}/upload/image`,
            { url: imageUrl },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Upload hình ảnh từ buffer */
    async uploadImageFromBuffer(buffer: Buffer, filename = 'image.jpg', mimeType = 'image/jpeg') {
        const form = new FormData();
        form.append('file', buffer, { filename, contentType: mimeType });
        const res = await axios.post(`${BASE_URL_V3}/upload/image`, form, {
            headers: { access_token: this.accessToken, ...form.getHeaders() },
        });
        return res.data;
    }

    /** Upload file bằng URL */
    async uploadFileFromUrl(fileUrl: string) {
        const res = await axios.post(
            `${BASE_URL_V3}/upload/file`,
            { url: fileUrl },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Upload file từ buffer */
    async uploadFileFromBuffer(buffer: Buffer, filename = 'file.pdf', mimeType = 'application/pdf') {
        const form = new FormData();
        form.append('file', buffer, { filename, contentType: mimeType });
        const res = await axios.post(`${BASE_URL_V2}/upload/file`, form, {
            headers: { access_token: this.accessToken, ...form.getHeaders() },
        });
        return res.data;
    }

    /** Upload GIF bằng URL */
    async uploadGifFromUrl(gifUrl: string) {
        const gifRes = await axios.get(gifUrl, { responseType: 'arraybuffer' });
        const form = new FormData();
        form.append('file', Buffer.from(gifRes.data), { filename: 'image.gif', contentType: 'image/gif' });
        const res = await axios.post(`${BASE_URL_V3}/upload/gif`, form, {
            headers: { access_token: this.accessToken, ...form.getHeaders() },
        });
        return res.data;
    }

    // ========== QUẢN LÝ TAG ==========

    /** Lấy danh sách tag */
    async getTags(offset = 0, count = 10) {
        const res = await axios.get(`${BASE_URL_V3}/tag/gettagsofoa`, {
            params: { offset, count },
            headers: this.headers(),
        });
        return res.data;
    }

    /** Gán tag cho người theo dõi */
    async assignTag(userId: string, tagName: string) {
        const res = await axios.post(
            `${BASE_URL_V3}/tag/taguser`,
            { user_id: userId, tag_name: tagName },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Xóa tag */
    async removeTag(tagId: string) {
        const res = await axios.post(
            `${BASE_URL_V3}/tag/rmtag`,
            { tag_id: tagId },
            { headers: this.headers() }
        );
        return res.data;
    }

    /** Xóa người theo dõi khỏi tag */
    async removeFollowerFromTag(userId: string, tagId: string) {
        const res = await axios.post(
            `${BASE_URL_V3}/tag/rmfollowerfromtag`,
            { user_id: userId, tag_id: tagId },
            { headers: this.headers() }
        );
        return res.data;
    }

    // ========== CẬP NHẬT MENU OA ==========

    /** Cập nhật menu OA */
    async updateOAMenu(
        items: Array<{ title: string; type: 'oa.open.url' | 'oa.open.phone' | 'oa.query.show'; payload: string }>
    ) {
        const menuItems = items.map((item) => {
            let payload: string | Record<string, string>;
            if (item.type === 'oa.open.url') payload = { url: item.payload };
            else if (item.type === 'oa.open.phone') payload = { phone: item.payload };
            else payload = { message: item.payload };
            return { title: item.title, type: item.type, payload };
        });
        const res = await axios.post(
            `${BASE_URL_V3}/menu`,
            { menu_items: menuItems },
            { headers: this.headers() }
        );
        return res.data;
    }

    // ========== BÀI VIẾT ==========

    async createArticle(data: {
        title: string; author: string; description: string; content: string;
        coverUrl: string; status?: string; comment?: string;
    }) {
        const res = await axios.post(`${ARTICLE_URL}/article/create`, {
            type: 'normal',
            title: data.title,
            author: data.author,
            description: data.description,
            body: [{ type: 'text', content: data.content }],
            cover: { cover_type: 'photo', photo_url: data.coverUrl, status: 'show' },
            status: data.status || 'show',
            comment: data.comment || 'show',
        }, { headers: this.headers() });
        return res.data;
    }

    async getArticleList(offset = 0, limit = 10, type = 'normal') {
        const res = await axios.get(
            `${ARTICLE_URL}/article/getslice?offset=${offset}&limit=${Math.min(limit, 50)}&type=${type}`,
            { headers: this.headers() }
        );
        return res.data;
    }

    async getArticleDetail(articleId: string) {
        const res = await axios.get(`${ARTICLE_URL}/article/getdetail`, {
            params: { id: articleId },
            headers: this.headers(),
        });
        return res.data;
    }

    // ========== CỬA HÀNG ==========

    async createProduct(data: {
        name: string; price: number; description: string; code: string;
        categoryId?: string; photos?: string[]; status?: string;
    }) {
        const res = await axios.post(`${BASE_URL_V3}/store/product/create`, {
            name: data.name, price: data.price, description: data.description, code: data.code,
            category_id: data.categoryId || '',
            photos: (data.photos || []).map((url) => ({ photo_url: url })),
            status: data.status || 'show',
        }, { headers: this.headers() });
        return res.data;
    }

    async getProductList(offset = 0, limit = 50, categoryId?: string) {
        const params: Record<string, any> = { offset, limit: Math.min(limit, 50) };
        if (categoryId) params.category_id = categoryId;
        const res = await axios.get(`${BASE_URL_V3}/store/product/getproductofoa`, {
            params: { data: JSON.stringify(params) },
            headers: this.headers(),
        });
        return res.data;
    }

    async createOrder(data: {
        userId: string; items: Array<{ product_id: string; quantity: number; price: number }>;
        shipping: { name: string; phone: string; address: string; city: string };
        shippingFee?: number; discount?: number; total: number;
    }) {
        const res = await axios.post(`${BASE_URL_V3}/store/order/create`, {
            user_id: data.userId, items: data.items, shipping: data.shipping,
            shipping_fee: data.shippingFee || 0, discount: data.discount || 0, total: data.total,
        }, { headers: this.headers() });
        return res.data;
    }
}

// Export instance mặc định dùng token từ .env
export const zalo = new ZaloClient();
