import React, { useState, useEffect } from 'react';
import { ShieldAlert, Check, X, RefreshCw, Users, Layers, Award, Loader2, Clock, Globe, Search, Sun, Moon } from 'lucide-react';
import { verifyUser, approveLandTransfer, getAllUsers } from '../services/stellarService';
import MapComponent from './MapComponent';

export default function GovernmentDashboard({ 
  walletAddress, 
  lands, 
  usersList: initialUsersList,
  onRefresh,
  selectedLand,
  onFocusLand,
  activeTab,
  setActiveTab
}) {
  const [usersList, setUsersList] = useState(initialUsersList || {});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  // Selection states
  const [selectedUser, setSelectedUser] = useState(null);
  const [govTabMode, setGovTabMode] = useState('citizens'); // 'citizens' | 'transfers'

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
      setSuccessMsg(`User status updated to: ${approve ? 'VERIFIED' : 'REJECTED'}`);
      setSelectedUser(null);
      await fetchUsers();
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to update user profile.');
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
      setSuccessMsg(`Approved land transfer for Parcel #${landId}`);
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to authorize land transfer.');
    } finally {
      setLoading(false);
    }
  };

  const pendingUsers = Object.entries(usersList).filter(([_, profile]) => profile.status === 0);
  const pendingTransfers = lands.filter(l => l.status === 1);

  // Set default selection
  useEffect(() => {
    if (govTabMode === 'citizens' && pendingUsers.length > 0 && !selectedUser) {
      setSelectedUser(pendingUsers[0]);
    } else if (govTabMode === 'transfers' && pendingTransfers.length > 0 && !selectedLand) {
      onFocusLand(pendingTransfers[0]);
    }
  }, [govTabMode, lands, usersList]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative' }}>
      
      {/* Toast Messages */}
      {(successMsg || errorMsg) && (
        <div style={{
          background: successMsg ? '#ECFDF5' : '#FEF2F2',
          border: `1px solid ${successMsg ? '#A7F3D0' : '#FECACA'}`,
          padding: '1rem 1.5rem',
          borderRadius: '16px',
          color: successMsg ? '#047857' : '#B91C1C',
          fontWeight: 600,
          fontSize: '0.85rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span>{successMsg || errorMsg}</span>
          <button onClick={() => { setSuccessMsg(''); setErrorMsg(''); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>✕</button>
        </div>
      )}

      {/* Stats Summary Cards Row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1rem',
        marginBottom: '0.5rem'
      }}>
        <div style={{ background: '#FFFFFF', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="metadata-tiny">Pending Citizens</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '2px' }}>{pendingUsers.length}</div>
          </div>
          <Users size={20} style={{ opacity: 0.3 }} />
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="metadata-tiny">Pending Transfers</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '2px' }}>{pendingTransfers.length}</div>
          </div>
          <Layers size={20} style={{ opacity: 0.3 }} />
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid var(--border-color)', padding: '1rem', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="metadata-tiny">Total Registered</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '2px' }}>{lands.length}</div>
          </div>
          <Award size={20} style={{ opacity: 0.3 }} />
        </div>
      </div>

      {/* Triple-Screen Device Mockup Grid */}
      <div className="device-showcase-grid">
        
        {/* ========================================================= */}
        {/* SCREEN 1: PENDING DIRECTORY (LEFT PANEL)                 */}
        {/* ========================================================= */}
        <div className="device-frame" style={{ display: (activeTab === 'directory' || window.innerWidth > 1024) ? 'flex' : 'none' }}>
          <div className="device-header">
            <div>
              <span className="metadata-tiny">INSPECTION NODE</span>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em' }}>Verification Queue</h2>
            </div>
            
            <button
              onClick={() => { onRefresh(); fetchUsers(); }}
              className="btn btn-secondary"
              style={{ padding: '0.4rem', borderRadius: '50%', width: '28px', height: '28px' }}
            >
              <RefreshCw size={12} />
            </button>
          </div>

          <div className="device-content">
            {/* Pill Switcher for Queue Categories */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div className="pill-toggle-container">
                <button 
                  className={`pill-toggle-btn ${govTabMode === 'citizens' ? 'active' : ''}`}
                  onClick={() => setGovTabMode('citizens')}
                >
                  Citizen Profiles
                </button>
                <button 
                  className={`pill-toggle-btn ${govTabMode === 'transfers' ? 'active' : ''}`}
                  onClick={() => setGovTabMode('transfers')}
                >
                  Land Transfers
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {govTabMode === 'citizens' ? (
                pendingUsers.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    No pending citizen profiles.
                  </div>
                ) : (
                  pendingUsers.map(([addr, profile]) => {
                    const isSelected = selectedUser && selectedUser[0] === addr;
                    return (
                      <div 
                        key={addr}
                        onClick={() => setSelectedUser([addr, profile])}
                        className={`flat-list-row ${isSelected ? 'active-highlight' : ''}`}
                        style={{ border: isSelected ? 'none' : '1px solid var(--border-color)', marginBottom: '4px' }}
                      >
                        <div>
                          <div className="metadata-tiny">{profile.role === 1 ? 'Seller Account' : 'Buyer Account'}</div>
                          <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: '2px' }}>{profile.name}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span className="metadata-tiny" style={{ fontSize: '0.55rem' }}>PENDING</span>
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                pendingTransfers.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    No pending transfer requests.
                  </div>
                ) : (
                  pendingTransfers.map(land => {
                    const isSelected = selectedLand && selectedLand.land_id === land.land_id;
                    return (
                      <div 
                        key={land.land_id}
                        onClick={() => onFocusLand(land)}
                        className={`flat-list-row ${isSelected ? 'active-highlight' : ''}`}
                        style={{ border: isSelected ? 'none' : '1px solid var(--border-color)', marginBottom: '4px' }}
                      >
                        <div>
                          <div className="metadata-tiny">Plot-{land.land_id}</div>
                          <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: '2px' }}>{land.city || 'New Delhi'}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.9rem', fontWeight: 800 }}>{(Number(land.cost) / 100).toFixed(1)} XLM</div>
                          <span className="metadata-tiny" style={{ fontSize: '0.55rem' }}>ID: {land.land_id}</span>
                        </div>
                      </div>
                    );
                  })
                )
              )}
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SCREEN 2: ACTION & REVIEW CARD (MIDDLE PANEL)           */}
        {/* ========================================================= */}
        <div className="device-frame" style={{ display: (activeTab === 'search' || window.innerWidth > 1024) ? 'flex' : 'none' }}>
          <div className="device-header">
            <div>
              <span className="metadata-tiny">INSPECTION DETAIL</span>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em' }}>Verify Details</h2>
            </div>
          </div>

          <div className="device-content">
            {govTabMode === 'citizens' && selectedUser ? (
              /* Review Citizen Profile */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div style={{ marginBottom: '1.5rem' }}>
                  <span className="metadata-tiny">Requested Account Profile</span>
                  <h3 className="display-large" style={{ marginTop: '0.25rem' }}>{selectedUser[1].name}</h3>
                  <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', color: 'var(--text-secondary)', marginTop: '0.25rem', wordBreak: 'break-all' }}>
                    {selectedUser[0]}
                  </div>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '1rem',
                  borderTop: '1px solid var(--border-color)',
                  borderBottom: '1px solid var(--border-color)',
                  padding: '1.25rem 0',
                  marginBottom: '1.5rem'
                }}>
                  <div>
                    <span className="metadata-tiny">Role Type</span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '2px' }}>
                      {selectedUser[1].role === 1 ? 'Seller' : 'Buyer'}
                    </div>
                  </div>
                  <div>
                    <span className="metadata-tiny">IPFS IPFS CID</span>
                    <div style={{ fontSize: '0.7rem', fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all', marginTop: '2px', color: 'var(--text-secondary)' }}>
                      {selectedUser[1].ipfsHash}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 'auto', display: 'flex', gap: '0.5rem' }}>
                  <button 
                    onClick={() => handleVerifyUser(selectedUser[0], false)}
                    disabled={loading}
                    className="btn btn-danger"
                    style={{ flex: 1 }}
                  >
                    Reject Profile
                  </button>
                  <button 
                    onClick={() => handleVerifyUser(selectedUser[0], true)}
                    disabled={loading}
                    className="btn btn-primary"
                    style={{ flex: 2 }}
                  >
                    {loading ? <Loader2 className="animate-spin" size={14} /> : 'Approve Profile'}
                  </button>
                </div>
              </div>
            ) : govTabMode === 'transfers' && selectedLand ? (
              /* Review Land Transfer */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                  <div className="display-huge">
                    {selectedLand.land_id.toString().padStart(2, '0')}
                    <div style={{ fontSize: '2.5rem', lineHeight: '1', fontWeight: 400, opacity: 0.3 }}>/ {lands.length.toString().padStart(2, '0')}</div>
                  </div>
                  
                  <div style={{ textAlign: 'right' }}>
                    <div className="metadata-tiny">Plot Location</div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: '2px' }}>{selectedLand.city || 'New Delhi'}</div>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  borderTop: '1px solid var(--border-color)',
                  borderBottom: '1px solid var(--border-color)',
                  padding: '1.25rem 0',
                  marginBottom: '1.5rem'
                }}>
                  <div>
                    <span className="metadata-tiny">Current Owner</span>
                    <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', fontWeight: 600 }}>
                      {selectedLand.current_owner}
                    </div>
                  </div>
                  <div>
                    <span className="metadata-tiny">Pending Buyer</span>
                    <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', fontWeight: 600 }}>
                      {selectedLand.pending_buyer}
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                    <div>
                      <span className="metadata-tiny">Transfer Cost</span>
                      <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--color-success-green)' }}>
                        {(Number(selectedLand.cost) / 100).toFixed(1)} XLM
                      </div>
                    </div>
                    <div>
                      <span className="metadata-tiny">Coordinates</span>
                      <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', fontWeight: 600 }}>
                        {selectedLand.location || '20.5937, 78.9629'}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: 'auto' }}>
                  <button 
                    onClick={() => handleApproveTransfer(selectedLand.land_id)}
                    disabled={loading}
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                  >
                    {loading ? <Loader2 className="animate-spin" size={14} /> : 'Approve & Execute On-Chain Transfer'}
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                <ShieldAlert size={40} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <span className="metadata-tiny">Queue Empty</span>
                <p style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>Select any pending citizen profile or land transfer record from the directory queue to authorize.</p>
              </div>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* SCREEN 3: INTERACTIVE INSPECTION MAP (RIGHT PANEL)       */}
        {/* ========================================================= */}
        <div className="device-frame" style={{ display: (activeTab === 'network' || window.innerWidth > 1024) ? 'flex' : 'none', padding: 0 }}>
          <div style={{ width: '100%', height: '100%', position: 'relative' }}>
            <MapComponent 
              lands={lands}
              selectedLand={selectedLand}
              viewOnly={true}
            />

            {/* Target Crosshair Overlay */}
            <div style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              width: '40px',
              height: '40px',
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              zIndex: 999
            }}>
              <div style={{ position: 'absolute', top: 0, left: '19px', width: '2px', height: '40px', background: 'rgba(0,0,0,0.2)' }}></div>
              <div style={{ position: 'absolute', top: '19px', left: 0, width: '40px', height: '2px', background: 'rgba(0,0,0,0.2)' }}></div>
            </div>

            {/* Floating Info card */}
            {selectedLand && (
              <div className="map-status-overlay">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span className="metadata-tiny" style={{ color: 'rgba(255, 255, 255, 0.5)' }}>PENDING PLOT LAYER</span>
                    <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: '#FFFFFF', fontWeight: 800, marginTop: '2px' }}>
                      Plot {selectedLand.land_id} - {selectedLand.city || 'New Delhi'}
                    </h4>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'rgba(255, 255, 255, 0.7)', marginTop: '0.5rem' }}>
                  <span>Coords: {selectedLand.location || '20.5937, 78.9629'}</span>
                  <span>PENDING INSPECTOR APPROVAL</span>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Floating Bottom Sticky Navigation Pill */}
      <div className="floating-nav-bar">
        <button 
          className={`floating-nav-item ${activeTab === 'search' ? 'active' : ''}`}
          onClick={() => setActiveTab('search')}
          title="Search Details"
        >
          <Search size={18} />
        </button>
        <button 
          className={`floating-nav-item ${activeTab === 'directory' ? 'active' : ''}`}
          onClick={() => setActiveTab('directory')}
          title="Inspection Directory"
        >
          <Clock size={18} />
        </button>
        <button 
          className={`floating-nav-item ${activeTab === 'network' ? 'active' : ''}`}
          onClick={() => setActiveTab('network')}
          title="Interactive Map"
        >
          <Globe size={18} />
        </button>
      </div>

    </div>
  );
}
