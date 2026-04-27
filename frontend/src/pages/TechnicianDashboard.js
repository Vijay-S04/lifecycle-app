import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Sidebar from '../components/common/Sidebar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';

const UPLOAD_URL = process.env.REACT_APP_UPLOAD_URL || 'http://localhost:5000';

const LIFECYCLE_ICONS = { resale: '🔄', refurbish: '🔨', recycle: '♻️' };
const LIFECYCLE_COLORS = { resale: '#22c55e', refurbish: '#f59e0b', recycle: '#64748b' };
const LIFECYCLE_DESC = {
  resale: 'Product is in good condition and can be resold directly.',
  refurbish: 'Product needs repair/refurbishment before resale.',
  recycle: 'Product is beyond repair and should be recycled.',
};

export default function TechnicianDashboard() {
  const { user, setUser } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [assignments, setAssignments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [report, setReport] = useState({
    condition: 'good', estimatedPrice: '', notes: '', defects: '', lifecycleDecision: ''
  });
  const [images, setImages] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [savingUpi, setSavingUpi] = useState(false);
  const [existingReport, setExistingReport] = useState(null);

  const fetchAssignments = async () => {
    try {
      const { data } = await axios.get('/technician/assignments');
      setAssignments(data.products);
    } catch {}
  };

  const fetchReviews = async () => {
    try {
      const { data } = await axios.get(`/reviews/technician/${user._id}`);
      setReviews(data.reviews);
    } catch {}
  };

  const fetchExistingReport = async (productId) => {
    try {
      const { data } = await axios.get(`/technician/report/${productId}`);
      if (data.report) {
        setExistingReport(data.report);
        setReport({
          condition: data.report.condition || 'good',
          estimatedPrice: data.report.estimatedPrice || '',
          notes: data.report.notes || '',
          defects: (data.report.defects || []).join(', '),
          lifecycleDecision: data.report.lifecycleDecision || '',
        });
      }
    } catch {}
  };

  useEffect(() => { fetchAssignments(); fetchReviews(); }, []);

  const openProduct = (p) => {
    setSelectedProduct(p);
    setReport({ condition: 'good', estimatedPrice: '', notes: '', defects: '', lifecycleDecision: '' });
    setImages([]); setVideos([]); setExistingReport(null);
    fetchExistingReport(p._id);
    setTab('assignments');
  };

  // Auto-suggest lifecycle based on condition & age
  const autoLifecycle = (condition, year) => {
    const age = new Date().getFullYear() - Number(year);
    if (age > 7 || condition === 'poor') return 'recycle';
    if (condition === 'fair' || age > 5) return 'refurbish';
    return 'resale';
  };

  const handleConditionChange = (val) => {
    const suggested = autoLifecycle(val, selectedProduct?.manufacturingYear);
    setReport(r => ({ ...r, condition: val, lifecycleDecision: r.lifecycleDecision || suggested }));
  };

  const saveReport = async (productId) => {
    if (!report.estimatedPrice) { toast.error('Enter estimated price'); return; }
    if (!report.lifecycleDecision) { toast.error('Select lifecycle decision'); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('condition', report.condition);
      fd.append('estimatedPrice', report.estimatedPrice);
      fd.append('notes', report.notes);
      fd.append('defects', JSON.stringify(report.defects.split(',').map(d => d.trim()).filter(Boolean)));
      fd.append('lifecycleDecision', report.lifecycleDecision);
      images.forEach(img => fd.append('realImages', img));
      videos.forEach(vid => fd.append('realVideos', vid));
      await axios.post(`/technician/report/${productId}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Report saved!');
      fetchExistingReport(productId);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to save'); }
    finally { setLoading(false); }
  };

  const submitReport = async (productId) => {
    if (!report.lifecycleDecision) { toast.error('Select lifecycle decision'); return; }
    if (!window.confirm(`Submit report with decision: ${report.lifecycleDecision.toUpperCase()}? This cannot be undone.`)) return;
    setLoading(true);
    try {
      const { data } = await axios.put(`/technician/report/${productId}/submit`);
      toast.success(data.message);
      if (data.inspectionFee > 0) {
        toast.info(`Inspection fee ₹${data.inspectionFee} will be paid by seller via UPI.`);
      }
      fetchAssignments();
      setSelectedProduct(null);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setLoading(false); }
  };

  const confirmPaymentReceived = async (productId) => {
    if (!window.confirm('Confirm you received the inspection fee payment via UPI?')) return;
    try {
      await axios.put(`/technician/report/${productId}/confirm-payment`);
      toast.success('Payment confirmed!');
      fetchAssignments();
    } catch (err) { toast.error('Failed to confirm'); }
  };

  const saveUpi = async () => {
    setSavingUpi(true);
    try {
      await axios.put('/auth/update-profile', { upiId });
      toast.success('UPI ID saved!');
      if (setUser) setUser(u => ({ ...u, upiId }));
    } catch { toast.error('Failed to save UPI'); }
    finally { setSavingUpi(false); }
  };

  const active = assignments.filter(a => a.status === 'verification_in_progress');
  const completed = assignments.filter(a => a.status !== 'verification_in_progress');
  // Products awaiting payment confirmation
  const awaitingPayment = completed.filter(a =>
    a.inspectionFee > 0 && a.inspectionFeeStatus !== 'paid' && a.assignedTechnician?._id === user._id
  );

  if (!user?.isApproved) {
    return (
      <div className="app-layout">
        <Sidebar activeTab={tab} onTabChange={setTab} />
        <main className="main-content">
          <div className="page-body" style={{ paddingTop: 60 }}>
            <div className="empty-state">
              <div className="icon">⏳</div>
              <h3>Account Pending Approval</h3>
              <p>Your technician account is awaiting admin approval.</p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className="main-content">

        {/* ── DASHBOARD TAB ── */}
        {tab === 'dashboard' && (
          <>
            <div className="page-header">
              <div><h1>🔧 Technician Dashboard</h1><p>Welcome, {user?.name} · ⭐ Trust Score: {user?.trustScore}/5</p></div>
            </div>
            <div className="page-body">
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon yellow">📋</div><div><div className="stat-number">{active.length}</div><div className="stat-label">Active Assignments</div></div></div>
                <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-number">{completed.length}</div><div className="stat-label">Completed</div></div></div>
                <div className="stat-card"><div className="stat-icon blue">⭐</div><div><div className="stat-number">{user?.trustScore || 5}/5</div><div className="stat-label">Trust Score</div></div></div>
                <div className="stat-card"><div className="stat-icon purple">💬</div><div><div className="stat-number">{user?.totalRatings || 0}</div><div className="stat-label">Total Reviews</div></div></div>
              </div>

              {/* UPI Setup Card */}
              <div className="card" style={{ maxWidth: 500, marginBottom: 20 }}>
                <div className="card-header"><h3>💳 UPI Payment Setup</h3></div>
                <div className="card-body">
                  <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 10 }}>
                    Add your UPI ID so sellers can pay your inspection fee securely.
                  </p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="form-control"
                      placeholder="yourname@upi or phone@bank"
                      value={upiId}
                      onChange={e => setUpiId(e.target.value)}
                      style={{ flex: 1 }}
                    />
                    <button className="btn btn-primary" onClick={saveUpi} disabled={savingUpi}>
                      {savingUpi ? '⏳' : '💾 Save'}
                    </button>
                  </div>
                  {user?.upiId && (
                    <div style={{ marginTop: 8, padding: '6px 10px', background: 'var(--success-light, #f0fdf4)', borderRadius: 6, fontSize: 13, color: '#166534' }}>
                      ✅ Active UPI: <strong>{user.upiId}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Awaiting Payment */}
              {awaitingPayment.length > 0 && (
                <div className="card" style={{ marginBottom: 20 }}>
                  <div className="card-header"><h3>💰 Pending Inspection Fee Payments</h3></div>
                  <div className="card-body" style={{ padding: 0 }}>
                    <div className="table-wrapper">
                      <table><thead><tr><th>Product</th><th>Seller</th><th>Fee</th><th>Your UPI</th><th>Action</th></tr></thead>
                      <tbody>{awaitingPayment.map(p => (
                        <tr key={p._id}>
                          <td><strong>{p.name}</strong></td>
                          <td>{p.seller?.name}</td>
                          <td><strong style={{ color: 'var(--primary)' }}>₹{p.inspectionFee}</strong></td>
                          <td style={{ fontSize: 12 }}>{user?.upiId || <span style={{ color: 'red' }}>⚠️ No UPI set</span>}</td>
                          <td>
                            <button className="btn btn-success btn-sm" onClick={() => confirmPaymentReceived(p._id)}>
                              ✅ Confirm Received
                            </button>
                          </td>
                        </tr>
                      ))}</tbody></table>
                    </div>
                  </div>
                </div>
              )}

              <div className="card">
                <div className="card-header"><h3>Active Assignments</h3><button className="btn btn-primary btn-sm" onClick={() => setTab('assignments')}>View All</button></div>
                <div className="card-body" style={{ padding: 0 }}>
                  {active.length === 0
                    ? <div className="empty-state" style={{ padding: 40 }}><div className="icon">🎉</div><h3>All caught up!</h3><p>No pending assignments</p></div>
                    : <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Seller</th><th>Category</th><th>Action</th></tr></thead>
                      <tbody>{active.map(p => (
                        <tr key={p._id}>
                          <td><strong>{p.name}</strong><div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{p.brand} {p.model} ({p.manufacturingYear})</div></td>
                          <td>{p.seller?.name}</td>
                          <td style={{ textTransform: 'capitalize' }}>{p.category}</td>
                          <td><button className="btn btn-primary btn-sm" onClick={() => openProduct(p)}>Inspect</button></td>
                        </tr>
                      ))}</tbody></table></div>
                  }
                </div>
              </div>
            </div>
          </>
        )}

        {/* ── ASSIGNMENTS TAB ── */}
        {tab === 'assignments' && (
          <>
            <div className="page-header">
              <div><h1>📋 Assignments</h1><p>Inspect and submit verification reports</p></div>
            </div>
            <div className="page-body">
              {!selectedProduct ? (
                <div>
                  {active.length === 0
                    ? <div className="empty-state"><div className="icon">✅</div><h3>No active assignments</h3></div>
                    : <div className="card"><div className="card-body" style={{ padding: 0 }}>
                        <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Seller</th><th>Year</th><th>Self-Condition</th><th>Action</th></tr></thead>
                        <tbody>{active.map(p => (
                          <tr key={p._id}>
                            <td><strong>{p.name}</strong><br /><small style={{ color: 'var(--gray-400)' }}>{p.brand} {p.model}</small></td>
                            <td>{p.seller?.name}</td>
                            <td>{p.manufacturingYear}</td>
                            <td style={{ textTransform: 'capitalize' }}>{p.condition}</td>
                            <td><button className="btn btn-primary btn-sm" onClick={() => openProduct(p)}>Open Report</button></td>
                          </tr>
                        ))}</tbody></table></div>
                      </div></div>
                  }
                </div>
              ) : (
                <div className="card" style={{ maxWidth: 760 }}>
                  <div className="card-header">
                    <div>
                      <h3>📋 Inspection Report — {selectedProduct.name}</h3>
                      <small style={{ color: 'var(--gray-500)' }}>
                        Seller: {selectedProduct.seller?.name} | Year: {selectedProduct.manufacturingYear} | Self-rated: {selectedProduct.condition}
                      </small>
                    </div>
                    <button className="btn btn-secondary btn-sm" onClick={() => setSelectedProduct(null)}>← Back</button>
                  </div>
                  <div className="card-body">
                    {existingReport?.isSubmitted && (
                      <div className="alert alert-info">✅ Report already submitted. Lifecycle Decision: <strong>{existingReport.lifecycleDecision}</strong></div>
                    )}

                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Actual Condition <span>*</span></label>
                        <select className="form-control" value={report.condition} onChange={e => handleConditionChange(e.target.value)}>
                          <option value="excellent">Excellent</option>
                          <option value="good">Good</option>
                          <option value="fair">Fair (may need refurbish)</option>
                          <option value="poor">Poor (recycle recommended)</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Estimated Market Price (₹) <span>*</span></label>
                        <input className="form-control" type="number" placeholder="12000"
                          value={report.estimatedPrice} onChange={e => setReport({ ...report, estimatedPrice: e.target.value })} />
                      </div>
                    </div>

                    {/* ── LIFECYCLE DECISION SELECTOR ── */}
                    <div className="form-group">
                      <label className="form-label" style={{ marginBottom: 10 }}>
                        🔀 Lifecycle Decision <span style={{ color: 'red' }}>*</span>
                        <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--gray-500)', marginLeft: 8 }}>
                          (Auto-suggested based on condition & age — you can override)
                        </span>
                      </label>
                      <div style={{ display: 'flex', gap: 12 }}>
                        {['resale', 'refurbish', 'recycle'].map(option => (
                          <div
                            key={option}
                            onClick={() => setReport({ ...report, lifecycleDecision: option })}
                            style={{
                              flex: 1, padding: '14px 10px', borderRadius: 10, cursor: 'pointer', textAlign: 'center',
                              border: `2px solid ${report.lifecycleDecision === option ? LIFECYCLE_COLORS[option] : 'var(--gray-200)'}`,
                              background: report.lifecycleDecision === option ? `${LIFECYCLE_COLORS[option]}18` : 'var(--card-bg)',
                              transition: 'all 0.15s',
                            }}
                          >
                            <div style={{ fontSize: 26 }}>{LIFECYCLE_ICONS[option]}</div>
                            <div style={{ fontWeight: 700, fontSize: 14, textTransform: 'capitalize', color: LIFECYCLE_COLORS[option], marginTop: 4 }}>{option}</div>
                            <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 4 }}>{LIFECYCLE_DESC[option]}</div>
                            {autoLifecycle(report.condition, selectedProduct?.manufacturingYear) === option && (
                              <div style={{ marginTop: 6, fontSize: 10, background: LIFECYCLE_COLORS[option], color: '#fff', borderRadius: 4, padding: '2px 6px', display: 'inline-block' }}>
                                Auto-suggested
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Defects Found (comma separated)</label>
                      <input className="form-control" placeholder="Scratched screen, Battery degraded 20%..."
                        value={report.defects} onChange={e => setReport({ ...report, defects: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Detailed Notes</label>
                      <textarea className="form-control" rows={3} placeholder="Describe findings in detail..."
                        value={report.notes} onChange={e => setReport({ ...report, notes: e.target.value })} />
                    </div>

                    {/* Images */}
                    <div className="form-group">
                      <label className="form-label">📷 Inspection Images</label>
                      <div className="upload-area" onClick={() => document.getElementById('techImgs').click()}>
                        <div className="upload-icon">📷</div>
                        <div className="upload-text">Upload real product photos taken during inspection</div>
                        <div className="upload-hint">JPEG, PNG — max 5MB each</div>
                      </div>
                      <input id="techImgs" type="file" multiple accept="image/*" style={{ display: 'none' }}
                        onChange={e => setImages([...e.target.files])} />
                      {images.length > 0 && (
                        <div className="image-preview-grid">
                          {Array.from(images).map((img, i) => (
                            <div key={i} className="image-preview"><img src={URL.createObjectURL(img)} alt="" /></div>
                          ))}
                        </div>
                      )}
                      {existingReport?.realImages?.length > 0 && images.length === 0 && (
                        <div style={{ marginTop: 8, fontSize: 13, color: 'var(--gray-500)' }}>
                          {existingReport.realImages.length} image(s) already uploaded
                        </div>
                      )}
                    </div>

                    {/* Videos */}
                    <div className="form-group">
                      <label className="form-label">🎬 Inspection Videos <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--gray-500)' }}>(Optional — max 3, 100MB each)</span></label>
                      <div className="upload-area" onClick={() => document.getElementById('techVids').click()}
                        style={{ borderColor: 'var(--primary)', background: 'var(--primary-light, #eff6ff)' }}>
                        <div className="upload-icon">🎬</div>
                        <div className="upload-text">Upload inspection walkthrough videos</div>
                        <div className="upload-hint">MP4, MOV, AVI — max 100MB each, up to 3 videos</div>
                      </div>
                      <input id="techVids" type="file" multiple accept="video/*" style={{ display: 'none' }}
                        onChange={e => setVideos([...e.target.files].slice(0, 3))} />
                      {videos.length > 0 && (
                        <div style={{ marginTop: 8 }}>
                          {Array.from(videos).map((v, i) => (
                            <div key={i} style={{
                              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
                              background: 'var(--gray-100)', borderRadius: 6, marginBottom: 4, fontSize: 13
                            }}>
                              🎬 <span>{v.name}</span>
                              <span style={{ marginLeft: 'auto', color: 'var(--gray-400)' }}>{(v.size / 1024 / 1024).toFixed(1)} MB</span>
                              <button style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'red' }}
                                onClick={() => setVideos(vids => vids.filter((_, idx) => idx !== i))}>✕</button>
                            </div>
                          ))}
                        </div>
                      )}
                      {existingReport?.realVideos?.length > 0 && videos.length === 0 && (
                        <div style={{ marginTop: 8, fontSize: 13, color: 'var(--gray-500)' }}>
                          {existingReport.realVideos.length} video(s) already uploaded
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                      <button className="btn btn-secondary" onClick={() => saveReport(selectedProduct._id)} disabled={loading}>
                        💾 Save Draft
                      </button>
                      <button
                        className="btn btn-success"
                        onClick={() => submitReport(selectedProduct._id)}
                        disabled={loading || !report.estimatedPrice || !report.lifecycleDecision || existingReport?.isSubmitted}
                      >
                        {loading ? '⏳...' : '✅ Submit & Finalize'}
                      </button>
                    </div>
                    {existingReport?.isSubmitted && (
                      <p style={{ marginTop: 8, fontSize: 13, color: 'var(--gray-400)' }}>
                        ✅ Already submitted on {new Date(existingReport.submittedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ── REVIEWS TAB ── */}
        {tab === 'reviews' && (
          <>
            <div className="page-header"><div><h1>⭐ My Reviews</h1><p>Ratings from buyers and sellers</p></div></div>
            <div className="page-body">
              {reviews.length === 0
                ? <div className="empty-state"><div className="icon">⭐</div><h3>No reviews yet</h3></div>
                : <div className="card"><div className="card-body" style={{ padding: 0 }}>
                    <div className="table-wrapper"><table><thead><tr><th>Reviewer</th><th>Product</th><th>Rating</th><th>Comment</th><th>Date</th></tr></thead>
                    <tbody>{reviews.map(r => (
                      <tr key={r._id}>
                        <td>{r.reviewer?.name}<div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'capitalize' }}>{r.reviewerRole}</div></td>
                        <td>{r.product?.name}</td>
                        <td>{'⭐'.repeat(r.rating)}</td>
                        <td>{r.comment || '—'}</td>
                        <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}</tbody></table></div>
                  </div></div>
              }
            </div>
          </>
        )}

      </main>
    </div>
  );
}
