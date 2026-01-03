import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, Area, AreaChart } from 'recharts';
import ApiService from './services/api.js';
import DynamicTopology from './components/DynamicTopology.jsx';
import ChartsSection from './components/ChartsSection.jsx';
import ThemeSwitcher from './components/ThemeSwitcher.jsx';
import {
  transformSummaryData,
  transformHostsData,
  transformTopologyData,
  transformAlarmsData,
  transformAlarmsPieData,
  transformInterfaceMetrics,
  transformTrendData,
  generateBandwidthData,
  transformTopInterfaces
} from './utils/dataTransforms.js';

const NOCDashboard = ({ organization }) => {
  const navigate = useNavigate();
  
  const [selectedTimeRange, setSelectedTimeRange] = useState('24h');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [draggedCard, setDraggedCard] = useState(null);
  const [autoScrollInterval, setAutoScrollInterval] = useState(null);
  const [showScrollZones, setShowScrollZones] = useState(false);
  const [activeScrollZone, setActiveScrollZone] = useState(null);
  const [cardOrder, setCardOrder] = useState([
    'topology',
    'health-summary',
    'trend-24h',
    'interface-metrics',
    'layer-map',
    'device-operations',
    'bandwidth-chart',
    'top-interfaces',
    'all-devices',
    'recent-alerts'
  ]);

  const [expandedCard, setExpandedCard] = useState(null);
  const [selectedCardDetail, setSelectedCardDetail] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  
  // Pagination state for all-devices table
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  
  // Real data state
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [realData, setRealData] = useState({
    summary: null,
    hosts: [],
    topology: [],
    alarms: [],
    trend: [],
  });
  const [lastUpdated, setLastUpdated] = useState(null);
  const [dataFreshness, setDataFreshness] = useState('stale');

  // Topology data
  const [dynamicTopology, setDynamicTopology] = useState(null);
  const [businessTopology, setBusinessTopology] = useState(null);
  const [topologyLayers, setTopologyLayers] = useState([]);

  // Use real data or fallback to mock data
  const healthSummary = realData.summary ? {
    totalSystems: realData.summary.total || 0,
    online: realData.summary.production || 0,
    offline: realData.summary.down || 0,
    maintenance: 0, // Not provided by backend
    availability: realData.summary.health || 0,
    criticalAlarms: realData.summary.criticalAlarms || 0,
    majorAlarms: realData.summary.majorAlarms || 0,
    minorAlarms: realData.summary.minorAlarms || 0
  } : {
    totalSystems: 0,
    online: 0,
    offline: 0,
    maintenance: 0,
    availability: 0,
    criticalAlarms: 0,
    majorAlarms: 0,
    minorAlarms: 0
  };

  const allDevices = realData.hosts.length > 0 ? realData.hosts : [
    { device: 'Core-SW-01', ipAddress: '192.168.1.10', type: 'Core Switch', status: 'Up', uptime: '45d 12h', cpu: '12%', memory: '45%', interfaces: '48/48' },
    { device: 'Core-SW-02', ipAddress: '192.168.1.11', type: 'Core Switch', status: 'Up', uptime: '32d 8h', cpu: '8%', memory: '38%', interfaces: '47/48' },
  ];

  const alertMessages = realData.alarms.length > 0 ? realData.alarms : [
    { id: 1, time: '2025-12-12 04:15:07', device: 'Access-SW-02', message: 'Device unreachable - connection timeout' },
    { id: 2, time: '2025-12-12 04:12:33', device: 'Core-SW-01', message: 'Interface GigE0/0/15 high utilization (95%)' },
  ];

  const trendData = realData.trend.length > 0 ? realData.trend : [
    { time: 'T-24h', value: 6500 },
    { time: 'T-12h', value: 12400 },
    { time: 'T-6h', value: 18200 },
    { time: 'T-2h', value: 25800 },
    { time: 'Now', value: 29500 },
  ];

  // Transform alarms for pie chart
  const recentAlertsData = transformAlarmsPieData(realData.alarms);
  // Generate dynamic data from real data
  const interfaceMetrics = transformInterfaceMetrics(realData.hosts);
  const topInterfaces = transformTopInterfaces(realData.hosts);
  const bandwidthData = generateBandwidthData();
  
  // Network topology - use transformed topology or fallback
  const networkDevices = realData.topology.length > 0 ? realData.topology : [
    { id: 'core-1', type: 'core', name: 'Core Switch 1', x: 400, y: 150, status: 'up', connections: ['dist-1'] },
    { id: 'dist-1', type: 'distribution', name: 'Dist SW 1', x: 300, y: 300, status: 'up', connections: [] },
  ];

  // Device operations from real hosts data
  const deviceOps = allDevices.slice(0, 5).map((device, index) => ({
    device: device.device,
    interface: `eth0/${index + 1}`,
    status: device.status === 'Up' ? 'Up' : 'Down',
    protocol: device.status === 'Up' ? 'Up' : 'Down',
    speed: Math.random() > 0.5 ? '1000' : '100',
    duplex: 'Full'
  }));

  // Network locations from topology
  const networkLocations = [
    { id: 'datacenter', name: 'Data Center', x: 400, y: 320, devices: allDevices.length },
    { id: 'building-a', name: 'Building A', x: 200, y: 150, devices: Math.floor(allDevices.length / 3) },
    { id: 'building-b', name: 'Building B', x: 600, y: 180, devices: Math.floor(allDevices.length / 3) },
  ];
  
  const toggleExpand = (cardId) => {
    setExpandedCard(prev => prev === cardId ? null : cardId);
    setDraggedCard(null);
  };

  const openCardDetail = (cardId, data) => {
    setSelectedCardDetail({ cardId, data });
    setDetailModalOpen(true);
  };

  const closeCardDetail = () => {
    setDetailModalOpen(false);
    setTimeout(() => setSelectedCardDetail(null), 300);
  };

  const navigateToSystemDetail = (filter) => {
    navigate(`/organization/${organization}/systems`, { state: { filter } });
  };

  const getCardTitle = (cardId) => {
    const titles = {
      'topology': 'Business View - Department Structure',
      'health-summary': 'Health & Availability Summary',
      'trend-24h': '24-Hour Performance Trend',
      'interface-metrics': 'Incident Metrics by Type',
      'layer-map': 'Network Layer Topology',
      'device-operations': 'Active Host Operations',
      'bandwidth-chart': 'Interface Bandwidth Utilization',
      'top-interfaces': 'Top 10 Interfaces by Traffic',
      'all-devices': 'All Monitored Devices',
      'recent-alerts': 'Recent Alarms & Alerts'
    };
    return titles[cardId] || 'Component Details';
  };

  const renderCardDetailContent = ({ cardId, data }) => {
    switch (cardId) {
      case 'health-summary':
        return (
          <div className="detail-stats-grid">
            <div className="detail-stat">
              <h4>Total Systems</h4>
              <p className="stat-large">{healthSummary.totalSystems}</p>
              <span className="stat-description">All monitored systems</span>
            </div>
            <div className="detail-stat">
              <h4>Online Systems</h4>
              <p className="stat-large online">{healthSummary.online}</p>
              <span className="stat-description">{((healthSummary.online / healthSummary.totalSystems) * 100).toFixed(1)}% of total</span>
            </div>
            <div className="detail-stat">
              <h4>Offline Systems</h4>
              <p className="stat-large offline">{healthSummary.offline}</p>
              <span className="stat-description">{((healthSummary.offline / healthSummary.totalSystems) * 100).toFixed(1)}% of total</span>
            </div>
            <div className="detail-stat">
              <h4>Availability</h4>
              <p className="stat-large">{healthSummary.availability}%</p>
              <span className="stat-description">Overall system uptime</span>
            </div>
            <div className="detail-stat critical-alarms">
              <h4>Critical Alarms</h4>
              <p className="stat-large">{healthSummary.criticalAlarms}</p>
              <span className="stat-description">Require immediate attention</span>
            </div>
            <div className="detail-stat major-alarms">
              <h4>Major Alarms</h4>
              <p className="stat-large">{healthSummary.majorAlarms}</p>
              <span className="stat-description">High priority issues</span>
            </div>
            <div className="detail-stat minor-alarms">
              <h4>Minor Alarms</h4>
              <p className="stat-large">{healthSummary.minorAlarms}</p>
              <span className="stat-description">Low priority alerts</span>
            </div>
          </div>
        );
      case 'all-devices':
        return (
          <div className="detail-table-wrapper">
            <p className="detail-description">Complete list of all monitored devices with their current status and metrics</p>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Device Name</th>
                    <th>IP Address</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Uptime</th>
                    <th>CPU</th>
                    <th>Memory</th>
                  </tr>
                </thead>
                <tbody>
                  {allDevices.map((device, idx) => (
                    <tr key={idx}>
                      <td><strong>{device.device}</strong></td>
                      <td>{device.ipAddress}</td>
                      <td>{device.type}</td>
                      <td className={`status ${device.status.toLowerCase()}`}>
                        <span className="status-indicator"></span>
                        {device.status}
                      </td>
                      <td>{device.uptime}</td>
                      <td>{device.cpu}</td>
                      <td>{device.memory}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      case 'recent-alerts':
        return (
          <div className="detail-alerts-wrapper">
            <p className="detail-description">Recent alarms and alerts across all monitored systems</p>
            <div className="alerts-list-detail">
              {alertMessages.map(alert => (
                <div key={alert.id} className="alert-item-detail">
                  <div className="alert-header">
                    <span className="alert-time">{alert.time}</span>
                    <span className="alert-device">{alert.device}</span>
                  </div>
                  <div className="alert-message">{alert.message}</div>
                </div>
              ))}
            </div>
          </div>
        );
      default:
        return (
          <div className="detail-generic">
            <p>Click on the card title for more details about this component.</p>
            <p className="detail-description">This component displays live data that refreshes every 30 seconds.</p>
          </div>
        );
    }
  };

  // Cleanup auto-scroll on component unmount
  useEffect(() => {
    return () => {
      if (autoScrollInterval) {
        clearInterval(autoScrollInterval);
      }
    };
  }, [autoScrollInterval]);

  // Global wheel event handler to ensure scrolling works during drag
  useEffect(() => {
    const handleWheelScroll = (e) => {
      // Allow normal scrolling always, but stop auto-scroll during manual scroll
      if (draggedCard && autoScrollInterval) {
        stopAutoScroll();
        setActiveScrollZone(null);
      }
    };

    document.addEventListener('wheel', handleWheelScroll, { passive: true });
    
    return () => {
      document.removeEventListener('wheel', handleWheelScroll);
    };
  }, [draggedCard, autoScrollInterval]);

  // Fetch real data from API
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        setError(null);
        console.log('🔄 Fetching dashboard data from API...');

        const [summaryRes, hostsRes, alarmsRes, trendRes, topologyRes, businessTopologyRes] = await Promise.all([
          ApiService.getSummary(organization).catch((err) => { console.warn('Summary API failed:', err); return null; }),
          ApiService.getHosts(organization).catch((err) => { console.warn('Hosts API failed:', err); return []; }),
          ApiService.getAlarms(organization).catch((err) => { console.warn('Alarms API failed:', err); return []; }),
          ApiService.getTrendData(organization).catch((err) => { console.warn('Trend API failed:', err); return []; }),
          ApiService.getTopology(organization).catch((err) => { console.warn('Topology API failed:', err); return null; }),
          ApiService.getBusinessTopology(organization).catch((err) => { console.warn('Business Topology API failed:', err); return null; }),
        ]);

        console.log('📊 Raw API responses:', { summaryRes, hostsRes, alarmsRes, trendRes, topologyRes, businessTopologyRes });

        const transformedData = {
          summary: transformSummaryData(summaryRes),
          hosts: transformHostsData(hostsRes),
          topology: transformTopologyData([]), // Will use labs data later
          alarms: transformAlarmsData(alarmsRes),
          trend: transformTrendData(trendRes),
        };

        // Set dynamic topology data
        if (topologyRes && topologyRes.success && topologyRes.data) {
          // Only set if there's actual data
          if (topologyRes.data.nodes && topologyRes.data.nodes.length > 0) {
            setDynamicTopology(topologyRes.data);
            setTopologyLayers(topologyRes.data.layers || []);
          } else {
            console.warn('⚠️ Topology data is empty for organization:', organization);
            setDynamicTopology(null);
            setTopologyLayers([]);
          }
        } else {
          setDynamicTopology(null);
          setTopologyLayers([]);
        }
        
        // Set business topology data
        if (businessTopologyRes && businessTopologyRes.success && businessTopologyRes.data) {
          // Only set if there's actual data
          if (businessTopologyRes.data.nodes && businessTopologyRes.data.nodes.length > 0) {
            setBusinessTopology(businessTopologyRes.data);
          } else {
            console.warn('⚠️ Business topology data is empty for organization:', organization);
            setBusinessTopology(null);
          }
        } else {
          setBusinessTopology(null);
        }

        console.log('✅ Transformed data:', transformedData);
        setRealData(transformedData);
        setLastUpdated(new Date());
        setDataFreshness('fresh');
      } catch (err) {
        console.error('❌ Error fetching dashboard data:', err);
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();

    // Refresh data every 30 seconds
    const interval = setInterval(() => {
      setDataFreshness('refreshing');
      fetchDashboardData();
    }, 30000);

    // Mark data as stale after 45 seconds
    const staleTimer = setInterval(() => {
      if (dataFreshness === 'fresh') {
        setDataFreshness('stale');
      }
    }, 45000);

    return () => {
      clearInterval(interval);
      clearInterval(staleTimer);
    };
  }, [organization]);

  const interfaceCount = interfaceMetrics.reduce((sum, device) => sum + device.interfaces.length, 0);

  const getCardSizeClass = (cardId) => {
    const dataCounts = {
      topology: networkDevices.length,
      'health-summary': 8, // Always shows 8 metrics
      'trend-24h': trendData.length,
      'interface-metrics': interfaceCount,
      'layer-map': networkLocations.length,
      'device-operations': deviceOps.length,
      'bandwidth-chart': bandwidthData.length,
      'top-interfaces': topInterfaces.length,
      'all-devices': allDevices.length,
      'recent-alerts': recentAlertsData.length + alertMessages.length,
    };

    const hasData = dataCounts[cardId] > 0;
    
    // Determine size based on card type and data availability
    switch (cardId) {
      case 'all-devices':
        // Large table with lots of data needs extra space
        return hasData && allDevices.length > 5 ? 'card-extra-large' : 'card-large';
      case 'health-summary':
        // 8 metrics need extra large space
        return 'card-extra-large';
      case 'recent-alerts':
        // Combined alarms card with chart and messages needs extra large space
        return 'card-extra-large';
      case 'top-interfaces':
        // Tables with multiple rows need more space when populated
        return hasData && dataCounts[cardId] > 3 ? 'card-large' : 'card-medium';
      case 'device-operations':
        // Operations table can have many entries
        return hasData && deviceOps.length > 4 ? 'card-large' : 'card-medium';
      case 'topology':
      case 'layer-map':
        // Visual/map cards need consistent large space
        return 'card-large';
      case 'interface-metrics':
      case 'bandwidth-chart':
        // Chart cards need medium space
        return hasData ? 'card-medium' : 'card-small';
      case 'trend-24h':
        // Medium size for trend charts
        return hasData ? 'card-medium' : 'card-small';
      default:
        return hasData ? 'card-medium' : 'card-small';
    }
  };

  const getCardHeight = (cardId) => {
    const dataCounts = {
      topology: networkDevices.length,
      'health-summary': healthSummary ? Object.keys(healthSummary).length : 0,
      'trend-24h': trendData.length,
      'interface-metrics': interfaceCount,
      'layer-map': networkLocations.length,
      'device-operations': deviceOps.length,
      'bandwidth-chart': bandwidthData.length,
      'top-interfaces': topInterfaces.length,
      'all-devices': allDevices.length,
      'alert-messages': alertMessages.length,
      'recent-alerts': recentAlertsData.length,
    };

    // Default heights optimized for content types
    const sizeConfig = {
      default: { min: 250, base: 280, perItem: 10, max: 450 },
      topology: { min: 380, base: 420, perItem: 0, max: 450 },
      'health-summary': { min: 280, base: 320, perItem: 0, max: 350 }, // Fixed height for 8 metrics
      'trend-24h': { min: 280, base: 320, perItem: 5, max: 380 },
      'interface-metrics': { min: 280, base: 320, perItem: 8, max: 400 },
      'layer-map': { min: 350, base: 380, perItem: 0, max: 420 },
      'device-operations': { min: 280, base: 320, perItem: 35, max: 600 },
      'bandwidth-chart': { min: 280, base: 320, perItem: 5, max: 380 },
      'top-interfaces': { min: 300, base: 340, perItem: 40, max: 650 },
      'all-devices': { min: 350, base: 400, perItem: 45, max: 700 },
      'recent-alerts': { min: 350, base: 400, perItem: 20, max: 600 },
    };

    const config = sizeConfig[cardId] || sizeConfig.default;
    const count = dataCounts[cardId] || 0;
    
    // If no data, return minimum height
    if (count === 0) {
      return config.min;
    }
    
    // Calculate height based on data count
    const calculatedHeight = config.base + (count * config.perItem);
    return Math.min(config.max, Math.max(config.min, calculatedHeight));
  };

  const getDeviceIcon = (type) => {
    const icons = {
      core: 'CO',
      distribution: 'DI',
      access: 'AC',
      firewall: 'FW',
      router: 'RO',
    };
    return icons[type] || 'ND';
  };

  const getStatusColor = (status) => {
    const colors = {
      up: '#00d4ff',
      down: '#ff4757',
      warning: '#ffa500'
    };
    return colors[status] || '#666';
  };

  const startAutoScroll = (direction) => {
    if (autoScrollInterval) return; // Already scrolling
    
    const scrollSpeed = 5; // pixels per scroll
    const interval = setInterval(() => {
      if (direction === 'up') {
        window.scrollBy(0, -scrollSpeed);
      } else if (direction === 'down') {
        window.scrollBy(0, scrollSpeed);
      }
    }, 16); // ~60fps
    
    setAutoScrollInterval(interval);
  };

  const stopAutoScroll = () => {
    if (autoScrollInterval) {
      clearInterval(autoScrollInterval);
      setAutoScrollInterval(null);
    }
  };

  const checkScrollZones = (e) => {
    if (!draggedCard) return;
    
    const scrollZoneSize = 100; // pixels from edge
    const { clientY } = e;
    const viewportHeight = window.innerHeight;
    
    // Check top scroll zone
    if (clientY < scrollZoneSize) {
      if (activeScrollZone !== 'top') {
        setActiveScrollZone('top');
        startAutoScroll('up');
      }
    }
    // Check bottom scroll zone  
    else if (clientY > viewportHeight - scrollZoneSize) {
      if (activeScrollZone !== 'bottom') {
        setActiveScrollZone('bottom');
        startAutoScroll('down');
      }
    }
    // Not in scroll zone, stop scrolling
    else {
      if (activeScrollZone !== null) {
        setActiveScrollZone(null);
        stopAutoScroll();
      }
    }
  };

  const handleDragStart = (e, cardId) => {
    if (e.target.classList.contains('resize-handle')) {
      return; // Don't start drag if clicking on resize handle
    }
    setDraggedCard(cardId);
    setShowScrollZones(true);
    document.body.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', e.target);
    
    // Add mousemove listener for auto-scroll
    const handleMouseMove = (moveEvent) => checkScrollZones(moveEvent);
    document.addEventListener('mousemove', handleMouseMove);
    
    // Don't add any wheel event listeners - let normal scrolling work
    
    // Clean up on drag end
    const handleDragEnd = () => {
      stopAutoScroll();
      setShowScrollZones(false);
      setActiveScrollZone(null);
      document.body.classList.remove('dragging');
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('dragend', handleDragEnd);
      setDraggedCard(null);
    };
    
    document.addEventListener('dragend', handleDragEnd);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    checkScrollZones(e); // Check scroll zones during drag over
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetCardId) => {
    e.preventDefault();
    stopAutoScroll(); // Stop auto-scroll when dropping
    setShowScrollZones(false);
    setActiveScrollZone(null);
    document.body.classList.remove('dragging');
    
    if (draggedCard && draggedCard !== targetCardId) {
      const draggedIndex = cardOrder.indexOf(draggedCard);
      const targetIndex = cardOrder.indexOf(targetCardId);
      
      const newOrder = [...cardOrder];
      newOrder.splice(draggedIndex, 1);
      newOrder.splice(targetIndex, 0, draggedCard);
      
      setCardOrder(newOrder);
    }
    
    setDraggedCard(null);
  };

  const renderNoDataState = (title) => (
    <div className="no-data-state">
      <div className="no-data-icon">🔍</div>
      <div className="no-data-text">No Data Available</div>
      <div className="no-data-subtitle">Data will appear here when available</div>
    </div>
  );

  // Pagination component
  const renderPagination = (totalItems, currentPage, itemsPerPage, onPageChange) => {
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (totalPages <= 1) return null;

    const getVisiblePages = () => {
      const delta = 2;
      const range = [];
      const rangeWithDots = [];

      for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
        range.push(i);
      }

      if (currentPage - delta > 2) {
        rangeWithDots.push(1, '...');
      } else {
        rangeWithDots.push(1);
      }

      rangeWithDots.push(...range);

      if (currentPage + delta < totalPages - 1) {
        rangeWithDots.push('...', totalPages);
      } else {
        rangeWithDots.push(totalPages);
      }

      return rangeWithDots;
    };

    return (
      <div className="pagination-container">
        <div className="pagination">
          <button 
            className="pagination-btn prev" 
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            title="Previous page"
          >
            ‹
          </button>
          
          {getVisiblePages().map((page, index) => (
            <button
              key={index}
              className={`pagination-btn ${page === currentPage ? 'active' : ''} ${page === '...' ? 'dots' : ''}`}
              onClick={() => typeof page === 'number' ? onPageChange(page) : null}
              disabled={page === '...'}
            >
              {page}
            </button>
          ))}
          
          <button 
            className="pagination-btn next" 
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            title="Next page"
          >
            ›
          </button>
        </div>
      </div>
    );
  };

  const renderCard = (cardId) => {
    const isDragging = draggedCard === cardId;
    const expandLabel = expandedCard === cardId ? 'Close view' : 'Expand view';
    const sizeClass = getCardSizeClass(cardId);
    
    const cardStyles = {
      opacity: isDragging ? 0.5 : 1,
      ...(expandedCard === cardId ? {} : { minHeight: `${getCardHeight(cardId)}px` }),
    };

    const cardProps = {
      draggable: expandedCard ? false : true,
      onDragStart: (e) => handleDragStart(e, cardId),
      onDragOver: handleDragOver,
      onDragEnter: handleDragEnter,
      onDrop: (e) => handleDrop(e, cardId),
      className: `dashboard-card ${sizeClass} ${isDragging ? 'dragging' : ''} ${expandedCard === cardId ? 'expanded' : ''}`,
      style: cardStyles,
    };

    const headerActions = (
      <div className="header-actions">
        <button
          type="button"
          className="expand-btn"
          onClick={() => toggleExpand(cardId)}
          aria-pressed={expandedCard === cardId}
          title={expandedCard === cardId ? 'Close' : 'Expand'}
        >
          {expandedCard === cardId ? '✕' : '⛶'}
        </button>
        <div className="drag-handle" aria-label="Drag to reorder">
          ⋮⋮
        </div>
      </div>
    );

    switch (cardId) {
      case 'topology':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>Business View</h3>
              {headerActions}
            </div>
            <div className="dynamic-topology-container">
              <DynamicTopology 
                topology={businessTopology} 
                height={expandedCard === cardId ? window.innerHeight - 120 : getCardHeight(cardId) - 80} 
                isBusinessView={true}
              />
            </div>
          </div>
        );

      case 'health-summary':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header clickable-header" onClick={() => openCardDetail(cardId)} style={{ cursor: 'pointer' }}>
              <h3>Availability, Health and Alerts Summary</h3>
              {headerActions}
            </div>
            <div className="card-content">
              <div className="metrics-grid-8">
                <div className="metric-card" onClick={() => navigateToSystemDetail('all')} style={{ cursor: 'pointer' }} title="View all systems">
                  <div className="metric-label">TOTAL SYSTEMS</div>
                  <div className="metric-value total-systems">{healthSummary.totalSystems}</div>
                </div>
                <div className="metric-card" onClick={() => navigateToSystemDetail('online')} style={{ cursor: 'pointer' }} title="View online systems">
                  <div className="metric-label">ONLINE</div>
                  <div className="metric-value online">{healthSummary.online}</div>
                </div>
                <div className="metric-card" onClick={() => navigateToSystemDetail('offline')} style={{ cursor: 'pointer' }} title="View offline systems">
                  <div className="metric-label">OFFLINE</div>
                  <div className="metric-value offline">{healthSummary.offline}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">MAINTENANCE</div>
                  <div className="metric-value maintenance">{healthSummary.maintenance}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">AVAILABILITY</div>
                  <div className="metric-value availability">{healthSummary.availability}%</div>
                </div>
                <div className="metric-card" onClick={() => navigateToSystemDetail('critical')} style={{ cursor: 'pointer' }}>
                  <div className="metric-label">CRITICAL ALARMS</div>
                  <div className="metric-value critical-alarms">{healthSummary.criticalAlarms}</div>
                </div>
                <div className="metric-card" onClick={() => navigateToSystemDetail('warning')} style={{ cursor: 'pointer' }}>
                  <div className="metric-label">MAJOR ALARMS</div>
                  <div className="metric-value major-alarms">{healthSummary.majorAlarms}</div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">MINOR ALARMS</div>
                  <div className="metric-value minor-alarms">{healthSummary.minorAlarms}</div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'trend-24h':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>24h Trend</h3>
              {headerActions}
            </div>
            <div className="card-content">
              <div className="trend-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(224, 224, 224, 0.1)" />
                    <XAxis 
                      dataKey="time" 
                      stroke="#e0e0e0" 
                      tick={{fill: '#e0e0e0'}}
                      axisLine={{stroke: '#e0e0e0'}}
                    />
                    <YAxis 
                      stroke="#e0e0e0" 
                      tick={{fill: '#e0e0e0'}}
                      axisLine={{stroke: '#e0e0e0'}}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'rgba(26, 26, 46, 0.9)', 
                        border: '1px solid rgba(0, 212, 255, 0.3)',
                        borderRadius: '8px',
                        color: '#e0e0e0'
                      }} 
                      formatter={(value) => [value.toLocaleString(), 'Value']}
                      labelStyle={{ color: '#e0e0e0' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="value" 
                      stroke="#00d4ff" 
                      strokeWidth={3}
                      dot={{ fill: '#00d4ff', strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, stroke: '#00d4ff', strokeWidth: 2, fill: '#00d4ff' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        );

      case 'interface-metrics':
        // Dynamically generate incident metrics from real alarm data
        const getIncidentMetrics = () => {
          const categories = {
            'CPU High': { keywords: ['cpu', 'processor'], total: 0, open: 0, acknowledged: 0, resolved: 0 },
            'RAM High': { keywords: ['memory', 'ram'], total: 0, open: 0, acknowledged: 0, resolved: 0 },
            'Disk Nearly Full': { keywords: ['disk', 'storage', 'filesystem'], total: 0, open: 0, acknowledged: 0, resolved: 0 },
            'Network Latency': { keywords: ['network', 'latency', 'ping', 'interface'], total: 0, open: 0, acknowledged: 0, resolved: 0 },
            'AV Outdated': { keywords: ['antivirus', 'av', 'security', 'virus'], total: 0, open: 0, acknowledged: 0, resolved: 0 },
            'System Down': { keywords: ['down', 'unreachable', 'offline', 'unavailable'], total: 0, open: 0, acknowledged: 0, resolved: 0 },
          };

          // Categorize alarms based on their message content
          realData.alarms.forEach(alarm => {
            const message = (alarm.message || '').toLowerCase();
            let categorized = false;

            for (const [category, config] of Object.entries(categories)) {
              if (config.keywords.some(keyword => message.includes(keyword))) {
                categories[category].total++;
                // In real implementation, check alarm status
                // For now, treat all as open
                categories[category].open++;
                categorized = true;
                break;
              }
            }

            // If not categorized, put in most relevant category or "Other"
            if (!categorized && message) {
              // Default to System Down for unrecognized alarms
              categories['System Down'].total++;
              categories['System Down'].open++;
            }
          });

          return Object.entries(categories).map(([type, metrics]) => ({
            type,
            total: metrics.total,
            open: metrics.open,
            acknowledged: metrics.acknowledged,
            resolved: metrics.resolved
          }));
        };

        const incidentMetrics = getIncidentMetrics();

        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>INCIDENT METRICS BY TYPE</h3>
              {headerActions}
            </div>
            <div className="card-content">
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>ALERT TYPE</th>
                      <th>TOTAL</th>
                      <th>OPEN</th>
                      <th>ACKNOWLEDGED</th>
                      <th>RESOLVED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {incidentMetrics.map((incident, idx) => (
                      <tr key={idx}>
                        <td>{incident.type}</td>
                        <td><span className="metric-total">{incident.total}</span></td>
                        <td><span className="metric-open">{incident.open}</span></td>
                        <td><span className="metric-acknowledged">{incident.acknowledged}</span></td>
                        <td><span className="metric-resolved">{incident.resolved}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'layer-map':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>Layer Map</h3>
              {headerActions}
            </div>
            <div className="dynamic-topology-container">
              <DynamicTopology 
                topology={dynamicTopology} 
                height={expandedCard === cardId ? window.innerHeight - 120 : getCardHeight(cardId) - 80}
              />
            </div>
          </div>
        );

      case 'device-operations':
        // Filter to show only active/online hosts
        const activeHosts = allDevices.filter(device => 
          device.status === 'Up' || device.status === 'online'
        ).slice(0, 10); // Show max 10 active hosts

        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>Active Host Operations</h3>
              {headerActions}
            </div>
            <div className="card-content">
              <div className="table-container scrollable">
                <table>
                  <thead>
                    <tr>
                      <th>Host Name</th>
                      <th>IP Address</th>
                      <th>Location/Type</th>
                      <th>Status</th>
                      <th>Uptime</th>
                      <th>CPU Usage</th>
                      <th>Memory Usage</th>
                      <th>Health</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeHosts.length > 0 ? activeHosts.map((host, idx) => (
                      <tr key={idx}>
                        <td>{host.device || host.name}</td>
                        <td>{host.ipAddress}</td>
                        <td>{host.type}</td>
                        <td className={`status ${host.status.toLowerCase()}`}>
                          <span className="status-indicator"></span>
                          {host.status}
                        </td>
                        <td>{host.uptime}</td>
                        <td>
                          <span className={`cpu-usage ${
                            parseInt(host.cpu) > 80 ? 'high' : 
                            parseInt(host.cpu) > 60 ? 'medium' : 'low'
                          }`}>
                            {host.cpu}
                          </span>
                        </td>
                        <td>
                          <span className={`memory-usage ${
                            parseInt(host.memory) > 80 ? 'high' : 
                            parseInt(host.memory) > 60 ? 'medium' : 'low'
                          }`}>
                            {host.memory}
                          </span>
                        </td>
                        <td>
                          <span className={`health-status ${
                            parseInt(host.cpu) > 80 || parseInt(host.memory) > 80 ? 'critical' :
                            parseInt(host.cpu) > 60 || parseInt(host.memory) > 60 ? 'warning' : 'good'
                          }`}>
                            {parseInt(host.cpu) > 80 || parseInt(host.memory) > 80 ? 'Critical' :
                             parseInt(host.cpu) > 60 || parseInt(host.memory) > 60 ? 'Warning' : 'Good'}
                          </span>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="8" style={{textAlign: 'center', padding: '20px', color: 'var(--text-muted)'}}>
                          No active hosts found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'bandwidth-chart':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>Interface Performance Bandwidth Utilization</h3>
              {headerActions}
            </div>
            <div className="card-content">
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={bandwidthData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis 
                    dataKey="time" 
                    stroke="var(--text-tertiary)" 
                    style={{ fontSize: '12px' }}
                  />
                  <YAxis 
                    stroke="var(--text-tertiary)" 
                    style={{ fontSize: '12px' }}
                    label={{ value: 'Mbps', angle: -90, position: 'insideLeft' }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--surface)', 
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      color: 'var(--text-primary)'
                    }}
                    formatter={(value) => `${value} Mbps`}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="inbound" 
                    stackId="1" 
                    stroke="var(--accent)" 
                    fill="var(--accent)" 
                    fillOpacity={0.6}
                    name="Inbound"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="outbound" 
                    stackId="1" 
                    stroke="var(--danger)" 
                    fill="var(--danger)" 
                    fillOpacity={0.6}
                    name="Outbound"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        );

      case 'top-interfaces':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>Top 10 Interfaces By Traffic</h3>
              {headerActions}
            </div>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Device</th>
                    <th>Interface</th>
                    <th>Utilization %</th>
                    <th>Speed</th>
                  </tr>
                </thead>
                <tbody>
                  {topInterfaces.map((intf) => (
                    <tr key={intf.rank}>
                      <td>{intf.rank}</td>
                      <td>{intf.device}</td>
                      <td>{intf.interface}</td>
                      <td>
                        <div className="utilization-cell">
                          <span className={`utilization-value ${intf.utilization > 90 ? 'critical' : intf.utilization > 75 ? 'warning' : 'normal'}`}>
                            {intf.utilization}%
                          </span>
                          <div className="utilization-bar">
                            <div 
                              className={`utilization-fill ${intf.utilization > 90 ? 'critical' : intf.utilization > 75 ? 'warning' : 'normal'}`}
                              style={{width: `${intf.utilization}%`}}
                            />
                          </div>
                        </div>
                      </td>
                      <td>{intf.speed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'all-devices':
        // Pagination logic
        const totalDevices = allDevices.length;
        const startIndex = (currentPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const currentDevices = allDevices.slice(startIndex, endIndex);
        
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header clickable-header" onClick={() => openCardDetail(cardId)} style={{ cursor: 'pointer' }}>
              <div className="header-left">
                <h3>All Devices</h3>
                <div className="devices-count">
                  Showing {startIndex + 1}-{Math.min(endIndex, totalDevices)} of {totalDevices} devices
                </div>
              </div>
              {headerActions}
            </div>
            <div className="card-content">
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Device Name</th>
                      <th>IP Address</th>
                      <th>Device Type</th>
                      <th>Status</th>
                      <th>Uptime</th>
                      <th>CPU %</th>
                      <th>Memory %</th>
                      <th>Interfaces</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentDevices.map((device, idx) => (
                      <tr key={idx}>
                        <td>{device.device}</td>
                        <td>{device.ipAddress}</td>
                        <td>{device.type}</td>
                        <td className={`status ${device.status.toLowerCase()}`}>
                          <span className="status-indicator"></span>
                          {device.status}
                        </td>
                        <td>{device.uptime}</td>
                        <td>{device.cpu}</td>
                        <td>{device.memory}</td>
                        <td>{device.interfaces}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {renderPagination(totalDevices, currentPage, itemsPerPage, setCurrentPage)}
            </div>
          </div>
        );

      case 'alert-messages':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header">
              <h3>Alert Messages</h3>
              {headerActions}
            </div>
            <div className="alerts-list">
              {alertMessages.map(alert => (
                <div key={alert.id} className="alert-item">
                  <div className="alert-time">{alert.time}</div>
                  <div className="alert-device">{alert.device}</div>
                  <div className="alert-message">{alert.message}</div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'recent-alerts':
        return (
          <div key={cardId} {...cardProps}>
            <div className="card-header clickable-header" onClick={() => openCardDetail(cardId)} style={{ cursor: 'pointer' }}>
              <h3>RECENT ALARMS</h3>
              {headerActions}
            </div>
            <div className="card-content">
              <div className="recent-alarms-layout">
                <div className="severity-section">
                  <h4>Severity Distribution</h4>
                  <div className="severity-chart">
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={recentAlertsData}
                          cx="50%"
                          cy="45%"
                          innerRadius={25}
                          outerRadius={65}
                          dataKey="value"
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}
                        >
                          {recentAlertsData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'rgba(26, 26, 46, 0.9)', 
                            border: '1px solid rgba(0, 212, 255, 0.3)',
                            borderRadius: '8px',
                            color: '#e0e0e0'
                          }} 
                        />
                        <Legend 
                          verticalAlign="bottom" 
                          height={40}
                          iconSize={8}
                          wrapperStyle={{
                            paddingTop: '8px',
                            fontSize: '11px',
                            color: '#e0e0e0'
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="events-section">
                  <h4>Alert Messages ({alertMessages.length})</h4>
                  <div className="alerts-list">
                    {alertMessages.map(alert => (
                      <div key={alert.id} className="alert-item">
                        <div className="alert-time">{alert.time}</div>
                        <div className="alert-device">{alert.device}</div>
                        <div className="alert-message">{alert.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="noc-dashboard">
      {/* Scroll zone indicators */}
      {showScrollZones && (
        <>
          <div className={`drag-scroll-zone top ${activeScrollZone === 'top' ? 'active' : ''}`}>
            <div className="drag-scroll-indicator">▲</div>
          </div>
          <div className={`drag-scroll-zone bottom ${activeScrollZone === 'bottom' ? 'active' : ''}`}>
            <div className="drag-scroll-indicator">▼</div>
          </div>
        </>
      )}
      
      <div className="noc-header">
        <div className="header-left">
          <div className="dashboard-title">
            {organization ? `${organization} Dashboard` : 'Autointelli NOC Intelligence'}
          </div>
          <p className="dashboard-subtitle">
            {isLoading ? 'Loading live data...' : organization ? `Monitoring all systems for ${organization}` : 'Centralized visibility across every device.'}
          </p>
        </div>
        <div className="header-right">
          <div className="data-status">
            <div className={`data-indicator ${dataFreshness}`}>
              <span className="status-dot"></span>
              <span className="status-text">
                {dataFreshness === 'fresh' && '🟢 Live Data'}
                {dataFreshness === 'refreshing' && '🟡 Updating...'}
                {dataFreshness === 'stale' && '🔴 Data Stale'}
              </span>
            </div>
            {lastUpdated && (
              <div className="last-update">
                Last: {lastUpdated.toLocaleTimeString()}
              </div>
            )}
          </div>
          <div className="header-stats">
            <span>{allDevices.length} devices monitored</span>
            <span>{alertMessages.length} alerts highlighted</span>
          </div>
          <ThemeSwitcher />
        </div>
      </div>
      
      {error && (
        <div className="error-banner">
          <span>⚠️ Error loading data: {error}</span>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {/* Draggable Charts Section */}
      {allDevices.length > 0 && (
        <ChartsSection systems={allDevices} />
      )}
      
      <div className="dashboard-grid">
        {cardOrder.map(renderCard)}
      </div>

      {/* Card Detail Modal */}
      {detailModalOpen && selectedCardDetail && (
        <div className="card-detail-modal" onClick={closeCardDetail}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{getCardTitle(selectedCardDetail.cardId)}</h2>
              <button className="modal-close" onClick={closeCardDetail}>✕</button>
            </div>
            <div className="modal-body">
              {renderCardDetailContent(selectedCardDetail)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NOCDashboard;

