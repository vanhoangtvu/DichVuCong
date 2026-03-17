import * as fs from 'fs';
import * as path from 'path';
import { ZaloClient } from '../zalo/ZaloClient';

export class FileHandler {
    private zaloClient: ZaloClient;
    private filesDir = path.join(process.cwd(), 'data', 'files');

    constructor(zaloClient: ZaloClient) {
        this.zaloClient = zaloClient;
        this.ensureFilesDir();
    }

    private ensureFilesDir() {
        if (!fs.existsSync(this.filesDir)) {
            fs.mkdirSync(this.filesDir, { recursive: true });
        }
    }

    async sendFileToUser(userId: string, fileName: string): Promise<boolean> {
        try {
            const filePath = path.join(this.filesDir, fileName);
            
            if (!fs.existsSync(filePath)) {
                console.log(`[FileHandler] File không tồn tại: ${fileName}`);
                return false;
            }

            const buffer = fs.readFileSync(filePath);
            const mimeType = this.getMimeType(fileName);
            
            try {
                // Thử upload và gửi file thực
                const uploadResult = await this.zaloClient.uploadFileFromBuffer(buffer, fileName, mimeType);
                
                if (uploadResult?.data?.token) {
                    await this.zaloClient.sendFileMessage(userId, uploadResult.data.token);
                    console.log(`[FileHandler] Đã gửi file ${fileName} cho user ${userId}`);
                    return true;
                }
            } catch (uploadError) {
                console.log(`[FileHandler] Upload file thất bại, gửi link thay thế:`, uploadError);
            }

            // Fallback: Gửi link nếu upload thất bại
            const fileUrl = `http://localhost:3000/files/${encodeURIComponent(fileName)}`;
            const fileStats = fs.statSync(filePath);
            const fileSize = (fileStats.size / 1024).toFixed(1);
            
            const message = `📎 File: ${fileName}\n📏 Kích thước: ${fileSize} KB\n🔗 Tải về: ${fileUrl}`;
            
            await this.zaloClient.sendTextMessage(userId, message);
            console.log(`[FileHandler] Đã gửi link file ${fileName} cho user ${userId}`);
            return true;
            
        } catch (error) {
            console.error(`[FileHandler] Lỗi gửi file:`, error);
            return false;
        }
    }

    private getMimeType(fileName: string): string {
        const ext = path.extname(fileName).toLowerCase();
        const mimeTypes: { [key: string]: string } = {
            '.pdf': 'application/pdf',
            '.doc': 'application/msword',
            '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            '.txt': 'text/plain',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png'
        };
        return mimeTypes[ext] || 'application/octet-stream';
    }

    listAvailableFiles(): string[] {
        try {
            return fs.readdirSync(this.filesDir).filter(file => 
                !file.startsWith('.') && fs.statSync(path.join(this.filesDir, file)).isFile()
            );
        } catch {
            return [];
        }
    }
}
