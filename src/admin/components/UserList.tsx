import React, { useState, useEffect } from 'react';
import { Users, MessageCircle, Clock, Send } from 'lucide-react';

interface User {
  id: string;
  lastMessage: string;
  messageCount: number;
  lastActive: string;
}

const UserList: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [sendingFile, setSendingFile] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users');
      if (response.ok) {
        const data = await response.json();
        setUsers(data.users || []);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    // Refresh mỗi 30 giây
    const interval = setInterval(fetchUsers, 30000);
    return () => clearInterval(interval);
  }, []);

  const sendFileToUser = async (userId: string, fileName: string) => {
    setSendingFile(userId);
    try {
      const response = await fetch('/api/send-file-to-recent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName })
      });

      if (response.ok) {
        window.alert(`Đã gửi file cho user gần nhất`);
      } else {
        window.alert('Lỗi khi gửi file');
      }
    } catch (error) {
      window.alert('Lỗi kết nối');
    } finally {
      setSendingFile(null);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="card-body">
          <div className="loading">Đang tải danh sách người dùng...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">
          <Users size={20} />
          Danh sách người dùng ({users.length})
        </h2>
        <button
          onClick={fetchUsers}
          className="btn btn-primary"
          style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
        >
          Làm mới
        </button>
      </div>
      <div className="card-body">
        {users.length === 0 ? (
          <div className="empty-state">
            <Users className="empty-icon" />
            <h3 style={{ marginBottom: '0.5rem', color: 'var(--text)' }}>
              Chưa có người dùng nào
            </h3>
            <p>Người dùng sẽ xuất hiện khi họ nhắn tin với chatbot</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Users size={16} />
                      User ID
                    </div>
                  </th>
                  <th>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <MessageCircle size={16} />
                      Tin nhắn cuối
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>Số tin nhắn</th>
                  <th style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                      <Clock size={16} />
                      Hoạt động cuối
                    </div>
                  </th>
                  <th style={{ textAlign: 'center' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                        {user.id.substring(0, 12)}...
                      </div>
                    </td>
                    <td>
                      <div style={{ 
                        maxWidth: '200px', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {user.lastMessage}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-primary">
                        {user.messageCount}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                      {new Date(user.lastActive).toLocaleString('vi-VN')}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        onClick={() => sendFileToUser(user.id, 'huong dan ho so truc tuyến.pdf')}
                        className="btn btn-primary"
                        disabled={sendingFile === user.id}
                        style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}
                      >
                        {sendingFile === user.id ? (
                          '⏳'
                        ) : (
                          <>
                            <Send size={14} />
                            Gửi file
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserList;
