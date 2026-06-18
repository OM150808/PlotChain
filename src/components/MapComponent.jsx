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

    // Initialize map centered at New Delhi/India default
    const defaultCenter = [28.6139, 77.2090];
    const map = L.map(mapContainerRef.current, {
      zoomControl: false, // minimalist map control overrides
      scrollWheelZoom: true,
    }).setView(defaultCenter, 5);

    // Monochromatic Light Mode Tiles (CartoDB Positron)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 20
    }).addTo(map);

    mapInstanceRef.current = map;

    // Handle map clicks for registering coordinates
    if (!viewOnly && onSelectCoordinates) {
      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        
        // Remove existing temporary click marker
        if (markersRef.current['temp']) {
          map.removeLayer(markersRef.current['temp']);
        }

        // High contrast black pin for selection
        const selectIcon = new L.Icon({
          iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-black.png',
          shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
          iconSize: [25, 41],
          iconAnchor: [12, 41],
          popupAnchor: [1, -34],
          shadowSize: [41, 41]
        });

        const tempMarker = L.marker([lat, lng], { icon: selectIcon })
          .addTo(map)
          .bindPopup(`<div style="color: #000000; font-family: 'Inter', sans-serif; font-size: 0.75rem; font-weight: 700; padding: 2px;">SELECTION COORDINATES:<br/>${lat.toFixed(6)}, ${lng.toFixed(6)}</div>`)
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

    // Custom Monochromatic high-contrast markers
    // Available = Black, PendingApproval = Gold, Sold = Grey
    const getIcon = (status) => {
      let color = 'black';
      if (status === 1) color = 'gold'; // Pending approval
      if (status === 2) color = 'grey'; // Sold
      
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
      let lat = 28.6139;
      let lng = 77.2090;
      
      if (land.location) {
        const parts = land.location.split(',');
        if (parts.length === 2) {
          lat = parseFloat(parts[0]);
          lng = parseFloat(parts[1]);
        }
      } else {
        // Offset to prevent direct overlapping
        lat += (land.land_id * 0.25) % 4;
        lng += (land.land_id * 0.35) % 5;
      }

      if (isNaN(lat) || isNaN(lng)) return;

      const statusText = land.status === 0 ? 'AVAILABLE' : land.status === 1 ? 'PENDING APPROVAL' : 'SOLD';
      const costXLM = (Number(land.cost) / 100).toFixed(1);

      const popupHtml = `
        <div style="font-family: 'Inter', sans-serif; color: #000000; min-width: 150px; padding: 4px;">
          <h4 style="margin: 0 0 4px 0; font-family: 'Outfit'; color: #000000; font-weight: 800; font-size: 0.85rem;">PLOT #${land.land_id}</h4>
          <p style="margin: 0 0 6px 0; font-size: 0.65rem; color: #666666; font-weight: 500; font-family: monospace;">
            Owner: ${land.current_owner.substring(0, 8)}...
          </p>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-weight: bold;">
            <span style="font-size: 0.8rem; color: #000000;">${costXLM} XLM</span>
            <span style="font-size: 0.55rem; padding: 2px 6px; border-radius: 4px; background: #000000; color: #FFFFFF; font-weight: 700;">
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

    // Zoom and pan to selected land
    if (selectedLand) {
      let sLat = 28.6139;
      let sLng = 77.2090;
      if (selectedLand.location) {
        const parts = selectedLand.location.split(',');
        if (parts.length === 2) {
          sLat = parseFloat(parts[0]);
          sLng = parseFloat(parts[1]);
        }
      }

      if (!isNaN(sLat) && !isNaN(sLng)) {
        map.setView([sLat, sLng], 8);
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
          borderRadius: '24px',
          overflow: 'hidden',
          zIndex: 1
        }} 
      />
      {!viewOnly && (
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          background: '#FFFFFF',
          color: '#000000',
          padding: '6px 12px',
          borderRadius: '99px',
          fontSize: '0.65rem',
          fontWeight: 800,
          pointerEvents: 'none',
          zIndex: 999,
          border: '1px solid rgba(0,0,0,0.08)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
        }}>
          📍 CLICK MAP FOR COORDS
        </div>
      )}
    </div>
  );
}
