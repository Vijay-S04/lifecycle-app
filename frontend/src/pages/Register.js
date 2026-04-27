import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirmPassword: '',
    role: 'buyer', phone: '', address: '', specialization: '', serviceType: 'both'
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) { toast.error('Passwords do not match'); return; }
    setLoading(true);
    try {
      const data = await register(form);
      toast.success(data.message);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data?.errors?.[0]?.msg || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const set = (k, v) => setForm(f => ({...f, [k]: v}));

  return (
    <div className="auth-page">
      <div className="auth-card" style={{maxWidth: 560}}>
        <div className="auth-header">
          <div className="logo">♻️</div>
          <h1>Smart Verified EPLMS</h1>
          <p>Create your account</p>
        </div>
        <div className="auth-body">
          <h2>Create Account</h2>
          <p>Fill in your details to get started</p>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name <span>*</span></label>
                <input className="form-control" placeholder="John Doe"
                  value={form.name} onChange={e => set('name', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Role <span>*</span></label>
                <select className="form-control" value={form.role} onChange={e => set('role', e.target.value)} required>
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                  <option value="technician">Certified Technician</option>
                  <option value="service_partner">Service Partner</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email <span>*</span></label>
              <input className="form-control" type="email" placeholder="you@example.com"
                value={form.email} onChange={e => set('email', e.target.value)} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Password <span>*</span></label>
                <input className="form-control" type="password" placeholder="Min 6 characters"
                  value={form.password} onChange={e => set('password', e.target.value)} required minLength={6} />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password <span>*</span></label>
                <input className="form-control" type="password" placeholder="Repeat password"
                  value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-control" placeholder="+91 99999 99999"
                  value={form.phone} onChange={e => set('phone', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <input className="form-control" placeholder="City, State"
                  value={form.address} onChange={e => set('address', e.target.value)} />
              </div>
            </div>
            {form.role === 'technician' && (
              <div className="form-group">
                <label className="form-label">Specialization</label>
                <input className="form-control" placeholder="e.g. Smartphones, Laptops"
                  value={form.specialization} onChange={e => set('specialization', e.target.value)} />
                <div className="form-hint">⚠️ Technician accounts require admin approval</div>
              </div>
            )}
            {form.role === 'service_partner' && (
              <div className="form-group">
                <label className="form-label">Service Type</label>
                <select className="form-control" value={form.serviceType} onChange={e => set('serviceType', e.target.value)}>
                  <option value="both">Refurbish & Recycle</option>
                  <option value="refurbish">Refurbish Only</option>
                  <option value="recycle">Recycle Only</option>
                </select>
                <div className="form-hint">⚠️ Service partner accounts require admin approval</div>
              </div>
            )}
            <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={loading}>
              {loading ? '⏳ Creating Account...' : '🚀 Create Account'}
            </button>
          </form>
          <p style={{textAlign:'center', marginTop: 20, fontSize: 14, color: 'var(--gray-500)'}}>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
