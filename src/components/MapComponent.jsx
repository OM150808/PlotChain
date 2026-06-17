import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function MapComponent({ lands, selectedLand, onSelectCoordinates, viewOnly = false }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Fix default marker icon path issue in Leaflet + Vite
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });

    // Initialize map
    const defaultCenter = [20.5937, 78.9629]; // Center of India
    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView(defaultCenter, 5);

    // Dark Mode Tiles (CartoDB Dark Matter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 20
    }).addTo(map);

    mapInstanceRef.current = map;

    // Handle map clicks for registering coordinates
    if (!viewOnly && onSelectCoordinates) {
      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        
        // Remove existing temporary click marker if exists
        if (markersRef.current['temp']) {
          map.removeLayer(markersRef.current['temp']);
        }

        // Add a yellow neon marker for selection
        const selectIcon = new L.Icon({
          iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-yellow.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
          iconSize: [25, 41],
          iconAnchor: [12, 41],
          popupAnchor: [1, -34],
          shadowSize: [41, 41]
        });

        const tempMarker = L.marker([lat, lng], { icon: selectIcon })
          .addTo(map)
          .bindPopup(`<div style="color: #111; font-weight: 600;">Selected Location:<br/>Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}</div>`)
          .openPopup();

        markersRef.current['temp'] = tempMarker;
        onSelectCoordinates(lat, lng);
      });
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [viewOnly, onSelectCoordinates]);

  // Update Markers when lands array changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear existing land markers
    Object.keys(markersRef.current).forEach(key => {
      if (key !== 'temp' && markersRef.current[key]) {
        map.removeLayer(markersRef.current[key]);
      }
    });

    // Custom Icons for different land status
    // Available = Blue, PendingApproval = Yellow, Sold = Green
    const getIcon = (status) => {
      let color = 'blue';
      if (status === 1) color = 'gold'; // Pending
      if (status === 2) color = 'green'; // Sold
      
      return new L.Icon({
        iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${color}.png`,
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      });
    };

    // Plot each land parcel
    lands.forEach(land => {
      // Parse coordinates from metadata or generate random center if mock/invalid
      let lat = 20.5937;
      let lng = 78.9629;
      
      if (land.location) {
        const parts = land.location.split(',');
        if (parts.length === 2) {
          lat = parseFloat(parts[0]);
          lng = parseFloat(parts[1]);
        }
      } else {
        // Fallback offset based on ID to avoid perfect overlap
        lat += (land.land_id * 0.15) % 3;
        lng += (land.land_id * 0.2) % 4;
      }

      if (isNaN(lat) || isNaN(lng)) return;

      const statusText = land.status === 0 ? 'Available' : land.status === 1 ? 'Pending Approval' : 'Sold';
      const costXL = (Number(land.cost) / 10_000_000).toFixed(2); // Mock XLM conversion

      const popupHtml = `
        <div style="font-family: 'Inter', sans-serif; color: #1f2937; min-width: 180px;">
          <h4 style="margin: 0 0 4px 0; font-family: 'Outfit'; color: #111827; font-size: 1rem;">Land Parcel #${land.land_id}</h4>
          <p style="margin: 0 0 6px 0; font-size: 0.8rem; color: #6b7280; font-weight: 500;">
            Owner: <span style="font-family: monospace;">${land.current_owner.substring(0, 8)}...</span>
          </p>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-weight: bold;">
            <span style="font-size: 0.85rem; color: #059669;">${land.cost} stroops</span>
            <span style="font-size: 0.75rem; padding: 2px 6px; border-radius: 4px; background: #e5e7eb; color: #374151;">
              ${statusText}
            </span>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: getIcon(land.status) })
        .addTo(map)
        .bindPopup(popupHtml);

      markersRef.current[land.land_id] = marker;
    });

    // Zoom and pan to selected land if one is focused
    if (selectedLand) {
      let sLat = 20.5937;
      let sLng = 78.9629;
      if (selectedLand.location) {
        const parts = selectedLand.location.split(',');
        if (parts.length === 2) {
          sLat = parseFloat(parts[0]);
          sLng = parseFloat(parts[1]);
        }
      }

      if (!isNaN(sLat) && !isNaN(sLng)) {
        map.setView([sLat, sLng], 12);
        const marker = markersRef.current[selectedLand.land_id];
        if (marker) {
          marker.openPopup();
        }
      }
    }
  }, [lands, selectedLand]);

  return (
    <div style={{ position: 'relative', height: '100%', width: '100%', minHeight: '400px' }}>
      <div 
        ref={mapContainerRef} 
        style={{ 
          height: '100%', 
          width: '100%', 
          borderRadius: '12px',
          overflow: 'hidden',
          zIndex: 1
        }} 
      />
      {!viewOnly && (
        <div style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          background: 'rgba(0, 0, 0, 0.85)',
          color: '#fff',
          padding: '6px 12px',
          borderRadius: '6px',
          fontSize: '0.75rem',
          pointerEvents: 'none',
          zIndex: 1000,
          border: '1px solid rgba(255, 255, 255, 0.1)',
          backdropFilter: 'blur(4px)'
        }}>
          📍 Click on the map to choose land coordinates
        </div>
      )}
    </div>
  );
}
