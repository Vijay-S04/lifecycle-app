import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const roleNavs = {
  seller: [
    { icon: '🏠', label: 'Dashboard', tab: 'dashboard' },
    { icon: '➕', label: 'Add Product', tab: 'add-product' },
    { icon: '📦', label: 'My Products', tab: 'products' },
    { icon: '💬', label: 'Negotiations', tab: 'negotiations' },
    { icon: '⭐', label: 'Reviews', tab: 'reviews' },
  ],
  buyer: [
    { icon: '🏠', label: 'Dashboard', tab: 'dashboard' },
    { icon: '🔍', label: 'Browse Products', tab: 'browse' },
    { icon: '💬', label: 'My Negotiations', tab: 'negotiations' },
    { icon: '✅', label: 'Confirmed Deals', tab: 'deals' },
  ],
  technician: [
    { icon: '🏠', label: 'Dashboard', tab: 'dashboard' },
    { icon: '🔧', label: 'Assignments', tab: 'assignments' },
    { icon: '📋', label: 'Completed', tab: 'completed' },
    { icon: '⭐', label: 'My Reviews', tab: 'reviews' },
  ],
  service_partner: [
    { icon: '🏠', label: 'Dashboard', tab: 'dashboard' },
    { icon: '📋', label: 'Available Requests', tab: 'available' },
    { icon: '🔨', label: 'My Tasks', tab: 'my-tasks' },
  ],
  admin: [
    { icon: '🏠', label: 'Dashboard', tab: 'dashboard' },
    { icon: '👥', label: 'Users', tab: 'users' },
    { icon: '⏳', label: 'Pending Approvals', tab: 'approvals' },
    { icon: '📦', label: 'All Products', tab: 'products' },
    { icon: '🔧', label: 'Service Requests', tab: 'service-requests' },
    { icon: '📜', label: 'Admin Logs', tab: 'logs' },
  ]
};

const roleColors = {
  seller: '#2563eb', buyer: '#059669', technician: '#7c3aed',
  service_partner: '#d97706', admin: '#dc2626'
};

export default function Sidebar({ activeTab, onTabChange }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const navItems = roleNavs[user?.role] || [];

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <>
      <button className="hamburger" onClick={() => setOpen(!open)}>☰</button>
      {open && <div onClick={() => setOpen(false)} style={{
        position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:99
      }} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div style={{fontSize: 28, marginBottom: 6}}>♻️</div>
          <h2>Smart Verified EPLMS</h2>
          <span>Lifecycle Management</span>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section">
            <div className="nav-section-title">Navigation</div>
            {navItems.map(item => (
              <div key={item.tab}
                className={`nav-item ${activeTab === item.tab ? 'active' : ''}`}
                onClick={() => { onTabChange(item.tab); setOpen(false); }}>
                <span className="icon">{item.icon}</span>
                {item.label}
              </div>
            ))}
          </div>
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar" style={{background: roleColors[user?.role]}}>
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role?.replace('_', ' ')}</div>
            </div>
          </div>
          {(user?.role === 'technician' || user?.role === 'service_partner') && !user?.isApproved && (
            <div className="badge badge-pending" style={{marginBottom:8, width:'100%', justifyContent:'center'}}>
              ⏳ Pending Approval
            </div>
          )}
          <button className="btn-logout" onClick={handleLogout}>🚪 Sign Out</button>
        </div>
      </aside>
    </>
  );
}
