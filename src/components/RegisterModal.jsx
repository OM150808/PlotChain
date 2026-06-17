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
      // Create IPFS document containing verification info
      const meta = {
        name: name,
        registrationDate: new Date().toISOString(),
        registrationWallet: walletAddress,
        roleRequested: role === 0 ? 'Buyer' : 'Seller'
      };

      // Upload registration info to IPFS (via mock/pinata)
      const ipfsHash = await uploadMetadataToIPFS(meta);

      // Call smart contract to register user
      await registerUser(walletAddress, name, role, ipfsHash);

      // Trigger success callback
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
      background: 'rgba(5, 8, 15, 0.85)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2000,
      padding: '1.5rem'
    }}>
      <div className="glass-panel" style={{
        maxWidth: '480px',
        width: '100%',
        padding: '2.5rem',
        animation: 'fadeIn 0.3s ease-out'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{
            background: 'rgba(59, 130, 246, 0.1)',
            color: 'var(--color-primary)',
            padding: '0.75rem',
            borderRadius: '12px'
          }}>
            <Shield size={28} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', color: 'var(--text-primary)' }}>Account Registration</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Set up your PlotChain profile</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <label style={{
              display: 'block',
              fontSize: '0.85rem',
              color: 'var(--text-secondary)',
              marginBottom: '0.5rem',
              fontWeight: 500
            }}>
              Freighter Wallet Address
            </label>
            <div style={{
              fontFamily: 'monospace',
              background: 'rgba(0,0,0,0.2)',
              border: '1px solid var(--border-color)',
              padding: '0.75rem',
              borderRadius: '8px',
              fontSize: '0.8rem',
              color: 'var(--color-primary)',
              wordBreak: 'break-all'
            }}>
              {walletAddress}
            </div>
          </div>

          <div>
            <label htmlFor="reg-name" style={{
              display: 'block',
              fontSize: '0.85rem',
              color: 'var(--text-secondary)',
              marginBottom: '0.5rem',
              fontWeight: 500
            }}>
              Full Name
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="reg-name"
                type="text"
                placeholder="Enter your legal full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '0.75rem 0.75rem 0.75rem 2.5rem',
                  color: '#fff',
                  fontSize: '0.95rem'
                }}
              />
              <User size={16} style={{
                position: 'absolute',
                left: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }} />
            </div>
          </div>

          <div>
            <label style={{
              display: 'block',
              fontSize: '0.85rem',
              color: 'var(--text-secondary)',
              marginBottom: '0.5rem',
              fontWeight: 500
            }}>
              Choose Your Role
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <button
                type="button"
                onClick={() => setRole(0)}
                className="btn"
                style={{
                  background: role === 0 ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255,255,255,0.02)',
                  borderColor: role === 0 ? 'var(--color-primary)' : 'var(--border-color)',
                  color: role === 0 ? 'var(--color-primary)' : 'var(--text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '1rem 0.5rem',
                  height: 'auto',
                  gap: '0.25rem'
                }}
              >
                <Briefcase size={20} />
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Land Buyer</span>
                <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>Wants to purchase land</span>
              </button>

              <button
                type="button"
                onClick={() => setRole(1)}
                className="btn"
                style={{
                  background: role === 1 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.02)',
                  borderColor: role === 1 ? 'var(--color-success)' : 'var(--border-color)',
                  color: role === 1 ? 'var(--color-success)' : 'var(--text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '1rem 0.5rem',
                  height: 'auto',
                  gap: '0.25rem'
                }}
              >
                <Plus size={20} />
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Land Seller</span>
                <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>Wants to list/sell land</span>
              </button>
            </div>
          </div>

          {error && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: '8px',
              padding: '0.75rem',
              color: 'var(--color-danger)',
              fontSize: '0.85rem'
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem' }}
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={18} />
                Submitting to Blockchain...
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
