import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';

const UPLOAD_URL = process.env.REACT_APP_UPLOAD_URL || 'http://localhost:5000';

export default function NegotiationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [neg, setNeg] = useState(null);
  const [message, setMessage] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [loading, setLoading] = useState(true);
  const chatRef = useRef(null);

  const fetchNeg = async () => {
    try {
      const { data } = await axios.get(`/negotiations/${id}`);
      setNeg(data.negotiation);
    } catch { toast.error('Failed to load negotiation'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNeg(); }, [id]);
  useEffect(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; }, [neg]);

  const sendMessage = async (type = 'message') => {
    if (!message && !offerPrice) return;
    try {
      const { data } = await axios.post(`/negotiations/${id}/message`, {
        message: message || (offerPrice ? `Counter offer: ₹${offerPrice}` : ''),
        offerPrice: offerPrice ? Number(offerPrice) : undefined,
        type
      });
      setNeg(data.negotiation);
      setMessage('');
      setOfferPrice('');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const acceptOffer = async () => {
    if (!window.confirm(`Accept offer of ₹${neg?.currentOffer?.toLocaleString()}?`)) return;
    try {
      const { data } = await axios.put(`/negotiations/${id}/accept`);
      setNeg(data.negotiation);
      toast.success('Offer accepted!');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const rejectOffer = async () => {
    try {
      const { data } = await axios.put(`/negotiations/${id}/reject`);
      setNeg(data.negotiation);
      toast.info('Offer rejected');
    } catch {}
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;
  if (!neg) return <div style={{padding:40,textAlign:'center'}}>Negotiation not found</div>;

  const isSeller = neg.seller?._id === user._id || neg.seller === user._id;
  const isBuyer = neg.buyer?._id === user._id || neg.buyer === user._id;

  return (
    <div style={{maxWidth:800, margin:'0 auto', padding:24}}>
      <button className="btn btn-secondary" onClick={() => navigate(-1)} style={{marginBottom:16}}>← Back</button>

      {/* Header */}
      <div className="card" style={{marginBottom:16}}>
        <div className="card-body">
          <div style={{display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:12}}>
            <div>
              <h2 style={{fontSize:18, fontWeight:700}}>{neg.product?.name}</h2>
              <div style={{fontSize:13, color:'var(--gray-500)', marginTop:4}}>
                {isSeller ? `Buyer: ${neg.buyer?.name}` : `Seller: ${neg.seller?.name}`}
              </div>
            </div>
            <div style={{textAlign:'right'}}>
              <div style={{fontSize:13, color:'var(--gray-500)'}}>Current Offer</div>
              <div style={{fontSize:22, fontWeight:800, color:'var(--primary)'}}>₹{neg.currentOffer?.toLocaleString()}</div>
              <StatusBadge status={neg.status} />
            </div>
          </div>
          {neg.status === 'accepted' && (
            <div className="alert alert-success" style={{marginTop:12}}>
              🎉 Deal accepted at <strong>₹{neg.finalPrice?.toLocaleString()}</strong>! Please exchange contact details to complete the transaction.
            </div>
          )}
          {neg.status === 'rejected' && (
            <div className="alert alert-danger" style={{marginTop:12}}>❌ This offer was rejected.</div>
          )}
        </div>
      </div>

      {/* Product Summary */}
      <div className="card" style={{marginBottom:16}}>
        <div className="card-body" style={{padding:'12px 20px', display:'flex', gap:16, alignItems:'center'}}>
          {neg.product?.sampleImages?.[0] && (
            <img src={UPLOAD_URL + neg.product.sampleImages[0]} alt="" style={{width:56, height:56, borderRadius:8, objectFit:'cover'}} />
          )}
          <div>
            <div style={{fontWeight:600}}>{neg.product?.name}</div>
            <div style={{fontSize:13, color:'var(--gray-500)'}}>
              Asking: <strong>₹{neg.product?.expectedPrice?.toLocaleString()}</strong>
              {neg.product?.lifecycleDecision && <> · <StatusBadge status={neg.product.lifecycleDecision} /></>}
            </div>
          </div>
        </div>
      </div>

      {/* Seller Action Buttons */}
      {isSeller && neg.status === 'active' && (
        <div style={{display:'flex', gap:10, marginBottom:16}}>
          <button className="btn btn-success" onClick={acceptOffer}>✅ Accept Current Offer (₹{neg.currentOffer?.toLocaleString()})</button>
          <button className="btn btn-danger" onClick={rejectOffer}>❌ Reject</button>
        </div>
      )}

      {/* Chat */}
      <div className="card">
        <div className="card-header"><h3>💬 Negotiation Chat</h3></div>
        <div className="chat-container">
          <div className="chat-messages" ref={chatRef}>
            {neg.messages?.map((msg, i) => {
              const isMe = msg.sender?._id === user._id || msg.sender === user._id;
              return (
                <div key={i} className={`chat-msg ${isMe ? 'mine' : 'other'}`}>
                  {!isMe && <div style={{fontSize:11, color:'var(--gray-400)', marginBottom:2}}>{msg.sender?.name}</div>}
                  <div className="chat-bubble">
                    {msg.offerPrice && <div className="chat-offer-badge">💰 Offer: ₹{msg.offerPrice?.toLocaleString()}</div>}
                    {msg.message}
                  </div>
                  <div className="chat-time">{new Date(msg.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
                </div>
              );
            })}
          </div>

          {neg.status === 'active' && (
            <div className="chat-input">
              <input className="form-control offer-input" type="number" placeholder="₹ Counter offer"
                value={offerPrice} onChange={e => setOfferPrice(e.target.value)} />
              <input className="form-control" placeholder="Type a message..."
                value={message} onChange={e => setMessage(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendMessage(offerPrice ? 'counter_offer' : 'message')} />
              <button className="btn btn-primary" onClick={() => sendMessage(offerPrice ? 'counter_offer' : 'message')}>Send</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
