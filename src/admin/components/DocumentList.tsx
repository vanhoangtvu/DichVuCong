import React, { useState } from 'react';
import { FileText, Trash2, Calendar, HardDrive, Eye } from 'lucide-react';
import FileViewModal from './FileViewModal';

interface Document {
  id: string;
  filename: string;
  chunks: number;
  size: string;
  uploadDate: string;
}

interface DocumentListProps {
  documents: Document[];
  onDelete: (id: string) => void;
  loading: boolean;
}

const DocumentList: React.FC<DocumentListProps> = ({ documents, onDelete, loading }) => {
  const [viewModal, setViewModal] = useState<{
    isOpen: boolean;
    file: any;
  }>({ isOpen: false, file: null });

  const handleViewFile = async (doc: Document) => {
    try {
      const response = await fetch(`/api/knowledge/view/${doc.id}`);
      if (response.ok) {
        const fileData = await response.json();
        setViewModal({ isOpen: true, file: fileData });
      } else {
        window.alert('Không thể tải nội dung file');
      }
    } catch (error) {
      window.alert('Lỗi khi tải file');
    }
  };
  if (loading) {
    return (
      <div className="card">
        <div className="card-body">
          <div className="loading">
            <div style={{ marginBottom: '1rem' }}>⏳</div>
            Đang tải dữ liệu...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">
          <FileText size={20} />
          Danh sách tài liệu ({documents.length})
        </h2>
      </div>
      <div className="card-body">
        {documents.length === 0 ? (
          <div className="empty-state">
            <FileText className="empty-icon" />
            <h3 style={{ marginBottom: '0.5rem', color: 'var(--text)' }}>
              Chưa có tài liệu nào
            </h3>
            <p>Hãy upload file để bắt đầu training AI!</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FileText size={16} />
                      Tên file
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                      Chunks
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                      <HardDrive size={16} />
                      Kích thước
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                      <Calendar size={16} />
                      Ngày upload
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ 
                          width: '32px', 
                          height: '32px', 
                          background: '#f0f7ff', 
                          borderRadius: 'var(--radius)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          <FileText size={16} color="var(--primary)" />
                        </div>
                        <div>
                          <div 
                            style={{ 
                              fontWeight: '500', 
                              color: 'var(--primary)',
                              cursor: 'pointer',
                              textDecoration: 'underline'
                            }}
                            onClick={() => handleViewFile(doc)}
                          >
                            {decodeURIComponent(doc.filename)}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            ID: {doc.id.substring(0, 8)}...
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-primary">
                        {doc.chunks}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      {doc.size}
                    </td>
                    <td style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                      {new Date(doc.uploadDate).toLocaleDateString('vi-VN', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit'
                      })}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                        <button
                          onClick={() => handleViewFile(doc)}
                          className="btn btn-primary"
                          style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
                        >
                          <Eye size={14} />
                          Xem
                        </button>
                        <button
                          className="btn btn-danger"
                          onClick={() => onDelete(doc.id)}
                          style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
                        >
                          <Trash2 size={14} />
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      <FileViewModal
        isOpen={viewModal.isOpen}
        onClose={() => setViewModal({ isOpen: false, file: null })}
        file={viewModal.file}
      />
    </div>
  );
};

export default DocumentList;
