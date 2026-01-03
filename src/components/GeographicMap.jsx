import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Building2, Server, Activity, AlertCircle } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './GeographicMap.css';
import { useEffect } from 'react';

// Fix for default marker icons in React-Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom marker icons based on organization health
const createCustomIcon = (status) => {
  const color = status === 'good' ? '#10b981' : 
                status === 'warning' ? '#f59e0b' : 
                status === 'critical' ? '#ef4444' : '#6b7280';
  
  const svgIcon = `
    <svg width="32" height="42" viewBox="0 0 32 42" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 0C7.163 0 0 7.163 0 16c0 13 16 26 16 26s16-13 16-26C32 7.163 24.837 0 16 0z" fill="${color}"/>
      <circle cx="16" cy="16" r="8" fill="white"/>
      <text x="16" y="20" text-anchor="middle" font-size="12" font-weight="bold" fill="${color}">O</text>
    </svg>
  `;
  
  return L.divIcon({
    html: svgIcon,
    className: 'custom-marker',
    iconSize: [32, 42],
    iconAnchor: [16, 42],
    popupAnchor: [0, -42]
  });
};

// Component to auto-fit bounds
function FitBounds({ locations }) {
  const map = useMap();
  
  useEffect(() => {
    if (locations.length > 0) {
      const bounds = locations.map(loc => [loc.lat, loc.lng]);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 13 });
    }
  }, [locations, map]);
  
  return null;
}

function GeographicMap({ organizations, onOrganizationClick }) {
  // Map organizations to geographic locations
  // In a real scenario, this would come from the API or organization data
  const organizationLocations = organizations.map((org, index) => {
    // Sample locations around the world (you would get these from your actual data)
    const sampleLocations = [
      { lat: 37.7749, lng: -122.4194, city: 'San Francisco, CA' },
      { lat: 40.7128, lng: -74.0060, city: 'New York, NY' },
      { lat: 51.5074, lng: -0.1278, city: 'London, UK' },
      { lat: 35.6762, lng: 139.6503, city: 'Tokyo, Japan' },
      { lat: -33.8688, lng: 151.2093, city: 'Sydney, Australia' },
      { lat: 48.8566, lng: 2.3522, city: 'Paris, France' },
      { lat: 52.5200, lng: 13.4050, city: 'Berlin, Germany' },
      { lat: 19.4326, lng: -99.1332, city: 'Mexico City, Mexico' },
      { lat: 1.3521, lng: 103.8198, city: 'Singapore' },
      { lat: 55.7558, lng: 37.6173, city: 'Moscow, Russia' },
    ];
    
    // MCE organization should be located in India
    let location;
    if (org.organization && org.organization.toUpperCase() === 'MCE') {
      location = { lat: 13.0365, lng: 80.2075, city: 'Gandhi Nagar Street, Chennai' };
    } else {
      location = sampleLocations[index % sampleLocations.length];
    }
    
    return {
      ...org,
      ...location,
      health: org.status || 'good'
    };
  });

  const defaultCenter = [20, 0]; // Center of the world
  const defaultZoom = 2;

  const getStatusIcon = (status) => {
    if (status === 'good') return '✓';
    if (status === 'warning') return '⚠';
    if (status === 'critical') return '✕';
    return '?';
  };

  const onlinePercent = (org) => {
    return org.totalSystems > 0 
      ? Math.round((org.onlineSystems / org.totalSystems) * 100) 
      : 0;
  };

  return (
    <div className="geographic-map-container">
      <MapContainer
        center={defaultCenter}
        zoom={defaultZoom}
        style={{ height: '100%', width: '100%', borderRadius: 'var(--radius-lg)' }}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {organizationLocations.length > 0 && (
          <FitBounds locations={organizationLocations} />
        )}
        
        {organizationLocations.map((org, index) => (
          <Marker
            key={index}
            position={[org.lat, org.lng]}
            icon={createCustomIcon(org.health)}
            eventHandlers={{
              click: () => onOrganizationClick && onOrganizationClick(org.organization)
            }}
          >
            <Popup>
              <div className="map-popup">
                <div className="map-popup-header">
                  <Building2 size={20} className="popup-icon" />
                  <h3>{org.organization}</h3>
                </div>
                
                <div className="map-popup-body">
                  <div className="popup-location">
                    <span className="popup-label">Location:</span>
                    <span className="popup-value">{org.city}</span>
                  </div>
                  
                  <div className="popup-status">
                    <span className="popup-label">Status:</span>
                    <span className={`popup-badge status-${org.health}`}>
                      {getStatusIcon(org.health)} {org.health.toUpperCase()}
                    </span>
                  </div>
                  
                  <div className="popup-metric">
                    <Server size={16} />
                    <span className="popup-label">Total Systems:</span>
                    <span className="popup-value-bold">{org.totalSystems}</span>
                  </div>
                  
                  <div className="popup-metrics-grid">
                    <div className="popup-metric-item online">
                      <Activity size={14} />
                      <span>{org.onlineSystems} Online</span>
                    </div>
                    <div className="popup-metric-item offline">
                      <AlertCircle size={14} />
                      <span>{org.offlineSystems} Offline</span>
                    </div>
                  </div>
                  
                  <div className="popup-availability">
                    <span className="popup-label">Availability:</span>
                    <div className="popup-progress">
                      <div 
                        className="popup-progress-fill"
                        style={{ 
                          width: `${onlinePercent(org)}%`,
                          backgroundColor: onlinePercent(org) >= 90 ? 'var(--success)' : 
                                          onlinePercent(org) >= 70 ? 'var(--warning)' : 'var(--danger)'
                        }}
                      />
                    </div>
                    <span className="popup-value-bold">{onlinePercent(org)}%</span>
                  </div>
                </div>
                
                <button 
                  className="popup-button"
                  onClick={() => onOrganizationClick && onOrganizationClick(org.organization)}
                >
                  View Dashboard →
                </button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export default GeographicMap;
