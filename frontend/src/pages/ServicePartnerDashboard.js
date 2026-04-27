import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Sidebar from '../components/common/Sidebar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function ServicePartnerDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [available, setAvailable] = useState([]);
  const [myTasks, setMyTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [refurbForm, setRefurbForm] = useState({ repairedDetails: '', refurbishedPrice: '', notes: '' });
  const [recycleForm, setRecycleForm] = useState({ recycleWeight: '', recycleMethod: '', notes: '' });
  const [refurbImages, setRefurbImages] = useState([]);
  const [recycleDoc, setRecycleDoc] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchAvailable = async () => {
    try { const { data } = await axios.get('/service/available'); setAvailable(data.requests); } catch {}
  };
  const fetchMyTasks = async () => {
    try { const { data } = await axios.get('/service/my'); setMyTasks(data.requests); } catch {}
  };

  useEffect(() => { fetchAvailable(); fetchMyTasks(); }, []);

  const accept = async (id) => {
    try { await axios.put(`/service/${id}/accept`); toast.success('Request accepted!'); fetchAvailable(); fetchMyTasks(); setTab('my-tasks'); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const updateRefurbish = async (id) => {
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(refurbForm).forEach(([k,v]) => fd.append(k,v));
      refurbImages.forEach(img => fd.append('repairedImages', img));
      await axios.put(`/service/${id}/update-refurbish`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Refurbish details updated');
      fetchMyTasks();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setLoading(false); }
  };

  const completeRefurbish = async (id) => {
    if (!window.confirm('Mark refurbish as complete? Product will be re-listed.')) return;
    try { await axios.put(`/service/${id}/complete-refurbish`); toast.success('Refurbish completed! Product re-listed.'); fetchMyTasks(); setSelectedTask(null); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const uploadRecycle = async (id) => {
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(recycleForm).forEach(([k,v]) => fd.append(k,v));
      if (recycleDoc) fd.append('recycleConfirmationDoc', recycleDoc);
      await axios.put(`/service/${id}/upload-recycle`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Recycle confirmed!');
      fetchMyTasks();
      setSelectedTask(null);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setLoading(false); }
  };

  if (!user?.isApproved) return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className="main-content">
        <div className="page-body" style={{paddingTop:60}}>
          <div className="empty-state"><div className="icon">⏳</div><h3>Awaiting Admin Approval</h3><p>Your service partner account is pending approval.</p></div>
        </div>
      </main>
    </div>
  );

  return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className="main-content">
        {tab === 'dashboard' && (
          <>
            <div className="page-header"><div><h1>🏭 Service Partner Dashboard</h1><p>Welcome, {user?.name} · Service: {user?.serviceType}</p></div></div>
            <div className="page-body">
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon yellow">📋</div><div><div className="stat-number">{available.length}</div><div className="stat-label">Available Requests</div></div></div>
                <div className="stat-card"><div className="stat-icon blue">🔨</div><div><div className="stat-number">{myTasks.filter(t => t.status !== 'completed').length}</div><div className="stat-label">Active Tasks</div></div></div>
                <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-number">{myTasks.filter(t => t.status === 'completed').length}</div><div className="stat-label">Completed</div></div></div>
              </div>
              <div className="card">
                <div className="card-header"><h3>Available Requests</h3><button className="btn btn-primary btn-sm" onClick={() => setTab('available')}>View All</button></div>
                <div className="card-body" style={{padding:0}}>
                  {available.slice(0,5).length === 0 ? <div className="empty-state" style={{padding:40}}><div className="icon">📋</div><h3>No requests available</h3></div> :
                    <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Type</th><th>Category</th><th>Year</th><th>Action</th></tr></thead>
                    <tbody>{available.slice(0,5).map(r => (
                      <tr key={r._id}>
                        <td><strong>{r.product?.name}</strong><div style={{fontSize:12,color:'var(--gray-400)'}}>{r.product?.brand} {r.product?.model}</div></td>
                        <td><span className={`badge ${r.type === 'refurbish' ? 'badge-refurbish' : 'badge-recycle'}`}>{r.type}</span></td>
                        <td style={{textTransform:'capitalize'}}>{r.product?.category}</td>
                        <td>{r.product?.manufacturingYear}</td>
                        <td><button className="btn btn-success btn-sm" onClick={() => accept(r._id)}>Accept</button></td>
                      </tr>
                    ))}</tbody></table></div>
                  }
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'available' && (
          <>
            <div className="page-header"><div><h1>📋 Available Requests</h1></div></div>
            <div className="page-body">
              {available.length === 0 ? <div className="empty-state"><div className="icon">📋</div><h3>No available requests</h3></div> :
                <div className="products-grid">
                  {available.map(r => (
                    <div key={r._id} className="card" style={{overflow:'visible'}}>
                      <div className="card-body">
                        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:12}}>
                          <span className={`badge ${r.type === 'refurbish' ? 'badge-refurbish' : 'badge-recycle'}`} style={{fontSize:13}}>🔧 {r.type.toUpperCase()}</span>
                          <StatusBadge status={r.status} />
                        </div>
                        <h4 style={{marginBottom:4}}>{r.product?.name}</h4>
                        <p style={{fontSize:13,color:'var(--gray-500)',marginBottom:8}}>{r.product?.brand} · {r.product?.category} · {r.product?.manufacturingYear}</p>
                        <p style={{fontSize:13,color:'var(--gray-600)'}}>Condition: <strong style={{textTransform:'capitalize'}}>{r.product?.condition}</strong></p>
                      </div>
                      <div style={{padding:'12px 20px',borderTop:'1px solid var(--gray-100)'}}>
                        <button className="btn btn-success btn-block" onClick={() => accept(r._id)}>✅ Accept Request</button>
                      </div>
                    </div>
                  ))}
                </div>
              }
            </div>
          </>
        )}

        {tab === 'my-tasks' && (
          <>
            <div className="page-header"><div><h1>🔨 My Tasks</h1></div></div>
            <div className="page-body">
              {selectedTask ? (
                <div className="card" style={{maxWidth:640}}>
                  <div className="card-header">
                    <div><h3>{selectedTask.type === 'refurbish' ? '🔧 Refurbish' : '♻️ Recycle'} — {selectedTask.product?.name}</h3></div>
                    <button className="btn btn-secondary btn-sm" onClick={() => setSelectedTask(null)}>← Back</button>
                  </div>
                  <div className="card-body">
                    {selectedTask.type === 'refurbish' ? (
                      <>
                        <div className="form-group"><label className="form-label">Repair Details <span>*</span></label>
                          <textarea className="form-control" rows={3} placeholder="What was repaired/replaced..." value={refurbForm.repairedDetails} onChange={e => setRefurbForm({...refurbForm, repairedDetails: e.target.value})} /></div>
                        <div className="form-group"><label className="form-label">Refurbished Price (₹)</label>
                          <input className="form-control" type="number" placeholder="18000" value={refurbForm.refurbishedPrice} onChange={e => setRefurbForm({...refurbForm, refurbishedPrice: e.target.value})} /></div>
                        <div className="form-group"><label className="form-label">Notes</label>
                          <input className="form-control" placeholder="Additional notes" value={refurbForm.notes} onChange={e => setRefurbForm({...refurbForm, notes: e.target.value})} /></div>
                        <div className="form-group">
                          <label className="form-label">After-Repair Images</label>
                          <div className="upload-area" onClick={() => document.getElementById('refurbImgs').click()}><div className="upload-icon">📷</div><div className="upload-text">Upload repaired product photos</div></div>
                          <input id="refurbImgs" type="file" multiple accept="image/*" style={{display:'none'}} onChange={e => setRefurbImages([...e.target.files])} />
                        </div>
                        <div style={{display:'flex',gap:10}}>
                          <button className="btn btn-primary" onClick={() => updateRefurbish(selectedTask._id)} disabled={loading}>💾 Save Details</button>
                          {selectedTask.status === 'in_progress' && <button className="btn btn-success" onClick={() => completeRefurbish(selectedTask._id)}>✅ Mark Complete</button>}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="alert alert-warning">♻️ Confirm responsible recycling of this product</div>
                        <div className="form-group"><label className="form-label">Weight (kg)</label>
                          <input className="form-control" type="number" value={recycleForm.recycleWeight} onChange={e => setRecycleForm({...recycleForm, recycleWeight: e.target.value})} /></div>
                        <div className="form-group"><label className="form-label">Recycle Method</label>
                          <select className="form-control" value={recycleForm.recycleMethod} onChange={e => setRecycleForm({...recycleForm, recycleMethod: e.target.value})}>
                            <option value="">Select method</option>
                            <option value="material_recovery">Material Recovery</option>
                            <option value="component_harvest">Component Harvesting</option>
                            <option value="certified_disposal">Certified Disposal</option>
                          </select></div>
                        <div className="form-group"><label className="form-label">Notes</label>
                          <input className="form-control" value={recycleForm.notes} onChange={e => setRecycleForm({...recycleForm, notes: e.target.value})} /></div>
                        <div className="form-group">
                          <label className="form-label">Recycle Confirmation Document</label>
                          <div className="upload-area" onClick={() => document.getElementById('recycleDoc').click()}><div className="upload-icon">📄</div><div className="upload-text">Upload recycle certificate / confirmation image</div></div>
                          <input id="recycleDoc" type="file" accept="image/*" style={{display:'none'}} onChange={e => setRecycleDoc(e.target.files[0])} />
                          {recycleDoc && <div style={{fontSize:13,color:'var(--success)',marginTop:8}}>✅ {recycleDoc.name}</div>}
                        </div>
                        <button className="btn btn-danger" onClick={() => uploadRecycle(selectedTask._id)} disabled={loading}>♻️ Confirm Recycle</button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                myTasks.length === 0 ? <div className="empty-state"><div className="icon">🔨</div><h3>No tasks yet</h3></div> :
                <div className="card"><div className="card-body" style={{padding:0}}>
                  <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Type</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>{myTasks.map(t => (
                    <tr key={t._id}>
                      <td><strong>{t.product?.name}</strong><div style={{fontSize:12,color:'var(--gray-400)'}}>{t.product?.brand} · {t.product?.category}</div></td>
                      <td><span className={`badge ${t.type === 'refurbish' ? 'badge-refurbish' : 'badge-recycle'}`}>{t.type}</span></td>
                      <td><StatusBadge status={t.status} /></td>
                      <td>{t.status !== 'completed' && <button className="btn btn-primary btn-sm" onClick={() => { setSelectedTask(t); setRefurbForm({ repairedDetails: t.repairedDetails||'', refurbishedPrice: t.refurbishedPrice||'', notes: t.notes||'' }); }}>Open</button>}</td>
                    </tr>
                  ))}</tbody></table></div>
                </div></div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
