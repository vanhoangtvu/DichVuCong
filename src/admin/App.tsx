import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Upload, 
  FileText, 
  Settings,
  BarChart3,
  Database,
  Clock,
  Users
} from 'lucide-react';
import './App.css';
import Dashboard from './pages/Dashboard';
import FileUpload from './components/FileUpload';
import DocumentList from './components/DocumentList';
import UserList from './components/UserList';

interface Document {
  id: string;
  filename: string;
  chunks: number;
  size: string;
  uploadDate: string;
}

interface Stats {
  totalDocuments: number;
  totalChunks: number;
  lastTrained: string;
}

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [stats, setStats] = useState<Stats>({ totalDocuments: 0, totalChunks: 0, lastTrained: '' });
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [docsRes, statsRes] = await Promise.all([
        fetch('/api/knowledge/list'),
        fetch('/api/knowledge/stats')
      ]);
      
      if (docsRes.ok) {
        const docsData = await docsRes.json();
        // Map dữ liệu thực từ API
        const mappedDocs = docsData.documents?.map((doc: any) => ({
          id: doc.id,
          filename: doc.name,
          chunks: doc.chunks,
          size: doc.size,
          uploadDate: doc.date
        })) || [];
        setDocuments(mappedDocs);
      }
      
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleUploadSuccess = () => {
    fetchData();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa tài liệu này?')) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/knowledge/delete/${id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        fetchData();
      } else {
        window.alert('Lỗi khi xóa tài liệu');
      }
    } catch (error) {
      window.alert('Lỗi kết nối');
    } finally {
      setLoading(false);
    }
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard stats={stats} />;
      case 'upload':
        return <FileUpload onUploadSuccess={handleUploadSuccess} />;
      case 'documents':
        return (
          <DocumentList 
            documents={documents} 
            onDelete={handleDelete}
            loading={loading}
          />
        );
      case 'users':
        return <UserList />;
      default:
        return <Dashboard stats={stats} />;
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo">
            <div className="logo-icon">DVC</div>
            <div className="logo-text">
              <h1>Knowledge Base</h1>
              <p>Dịch vụ công AI</p>
            </div>
          </div>
        </div>
        
        <nav className="nav">
          <button
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={20} />
            Dashboard
          </button>
          
          <button
            className={`nav-item ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            <Upload size={20} />
            Upload tài liệu
          </button>
          
          <button
            className={`nav-item ${activeTab === 'documents' ? 'active' : ''}`}
            onClick={() => setActiveTab('documents')}
          >
            <FileText size={20} />
            Quản lý tài liệu
          </button>
          
          <button
            className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <Users size={20} />
            Người dùng
          </button>
        </nav>
      </aside>

      <main className="main-content">
        <header className="header">
          <h1>
            {activeTab === 'dashboard' && 'Dashboard'}
            {activeTab === 'upload' && 'Upload tài liệu'}
            {activeTab === 'documents' && 'Quản lý tài liệu'}
            {activeTab === 'users' && 'Danh sách người dùng'}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)' }}>
            <Clock size={16} />
            Cập nhật: {new Date().toLocaleTimeString('vi-VN')}
          </div>
        </header>

        {renderContent()}
      </main>
    </div>
  );
};

export default App;
