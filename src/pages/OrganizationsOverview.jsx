import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Server, CheckCircle, XCircle, Activity, TrendingUp, LogOut, GripVertical } from 'lucide-react';
import { motion } from 'framer-motion';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import ThemeSwitcher from '../components/ThemeSwitcher';
import GeographicMap from '../components/GeographicMap';
import './OrganizationsOverview.css';

// Sortable Organization Card Component
function SortableOrgCard({ org, navigate, getStatusColor, getStatusIcon }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: org.organization });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: isDragging ? 'grabbing' : 'pointer',
  };

  const onlinePercent = org.totalSystems > 0 
    ? Math.round((org.onlineSystems / org.totalSystems) * 100) 
    : 0;

  const getHealthColor = (percent) => {
    if (percent >= 90) return 'var(--success)';
    if (percent >= 70) return 'var(--warning)';
    return 'var(--danger)';
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="org-card"
    >
      <div className="drag-handle" {...attributes} {...listeners}>
        <GripVertical size={16} />
      </div>
      
      <div className="org-card-content" onClick={() => navigate(`/organization/${org.organization}`)}>
        {/* Header */}
        <div className="org-card-header">
          <div className="org-icon">
            <Building2 size={20} />
          </div>
          <div className="org-name-section">
            <h3>{org.organization}</h3>
            <p>{org.totalSystems} systems</p>
          </div>
          <div 
            className="org-health-badge"
            style={{ 
              background: `linear-gradient(135deg, ${getHealthColor(onlinePercent)}33, ${getHealthColor(onlinePercent)}11)`,
              borderColor: getHealthColor(onlinePercent)
            }}
          >
            {onlinePercent}%
          </div>
        </div>

        {/* Stats */}
        <div className="org-card-stats">
          <div className="org-stat">
            <div className="org-stat-icon" style={{ color: 'var(--success)' }}>
              <CheckCircle size={16} />
            </div>
            <div className="org-stat-info">
              <div className="org-stat-value">{org.onlineSystems}</div>
              <div className="org-stat-label">Online</div>
            </div>
          </div>
          <div className="org-stat">
            <div className="org-stat-icon" style={{ color: 'var(--danger)' }}>
              <XCircle size={16} />
            </div>
            <div className="org-stat-info">
              <div className="org-stat-value">{org.offlineSystems}</div>
              <div className="org-stat-label">Offline</div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="org-progress-bar">
          <div 
            className="org-progress-fill"
            style={{ 
              width: `${onlinePercent}%`,
              background: getHealthColor(onlinePercent)
            }}
          ></div>
        </div>

        {/* Footer */}
        <div className="org-card-footer">
          <div className="org-footer-item">
            <Activity size={14} />
            <span>Last updated: {new Date(org.lastUpdate || Date.now()).toLocaleTimeString()}</span>
          </div>
          <TrendingUp size={14} className="org-arrow" />
        </div>
      </div>
    </div>
  );
}

const OrganizationsOverview = () => {
  const [organizations, setOrganizations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const navigate = useNavigate();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleLogout = () => {
    localStorage.removeItem('isAuthenticated');
    localStorage.removeItem('username');
    navigate('/login');
  };

  useEffect(() => {
    // Fetch all organizations data from the new aggregated endpoint
    const fetchAll = async () => {
      setIsLoading(true);
      try {
        const response = await fetch('http://localhost:5000/api/organizations');
        const data = await response.json();
        
        if (data.organizations && Array.isArray(data.organizations)) {
          setOrganizations(data.organizations);
          setLastUpdate(data.lastUpdate);
        } else {
          setError('Invalid response format');
        }
      } catch (err) {
        console.error('Error fetching organizations:', err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAll();
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setOrganizations((items) => {
        const oldIndex = items.findIndex((item) => item.organization === active.id);
        const newIndex = items.findIndex((item) => item.organization === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'good': return 'var(--success)';
      case 'warning': return 'var(--warning)';
      case 'critical': return 'var(--danger)';
      default: return 'var(--text-tertiary)';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'good': return '✓';
      case 'warning': return '⚠';
      case 'critical': return '✕';
      default: return '?';
    }
  };

  if (isLoading) {
    return (
      <div className="organizations-container">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading organizations...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="organizations-container">
        <div className="error-message">
          <p>❌ Error: {error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="organizations-container">
      <header className="org-header">
        <div className="header-left">
          <Building2 size={32} className="header-icon" />
          <div className="header-content">
            <h1>Autointelli NOC Intelligence</h1>
            <p className="subtitle">All Organizations Overview</p>
          </div>
        </div>
        <div className="header-right">
          <div className="header-actions">
            <ThemeSwitcher />
            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
            >
              <LogOut size={20} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="overview-stats">
        <div className="stat-card">
          <span className="stat-label">Total Organizations</span>
          <span className="stat-value">{organizations.length}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Systems</span>
          <span className="stat-value">
            {organizations.reduce((sum, org) => sum + org.totalSystems, 0)}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Online</span>
          <span className="stat-value online">
            {organizations.reduce((sum, org) => sum + org.onlineSystems, 0)}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Offline</span>
          <span className="stat-value offline">
            {organizations.reduce((sum, org) => sum + org.offlineSystems, 0)}
          </span>
        </div>
      </div>

      {lastUpdate && (
        <div className="last-update-info">
          <Activity size={16} />
          Last updated: {new Date(lastUpdate).toLocaleString()}
        </div>
      )}

      {/* Geographic Map */}
      <div className="map-section">
        <h2 className="section-title">Organization Locations</h2>
        <GeographicMap 
          organizations={organizations} 
          onOrganizationClick={(org) => navigate(`/organization/${org.organization}`)}
        />
      </div>

      {/* Organization Grid with Drag and Drop */}
      <DndContext 
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext 
          items={organizations.map(org => org.organization)}
          strategy={rectSortingStrategy}
        >
          <div className="organizations-grid">
            {organizations.map((org) => (
              <SortableOrgCard
                key={org.organization}
                org={org}
                navigate={navigate}
                getStatusColor={getStatusColor}
                getStatusIcon={getStatusIcon}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Empty State */}
      {organizations.length === 0 && !isLoading && (
        <div className="org-empty-state">
          <Building2 size={64} />
          <h2>No Organizations Found</h2>
          <p>No organizations are currently being monitored</p>
        </div>
      )}
    </div>
  );
};

export default OrganizationsOverview;
