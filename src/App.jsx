import React, { useState, useEffect } from 'react';
import { 
   getConnectedWallet, 
   getUserProfile, 
   getAllLands, 
   registerUser,
   isLiveMode,
   getAllUsers
} from './services/stellarService';
import RegisterModal from './components/RegisterModal';
import CitizenDashboard from './components/CitizenDashboard';
import GovernmentDashboard from './components/GovernmentDashboard';
import { Shield, User, Wallet, RefreshCw, Key, Landmark } from 'lucide-react';

export default function App() {
  const [walletAddress, setWalletAddress] = useState('');
  const [userProfile, setUserProfile] = useState(null);
  const [lands, setLands] = useState([]);
  const [usersList, setUsersList] = useState({});
  const [loading, setLoading] = useState(true);
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [selectedLand, setSelectedLand] = useState(null);
  const [demoRole, setDemoRole] = useState(''); // simulated role switcher
  const [activeTab, setActiveTab] = useState('directory'); // 'search' | 'directory' | 'network'

  // Load state
  const loadLedgerData = async (addr) => {
    setLoading(true);
    try {
      const activeAddress = addr || await getConnectedWallet();
      setWalletAddress(activeAddress);

      // Get profile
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

      // Load all users for inspector view
      const allUsers = await getAllUsers();
      setUsersList(allUsers || {});
      
      // Auto-select first land if none selected
      if (allLands.length > 0 && !selectedLand) {
        setSelectedLand(allLands[0]);
      }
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
    
    if (roleName === 'seller' || roleName === 'buyer') {
      const existing = await getUserProfile(mockAddr);
      if (!existing) {
        await registerUser(
          mockAddr, 
          roleName === 'seller' ? 'Jane Seller' : 'John Buyer', 
          roleName === 'seller' ? 1 : 0, 
          'QmPreRegisteredMockHash'
        );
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
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      
      {/* Top Header */}
      <header style={{
        background: '#FFFFFF',
        borderBottom: '1px solid var(--border-color)',
        position: 'sticky',
        top: 0,
        zIndex: 1000,
        padding: '0.75rem 0'
      }}>
        <div className="container" style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '1.25rem', fontWeight: 900 }}>⛋</span>
            <span style={{
              fontFamily: 'var(--font-display)',
              fontSize: '1.1rem',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              color: '#000000'
            }}>
              PLOTCHAIN
            </span>
            <span className="metadata-tiny" style={{
              background: '#000000',
              color: '#FFFFFF',
              padding: '2px 8px',
              borderRadius: '99px',
              fontSize: '0.6rem'
            }}>
              {live ? 'Stellar Testnet' : 'Sandbox Mode'}
            </span>
          </div>

          {/* Connection Profile Details */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {walletAddress && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.75rem',
                color: 'var(--text-secondary)'
              }}>
                <Wallet size={12} />
                <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                  {walletAddress.substring(0, 6)}...{walletAddress.substring(walletAddress.length - 4)}
                </span>
              </div>
            )}

            {userProfile && (
              <div className="badge badge-success" style={{ fontSize: '0.65rem', background: '#000000', color: '#FFFFFF', borderColor: '#000000' }}>
                {userProfile.role === 2 ? 'Inspector Admin' : userProfile.role === 1 ? 'Seller' : 'Buyer'}
                <span style={{ opacity: 0.7, marginLeft: '4px' }}>
                  ({userProfile.status === 1 ? 'Verified' : 'Pending'})
                </span>
              </div>
            )}

            <button
              onClick={handleRefresh}
              className="btn btn-secondary"
              style={{ padding: '0.4rem', borderRadius: '50%', width: '28px', height: '28px' }}
              title="Sync Ledger"
            >
              <RefreshCw size={12} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="container" style={{ flex: 1, padding: '1.5rem 0' }}>
        
        {/* Simulator Toggle Bar */}
        {!live && (
          <div style={{
            background: '#FFFFFF',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            padding: '0.75rem 1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Key size={14} style={{ color: 'var(--text-secondary)' }} />
              <span className="metadata-tiny">Sandbox Simulator</span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                onClick={() => handleSimulateAccount('inspector')}
                className={`btn btn-secondary ${demoRole === 'inspector' ? 'active' : ''}`}
                style={{
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  background: demoRole === 'inspector' ? '#000000' : 'transparent',
                  color: demoRole === 'inspector' ? '#FFFFFF' : '#000000',
                  borderColor: demoRole === 'inspector' ? '#000000' : 'var(--border-color)',
                }}
              >
                Gov Inspector
              </button>
              <button
                onClick={() => handleSimulateAccount('seller')}
                className={`btn btn-secondary ${demoRole === 'seller' ? 'active' : ''}`}
                style={{
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  background: demoRole === 'seller' ? '#000000' : 'transparent',
                  color: demoRole === 'seller' ? '#FFFFFF' : '#000000',
                  borderColor: demoRole === 'seller' ? '#000000' : 'var(--border-color)',
                }}
              >
                Jane Seller
              </button>
              <button
                onClick={() => handleSimulateAccount('buyer')}
                className={`btn btn-secondary ${demoRole === 'buyer' ? 'active' : ''}`}
                style={{
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  background: demoRole === 'buyer' ? '#000000' : 'transparent',
                  color: demoRole === 'buyer' ? '#FFFFFF' : '#000000',
                  borderColor: demoRole === 'buyer' ? '#000000' : 'var(--border-color)',
                }}
              >
                John Buyer
              </button>
            </div>
          </div>
        )}

        {/* Loading Spinner */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
              <RefreshCw className="animate-spin" size={24} style={{ color: '#000000' }} />
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600 }}>Syncing Ledger...</p>
            </div>
          </div>
        ) : needsRegistration ? (
          <RegisterModal 
            walletAddress={walletAddress} 
            onRegisterSuccess={() => loadLedgerData(walletAddress)} 
          />
        ) : (
          /* Redesigned Dashboard View combining everything */
          userProfile.role === 2 ? (
            <GovernmentDashboard 
              walletAddress={walletAddress} 
              lands={lands} 
              usersList={usersList}
              onRefresh={handleRefresh}
              selectedLand={selectedLand}
              onFocusLand={handleFocusLand}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          ) : (
            <CitizenDashboard 
              userProfile={userProfile} 
              walletAddress={walletAddress} 
              lands={lands} 
              selectedLand={selectedLand}
              onRefresh={handleRefresh} 
              onFocusLand={handleFocusLand}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          )
        )}
      </main>

      {/* Minimal Footer */}
      <footer style={{
        background: '#FFFFFF',
        borderTop: '1px solid var(--border-color)',
        padding: '1rem 0 2rem 0',
        textAlign: 'center',
        fontSize: '0.75rem',
        color: 'var(--text-muted)'
      }}>
        <div className="container">
          <p>© {new Date().getFullYear()} PLOTCHAIN REGISTRY. SOROBAN NETWORK SMART CONTRACT LAYER.</p>
        </div>
      </footer>

    </div>
  );
}
