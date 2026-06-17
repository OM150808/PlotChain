import React, { useState } from 'react';
import { Plus, Tag, RefreshCw, Layers, MapPin, Landmark, Loader2, ArrowRight } from 'lucide-react';
import { addLand, requestLandPurchase, uploadMetadataToIPFS } from '../services/stellarService';
import MapComponent from './MapComponent';

export default function CitizenDashboard({ userProfile, walletAddress, lands, onRefresh, onFocusLand }) {
  const isSeller = userProfile.role === 1; // 1 = Seller, 0 = Buyer
  
  // Seller State
  const [cost, setCost] = useState('');
  const [size, setSize] = useState('');
  const [coords, setCoords] = useState('');
  const [documentDeed, setDocumentDeed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Map Selected Coordinate state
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
      // Upload metadata to IPFS (via Pinata / Mock)
      const landMeta = {
        description: `Land parcel registered by ${userProfile.name}`,
        coordinates: coords,
        size_sq_ft: size,
        price_stroops: cost,
        originalOwner: walletAddress,
        documentHash: documentDeed ? 'QmDeedUploadedFileHashMock' : 'QmNoDeedAttached'
      };

      const ipfsHash = await uploadMetadataToIPFS(landMeta);

      // Call contract method `add_land`
      const newLandId = await addLand(walletAddress, BigInt(cost), ipfsHash);

      setSuccessMsg(`Land Parcel #${newLandId} registered successfully! Cost: ${cost} Stroops.`);
      setCost('');
      setSize('');
      setCoords('');
      setDocumentDeed(null);
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to list land parcel on blockchain.');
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
      setSuccessMsg(`Purchase request for Land #${landId} submitted to Gov Inspector for approval.`);
      onRefresh();
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to request purchase.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Messages */}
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

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr',
        gap: '2rem',
        alignItems: 'start'
      }}>
        
        {/* LEFT COLUMN: LISTING FORM (SELLER) OR BROWSE (BUYER) */}
        {isSeller ? (
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <Plus size={20} className="text-primary" />
              <h3>Register New Land Parcel</h3>
            </div>

            <form onSubmit={handleListLand} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label htmlFor="cost-input" style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Sale Price (Stroops)
                  </label>
                  <input
                    id="cost-input"
                    type="number"
                    placeholder="e.g. 50000"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '0.65rem',
                      color: '#fff'
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="size-input" style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                    Size (Sq. Ft.)
                  </label>
                  <input
                    id="size-input"
                    type="number"
                    placeholder="e.g. 1500"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '0.65rem',
                      color: '#fff'
                    }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="coords-input" style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                  Geographic Coordinates (Lat, Lng)
                </label>
                <input
                  id="coords-input"
                  type="text"
                  placeholder="Click on the map or enter Lat, Lng"
                  value={coords}
                  onChange={(e) => setCoords(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.65rem',
                    color: '#fff'
                  }}
                />
              </div>

              <div>
                <label htmlFor="deed-input" style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                  Property Deed/Documents
                </label>
                <input
                  id="deed-input"
                  type="file"
                  onChange={(e) => setDocumentDeed(e.target.files[0])}
                  style={{
                    width: '100%',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.5rem',
                    color: 'var(--text-secondary)',
                    fontSize: '0.85rem'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary"
                style={{ width: '100%', marginTop: '0.5rem' }}
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    Broadcasting Land Parcel...
                  </>
                ) : (
                  'List Property on Blockchain'
                )}
              </button>
            </form>
          </div>
        ) : (
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifySelf: 'start', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <Landmark size={20} className="text-primary" />
              <h3>Lands Available for Purchase</h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {lands.filter(l => l.status === 0).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                  No land parcels currently listed for sale.
                </div>
              ) : (
                lands.filter(l => l.status === 0).map(land => (
                  <div key={land.land_id} className="glass-panel" style={{
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    background: 'rgba(255,255,255,0.01)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '1rem', fontWeight: 'bold' }}>Land Parcel #{land.land_id}</span>
                      <span className="badge badge-success">Available</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      <span>Seller Wallet: <span style={{ fontFamily: 'monospace' }}>{land.current_owner}</span></span>
                      <span>Coordinates: <span style={{ fontFamily: 'monospace' }}>{land.location || 'Interactive Plot'}</span></span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                      <span style={{ color: 'var(--color-success)', fontWeight: 'bold', fontSize: '1.1rem' }}>
                        {land.cost.toString()} Stroops
                      </span>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => onFocusLand(land)}
                          className="btn btn-secondary"
                          style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                        >
                          Find on Map
                        </button>
                        <button
                          onClick={() => handleRequestPurchase(land.land_id)}
                          disabled={loading}
                          className="btn btn-primary"
                          style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                        >
                          Request Purchase
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* RIGHT COLUMN: MAP VIEW */}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '450px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>Property Coordinates Map View</h4>
            <button
              onClick={onRefresh}
              className="btn btn-secondary"
              style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}
            >
              <RefreshCw size={12} />
              Sync Ledger
            </button>
          </div>
          
          <div style={{ flex: 1, borderRadius: '8px', overflow: 'hidden' }}>
            <MapComponent 
              lands={lands} 
              onSelectCoordinates={isSeller ? handleCoordsSelected : null} 
              viewOnly={!isSeller}
            />
          </div>
        </div>

      </div>

      {/* MY PROPERTIES GRID */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
          <Layers size={20} className="text-primary" />
          <h3>My Registered Lands & Purchase Requests</h3>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
          gap: '1rem'
        }}>
          {lands.filter(l => l.current_owner === walletAddress || l.pending_buyer === walletAddress).length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
              No land records associated with your wallet address.
            </div>
          ) : (
            lands.filter(l => l.current_owner === walletAddress || l.pending_buyer === walletAddress).map(land => {
              const isOwner = land.current_owner === walletAddress;
              return (
                <div key={land.land_id} className="glass-panel" style={{
                  padding: '1.25rem',
                  background: isOwner ? 'rgba(59, 130, 246, 0.03)' : 'rgba(245, 158, 11, 0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 'bold' }}>Land Parcel #{land.land_id}</span>
                    <span className={`badge ${
                      land.status === 0 ? 'badge-success' : land.status === 1 ? 'badge-pending' : 'badge-danger'
                    }`}>
                      {land.status === 0 ? 'Available' : land.status === 1 ? 'Pending Transfer' : 'Sold'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <span>Owner: <span style={{ fontFamily: 'monospace' }}>{land.current_owner}</span></span>
                    {land.pending_buyer && (
                      <span>Pending Buyer: <span style={{ fontFamily: 'monospace' }}>{land.pending_buyer}</span></span>
                    )}
                    <span>Value: <span style={{ color: 'var(--color-success)', fontWeight: 'bold' }}>{land.cost.toString()} Stroops</span></span>
                  </div>

                  <button
                    onClick={() => onFocusLand(land)}
                    className="btn btn-secondary"
                    style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem', marginTop: '0.5rem' }}
                  >
                    Locate Parcel
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
}
