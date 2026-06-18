import React, { useState } from 'react';
import { User, Shield, Briefcase, Plus, Loader2 } from 'lucide-react';
import { registerUser, uploadMetadataToIPFS } from '../services/stellarService';

export default function RegisterModal({ walletAddress, onRegisterSuccess }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState(0); // 0 = Buyer, 1 = Seller
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Name is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const meta = {
        name: name,
        registrationDate: new Date().toISOString(),
        registrationWallet: walletAddress,
        roleRequested: role === 0 ? 'Buyer' : 'Seller'
      };

      const ipfsHash = await uploadMetadataToIPFS(meta);
      await registerUser(walletAddress, name, role, ipfsHash);
      onRegisterSuccess();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Registration failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(242, 242, 242, 0.8)',
      backdropFilter: 'blur(16px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2000,
      padding: '1.5rem'
    }}>
      <div style={{
        maxWidth: '460px',
        width: '100%',
        padding: '2.5rem',
        background: '#FFFFFF',
        border: '1px solid var(--border-color)',
        borderRadius: '32px',
        boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.1)',
        animation: 'fadeIn 0.3s ease-out'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
          <div style={{
            background: '#000000',
            color: '#FFFFFF',
            padding: '0.6rem',
            borderRadius: '16px'
          }}>
            <Shield size={22} />
          </div>
          <div>
            <span className="metadata-tiny">PLOTCHAIN PROFILE</span>
            <h2 style={{ fontSize: '1.4rem', color: '#000000', fontFamily: 'var(--font-display)', fontWeight: 800, letterSpacing: '-0.02em', marginTop: '2px' }}>
              Create Account
            </h2>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div>
            <label>Stellar Wallet Address</label>
            <div style={{
              fontFamily: 'monospace',
              background: '#F5F5F5',
              border: '1px solid var(--border-color)',
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              fontSize: '0.75rem',
              color: '#000000',
              wordBreak: 'break-all',
              fontWeight: 600
            }}>
              {walletAddress}
            </div>
          </div>

          <div>
            <label htmlFor="reg-name">Legal Full Name</label>
            <div style={{ position: 'relative' }}>
              <input
                id="reg-name"
                type="text"
                placeholder="e.g. John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  paddingLeft: '2.5rem',
                }}
                required
              />
              <User size={14} style={{
                position: 'absolute',
                left: '1rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }} />
            </div>
          </div>

          <div>
            <label>Select Profile Role</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setRole(0)}
                className="btn"
                style={{
                  background: role === 0 ? '#000000' : 'transparent',
                  borderColor: role === 0 ? '#000000' : 'var(--border-color)',
                  color: role === 0 ? '#FFFFFF' : '#000000',
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '1rem 0.5rem',
                  height: 'auto',
                  gap: '0.25rem',
                  borderRadius: '16px'
                }}
              >
                <Briefcase size={16} />
                <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>Land Buyer</span>
                <span style={{ fontSize: '0.6rem', opacity: 0.7 }}>Purchase plots</span>
              </button>

              <button
                type="button"
                onClick={() => setRole(1)}
                className="btn"
                style={{
                  background: role === 1 ? '#000000' : 'transparent',
                  borderColor: role === 1 ? '#000000' : 'var(--border-color)',
                  color: role === 1 ? '#FFFFFF' : '#000000',
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '1rem 0.5rem',
                  height: 'auto',
                  gap: '0.25rem',
                  borderRadius: '16px'
                }}
              >
                <Plus size={16} />
                <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>Land Seller</span>
                <span style={{ fontSize: '0.6rem', opacity: 0.7 }}>Sell/list plots</span>
              </button>
            </div>
          </div>

          {error && (
            <div style={{
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: '12px',
              padding: '0.75rem',
              color: '#B91C1C',
              fontSize: '0.75rem',
              fontWeight: 600
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{ width: '100%', padding: '0.85rem' }}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={14} />
                Submitting Profile...
              </>
            ) : (
              'Submit Registration'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
