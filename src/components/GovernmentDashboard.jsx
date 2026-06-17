import React, { useState, useEffect } from 'react';
import { ShieldAlert, Check, X, RefreshCw, Users, Layers, Award, Loader2 } from 'lucide-react';
import { verifyUser, approveLandTransfer, getAllUsers } from '../services/stellarService';

export default function GovernmentDashboard({ walletAddress, lands, onRefresh }) {
  const [usersList, setUsersList] = useState({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchUsers = async () => {
    try {
      const users = await getAllUsers();
      setUsersList(users || {});
    } catch (e) {
      console.error("Failed to load registered users:", e);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [lands]);

  const handleVerifyUser = async (userAddr, approve) => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await verifyUser(walletAddress, userAddr, approve);
      setSuccessMsg(`User status updated on-chain to: ${approve ? 'VERIFIED' : 'REJECTED'}.`);
      await fetchUsers();
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to update user profile on blockchain.');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveTransfer = async (landId) => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await approveLandTransfer(walletAddress, landId);
      setSuccessMsg(`Land transfer request for Parcel #${landId} approved on-chain! Ownership transferred.`);
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to authorize land transfer.');
    } finally {
      setLoading(false);
    }
  };

  const pendingUsers = Object.entries(usersList).filter(([_, profile]) => profile.status === 0); // 0 = Pending
  const pendingTransfers = lands.filter(l => l.status === 1); // 1 = PendingApproval

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Alert Messaging */}
      {(successMsg || errorMsg) && (
        <div style={{
          background: successMsg ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
          border: `1px solid ${successMsg ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`,
          padding: '1rem',
          borderRadius: '8px',
          color: successMsg ? 'var(--color-success)' : 'var(--color-danger)',
          fontWeight: 500,
          fontSize: '0.9rem'
        }}>
          {successMsg || errorMsg}
        </div>
      )}

      {/* Stats Summary */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '1rem'
      }}>
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.75rem', background: 'rgba(245, 158, 11, 0.1)', color: 'var(--color-warning)', borderRadius: '12px' }}>
            <Users size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem' }}>{pendingUsers.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Pending Citizens</p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.75rem', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--color-primary)', borderRadius: '12px' }}>
            <Layers size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem' }}>{pendingTransfers.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Pending Transfers</p>
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ padding: '0.75rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--color-success)', borderRadius: '12px' }}>
            <Award size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem' }}>{lands.length}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Total Lands Registered</p>
          </div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: '2rem'
      }}>
        
        {/* PENDING CITIZEN REGISTRATIONS */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Users size={20} className="text-primary" />
              <h3>Citizen Profiles Awaiting Verification</h3>
            </div>
            <button
              onClick={() => { onRefresh(); fetchUsers(); }}
              className="btn btn-secondary"
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
            >
              <RefreshCw size={12} />
              Sync Ledger
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {pendingUsers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                No pending citizen profiles.
              </div>
            ) : (
              pendingUsers.map(([addr, profile]) => (
                <div key={addr} className="glass-panel" style={{
                  padding: '1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'rgba(255,255,255,0.01)',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '1rem' }}>{profile.name}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Wallet: <span style={{ fontFamily: 'monospace' }}>{addr}</span>
                    </span>
                    <span style={{ fontSize: '0.85rem' }}>
                      Requested Role: <strong style={{ color: profile.role === 1 ? 'var(--color-success)' : 'var(--color-primary)' }}>
                        {profile.role === 1 ? 'Seller' : 'Buyer'}
                      </strong>
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => handleVerifyUser(addr, false)}
                      disabled={loading}
                      className="btn btn-danger"
                      style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                    >
                      <X size={14} />
                      Reject
                    </button>
                    <button
                      onClick={() => handleVerifyUser(addr, true)}
                      disabled={loading}
                      className="btn btn-success"
                      style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                    >
                      <Check size={14} />
                      Approve Profile
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* PENDING LAND TRANSFERS */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <Layers size={20} className="text-primary" />
            <h3>Land Transfers Awaiting Official Approval</h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {pendingTransfers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                No pending land transfer requests.
              </div>
            ) : (
              pendingTransfers.map(land => (
                <div key={land.land_id} className="glass-panel" style={{
                  padding: '1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'rgba(255,255,255,0.01)',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '1rem' }}>Land Parcel #{land.land_id}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Current Owner: <span style={{ fontFamily: 'monospace' }}>{land.current_owner}</span>
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Pending Buyer: <span style={{ fontFamily: 'monospace' }}>{land.pending_buyer}</span>
                    </span>
                    <span style={{ fontSize: '0.9rem', color: 'var(--color-success)', fontWeight: 'bold' }}>
                      Price: {land.cost.toString()} Stroops
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={() => handleApproveTransfer(land.land_id)}
                      disabled={loading}
                      className="btn btn-success"
                      style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                    >
                      <Check size={14} />
                      Approve & Transfer
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
