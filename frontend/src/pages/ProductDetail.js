import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';

const UPLOAD_URL = process.env.REACT_APP_UPLOAD_URL || 'http://localhost:5000';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [offerModal, setOfferModal] = useState(false);
  const [confirmDealModal, setConfirmDealModal] = useState(false);
  const [offerData, setOfferData] = useState({ offerPrice: '', message: '' });
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '' });
  const [imgIdx, setImgIdx] = useState(0);

  const fetchProduct = () => {
    setLoading(true);
    axios.get(`/products/${id}`)
      .then(({ data }) => { setProduct(data.product); setReport(data.technicianReport); })
      .catch(() => toast.error('Product not found'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchProduct(); }, [id]);

  const submitOffer = async () => {
    try {
      await axios.post('/negotiations/start', {
        productId: id,
        offerPrice: Number(offerData.offerPrice),
        message: offerData.message
      });
      toast.success('Offer sent! Negotiate with seller to close the deal.');
      setOfferModal(false);
      navigate('/buyer');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const confirmDeal = async () => {
    try {
      const { data } = await axios.put(`/products/${id}/confirm-deal`, {
        agreedPrice: product.agreedPrice || product.expectedPrice
      });
      toast.success('🎉 Deal confirmed! Seller contact details are now visible below.');
      setProduct(data.product);
      setConfirmDealModal(false);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const submitReview = async () => {
    try {
      await axios.post('/reviews', {
        productId: id,
        technicianId: report?.technician?._id,
        ...reviewData
      });
      toast.success('Review submitted!');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;
  if (!product) return <div style={{ padding: 40, textAlign: 'center' }}>Product not found</div>;

  const images = [...(product.sampleImages || []), ...(report?.realImages || [])];
  const isBuyer = user?.role === 'buyer';
  const isMyDeal = isBuyer && product.buyer?._id === user?._id;
  const dealAccepted = product.dealAccepted && isMyDeal;
  // Check if we can confirm deal (negotiation accepted or verified)
  const canConfirmDeal = isBuyer && (product.status === 'verified' || product.status === 'negotiation') && !dealAccepted;

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: 24 }}>
      <button className="btn btn-secondary" onClick={() => navigate(-1)} style={{ marginBottom: 20 }}>← Back</button>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
        {/* Left: Images + Videos */}
        <div>
          <div style={{
            height: 320, background: 'var(--gray-100)', borderRadius: 'var(--radius-lg)',
            overflow: 'hidden', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            {images.length > 0
              ? <img src={UPLOAD_URL + images[imgIdx]} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: 64 }}>📱</span>
            }
          </div>
          {images.length > 1 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              {images.map((img, i) => (
                <div key={i} onClick={() => setImgIdx(i)} style={{
                  width: 64, height: 64, borderRadius: 8, overflow: 'hidden', cursor: 'pointer',
                  border: i === imgIdx ? '3px solid var(--primary)' : '2px solid var(--gray-200)'
                }}>
                  <img src={UPLOAD_URL + img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              ))}
            </div>
          )}
          {/* Inspection Videos */}
          {report?.realVideos?.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <strong style={{ fontSize: 13 }}>🎬 Inspection Videos</strong>
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {report.realVideos.map((vid, i) => (
                  <video key={i} controls style={{ width: '100%', borderRadius: 8, background: '#000' }}
                    src={UPLOAD_URL + vid} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Details */}
        <div>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
            <h1 style={{ fontSize: 24, fontWeight: 800 }}>{product.name}</h1>
            <StatusBadge status={product.status} />
          </div>
          <div style={{ color: 'var(--gray-500)', fontSize: 14, marginBottom: 16 }}>
            {product.brand} {product.model} · {product.category} · {product.manufacturingYear}
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--primary)', marginBottom: 16 }}>
            ₹{product.expectedPrice?.toLocaleString()}
            {product.agreedPrice && (
              <div style={{ fontSize: 16, color: 'var(--success)', fontWeight: 600 }}>
                Agreed: ₹{product.agreedPrice?.toLocaleString()}
              </div>
            )}
          </div>

          <div style={{ background: 'var(--gray-50)', borderRadius: 'var(--radius)', padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 14 }}>
              <div><span style={{ color: 'var(--gray-500)' }}>Condition:</span> <strong style={{ textTransform: 'capitalize' }}>{product.condition}</strong></div>
              <div><span style={{ color: 'var(--gray-500)' }}>Usage:</span> <strong>{product.usageDuration} months</strong></div>
              <div><span style={{ color: 'var(--gray-500)' }}>Mfg Year:</span> <strong>{product.manufacturingYear}</strong></div>
              {product.lifecycleDecision && (
                <div><span style={{ color: 'var(--gray-500)' }}>Decision:</span> <StatusBadge status={product.lifecycleDecision} /></div>
              )}
            </div>
          </div>

          {product.description && (
            <p style={{ fontSize: 14, color: 'var(--gray-600)', marginBottom: 16 }}>{product.description}</p>
          )}

          {/* ── SELLER DETAILS — HIDDEN UNTIL DEAL CONFIRMED ── */}
          {isBuyer && !dealAccepted && (
            <div style={{
              background: '#fafafa', borderRadius: 'var(--radius)', padding: 14, marginBottom: 16,
              border: '2px dashed var(--gray-300)', textAlign: 'center'
            }}>
              <div style={{ fontSize: 22, marginBottom: 6 }}>🔒</div>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Seller details are hidden</div>
              <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                Contact, address, and UPI details of the seller are revealed only after you confirm the deal.
              </div>
            </div>
          )}

          {/* Deal confirmed — show full seller info */}
          {dealAccepted && product.seller && (
            <div style={{
              background: '#f0fdf4', border: '2px solid #86efac',
              borderRadius: 'var(--radius)', padding: 14, marginBottom: 16
            }}>
              <div style={{ fontWeight: 700, marginBottom: 8, color: '#166534' }}>✅ Deal Confirmed — Seller Details</div>
              <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div>👤 <strong>{product.seller.name}</strong></div>
                {product.seller.phone && <div>📞 <strong>{product.seller.phone}</strong></div>}
                {product.seller.email && <div>📧 {product.seller.email}</div>}
                {product.seller.address && <div>📍 {product.seller.address}</div>}
                {product.seller.upiId && (
                  <div style={{
                    marginTop: 6, padding: '8px 12px', background: '#fff',
                    borderRadius: 8, border: '1px solid #86efac'
                  }}>
                    <div style={{ fontSize: 12, color: '#16a34a', fontWeight: 600, marginBottom: 2 }}>💳 Pay Seller via UPI</div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{product.seller.upiId}</div>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)', marginTop: 2 }}>
                      Open GPay / PhonePe / Paytm and send ₹{(product.agreedPrice || product.expectedPrice)?.toLocaleString()} to this UPI ID
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Non-buyer: show seller info normally */}
          {!isBuyer && product.seller && (
            <div style={{ background: 'var(--gray-50)', borderRadius: 'var(--radius)', padding: 12, marginBottom: 16, fontSize: 13 }}>
              <strong>Seller:</strong> {product.seller.name} · {product.seller.phone || product.seller.email}
            </div>
          )}

          {/* Action buttons */}
          {isBuyer && product.status === 'verified' && !isMyDeal && (
            <button className="btn btn-primary btn-lg btn-block" onClick={() => setOfferModal(true)}>
              💰 Make an Offer
            </button>
          )}
          {canConfirmDeal && (
            <button className="btn btn-success btn-lg btn-block" style={{ marginTop: 8 }}
              onClick={() => setConfirmDealModal(true)}>
              🤝 Confirm Deal & See Seller Details
            </button>
          )}
          {dealAccepted && (
            <div className="alert alert-info" style={{ marginTop: 8 }}>
              🎉 Deal in progress! Pay the seller via their UPI ID shown above.
            </div>
          )}
        </div>
      </div>

      {/* Technician Report */}
      {report && (
        <div className="card" style={{ marginTop: 28 }}>
          <div className="card-header">
            <h3>🔧 Technician Verification Report</h3>
            <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>
              By {report.technician?.name} · ⭐ {report.technician?.trustScore}/5
            </div>
          </div>
          <div className="card-body">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 16 }}>
              <div style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 'var(--radius)', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Actual Condition</div>
                <div style={{ fontWeight: 700, textTransform: 'capitalize' }}>{report.condition}</div>
              </div>
              <div style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 'var(--radius)', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Est. Market Price</div>
                <div style={{ fontWeight: 700 }}>₹{report.estimatedPrice?.toLocaleString()}</div>
              </div>
              <div style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 'var(--radius)', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Lifecycle Decision</div>
                <StatusBadge status={report.lifecycleDecision || report.recommendation} />
              </div>
            </div>
            {report.defects?.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <strong>Defects Found:</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {report.defects.map((d, i) => <span key={i} className="badge badge-pending">{d}</span>)}
                </div>
              </div>
            )}
            {report.notes && <p style={{ fontSize: 14, color: 'var(--gray-600)' }}>{report.notes}</p>}
            {report.realImages?.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <strong>Inspection Images:</strong>
                <div className="image-preview-grid" style={{ marginTop: 8 }}>
                  {report.realImages.map((img, i) => (
                    <div key={i} className="image-preview"><img src={UPLOAD_URL + img} alt="" /></div>
                  ))}
                </div>
              </div>
            )}
            {report.realVideos?.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <strong>Inspection Videos:</strong>
                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {report.realVideos.map((vid, i) => (
                    <video key={i} controls style={{ width: '100%', maxWidth: 480, borderRadius: 8, background: '#000' }}
                      src={UPLOAD_URL + vid} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Review Section */}
      {report && (user?.role === 'buyer' || user?.role === 'seller') && product.status === 'sold' && (
        <div className="card" style={{ marginTop: 20 }}>
          <div className="card-header"><h3>⭐ Rate the Technician</h3></div>
          <div className="card-body">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <span key={n} onClick={() => setReviewData({ ...reviewData, rating: n })}
                  style={{ fontSize: 28, cursor: 'pointer', opacity: reviewData.rating >= n ? 1 : 0.3 }}>⭐</span>
              ))}
            </div>
            <textarea className="form-control" placeholder="Share your experience..." rows={2}
              value={reviewData.comment} onChange={e => setReviewData({ ...reviewData, comment: e.target.value })}
              style={{ marginBottom: 10 }} />
            <button className="btn btn-primary" onClick={submitReview}>Submit Review</button>
          </div>
        </div>
      )}

      {/* Offer Modal */}
      {offerModal && (
        <div className="modal-overlay" onClick={() => setOfferModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>💰 Make an Offer</h3>
              <button className="modal-close" onClick={() => setOfferModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-info">
                Seller's price: <strong>₹{product.expectedPrice?.toLocaleString()}</strong>
                {report && <> | Tech estimate: <strong>₹{report.estimatedPrice?.toLocaleString()}</strong></>}
              </div>
              <div className="alert alert-warning" style={{ fontSize: 12 }}>
                🔒 Seller's contact, address & UPI details are hidden until you confirm a deal.
              </div>
              <div className="form-group">
                <label className="form-label">Your Offer (₹)</label>
                <input className="form-control" type="number" value={offerData.offerPrice}
                  onChange={e => setOfferData({ ...offerData, offerPrice: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Message (optional)</label>
                <textarea className="form-control" rows={2} value={offerData.message}
                  onChange={e => setOfferData({ ...offerData, message: e.target.value })} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setOfferModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={submitOffer}>Send Offer</button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Deal Modal */}
      {confirmDealModal && (
        <div className="modal-overlay" onClick={() => setConfirmDealModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🤝 Confirm Deal</h3>
              <button className="modal-close" onClick={() => setConfirmDealModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-info">
                You are confirming a deal for <strong>{product.name}</strong> at{' '}
                <strong>₹{(product.agreedPrice || product.expectedPrice)?.toLocaleString()}</strong>.
              </div>
              <div style={{ fontSize: 14, marginBottom: 12 }}>
                After confirming:
                <ul style={{ marginTop: 8, paddingLeft: 20, lineHeight: 2 }}>
                  <li>✅ Seller's phone, address & UPI will be revealed to you</li>
                  <li>💳 You can pay the seller directly via their UPI ID</li>
                  <li>🔒 Until then, all seller contact details remain hidden</li>
                </ul>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setConfirmDealModal(false)}>Cancel</button>
              <button className="btn btn-success" onClick={confirmDeal}>✅ Confirm & Reveal Seller</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
