import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/common/Sidebar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';

const UPLOAD_URL = process.env.REACT_APP_UPLOAD_URL || 'http://localhost:5000';

export default function SellerDashboard() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [negotiations, setNegotiations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [globalFee, setGlobalFee] = useState(0);
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [savingUpi, setSavingUpi] = useState(false);

  const [form, setForm] = useState({
    name: '', category: 'smartphone', brand: '', model: '',
    manufacturingYear: new Date().getFullYear() - 2,
    usageDuration: 12, condition: 'good', expectedPrice: '', description: ''
  });
  const [images, setImages] = useState([]);

  const fetchProducts = async () => {
    try {
      const { data } = await axios.get('/products/my');
      setProducts(data.products);
    } catch (err) { toast.error('Failed to fetch products'); }
  };

  const fetchNegotiations = async () => {
    try {
      const { data } = await axios.get('/negotiations/my');
      setNegotiations(data.negotiations);
    } catch {}
  };

  const fetchGlobalFee = async () => {
    try {
      const { data } = await axios.get('/admin/settings');
      setGlobalFee(data.inspectionFee || 0);
    } catch {}
  };

  useEffect(() => { fetchProducts(); fetchNegotiations(); fetchGlobalFee(); }, []);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      images.forEach(img => fd.append('sampleImages', img));
      const { data } = await axios.post('/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(data.message);
      setProducts(p => [data.product, ...p]);
      setForm({ name:'', category:'smartphone', brand:'', model:'', manufacturingYear: new Date().getFullYear()-2, usageDuration:12, condition:'good', expectedPrice:'', description:'' });
      setImages([]);
      setTab('products');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add product');
    } finally { setLoading(false); }
  };

  const requestVerification = async (productId) => {
    if (!user?.upiId) {
      toast.error('Please add your UPI ID before requesting inspection. You need it to pay the inspection fee.');
      setTab('dashboard');
      return;
    }
    try {
      const { data } = await axios.put(`/products/${productId}/request-verification`);
      toast.success(data.message);
      if (globalFee > 0) toast.info(`Inspection fee: ₹${globalFee} — pay via UPI to technician once inspection is done.`);
      fetchProducts();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const markSold = async (productId) => {
    if (!window.confirm('Mark this deal as completed?')) return;
    try {
      await axios.put(`/products/${productId}/mark-sold`);
      toast.success('Deal marked as completed!');
      fetchProducts();
    } catch (err) { toast.error('Failed'); }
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

  // Products needing inspection fee payment (submitted but fee pending)
  const feePending = products.filter(p =>
    p.inspectionFee > 0 && p.inspectionFeeStatus !== 'paid' &&
    ['verified', 'refurbish', 'recycle'].includes(p.status)
  );

  const stats = {
    total: products.length,
    pending: products.filter(p => p.status === 'pending_verification').length,
    verified: products.filter(p => p.status === 'verified').length,
    sold: products.filter(p => p.status === 'sold').length,
  };

  return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className="main-content">

        {/* ── DASHBOARD TAB ── */}
        {tab === 'dashboard' && (
          <>
            <div className="page-header">
              <div><h1>👋 Welcome, {user?.name}</h1><p>Seller Dashboard Overview</p></div>
            </div>
            <div className="page-body">
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon blue">📦</div><div><div className="stat-number">{stats.total}</div><div className="stat-label">Total Products</div></div></div>
                <div className="stat-card"><div className="stat-icon yellow">⏳</div><div><div className="stat-number">{stats.pending}</div><div className="stat-label">Pending Verification</div></div></div>
                <div className="stat-card"><div className="stat-icon green">✅</div><div><div className="stat-number">{stats.verified}</div><div className="stat-label">Verified & Listed</div></div></div>
                <div className="stat-card"><div className="stat-icon blue">💰</div><div><div className="stat-number">{stats.sold}</div><div className="stat-label">Deals Completed</div></div></div>
              </div>

              {/* UPI Setup */}
              <div className="card" style={{ maxWidth: 520, marginBottom: 20 }}>
                <div className="card-header"><h3>💳 Your UPI ID for Payments</h3></div>
                <div className="card-body">
                  <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 10 }}>
                    Required to pay technician inspection fee (₹{globalFee}) and receive buyer payments securely.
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
                    <div style={{ marginTop: 8, padding: '6px 10px', background: '#f0fdf4', borderRadius: 6, fontSize: 13, color: '#166534' }}>
                      ✅ Active UPI: <strong>{user.upiId}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Inspection Fee Alert */}
              {feePending.length > 0 && (
                <div className="card" style={{ marginBottom: 20, border: '2px solid #f59e0b' }}>
                  <div className="card-header" style={{ background: '#fffbeb' }}>
                    <h3 style={{ color: '#92400e' }}>⚠️ Inspection Fee Payment Pending</h3>
                  </div>
                  <div className="card-body" style={{ padding: 0 }}>
                    <div className="table-wrapper">
                      <table><thead><tr><th>Product</th><th>Decision</th><th>Fee</th><th>Pay To (Technician UPI)</th><th>Status</th></tr></thead>
                      <tbody>{feePending.map(p => (
                        <tr key={p._id}>
                          <td><strong>{p.name}</strong></td>
                          <td><StatusBadge status={p.lifecycleDecision} /></td>
                          <td><strong style={{ color: '#d97706' }}>₹{p.inspectionFee}</strong></td>
                          <td>
                            {p.assignedTechnician?.upiId
                              ? <div>
                                  <strong>{p.assignedTechnician.upiId}</strong>
                                  <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>Technician: {p.assignedTechnician.name}</div>
                                </div>
                              : <span style={{ color: 'var(--gray-400)', fontSize: 13 }}>Technician UPI not set yet</span>
                            }
                          </td>
                          <td>
                            <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 12, background: '#fef3c7', color: '#92400e' }}>
                              🕐 Awaiting Confirmation
                            </span>
                          </td>
                        </tr>
                      ))}</tbody></table>
                    </div>
                    <div style={{ padding: '12px 16px', background: '#fffbeb', borderTop: '1px solid #fde68a', fontSize: 13 }}>
                      📌 <strong>How to pay:</strong> Open any UPI app (GPay, PhonePe, Paytm), send ₹{feePending[0]?.inspectionFee} to the technician's UPI ID above, then the technician will confirm receipt.
                    </div>
                  </div>
                </div>
              )}

              {/* Inspection fee info banner */}
              {globalFee > 0 && (
                <div className="alert alert-info" style={{ marginBottom: 16 }}>
                  ℹ️ Admin-set technician inspection fee: <strong>₹{globalFee}</strong> — paid via UPI directly to the technician after inspection.
                </div>
              )}

              <div className="card">
                <div className="card-header"><h3>Recent Products</h3><button className="btn btn-primary btn-sm" onClick={() => setTab('add-product')}>+ Add New</button></div>
                <div className="card-body">
                  {products.slice(0,5).length === 0
                    ? <div className="empty-state"><div className="icon">📦</div><h3>No products yet</h3><p>Add your first product to get started</p><button className="btn btn-primary" onClick={() => setTab('add-product')}>Add Product</button></div>
                    : <div className="table-wrapper"><table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody>{products.slice(0,5).map(p => (
                        <tr key={p._id}>
                          <td><strong>{p.name}</strong><div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{p.brand} {p.model}</div></td>
                          <td style={{ textTransform: 'capitalize' }}>{p.category}</td>
                          <td>₹{p.expectedPrice?.toLocaleString()}</td>
                          <td><StatusBadge status={p.status} /></td>
                          <td>
                            {p.status === 'pending_verification' && <button className="btn btn-primary btn-sm" onClick={() => requestVerification(p._id)}>Request Verification</button>}
                            {(p.status === 'negotiation' || p.status === 'verified') && <button className="btn btn-success btn-sm" onClick={() => markSold(p._id)}>Mark Sold</button>}
                            <button className="btn btn-secondary btn-sm" style={{ marginLeft: 4 }} onClick={() => navigate(`/product/${p._id}`)}>View</button>
                          </td>
                        </tr>
                      ))}</tbody></table></div>
                  }
                </div>
              </div>
            </div>
          </>
        )}

        {/* ── ADD PRODUCT TAB ── */}
        {tab === 'add-product' && (
          <>
            <div className="page-header"><div><h1>➕ Add New Product</h1><p>List your electronic product for verification and sale</p></div></div>
            <div className="page-body">
              <div className="card" style={{ maxWidth: 700 }}>
                <div className="card-body">
                  <div className="alert alert-info">ℹ️ Products are NOT stored physically. This platform acts as a digital mediator only.</div>
                  {globalFee > 0 && (
                    <div className="alert alert-warning" style={{ marginBottom: 12 }}>
                      💳 Inspection fee: <strong>₹{globalFee}</strong> — you'll pay this to the technician via UPI after inspection.
                      {!user?.upiId && <span style={{ color: 'red' }}> ⚠️ Add your UPI ID on the dashboard first!</span>}
                    </div>
                  )}
                  <form onSubmit={handleAddProduct}>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Product Name <span>*</span></label>
                        <input className="form-control" placeholder="e.g. iPhone 13 Pro" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Category <span>*</span></label>
                        <select className="form-control" value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
                          {['smartphone','laptop','tablet','desktop','tv','camera','audio','gaming','wearable','other'].map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Brand</label>
                        <input className="form-control" placeholder="Apple, Samsung..." value={form.brand} onChange={e => setForm({...form, brand: e.target.value})} />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Model</label>
                        <input className="form-control" placeholder="Model number" value={form.model} onChange={e => setForm({...form, model: e.target.value})} />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Manufacturing Year <span>*</span></label>
                        <input className="form-control" type="number" min="2000" max={new Date().getFullYear()} value={form.manufacturingYear} onChange={e => setForm({...form, manufacturingYear: e.target.value})} required />
                        {new Date().getFullYear() - form.manufacturingYear > 7 && <div className="form-hint" style={{ color: 'var(--danger)' }}>⚠️ Product older than 7 years → will be routed to Recycle</div>}
                      </div>
                      <div className="form-group">
                        <label className="form-label">Usage Duration (months)</label>
                        <input className="form-control" type="number" min="0" value={form.usageDuration} onChange={e => setForm({...form, usageDuration: e.target.value})} />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Condition</label>
                        <select className="form-control" value={form.condition} onChange={e => setForm({...form, condition: e.target.value})}>
                          <option value="excellent">Excellent</option>
                          <option value="good">Good</option>
                          <option value="fair">Fair</option>
                          <option value="poor">Poor</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Expected Price (₹) <span>*</span></label>
                        <input className="form-control" type="number" min="1" placeholder="15000" value={form.expectedPrice} onChange={e => setForm({...form, expectedPrice: e.target.value})} required />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Description</label>
                      <textarea className="form-control" placeholder="Describe the product's condition, accessories included, reason for selling..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} rows={3} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Sample Images (up to 5)</label>
                      <div className="upload-area" onClick={() => document.getElementById('imgInput').click()}>
                        <div className="upload-icon">📷</div>
                        <div className="upload-text">Click to upload product images</div>
                        <div className="upload-hint">JPEG, PNG, WebP — max 5MB each</div>
                      </div>
                      <input id="imgInput" type="file" multiple accept="image/*" style={{ display: 'none' }} onChange={e => setImages([...e.target.files])} />
                      {images.length > 0 && (
                        <div className="image-preview-grid">
                          {Array.from(images).map((img, i) => (
                            <div key={i} className="image-preview"><img src={URL.createObjectURL(img)} alt="" /></div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? '⏳ Adding...' : '📦 Add Product'}</button>
                      <button className="btn btn-secondary" type="button" onClick={() => setTab('products')}>Cancel</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ── PRODUCTS TAB ── */}
        {tab === 'products' && (
          <>
            <div className="page-header"><div><h1>📦 My Products</h1><p>Manage all your listed products</p></div><button className="btn btn-primary" onClick={() => setTab('add-product')}>+ Add Product</button></div>
            <div className="page-body">
              {products.length === 0
                ? <div className="empty-state"><div className="icon">📦</div><h3>No products listed</h3><button className="btn btn-primary" onClick={() => setTab('add-product')}>Add Your First Product</button></div>
                : <div className="card">
                    <div className="card-body" style={{ padding: 0 }}>
                      <div className="table-wrapper">
                        <table><thead><tr><th>Product</th><th>Year / Condition</th><th>Price</th><th>Status</th><th>Inspection Fee</th><th>Technician</th><th>Actions</th></tr></thead>
                        <tbody>{products.map(p => (
                          <tr key={p._id}>
                            <td><strong>{p.name}</strong><div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{p.brand} {p.model} | {p.category}</div></td>
                            <td>{p.manufacturingYear}<div style={{ fontSize: 12, color: 'var(--gray-400)', textTransform: 'capitalize' }}>{p.condition}</div></td>
                            <td>₹{p.expectedPrice?.toLocaleString()}{p.agreedPrice && <div style={{ fontSize: 12, color: 'var(--success)' }}>Agreed: ₹{p.agreedPrice?.toLocaleString()}</div>}</td>
                            <td><StatusBadge status={p.status} />{p.lifecycleDecision && <div style={{ marginTop: 4 }}><StatusBadge status={p.lifecycleDecision} /></div>}</td>
                            <td>
                              {p.inspectionFee > 0
                                ? <div>
                                    <strong>₹{p.inspectionFee}</strong>
                                    <div style={{ fontSize: 11, marginTop: 2 }}>
                                      {p.inspectionFeeStatus === 'paid'
                                        ? <span style={{ color: '#16a34a' }}>✅ Paid</span>
                                        : <span style={{ color: '#d97706' }}>🕐 Pending</span>
                                      }
                                    </div>
                                  </div>
                                : <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>—</span>
                              }
                            </td>
                            <td style={{ fontSize: 13 }}>
                              {p.assignedTechnician
                                ? <><strong>{p.assignedTechnician.name}</strong><div style={{ color: 'var(--gray-400)' }}>⭐ {p.assignedTechnician.trustScore}</div></>
                                : '—'
                              }
                            </td>
                            <td style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {p.status === 'pending_verification' && <button className="btn btn-primary btn-sm" onClick={() => requestVerification(p._id)}>Request Verification</button>}
                              {p.status === 'negotiation' && <button className="btn btn-success btn-sm" onClick={() => markSold(p._id)}>Mark Sold</button>}
                              <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/product/${p._id}`)}>View</button>
                            </td>
                          </tr>
                        ))}</tbody></table>
                      </div>
                    </div>
                  </div>
              }
            </div>
          </>
        )}

        {/* ── NEGOTIATIONS TAB ── */}
        {tab === 'negotiations' && (
          <>
            <div className="page-header"><div><h1>💬 Negotiations</h1><p>Track buyer offers and counter-offers</p></div></div>
            <div className="page-body">
              {negotiations.length === 0
                ? <div className="empty-state"><div className="icon">💬</div><h3>No negotiations yet</h3></div>
                : <div className="card">
                    <div className="card-body" style={{ padding: 0 }}>
                      <div className="table-wrapper">
                        <table><thead><tr><th>Product</th><th>Buyer</th><th>Current Offer</th><th>Status</th><th>Action</th></tr></thead>
                        <tbody>{negotiations.map(n => (
                          <tr key={n._id}>
                            <td><strong>{n.product?.name}</strong></td>
                            <td>{n.buyer?.name}<div style={{ fontSize: 12, color: 'var(--gray-400)' }}>{n.buyer?.email}</div></td>
                            <td><strong style={{ color: 'var(--primary)' }}>₹{n.currentOffer?.toLocaleString()}</strong>{n.finalPrice && <div style={{ fontSize: 12, color: 'var(--success)' }}>Final: ₹{n.finalPrice?.toLocaleString()}</div>}</td>
                            <td><StatusBadge status={n.status} /></td>
                            <td><button className="btn btn-primary btn-sm" onClick={() => navigate(`/negotiation/${n._id}`)}>Open Chat</button></td>
                          </tr>
                        ))}</tbody></table>
                      </div>
                    </div>
                  </div>
              }
            </div>
          </>
        )}

      </main>
    </div>
  );
}
