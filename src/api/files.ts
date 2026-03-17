import express from 'express';
import multer from 'multer';
import * as fs from 'fs';
import * as path from 'path';

const router = express.Router();

const filesDir = path.join(process.cwd(), 'data', 'files');

const upload = multer({
    dest: 'data/uploads/',
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.pdf', '.doc', '.docx', '.txt', '.jpg', '.jpeg', '.png'].includes(ext)) {
            cb(null, true);
        } else {
            cb(null, false);
        }
    }
});

router.get('/list', (req, res) => {
    try {
        if (!fs.existsSync(filesDir)) {
            fs.mkdirSync(filesDir, { recursive: true });
        }
        
        const files = fs.readdirSync(filesDir)
            .filter(f => !f.startsWith('.') && fs.statSync(path.join(filesDir, f)).isFile())
            .map(f => {
                const stats = fs.statSync(path.join(filesDir, f));
                return {
                    name: f,
                    size: stats.size,
                    created: stats.birthtime,
                    modified: stats.mtime
                };
            });
        
        res.json({ files });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

router.post('/upload', upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Không có file' });
        }

        const ext = path.extname(req.file.originalname);
        const newPath = path.join(filesDir, req.file.originalname);
        
        if (fs.existsSync(newPath)) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: 'File đã tồn tại' });
        }

        fs.renameSync(req.file.path, newPath);
        
        res.json({ 
            success: true, 
            file: {
                name: req.file.originalname,
                size: req.file.size
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

router.delete('/:filename', (req, res) => {
    try {
        const filePath = path.join(filesDir, req.params.filename);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'File không tồn tại' });
        }

        fs.unlinkSync(filePath);
        res.json({ success: true });
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
