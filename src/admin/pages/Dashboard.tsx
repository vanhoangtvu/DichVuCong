import React from 'react';
import { FileText, Database, Clock, TrendingUp } from 'lucide-react';

interface Stats {
  totalDocuments: number;
  totalChunks: number;
  lastTrained: string;
}

interface DashboardProps {
  stats: Stats;
}

const Dashboard: React.FC<DashboardProps> = ({ stats }) => {
  const statCards = [
    {
      title: 'Tài liệu đã train',
      value: stats.totalDocuments,
      icon: FileText,
      color: '#2563eb',
      bgColor: '#dbeafe'
    },
    {
      title: 'Chunks trong vector store',
      value: stats.totalChunks,
      icon: Database,
      color: '#10b981',
      bgColor: '#d1fae5'
    },
    {
      title: 'Lần train gần nhất',
      value: stats.lastTrained || 'Chưa có',
      icon: Clock,
      color: '#f59e0b',
      bgColor: '#fef3c7'
    }
  ];

  return (
    <div>
      <div className="stats-grid">
        {statCards.map((card, index) => {
          const IconComponent = card.icon;
          return (
            <div key={index} className="stat-card">
              <div className="stat-header">
                <span className="stat-title">{card.title}</span>
                <div 
                  className="stat-icon"
                  style={{ backgroundColor: card.bgColor, color: card.color }}
                >
                  <IconComponent size={20} />
                </div>
              </div>
              <div className="stat-value">
                {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
              </div>
              <div className="stat-change" style={{ color: '#64748b' }}>
                Dữ liệu thực từ hệ thống
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Database size={20} />
            Tổng quan hệ thống
          </h2>
        </div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
            <div>
              <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>Trạng thái hoạt động</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Zalo OA API</span>
                  <span className="badge badge-primary">✓ Hoạt động</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Groq AI Engine</span>
                  <span className="badge badge-primary">✓ Hoạt động</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Vector Database</span>
                  <span className="badge badge-primary">✓ Hoạt động</span>
                </div>
              </div>
            </div>
            
            <div>
              <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>Thống kê sử dụng</h3>
              <div style={{ display: 'flex', justifyDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tổng tài liệu</span>
                  <span style={{ fontWeight: '600' }}>{stats.totalDocuments}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tổng chunks</span>
                  <span style={{ fontWeight: '600' }}>{stats.totalChunks}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Lần train cuối</span>
                  <span style={{ fontWeight: '600' }}>{stats.lastTrained}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
