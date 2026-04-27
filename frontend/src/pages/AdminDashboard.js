import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Sidebar from '../components/common/Sidebar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';
export default function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [products, setProducts] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [inspectionFee, setInspectionFee] = useState(0);
  const [feeInput, setFeeInput] = useState('');
  const [savingFee, setSavingFee] = useState(false);
  const [logs, setLogs] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRole, setUserRole] = useState('');

  const fetchStats = async () => {
    try { const { data } = await axios.get('/admin/stats'); setStats(data.stats); } catch {}
  };
  const fetchPending = async () => {
    try { const { data } = await axios.get('/admin/pending-approvals'); setPendingApprovals(data.users); } catch {}
  };
  const fetchUsers = async () => {
    try {
      const { data } = await axios.get('/admin/users', { params: { role: userRole, search: userSearch } });
      setUsers(data.users);
    } catch {}
  };
  const fetchProducts = async () => {
    try { const { data } = await axios.get('/admin/products'); setProducts(data.products); } catch {}
  };
  const fetchServiceRequests = async () => {
    try { const { data } = await axios.get('/admin/service-requests'); setServiceRequests(data.requests); } catch {}
  };
  const fetchLogs = async () => {
    try { const { data } = await axios.get('/admin/logs'); setLogs(data.logs); } catch {}
  };

  useEffect(() => { fetchStats(); fetchPending(); fetchFee(); }, []);
  useEffect(() => { if (tab === 'users') fetchUsers(); }, [tab, userRole]);
  useEffect(() => { if (tab === 'products') fetchProducts(); }, [tab]);
  useEffect(() => { if (tab === 'service-requests') fetchServiceRequests(); }, [tab]);
  useEffect(() => { if (tab === 'logs') fetchLogs(); }, [tab]);

  const fetchFee = async () => {
    try {
      const { data } = await axios.get('/admin/settings/inspection-fee');
      setInspectionFee(data.inspectionFee || 0);
      setFeeInput(String(data.inspectionFee || 0));
    } catch {}
  };

  const saveInspectionFee = async () => {
    setSavingFee(true);
    try {
      const { data } = await axios.put('/admin/settings/inspection-fee', { fee: feeInput });
      setInspectionFee(data.inspectionFee);
      toast.success(data.message);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setSavingFee(false); }
  };

  const approve = async (id) => {
    try { await axios.put(`/admin/approve/${id}`); toast.success('User approved!'); fetchPending(); fetchStats(); } catch {}
  };
  const reject = async (id) => {
    try { await axios.put(`/admin/reject/${id}`); toast.success('User rejected'); fetchPending(); } catch {}
  };
  const toggleBlock = async (id, isBlocked) => {
    try { await axios.put(`/admin/block/${id}`); toast.success(`User ${isBlocked ? 'unblocked' : 'blocked'}`); fetchUsers(); } catch {}
  };

  const statusGroups = stats.productsByStatus || [];
  const userGroups = stats.usersByRole || [];

  return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className="main-content">
        {tab === 'dashboard' && (
          <>
            <div className="page-header"><div><h1>⚙️ Admin Dashboard</h1><p>System overview and management</p></div></div>
            <div className="page-body">
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon blue">👥</div><div><div className="stat-number">{stats.totalUsers || 0}</div><div className="stat-label">Total Users</div></div></div>
                <div className="stat-card"><div className="stat-icon green">📦</div><div><div className="stat-number">{stats.totalProducts || 0}</div><div className="stat-label">Total Products</div></div></div>
                <div className="stat-card"><div className="stat-icon yellow">⏳</div><div><div className="stat-number">{stats.pendingApprovals || 0}</div><div className="stat-label">Pending Approvals</div></div></div>
                <div className="stat-card"><div className="stat-icon red">🔧</div><div><div className="stat-number">{stats.serviceRequests || 0}</div><div className="stat-label">Open Service Requests</div></div></div>
              </div>

              {/* Inspection Fee Setting */}
              <div className="card" style={{maxWidth:480, marginBottom:20}}>
                <div className="card-header"><h3>⚙️ Technician Inspection Fee</h3></div>
                <div className="card-body">
                  <p style={{fontSize:13,color:'var(--gray-500)',marginBottom:12}}>
                    Set a common inspection fee (₹) that all sellers must pay to their assigned technician via UPI after inspection is complete.
                  </p>
                  <div style={{display:'flex',gap:8,alignItems:'center'}}>
                    <span style={{fontSize:18,fontWeight:700}}>₹</span>
                    <input
                      className="form-control"
                      type="number"
                      min="0"
                      placeholder="e.g. 299"
                      value={feeInput}
                      onChange={e => setFeeInput(e.target.value)}
                      style={{width:160}}
                    />
                    <button className="btn btn-primary" onClick={saveInspectionFee} disabled={savingFee}>
                      {savingFee ? '⏳' : '💾 Set Fee'}
                    </button>
                  </div>
                  <div style={{marginTop:10,fontSize:13,color:'var(--gray-500)'}}>
                    Current fee: <strong style={{color:'var(--primary)'}}>₹{inspectionFee}</strong>
                    {inspectionFee === 0 && <span style={{marginLeft:8,color:'#d97706'}}>⚠️ Fee is ₹0 (free)</span>}
                  </div>
                  <div style={{marginTop:8,fontSize:12,color:'var(--gray-400)'}}>
                    💳 Sellers pay this fee directly to technicians via UPI. Payment is tracked in the system.
                  </div>
                </div>
              </div>

              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:24}}>
                <div className="card">
                  <div className="card-header"><h3>Products by Status</h3></div>
                  <div className="card-body">
                    {statusGroups.map(s => (
                      <div key={s._id} style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px solid var(--gray-100)'}}>
                        <StatusBadge status={s._id} />
                        <strong>{s.count}</strong>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card">
                  <div className="card-header"><h3>Users by Role</h3></div>
                  <div className="card-body">
                    {userGroups.map(u => (
                      <div key={u._id} style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px solid var(--gray-100)'}}>
                        <span style={{textTransform:'capitalize',fontWeight:500}}>{u._id?.replace('_',' ')}</span>
                        <strong>{u.count}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {pendingApprovals.length > 0 && (
                <div className="card">
                  <div className="card-header"><h3>⏳ Pending Approvals ({pendingApprovals.length})</h3></div>
                  <div className="card-body" style={{padding:0}}>
                    <div className="table-wrapper"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Specialization</th><th>Actions</th></tr></thead>
                    <tbody>{pendingApprovals.map(u => (
                      <tr key={u._id}>
                        <td><strong>{u.name}</strong></td>
                        <td>{u.email}</td>
                        <td style={{textTransform:'capitalize'}}>{u.role.replace('_',' ')}</td>
                        <td>{u.specialization || u.serviceType || '—'}</td>
                        <td style={{display:'flex',gap:6}}>
                          <button className="btn btn-success btn-sm" onClick={() => approve(u._id)}>✅ Approve</button>
                          <button className="btn btn-danger btn-sm" onClick={() => reject(u._id)}>❌ Reject</button>
                        </td>
                      </tr>
                    ))}</tbody></table></div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'approvals' && (
          <>
            <div className="page-header"><div><h1>⏳ Pending Approvals</h1></div></div>
            <div className="page-body">
              {pendingApprovals.length === 0 ? <div className="empty-state"><div className="icon">✅</div><h3>All approvals processed</h3></div> :
                <div className="card"><div className="card-body" style={{padding:0}}>
                  <div className="table-wrapper"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Info</th><th>Registered</th><th>Actions</th></tr></thead>
                  <tbody>{pendingApprovals.map(u => (
                    <tr key={u._id}>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td style={{textTransform:'capitalize'}}>{u.role.replace('_',' ')}</td>
                      <td>{u.specialization || u.serviceType || '—'}</td>
                      <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td style={{display:'flex',gap:6}}>
                        <button className="btn btn-success btn-sm" onClick={() => approve(u._id)}>✅ Approve</button>
                        <button className="btn btn-danger btn-sm" onClick={() => reject(u._id)}>❌ Reject</button>
                      </td>
                    </tr>
                  ))}</tbody></table></div>
                </div></div>
              }
            </div>
          </>
        )}

        {tab === 'users' && (
          <>
            <div className="page-header"><div><h1>👥 User Management</h1></div></div>
            <div className="page-body">
              <div className="search-bar">
                <input className="form-control search-input" placeholder="Search name or email..." value={userSearch} onChange={e => setUserSearch(e.target.value)} />
                <select className="form-control" style={{maxWidth:180}} value={userRole} onChange={e => setUserRole(e.target.value)}>
                  <option value="">All Roles</option>
                  <option value="seller">Seller</option>
                  <option value="buyer">Buyer</option>
                  <option value="technician">Technician</option>
                  <option value="service_partner">Service Partner</option>
                  <option value="admin">Admin</option>
                </select>
                <button className="btn btn-primary" onClick={fetchUsers}>🔍 Search</button>
              </div>
              <div className="card"><div className="card-body" style={{padding:0}}>
                <div className="table-wrapper"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Approval</th><th>Blocked</th><th>Joined</th><th>Actions</th></tr></thead>
                <tbody>{users.map(u => (
                  <tr key={u._id}>
                    <td><strong>{u.name}</strong></td>
                    <td style={{fontSize:13}}>{u.email}</td>
                    <td><span className="badge badge-blue" style={{textTransform:'capitalize'}}>{u.role.replace('_',' ')}</span></td>
                    <td><StatusBadge status={u.approvalStatus} /></td>
                    <td>{u.isBlocked ? <span className="badge badge-rejected">Blocked</span> : <span className="badge badge-verified">Active</span>}</td>
                    <td style={{fontSize:12}}>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>{u.role !== 'admin' && <button className={`btn ${u.isBlocked ? 'btn-success' : 'btn-danger'} btn-sm`} onClick={() => toggleBlock(u._id, u.isBlocked)}>{u.isBlocked ? 'Unblock' : 'Block'}</button>}</td>
                  </tr>
                ))}</tbody></table></div>
              </div></div>
            </div>
          </>
        )}

        {tab === 'products' && (
          <>
            <div className="page-header"><div><h1>📦 All Products</h1></div></div>
            <div className="page-body">
              <div className="card"><div className="card-body" style={{padding:0}}>
                <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Seller</th><th>Buyer</th><th>Price</th><th>Status</th><th>Lifecycle</th></tr></thead>
                <tbody>{products.map(p => (
                  <tr key={p._id}>
                    <td><strong>{p.name}</strong><div style={{fontSize:12,color:'var(--gray-400)'}}>{p.category} · {p.manufacturingYear}</div></td>
                    <td style={{fontSize:13}}>{p.seller?.name}</td>
                    <td style={{fontSize:13}}>{p.buyer?.name || '—'}</td>
                    <td>₹{p.expectedPrice?.toLocaleString()}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>{p.lifecycleDecision ? <StatusBadge status={p.lifecycleDecision} /> : '—'}</td>
                  </tr>
                ))}</tbody></table></div>
              </div></div>
            </div>
          </>
        )}

        {tab === 'service-requests' && (
          <>
            <div className="page-header"><div><h1>🔧 Service Requests</h1></div></div>
            <div className="page-body">
              <div className="card"><div className="card-body" style={{padding:0}}>
                <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Type</th><th>Partner</th><th>Status</th><th>Created</th></tr></thead>
                <tbody>{serviceRequests.map(r => (
                  <tr key={r._id}>
                    <td><strong>{r.product?.name}</strong></td>
                    <td><span className={`badge ${r.type === 'refurbish' ? 'badge-refurbish' : 'badge-recycle'}`}>{r.type}</span></td>
                    <td>{r.servicePartner?.name || <em style={{color:'var(--gray-400)'}}>Unassigned</em>}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td style={{fontSize:12}}>{new Date(r.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}</tbody></table></div>
              </div></div>
            </div>
          </>
        )}

        {tab === 'logs' && (
          <>
            <div className="page-header"><div><h1>📜 Admin Activity Logs</h1></div></div>
            <div className="page-body">
              <div className="card"><div className="card-body" style={{padding:0}}>
                <div className="table-wrapper"><table><thead><tr><th>Admin</th><th>Action</th><th>Target</th><th>Details</th><th>Time</th></tr></thead>
                <tbody>{logs.map(l => (
                  <tr key={l._id}>
                    <td>{l.admin?.name}</td>
                    <td><span className="badge badge-blue">{l.action}</span></td>
                    <td>{l.targetUser?.name || '—'}</td>
                    <td style={{fontSize:13}}>{l.details}</td>
                    <td style={{fontSize:12}}>{new Date(l.createdAt).toLocaleString()}</td>
                  </tr>
                ))}</tbody></table></div>
              </div></div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
