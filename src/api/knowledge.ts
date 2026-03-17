import express, { Request } from 'express';
import multer from 'multer';
import * as fs from 'fs';
import * as path from 'path';
import { vectorStore } from '../ai/AiHandler';
import { DocumentLoader } from '../rag';

const pdfParse = require('pdf-parse');

const router = express.Router();

// API endpoint để lấy thống kê
router.get('/stats', (req, res) => {
    try {
        const metadata = loadMetadata();
        
        // Đọc vector store file để đếm chunks
        const vectorStorePath = path.join(process.cwd(), 'data', 'vector-store.json');
        let totalChunks = 0;
        
        if (fs.existsSync(vectorStorePath)) {
            const vectorData = JSON.parse(fs.readFileSync(vectorStorePath, 'utf-8'));
            totalChunks = vectorData.documents?.length || 0;
        }
        
        const stats = {
            totalDocuments: metadata.documents.length,
            totalChunks: totalChunks,
            lastTrained: metadata.lastTrain || 'Chưa có dữ liệu'
        };
        
        res.json(stats);
    } catch (error) {
        console.error('Error getting stats:', error);
        res.status(500).json({ 
            error: 'Lỗi khi lấy thống kê',
            totalDocuments: 0,
            totalChunks: 0,
            lastTrained: 'Lỗi'
        });
    }
});

// Configure multer for file upload
const upload = multer({
    dest: 'data/uploads/',
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.pdf', '.txt', '.md'].includes(ext)) {
            cb(null, true);
        } else {
            cb(null, false);
        }
    }
});

// Metadata storage
const metadataPath = 'data/knowledge-metadata.json';

function loadMetadata() {
    if (fs.existsSync(metadataPath)) {
        return JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
    }
    return { documents: [], lastTrain: null };
}

function saveMetadata(metadata: any) {
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
}

