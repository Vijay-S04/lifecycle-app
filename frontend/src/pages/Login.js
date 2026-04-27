import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import '../styles/global.css';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await login(form.email, form.password);
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (role) => {
    const demos = {
      admin: { email: 'admin@lifecycle.com', password: 'Admin@123' },
      seller: { email: 'seller@demo.com', password: 'Demo@123' },
      buyer: { email: 'buyer@demo.com', password: 'Demo@123' },
    };
    const creds = demos[role];
    setForm(creds);
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="logo">♻️</div>
          <h1>Smart Verified EPLMS</h1>
          <p>Electronic Product Lifecycle Management</p>
        </div>
        <div className="auth-body">
          <h2>Sign In</h2>
          <p>Enter your credentials to access your dashboard</p>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-control" type="email" placeholder="you@example.com"
                value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-control" type="password" placeholder="••••••••"
                value={form.password} onChange={e => setForm({...form, password: e.target.value})} required />
            </div>
            <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={loading}>
              {loading ? '⏳ Signing In...' : '🔐 Sign In'}
            </button>
          </form>
          <div style={{marginTop: 16, padding: '14px', background: 'var(--gray-50)', borderRadius: 'var(--radius)', fontSize: 13}}>
            <div style={{fontWeight: 600, marginBottom: 8, color: 'var(--gray-600)'}}>Quick Demo Login:</div>
            <div style={{display:'flex', gap: 8, flexWrap: 'wrap'}}>
              {['admin','seller','buyer'].map(r => (
                <button key={r} onClick={() => demoLogin(r)}
                  className="btn btn-secondary btn-sm" style={{textTransform:'capitalize'}}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          <p style={{textAlign:'center', marginTop: 20, fontSize: 14, color: 'var(--gray-500)'}}>
            Don't have an account? <Link to="/register">Register here</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
