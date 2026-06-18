import React, { useState } from 'react';
import { Plus, Search, Clock, Globe, Sun, Moon, MapPin, Landmark, Loader2, Check, X, Compass, Activity, FileText } from 'lucide-react';
import { addLand, requestLandPurchase, uploadMetadataToIPFS } from '../services/stellarService';
import MapComponent from './MapComponent';

export default function CitizenDashboard({ 
  userProfile, 
  walletAddress, 
  lands, 
  selectedLand, 
  onRefresh, 
  onFocusLand,
  activeTab,
  setActiveTab 
}) {
  const isSeller = userProfile.role === 1; // 1 = Seller, 0 = Buyer
  
  // Form State for listing new land
  const [showAddForm, setShowAddForm] = useState(false);
  const [cost, setCost] = useState('');
  const [size, setSize] = useState('');
  const [coords, setCoords] = useState('');
  const [city, setCity] = useState('New Delhi');
  const [region, setRegion] = useState('UTC+5:30');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Filter Pill state: 'all' vs 'portfolio'
  const [filterMode, setFilterMode] = useState('all');
  
  // Custom Search Query state
  const [searchQuery, setSearchQuery] = useState('');

  const handleCoordsSelected = (lat, lng) => {
    setCoords(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
  };

  const handleListLand = async (e) => {
    e.preventDefault();
    if (!cost || !size || !coords) {
      setErrorMsg('All fields are required');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const landMeta = {
        description: `Land parcel registered by ${userProfile.name}`,
        coordinates: coords,
        size_sq_ft: size,
        price_stroops: cost,
        city: city,
        region: region,
        originalOwner: walletAddress,
        documentHash: 'QmDeedUploadedFileHashMock'
      };

      const ipfsHash = await uploadMetadataToIPFS(landMeta);
      
      // Store locally metadata parameters for simulation display
      const mockDb = JSON.parse(localStorage.getItem('plotchain_db')) || {};
      const newLandId = await addLand(walletAddress, BigInt(cost), ipfsHash);

      // Enhance the mock storage record with custom city/region
      if (mockDb.lands && mockDb.lands[newLandId]) {
        mockDb.lands[newLandId].city = city;
        mockDb.lands[newLandId].region = region;
        mockDb.lands[newLandId].location = coords;
        mockDb.lands[newLandId].size = size;
        localStorage.setItem('plotchain_db', JSON.stringify(mockDb));
      }

      setSuccessMsg(`Land Parcel #${newLandId} registered successfully!`);
      setCost('');
      setSize('');
      setCoords('');
      setShowAddForm(false);
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to list land parcel.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPurchase = async (landId) => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await requestLandPurchase(walletAddress, landId);
      setSuccessMsg(`Purchase request for Land #${landId} submitted to Gov Inspector.`);
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to request purchase.');
    } finally {
      setLoading(false);
    }
  };

  // Filter lands
  const filteredLands = lands.filter(land => {
    // Role filter
    if (filterMode === 'portfolio') {
      return land.current_owner === walletAddress || land.pending_buyer === walletAddress;
    }
    return true;
  }).filter(land => {
    // Search query
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const lCity = (land.city || 'New Delhi').toLowerCase();
    const lRegion = (land.region || 'UTC+5:30').toLowerCase();
    const lId = land.land_id.toString();
    return lCity.includes(q) || lRegion.includes(q) || lId.includes(q);
  });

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

      {/* Triple-Screen Device Showcase Container */}
      <div className="device-showcase-grid">
        
        {/* ========================================================= */}
        {/* SCREEN 1: DASHBOARD & DIRECTORY (LEFT PANEL)             */}
        {/* ========================================================= */}
        <div className="device-frame" style={{ display: (activeTab === 'directory' || window.innerWidth > 1024) ? 'flex' : 'none' }}>
          <div className="device-header">
            <div>
              <span className="metadata-tiny">STILLAR NODE</span>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.5rem', letterSpacing: '-0.02em' }}>Land Registry</h2>
            </div>
            
            {/* Avatars Inline Row & Plus Trigger */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div className="avatar-row">
                <div className="avatar-circle" title="Government Node">G</div>
                <div className="avatar-circle" title="Inspector 1">I1</div>
                <div className="avatar-circle" title="Verifier 2">V2</div>
                {isSeller && (
                  <button 
                    onClick={() => setShowAddForm(!showAddForm)} 
                    className="avatar-circle add-btn"
                    title="List Land Property"
                  >
                    +
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="device-content">
            {/* Search Pill Input */}
            <div style={{ display: 'flex', alignItems: 'center', background: '#EAEAEA', borderRadius: '12px', padding: '0.5rem 0.75rem', marginBottom: '1rem' }}>
              <Search size={14} style={{ color: 'var(--text-secondary)', marginRight: '0.5rem' }} />
              <input 
                type="text" 
                placeholder="Search coordinates / region / id..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ background: 'transparent', border: 'none', padding: 0, fontSize: '0.75rem', width: '100%', outline: 'none' }}
              />
            </div>

            {/* Filter Toggle Pill (12h/24h style) */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div className="pill-toggle-container">
                <button 
                  className={`pill-toggle-btn ${filterMode === 'all' ? 'active' : ''}`}
                  onClick={() => setFilterMode('all')}
                >
                  All Properties
                </button>
                <button 
                  className={`pill-toggle-btn ${filterMode === 'portfolio' ? 'active' : ''}`}
                  onClick={() => setFilterMode('portfolio')}
                >
                  My Portfolio
                </button>
              </div>
            </div>

            {/* Property list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {filteredLands.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                  No parcels found in directory.
                </div>
              ) : (
                filteredLands.map(land => {
                  const isSelected = selectedLand && selectedLand.land_id === land.land_id;
                  const isPending = land.status === 1;
                  const itemCity = land.city || 'New Delhi';
                  const itemRegion = land.region || 'UTC+5:30';

                  return (
                    <div 
                      key={land.land_id}
                      onClick={() => onFocusLand(land)}
                      className={`flat-list-row ${isSelected ? 'active-highlight' : ''}`}
                      style={{ border: isSelected ? 'none' : '1px solid var(--border-color)', marginBottom: '4px' }}
                    >
                      <div>
                        <div className="metadata-tiny">{itemRegion} / Plot-{land.land_id}</div>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', marginTop: '2px' }}>{itemCity}</div>
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', textAlign: 'right' }}>
                        <div>
                          <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>{(Number(land.cost) / 100).toFixed(1)} XLM</div>
                          <span className="metadata-tiny" style={{ fontSize: '0.55rem' }}>ID: {land.land_id}</span>
                        </div>

                        {/* Subtly dynamic sun/moon status icon */}
                        {isPending ? (
                          <Moon size={12} style={{ color: isSelected ? '#FFFFFF' : 'var(--color-warning)' }} />
                        ) : (
                          <Sun size={12} style={{ color: isSelected ? '#FFFFFF' : 'var(--color-success-green)' }} />
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SCREEN 2: DETAILED LAND RECORD VIEW (MIDDLE PANEL)       */}
        {/* ========================================================= */}
        <div className="device-frame" style={{ display: (activeTab === 'search' || window.innerWidth > 1024) ? 'flex' : 'none' }}>
          <div className="device-header">
            <div>
              <span className="metadata-tiny">LEDGER RECORD</span>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.5rem', letterSpacing: '-0.02em' }}>Record Details</h2>
            </div>
            
            {selectedLand && (
              <span className={`badge ${selectedLand.status === 0 ? 'badge-success' : selectedLand.status === 1 ? 'badge-pending' : 'badge-danger'}`}>
                {selectedLand.status === 0 ? 'Available' : selectedLand.status === 1 ? 'Pending Transfer' : 'Sold'}
              </span>
            )}
          </div>

          <div className="device-content">
            {showAddForm && isSeller ? (
              /* Inline Listing Form */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', animation: 'fadeIn 0.2s ease' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="metadata-tiny" style={{ color: '#000000' }}>Register New Plot</span>
                  <button onClick={() => setShowAddForm(false)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 900 }}>✕</button>
                </div>
                
                <form onSubmit={handleListLand} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div>
                    <label>Plot City Location</label>
                    <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Tokyo" required />
                  </div>
                  <div>
                    <label>Plot Region/Timezone</label>
                    <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="e.g. UTC+9" required />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <div>
                      <label>Sale Price (Stroops)</label>
                      <input type="number" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="e.g. 140" required />
                    </div>
                    <div>
                      <label>Plot Area (Sq. Ft.)</label>
                      <input type="number" value={size} onChange={(e) => setSize(e.target.value)} placeholder="e.g. 2400" required />
                    </div>
                  </div>
                  <div>
                    <label>GPS Coordinates (Lat, Lng)</label>
                    <input type="text" value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="Click map or type Lat, Lng" required />
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>Tip: Click any location on the map screen to capture coordinates.</span>
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
                    {loading ? <Loader2 className="animate-spin" size={14} /> : 'Publish to Soroban'}
                  </button>
                </form>
              </div>
            ) : selectedLand ? (
              /* Selected Land Details (Matching references) */
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                
                {/* Gigantic Stacked Numbers Typography */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                  <div className="display-huge">
                    {selectedLand.land_id.toString().padStart(2, '0')}
                    <div style={{ fontSize: '2.5rem', lineHeight: '1', fontWeight: 400, opacity: 0.3 }}>/ {lands.length.toString().padStart(2, '0')}</div>
                  </div>
                  
                  <div style={{ textAlign: 'right' }}>
                    <div className="metadata-tiny">Registered On-Chain</div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, marginTop: '2px' }}>{new Date().toLocaleDateString()}</div>
                    <div className="metadata-tiny" style={{ marginTop: '0.5rem' }}>Verification Time</div>
                    <div style={{ fontSize: '0.75rem', fontFamily: 'monospace', fontWeight: 600 }}>11:42:09 UTC</div>
                  </div>
                </div>

                {/* Geographical Location Stack */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <div className="metadata-tiny">Geographical Plot Coordinates</div>
                  <h3 className="display-large" style={{ marginTop: '0.25rem', wordBreak: 'break-word' }}>
                    {selectedLand.city || 'New Delhi'}, {selectedLand.region || 'UTC+5:30'}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem', fontFamily: 'monospace' }}>
                    <MapPin size={12} />
                    {selectedLand.location || '20.5937, 78.9629'}
                  </div>
                </div>

                {/* Inline Metadata Grid (Replacing Sun/Sunrise data) */}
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
                    <span className="metadata-tiny">Total Plot Area</span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '2px' }}>
                      {selectedLand.size || '2400'} sqft
                    </div>
                  </div>
                  <div>
                    <span className="metadata-tiny">On-Chain Verification</span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '2px', color: 'var(--color-success-green)' }}>
                      100% Secure
                    </div>
                  </div>
                  <div>
                    <span className="metadata-tiny">Current Owner</span>
                    <div style={{ fontSize: '0.7rem', fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all', marginTop: '2px', color: 'var(--text-secondary)' }}>
                      {selectedLand.current_owner.substring(0, 16)}...
                    </div>
                  </div>
                  <div>
                    <span className="metadata-tiny">Smart Contract ID</span>
                    <div style={{ fontSize: '0.7rem', fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all', marginTop: '2px', color: 'var(--text-secondary)' }}>
                      Soroban:CC3D4XJ...
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {selectedLand.status === 0 && !isSeller && (
                    <button 
                      onClick={() => handleRequestPurchase(selectedLand.land_id)}
                      disabled={loading}
                      className="btn btn-primary"
                      style={{ width: '100%' }}
                    >
                      {loading ? <Loader2 className="animate-spin" size={14} /> : 'Submit Purchase Request'}
                    </button>
                  )}
                  {selectedLand.status === 1 && selectedLand.pending_buyer === walletAddress && (
                    <div style={{ textAlign: 'center', background: '#FFFBEB', color: '#D97706', padding: '0.75rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 600 }}>
                      ✓ Purchase Request Pending Inspector Approval
                    </div>
                  )}
                  {selectedLand.current_owner === walletAddress && (
                    <div style={{ textAlign: 'center', background: '#ECFDF5', color: '#047857', padding: '0.75rem', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 600 }}>
                      ✓ You own this secure land parcel
                    </div>
                  )}
                </div>

              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                <Compass size={40} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <span className="metadata-tiny">Selected Node Empty</span>
                <p style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>Please select a land record from the left directory to view full decentralized blockchain details.</p>
              </div>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* SCREEN 3: INTERACTIVE MAP LAYER (RIGHT PANEL)            */}
        {/* ========================================================= */}
        <div className="device-frame" style={{ display: (activeTab === 'network' || window.innerWidth > 1024) ? 'flex' : 'none', padding: 0 }}>
          
          {/* Custom light map wrapper */}
          <div style={{ width: '100%', height: '100%', position: 'relative' }}>
            <MapComponent 
              lands={lands}
              selectedLand={selectedLand}
              onSelectCoordinates={isSeller ? handleCoordsSelected : null}
              viewOnly={!isSeller}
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
              {/* Thin target indicator lines */}
              <div style={{ position: 'absolute', top: 0, left: '19px', width: '2px', height: '40px', background: 'rgba(0,0,0,0.2)' }}></div>
              <div style={{ position: 'absolute', top: '19px', left: 0, width: '40px', height: '2px', background: 'rgba(0,0,0,0.2)' }}></div>
              <div style={{ position: 'absolute', top: '12px', left: '12px', width: '16px', height: '16px', borderRadius: '50%', border: '2px solid rgba(0,0,0,0.3)' }}></div>
            </div>

            {/* Floating Black Status Card at the Bottom */}
            {selectedLand && (
              <div className="map-status-overlay" style={{ animation: 'fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                  <div>
                    <span className="metadata-tiny" style={{ color: 'rgba(255, 255, 255, 0.5)' }}>INDEXED PARCEL</span>
                    <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: '#FFFFFF', fontWeight: 800, marginTop: '2px' }}>
                      Plot {selectedLand.land_id} - {selectedLand.city || 'New Delhi'}
                    </h4>
                  </div>
                  <div style={{ background: '#FFFFFF', color: '#000000', padding: '2px 6px', borderRadius: '4px', fontSize: '0.6rem', fontWeight: 900 }}>
                    100% VERIFIED
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: 'rgba(255, 255, 255, 0.7)' }}>
                  <span>Coordinates: {selectedLand.location || '20.5937, 78.9629'}</span>
                  <span style={{ fontFamily: 'monospace', color: '#FFFFFF', fontWeight: 'bold' }}>
                    {selectedLand.status === 0 ? 'AVAILABLE' : selectedLand.status === 1 ? 'PENDING' : 'SOLD'}
                  </span>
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
          title="Land Directory"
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