// Upload and train
router.post('/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Không có file hoặc file không đúng định dạng (.pdf, .txt, .md)' });
        }

        const file = req.file;
        const ext = path.extname(file.originalname).toLowerCase();
        
        // Double check extension
        if (!['.pdf', '.txt', '.md'].includes(ext)) {
            fs.unlinkSync(file.path); // Clean up
            return res.status(400).json({ error: 'Chỉ hỗ trợ file .pdf, .txt, .md' });
        }
        
        let text = '';

        // Extract text based on file type
        if (ext === '.pdf') {
            const dataBuffer = fs.readFileSync(file.path);
            const pdfData = await pdfParse(dataBuffer);
            text = pdfData.text;
        } else {
            text = fs.readFileSync(file.path, 'utf-8');
        }

        // Return preview for confirmation
        res.json({ 
            success: true,
            preview: true,
            fileId: file.filename,
            fileName: file.originalname,
            content: text,
            size: formatFileSize(file.size)
        });
    } catch (error: any) {
        console.error('Upload error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Confirm and train
router.post('/confirm-train', async (req, res) => {
    try {
        const { fileId, fileName, content } = req.body;
        
        if (!fileId || !fileName || !content) {
            return res.status(400).json({ error: 'Thiếu thông tin' });
        }

        const filePath = path.join('data/uploads', fileId);
        
        // Save to training directory
        const trainingDir = 'data/training';
        if (!fs.existsSync(trainingDir)) {
            fs.mkdirSync(trainingDir, { recursive: true });
        }
        const trainingPath = path.join(trainingDir, fileName);
        fs.writeFileSync(trainingPath, content, 'utf-8');

        // Train with DocumentLoader
        const loader = new DocumentLoader(vectorStore);
        await loader.loadFromText(content, fileName);

        // Save metadata
        const metadata = loadMetadata();
        metadata.documents.push({
            id: fileId,
            name: fileName,
            size: formatFileSize(content.length),
            date: new Date().toLocaleString('vi-VN'),
            chunks: Math.ceil(content.length / 500)
        });
        metadata.lastTrain = new Date().toLocaleString('vi-VN');
        saveMetadata(metadata);

        // Clean up uploaded file
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        res.json({ success: true, message: 'Train thành công' });
    } catch (error: any) {
        console.error('Train error:', error);
        res.status(500).json({ error: error.message });
    }
});

// List documents
router.get('/list', (req, res) => {
    try {
        const metadata = loadMetadata();
        const totalChunks = metadata.documents.reduce((sum: number, doc: any) => sum + doc.chunks, 0);
        const totalSize = metadata.documents.reduce((sum: number, doc: any) => {
            const sizeStr = doc.size.replace(/[^0-9.]/g, '');
            const size = parseFloat(sizeStr);
            if (doc.size.includes('MB')) return sum + size * 1024;
            return sum + size;
        }, 0);
        
        // List source files from training directory
        const trainingDir = 'data/training';
        let sourceFiles: any[] = [];
        if (fs.existsSync(trainingDir)) {
            sourceFiles = fs.readdirSync(trainingDir)
                .filter(f => ['.pdf', '.txt', '.md'].includes(path.extname(f).toLowerCase()))
                .map(f => {
                    const stats = fs.statSync(path.join(trainingDir, f));
                    return {
                        name: f,
                        size: formatFileSize(stats.size),
                        date: stats.mtime.toLocaleString('vi-VN')
                    };
                });
        }
        
        res.json({
            documents: metadata.documents.map((doc: any) => ({
                ...doc,
                name: Buffer.from(doc.name, 'latin1').toString('utf8') // Fix encoding
            })),
            sourceFiles: sourceFiles.map((file: any) => ({
                ...file,
                name: Buffer.from(file.name, 'latin1').toString('utf8') // Fix encoding
            })),
            totalChunks,
            totalSize: totalSize > 1024 ? `${(totalSize / 1024).toFixed(1)} MB` : `${totalSize.toFixed(0)} KB`,
            lastTrain: metadata.lastTrain
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// View file content
router.get('/view/:id', (req, res) => {
    try {
        const metadata = loadMetadata();
        const doc = metadata.documents.find((d: any) => d.id === req.params.id);
        
        if (!doc) {
            return res.status(404).json({ error: 'Tài liệu không tồn tại' });
        }

        // Đọc nội dung từ vector store
        const vectorStorePath = path.join(process.cwd(), 'data', 'vector-store.json');
        if (!fs.existsSync(vectorStorePath)) {
            return res.status(404).json({ error: 'Vector store không tồn tại' });
        }

        const vectorData = JSON.parse(fs.readFileSync(vectorStorePath, 'utf-8'));
        
        // Tìm chunks theo tên file
        const fileName = Buffer.from(doc.name, 'latin1').toString('utf8');
        const docChunks = vectorData.filter((chunk: any) => 
            chunk.metadata && chunk.metadata.source === fileName
        );

        const content = docChunks.map((chunk: any) => chunk.content).join('\n\n');
        
        res.json({
            id: doc.id,
            name: fileName,
            size: doc.size,
            chunks: doc.chunks,
            date: doc.date,
            content: content || 'Không tìm thấy nội dung trong vector store'
        });
    } catch (error: any) {
        console.error('View file error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Delete document
router.delete('/delete/:id', (req, res) => {
    try {
        const metadata = loadMetadata();
        metadata.documents = metadata.documents.filter((doc: any) => doc.id !== req.params.id);
        saveMetadata(metadata);

        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Clear all data
router.post('/clear', (req, res) => {
    try {
        // Clear vector store
        vectorStore.clear();
        
        // Clear metadata
        saveMetadata({ documents: [], lastTrain: null });
        
        // Clear uploads folder
        const uploadsDir = 'data/uploads';
        if (fs.existsSync(uploadsDir)) {
            fs.readdirSync(uploadsDir).forEach(file => {
                fs.unlinkSync(path.join(uploadsDir, file));
            });
        }
        
        // Clear training folder
        const trainingDir = 'data/training';
        if (fs.existsSync(trainingDir)) {
            fs.readdirSync(trainingDir).forEach(file => {
                if (['.pdf', '.txt', '.md'].includes(path.extname(file).toLowerCase())) {
                    fs.unlinkSync(path.join(trainingDir, file));
                }
            });
        }

        res.json({ success: true, message: 'Đã xóa tất cả dữ liệu' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Delete source file
router.delete('/delete-source/:filename', (req, res) => {
    try {
        const filename = decodeURIComponent(req.params.filename);
        const filePath = path.join('data/training', filename);
        
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            res.json({ success: true });
        } else {
            res.status(404).json({ error: 'File không tồn tại' });
        }
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Get file content for editing
router.get('/file/:filename', (req, res) => {
    try {
        const filename = decodeURIComponent(req.params.filename);
        const filePath = path.join('data/training', filename);
        
        if (fs.existsSync(filePath)) {
            const content = fs.readFileSync(filePath, 'utf-8');
            const stats = fs.statSync(filePath);
            res.json({
                success: true,
                fileName: filename,
                content: content,
                size: formatFileSize(stats.size)
            });
        } else {
            res.status(404).json({ error: 'File không tồn tại' });
        }
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

// Update file content
router.put('/file/:filename', async (req, res) => {
    try {
        const filename = decodeURIComponent(req.params.filename);
        const { content } = req.body;
        const filePath = path.join('data/training', filename);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'File không tồn tại' });
        }
        
        // Save updated content
        fs.writeFileSync(filePath, content, 'utf-8');
        
        // Re-train with new content
        const loader = new DocumentLoader(vectorStore);
        
        // Clear old data for this file
        const metadata = loadMetadata();
        const oldDoc = metadata.documents.find((d: any) => d.name === filename);
        if (oldDoc) {
            metadata.documents = metadata.documents.filter((d: any) => d.name !== filename);
        }
        
        // Train new content
        await loader.loadFromText(content, filename);
        
        // Update metadata
        metadata.documents.push({
            id: oldDoc?.id || Date.now().toString(),
            name: filename,
            size: formatFileSize(content.length),
            date: new Date().toLocaleString('vi-VN'),
            chunks: Math.ceil(content.length / 500)
        });
        metadata.lastTrain = new Date().toLocaleString('vi-VN');
        saveMetadata(metadata);
        
        res.json({ success: true, message: 'Đã cập nhật và train lại' });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export default router;
