import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/common/Sidebar';
import StatusBadge from '../components/common/StatusBadge';
import { useAuth } from '../context/AuthContext';

const UPLOAD_URL = process.env.REACT_APP_UPLOAD_URL || 'http://localhost:5000';

export default function BuyerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [negotiations, setNegotiations] = useState([]);
  const [filters, setFilters] = useState({ category: '', minPrice: '', maxPrice: '' });
  const [loading, setLoading] = useState(false);
  const [offerModal, setOfferModal] = useState(null);
  const [offerData, setOfferData] = useState({ offerPrice: '', message: '' });

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.category) params.category = filters.category;
      if (filters.minPrice) params.minPrice = filters.minPrice;
      if (filters.maxPrice) params.maxPrice = filters.maxPrice;
      const { data } = await axios.get('/products', { params });
      setProducts(data.products);
    } catch { toast.error('Failed to fetch products'); }
    finally { setLoading(false); }
  };

  const fetchNegotiations = async () => {
    try {
      const { data } = await axios.get('/negotiations/my');
      setNegotiations(data.negotiations);
    } catch {}
  };

  useEffect(() => { fetchProducts(); fetchNegotiations(); }, []);

  const startNegotiation = async () => {
    if (!offerData.offerPrice) { toast.error('Enter offer price'); return; }
    try {
      const { data } = await axios.post('/negotiations/start', {
        productId: offerModal._id,
        offerPrice: Number(offerData.offerPrice),
        message: offerData.message
      });
      toast.success('Offer sent!');
      setOfferModal(null);
      setOfferData({ offerPrice: '', message: '' });
      fetchNegotiations();
      setTab('negotiations');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const stats = {
    available: products.length,
    negotiations: negotiations.filter(n => n.status === 'active').length,
    accepted: negotiations.filter(n => n.status === 'accepted').length,
  };

  return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} />
      <main className="main-content">
        {tab === 'dashboard' && (
          <>
            <div className="page-header"><div><h1>👋 Welcome, {user?.name}</h1><p>Buyer Dashboard</p></div></div>
            <div className="page-body">
              <div className="stats-grid">
                <div className="stat-card"><div className="stat-icon green">🛒</div><div><div className="stat-number">{stats.available}</div><div className="stat-label">Available Products</div></div></div>
                <div className="stat-card"><div className="stat-icon yellow">💬</div><div><div className="stat-number">{stats.negotiations}</div><div className="stat-label">Active Negotiations</div></div></div>
                <div className="stat-card"><div className="stat-icon blue">✅</div><div><div className="stat-number">{stats.accepted}</div><div className="stat-label">Deals Accepted</div></div></div>
              </div>
              <div className="card">
                <div className="card-header"><h3>🔥 Recently Listed Products</h3><button className="btn btn-primary btn-sm" onClick={() => setTab('browse')}>Browse All</button></div>
                <div className="card-body">
                  <div className="products-grid">
                    {products.slice(0,6).map(p => (
                      <div key={p._id} className="product-card" onClick={() => navigate(`/product/${p._id}`)}>
                        <div className="product-card-img">
                          {p.sampleImages?.[0] ? <img src={UPLOAD_URL + p.sampleImages[0]} alt={p.name} /> : <span className="no-img">📱</span>}
                        </div>
                        <div className="product-card-body">
                          <div className="product-card-title">{p.name}</div>
                          <div className="product-card-meta">{p.brand} · {p.category} · {p.manufacturingYear}</div>
                          <div className="product-card-price">₹{p.expectedPrice?.toLocaleString()}</div>
                          <div className="product-card-tech">🔧 Verified by {p.assignedTechnician?.name || 'Technician'}</div>
                        </div>
                        <div className="product-card-footer">
                          <button className="btn btn-primary btn-sm" onClick={e => { e.stopPropagation(); setOfferModal(p); }}>Make Offer</button>
                          <button className="btn btn-secondary btn-sm" onClick={e => { e.stopPropagation(); navigate(`/product/${p._id}`); }}>Details</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'browse' && (
          <>
            <div className="page-header"><div><h1>🔍 Browse Products</h1><p>View verified products with technician reports</p></div></div>
            <div className="page-body">
              <div className="search-bar">
                <select className="form-control search-input" style={{maxWidth:180}} value={filters.category} onChange={e => setFilters({...filters, category: e.target.value})}>
                  <option value="">All Categories</option>
                  {['smartphone','laptop','tablet','desktop','tv','camera','audio','gaming','wearable','other'].map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>)}
                </select>
                <input className="form-control" style={{maxWidth:130}} type="number" placeholder="Min Price ₹" value={filters.minPrice} onChange={e => setFilters({...filters, minPrice: e.target.value})} />
                <input className="form-control" style={{maxWidth:130}} type="number" placeholder="Max Price ₹" value={filters.maxPrice} onChange={e => setFilters({...filters, maxPrice: e.target.value})} />
                <button className="btn btn-primary" onClick={fetchProducts}>🔍 Search</button>
                <button className="btn btn-secondary" onClick={() => { setFilters({category:'',minPrice:'',maxPrice:''}); fetchProducts(); }}>Clear</button>
              </div>
              {loading ? <div className="loading-screen"><div className="spinner"></div></div> :
                products.length === 0 ? <div className="empty-state"><div className="icon">🔍</div><h3>No products found</h3><p>Try adjusting your filters</p></div> :
                <div className="products-grid">
                  {products.map(p => (
                    <div key={p._id} className="product-card">
                      <div className="product-card-img" onClick={() => navigate(`/product/${p._id}`)}>
                        {p.sampleImages?.[0] ? <img src={UPLOAD_URL + p.sampleImages[0]} alt={p.name} /> : <span className="no-img">📱</span>}
                      </div>
                      <div className="product-card-body" onClick={() => navigate(`/product/${p._id}`)}>
                        <div className="product-card-title">{p.name}</div>
                        <div className="product-card-meta">{p.brand} {p.model} · {p.category} · {p.manufacturingYear}</div>
                        <div className="product-card-price">₹{p.expectedPrice?.toLocaleString()}</div>
                        <div className="product-card-tech">✅ Verified · ⭐ Tech Score: {p.assignedTechnician?.trustScore || 'N/A'}</div>
                      </div>
                      <div className="product-card-footer">
                        <button className="btn btn-primary btn-sm" onClick={() => setOfferModal(p)}>💰 Make Offer</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/product/${p._id}`)}>View</button>
                      </div>
                    </div>
                  ))}
                </div>
              }
            </div>
          </>
        )}

        {tab === 'negotiations' && (
          <>
            <div className="page-header"><div><h1>💬 My Negotiations</h1><p>Track your offers and deal status</p></div></div>
            <div className="page-body">
              {negotiations.length === 0
                ? <div className="empty-state"><div className="icon">💬</div><h3>No negotiations yet</h3><p>Browse products and make an offer to start</p><button className="btn btn-primary" onClick={() => setTab('browse')}>Browse Products</button></div>
                : <div className="card">
                    <div className="table-wrapper">
                      <table><thead><tr><th>Product</th><th>Seller</th><th>My Offer</th><th>Status</th><th>Action</th></tr></thead>
                      <tbody>{negotiations.map(n => (
                        <tr key={n._id}>
                          <td><strong>{n.product?.name}</strong></td>
                          <td>
                            <strong>{n.seller?.name}</strong>
                            <div style={{fontSize:11,color:'var(--gray-400)'}}>🔒 Contact hidden until deal</div>
                          </td>
                          <td>
                            <strong style={{color:'var(--primary)'}}>₹{n.currentOffer?.toLocaleString()}</strong>
                            {n.finalPrice && <div style={{fontSize:12,color:'var(--success)'}}>✅ Final: ₹{n.finalPrice?.toLocaleString()}</div>}
                          </td>
                          <td><StatusBadge status={n.status} /></td>
                          <td style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                            <button className="btn btn-primary btn-sm" onClick={() => navigate(`/negotiation/${n._id}`)}>Open Chat</button>
                            {n.status === 'accepted' && (
                              <button className="btn btn-success btn-sm" onClick={() => navigate(`/product/${n.product?._id}`)}>
                                🤝 Confirm Deal
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}</tbody></table>
                    </div>
                    <div style={{padding:'10px 16px',fontSize:12,color:'var(--gray-500)',borderTop:'1px solid var(--gray-100)'}}>
                      🔒 Seller contact details (phone, address, UPI) are only revealed after you click "Confirm Deal" on the product page.
                    </div>
                  </div>
              }
            </div>
          </>
        )}
      </main>

      {/* Offer Modal */}
      {offerModal && (
        <div className="modal-overlay" onClick={() => setOfferModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>💰 Make an Offer — {offerModal.name}</h3>
              <button className="modal-close" onClick={() => setOfferModal(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-info">Seller's asking price: <strong>₹{offerModal.expectedPrice?.toLocaleString()}</strong></div>
              <div className="form-group">
                <label className="form-label">Your Offer Price (₹) <span>*</span></label>
                <input className="form-control" type="number" placeholder={offerModal.expectedPrice}
                  value={offerData.offerPrice} onChange={e => setOfferData({...offerData, offerPrice: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Message (optional)</label>
                <textarea className="form-control" placeholder="Explain your offer..."
                  value={offerData.message} onChange={e => setOfferData({...offerData, message: e.target.value})} rows={3} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setOfferModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={startNegotiation}>Send Offer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
