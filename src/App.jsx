import React, { useState, useEffect } from 'react';
import { 
  getConnectedWallet, 
  getUserProfile, 
  getAllLands, 
  registerUser,
  isLiveMode 
} from './services/stellarService';
import RegisterModal from './components/RegisterModal';
import CitizenDashboard from './components/CitizenDashboard';
import GovernmentDashboard from './components/GovernmentDashboard';
import { Shield, User, Wallet, Landmark, RefreshCw, Key } from 'lucide-react';

export default function App() {
  const [walletAddress, setWalletAddress] = useState('');
  const [userProfile, setUserProfile] = useState(null);
  const [lands, setLands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [selectedLand, setSelectedLand] = useState(null);
  const [demoRole, setDemoRole] = useState(''); // Simulated role switcher for mock mode

  // Load state
  const loadLedgerData = async (addr) => {
    setLoading(true);
    try {
      const activeAddress = addr || await getConnectedWallet();
      setWalletAddress(activeAddress);

      // Get profile from ledger/localStorage
      const profile = await getUserProfile(activeAddress);
      setUserProfile(profile);

      if (!profile) {
        setNeedsRegistration(true);
      } else {
        setNeedsRegistration(false);
      }

      // Load all lands
      const allLands = await getAllLands();
      setLands(allLands);
    } catch (e) {
      console.error("Failed to load blockchain ledger data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLedgerData();
  }, []);

  const handleRefresh = () => {
    loadLedgerData(walletAddress);
  };

  const handleFocusLand = (land) => {
    setSelectedLand(land);
  };

  // Helper to switch simulated accounts in Sandbox/Mock mode
  const handleSimulateAccount = async (roleName) => {
    let mockAddr = '';
    if (roleName === 'inspector') {
      mockAddr = 'GCInspectorAdminWalletAddress1111111111111111111';
    } else if (roleName === 'seller') {
      mockAddr = 'GCSellerMockWalletAddress9999999999999999999';
    } else {
      mockAddr = 'GCBuyerMockWalletAddress55555555555555555555';
    }

    localStorage.setItem('plotchain_mock_address', mockAddr);
    
    // Auto register seller/buyer in mock database if they don't exist
    if (roleName === 'seller' || roleName === 'buyer') {
      const existing = await getUserProfile(mockAddr);
      if (!existing) {
        // Pre-verify them for convenience in the demo!
        await registerUser(
          mockAddr, 
          roleName === 'seller' ? 'Jane Seller' : 'John Buyer', 
          roleName === 'seller' ? 1 : 0, 
          'QmPreRegisteredMockHash'
        );
        // Make them pre-approved for quick walkthrough
        const db = JSON.parse(localStorage.getItem('plotchain_db'));
        db.users[mockAddr].status = 1; // Verified
        localStorage.setItem('plotchain_db', JSON.stringify(db));
      }
    }

    setDemoRole(roleName);
    loadLedgerData(mockAddr);
  };

  const live = isLiveMode();

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* Dynamic Navigation Header */}
      <header className="glass-navbar">
        <div className="container" style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          height: '70px',
          flexWrap: 'wrap'
        }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.75rem', filter: 'drop-shadow(0 0 8px rgba(59,130,246,0.6))' }}>🌐</span>
            <span style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.4rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              background: 'linear-gradient(to right, #3b82f6, #10b981)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}>
              PlotChain
            </span>
            <span style={{
              fontSize: '0.65rem',
              background: live ? 'rgba(59,130,246,0.15)' : 'rgba(16,185,129,0.15)',
              color: live ? 'var(--color-primary)' : 'var(--color-success)',
              padding: '2px 8px',
              borderRadius: '20px',
              border: `1px solid ${live ? 'rgba(59,130,246,0.2)' : 'rgba(16,185,129,0.2)'}`,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              {live ? 'Stellar Testnet' : 'Sandbox (Demo)'}
            </span>
          </div>

          {/* Connection Profile Details */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            {walletAddress && (
              <div className="glass-panel" style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.4rem 0.8rem',
                borderRadius: '8px',
                fontSize: '0.8rem',
                border: '1px solid var(--border-color)'
              }}>
                <Wallet size={14} style={{ color: 'var(--color-primary)' }} />
                <span style={{ fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                  {walletAddress.substring(0, 8)}...{walletAddress.substring(walletAddress.length - 4)}
                </span>
              </div>
            )}

            {userProfile && (
              <div className="badge badge-success" style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.75rem'
              }}>
                <User size={12} />
                {userProfile.role === 2 ? 'Inspector Admin' : userProfile.role === 1 ? 'Seller' : 'Buyer'}
                <span>({userProfile.status === 1 ? 'Verified' : 'Pending'})</span>
              </div>
            )}

            <button
              onClick={handleRefresh}
              className="btn btn-secondary"
              style={{ padding: '0.5rem', borderRadius: '8px' }}
              aria-label="Sync Ledger"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="container animate-fade-in" style={{ flex: 1, padding: '2rem 1.5rem 4rem 1.5rem' }}>
        
        {/* MOCK SANDBOX SIMULATOR BANNER */}
        {!live && (
          <div className="glass-panel" style={{
            padding: '1.25rem 1.5rem',
            marginBottom: '2rem',
            background: 'rgba(59, 130, 246, 0.05)',
            borderColor: 'rgba(59, 130, 246, 0.2)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Key size={20} style={{ color: 'var(--color-primary)' }} />
              <div>
                <strong style={{ fontSize: '0.9rem' }}>Demo Sandbox Simulator</strong>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                  Quickly switch between pre-configured actor wallets on this browser tab to simulate the land lifecycle.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => handleSimulateAccount('inspector')}
                className="btn btn-secondary"
                style={{
                  padding: '0.4rem 0.8rem',
                  fontSize: '0.8rem',
                  borderColor: demoRole === 'inspector' ? 'var(--color-primary)' : 'var(--border-color)',
                  background: demoRole === 'inspector' ? 'rgba(59,130,246,0.1)' : 'rgba(255,255,255,0.02)'
                }}
              >
                Government Inspector
              </button>
              <button
                onClick={() => handleSimulateAccount('seller')}
                className="btn btn-secondary"
                style={{
                  padding: '0.4rem 0.8rem',
                  fontSize: '0.8rem',
                  borderColor: demoRole === 'seller' ? 'var(--color-primary)' : 'var(--border-color)',
                  background: demoRole === 'seller' ? 'rgba(59,130,246,0.1)' : 'rgba(255,255,255,0.02)'
                }}
              >
                Jane Seller
              </button>
              <button
                onClick={() => handleSimulateAccount('buyer')}
                className="btn btn-secondary"
                style={{
                  padding: '0.4rem 0.8rem',
                  fontSize: '0.8rem',
                  borderColor: demoRole === 'buyer' ? 'var(--color-primary)' : 'var(--border-color)',
                  background: demoRole === 'buyer' ? 'rgba(59,130,246,0.1)' : 'rgba(255,255,255,0.02)'
                }}
              >
                John Buyer
              </button>
            </div>
          </div>
        )}

        {/* Loading Spinner */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
              <RefreshCw className="animate-spin text-primary" size={32} style={{ color: 'var(--color-primary)' }} />
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Querying Blockchain Ledger...</p>
            </div>
          </div>
        ) : needsRegistration ? (
          /* Profile Registration Modal Overlay */
          <RegisterModal 
            walletAddress={walletAddress} 
            onRegisterSuccess={() => loadLedgerData(walletAddress)} 
          />
        ) : (
          /* Main Views based on Role */
          userProfile.role === 2 ? (
            <GovernmentDashboard 
              walletAddress={walletAddress} 
              lands={lands} 
              onRefresh={handleRefresh} 
            />
          ) : (
            <CitizenDashboard 
              userProfile={userProfile} 
              walletAddress={walletAddress} 
              lands={lands} 
              selectedLand={selectedLand}
              onRefresh={handleRefresh} 
              onFocusLand={handleFocusLand}
            />
          )
        )}
      </main>

      {/* Footer */}
      <footer style={{
        background: 'rgba(5, 8, 15, 0.6)',
        borderTop: '1px solid var(--border-color)',
        padding: '1.5rem 0',
        textAlign: 'center',
        fontSize: '0.8rem',
        color: 'var(--text-muted)'
      }}>
        <div className="container">
          <p>© {new Date().getFullYear()} PlotChain - Blockchain-Based Secure Land Registry. Built on Stellar Soroban.</p>
        </div>
      </footer>

    </div>
  );
}
