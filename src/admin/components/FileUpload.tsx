import React, { useState } from 'react';
import { Upload, FileText, AlertCircle } from 'lucide-react';

interface FileUploadProps {
  onUploadSuccess: () => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onUploadSuccess }) => {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFileUpload = async (files: FileList) => {
    if (files.length === 0) return;

    setUploading(true);
    const formData = new FormData();
    
    for (let i = 0; i < files.length; i++) {
      formData.append('file', files[i]);
    }

    try {
      const response = await fetch('/api/knowledge/upload', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        onUploadSuccess();
        window.alert('Upload thành công!');
      } else {
        const error = await response.text();
        window.alert(`Lỗi upload: ${error}`);
      }
    } catch (error) {
      window.alert('Lỗi kết nối');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileUpload(e.dataTransfer.files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFileUpload(e.target.files);
    }
  };

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Upload size={20} />
          Upload tài liệu training
        </h2>
      </div>
      <div className="card-body">
        <div
          className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          {uploading ? (
            <div>
              <div className="upload-icon">⏳</div>
              <h3 style={{ marginBottom: '0.5rem', color: 'var(--text)' }}>Đang xử lý...</h3>
              <p style={{ color: 'var(--text-muted)' }}>Vui lòng đợi trong giây lát</p>
            </div>
          ) : (
            <div>
              <FileText className="upload-icon" />
              <h3 style={{ marginBottom: '0.5rem', color: 'var(--text)' }}>
                Kéo thả file vào đây
              </h3>
              <p style={{ marginBottom: '1.5rem', color: 'var(--text-muted)' }}>
                hoặc{' '}
                <label style={{ color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}>
                  chọn file từ máy tính
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.txt,.md"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                  />
                </label>
              </p>
              
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '1rem',
                background: '#f0f7ff',
                borderRadius: 'var(--radius)',
                border: '1px solid #bfdbfe'
              }}>
                <AlertCircle size={16} color="var(--primary)" />
                <span style={{ fontSize: '0.875rem', color: 'var(--primary)' }}>
                  Hỗ trợ: PDF, TXT, MD • Tối đa 10MB/file
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileUpload;
