import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend } from 'recharts';
import { Search, X, GripVertical } from 'lucide-react';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import ApiService from './services/api.js';
import DynamicTopology from './components/DynamicTopology.jsx';
import ThemeSwitcher from './components/ThemeSwitcher.jsx';
import {
  transformSummaryData,
  transformHostsData,
  transformTopologyData,
  transformAlarmsData,
  transformTrendData,
} from './utils/dataTransforms.js';

const NOCDashboard = ({ organization }) => {
  const navigate = useNavigate();
  
  // Active tab state
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem(`noc_${organization}_activeTab`) || 'overview';
  });
  
  // Device search state
  const [deviceSearchTerm, setDeviceSearchTerm] = useState('');
  
  // Previous data for delta calculation
  const [previousData, setPreviousData] = useState(null);
  
  // Real data state
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [realData, setRealData] = useState({
    summary: null,
    hosts: [],
    topology: [],
    alarms: [],
    trend: [],
    alarmTrend: [],
  });
  const [lastUpdated, setLastUpdated] = useState(null);
  const [dataFreshness, setDataFreshness] = useState('stale');

  // Topology data
  const [dynamicTopology, setDynamicTopology] = useState(null);
  const [businessTopology, setBusinessTopology] = useState(null);
  
  // Alarms tab state
  const [showMinorAlarms, setShowMinorAlarms] = useState(() => {
    const saved = localStorage.getItem(`noc_${organization}_showMinorAlarms`);
    return saved ? JSON.parse(saved) : false;
  });
  const [expandedAlarmId, setExpandedAlarmId] = useState(null);
  
  // Inventory tab state
  const [inventoryFilter, setInventoryFilter] = useState(() => {
    return localStorage.getItem(`noc_${organization}_inventoryFilter`) || 'all';
  });
  const [expandedHostId, setExpandedHostId] = useState(null);
  const [inventoryPage, setInventoryPage] = useState(() => {
    const saved = localStorage.getItem(`noc_${organization}_inventoryPage`);
    return saved ? parseInt(saved) : 1;
  });
  const [inventoryPageSize] = useState(10);
  
  // Alarms tab pagination state
  const [alarmsPage, setAlarmsPage] = useState(() => {
    const saved = localStorage.getItem(`noc_${organization}_alarmsPage`);
    return saved ? parseInt(saved) : 1;
  });
  const [alarmsPageSize] = useState(10);
  
  // Performance tab pagination state
  const [performancePage, setPerformancePage] = useState(() => {
    const saved = localStorage.getItem(`noc_${organization}_performancePage`);
    return saved ? parseInt(saved) : 1;
  });
  const [performancePageSize] = useState(10);
  
  // Topology tab state
  const [showHealthyDepartments, setShowHealthyDepartments] = useState(true);
  
  // Drag-and-drop state for Topology cards
  const [topologyCardOrder, setTopologyCardOrder] = useState(() => {
    const saved = localStorage.getItem(`noc_${organization}_topologyCardOrder`);
    return saved ? JSON.parse(saved) : null;
  });
  
  // Drag-and-drop state for Analytics charts
  const [analyticsChartOrder, setAnalyticsChartOrder] = useState(() => {
    const saved = localStorage.getItem(`noc_${organization}_analyticsChartOrder`);
    return saved ? JSON.parse(saved) : ['alarmDist', 'availability', 'resources', 'topDepts', 'alarmTrend'];
  });
  
  // Drag-and-drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Use real data or fallback to empty
  const healthSummary = realData.summary ? {
    totalSystems: realData.summary.total || 0,
    online: realData.summary.production || 0,
    offline: realData.summary.down || 0,
    availability: realData.summary.health || 0,
    criticalAlarms: realData.summary.criticalAlarms || 0,
    majorAlarms: realData.summary.majorAlarms || 0,
    minorAlarms: realData.summary.minorAlarms || 0
  } : {
    totalSystems: 0,
    online: 0,
    offline: 0,
    availability: 0,
    criticalAlarms: 0,
    majorAlarms: 0,
    minorAlarms: 0
  };

  // Deduplicate hosts by device name to match summary count
  const allHosts = useMemo(() => {
    if (realData.hosts.length === 0) return [];
    
    // Create a Map to deduplicate by device name
    const hostMap = new Map();
    realData.hosts.forEach(host => {
      const deviceKey = host.device || host.name || host.hostname || host.ipAddress;
      if (deviceKey && !hostMap.has(deviceKey)) {
        hostMap.set(deviceKey, host);
      }
    });
    
    return Array.from(hostMap.values());
  }, [realData.hosts]);
  
  const allAlarms = (realData.alarms && realData.alarms.length > 0) ? realData.alarms : [];
  const trendData = (realData.trend && realData.trend.length > 0) ? realData.trend : [];

  // Fetch real data from API
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const [summaryRes, hostsRes, alarmsRes, topologyRes, businessTopologyRes, alarmTrendRes] = await Promise.all([
          ApiService.getSummary(organization).catch(() => null),
          ApiService.getHosts(organization).catch(() => []),
          ApiService.getAlarms(organization).catch(() => []),
          ApiService.getTopology(organization).catch(() => null),
          ApiService.getBusinessTopology(organization).catch(() => null),
          ApiService.getAlarmTrend(organization, '7d').catch(() => []),
        ]);

        const transformedData = {
          summary: transformSummaryData(summaryRes),
          hosts: transformHostsData(hostsRes),
          topology: transformTopologyData([]),
          alarms: transformAlarmsData(alarmsRes),
          trend: [],
          alarmTrend: alarmTrendRes || [],
        };

        // Set dynamic topology data
        if (topologyRes && topologyRes.success && topologyRes.data && 
            topologyRes.data.nodes && topologyRes.data.nodes.length > 0) {
          setDynamicTopology(topologyRes.data);
        } else {
          setDynamicTopology(null);
        }
        
        // Set business topology data
        if (businessTopologyRes && businessTopologyRes.success && businessTopologyRes.data && 
            businessTopologyRes.data.nodes && businessTopologyRes.data.nodes.length > 0) {
          setBusinessTopology(businessTopologyRes.data);
        } else {
          setBusinessTopology(null);
        }

        // Store previous data for delta calculation
        if (realData.summary) {
          setPreviousData({
            offline: realData.summary.down || 0,
            criticalAlarms: realData.summary.criticalAlarms || 0,
            majorAlarms: realData.summary.majorAlarms || 0,
            minorAlarms: realData.summary.minorAlarms || 0,
          });
        }

        setRealData(transformedData);
        setLastUpdated(new Date());
        setDataFreshness('fresh');
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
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

  // Persist user preferences to localStorage
  useEffect(() => {
    localStorage.setItem(`noc_${organization}_activeTab`, activeTab);
  }, [activeTab, organization]);

  useEffect(() => {
    localStorage.setItem(`noc_${organization}_inventoryFilter`, inventoryFilter);
  }, [inventoryFilter, organization]);

  useEffect(() => {
    localStorage.setItem(`noc_${organization}_showMinorAlarms`, JSON.stringify(showMinorAlarms));
  }, [showMinorAlarms, organization]);

  useEffect(() => {
    localStorage.setItem(`noc_${organization}_inventoryPage`, inventoryPage.toString());
  }, [inventoryPage, organization]);

  useEffect(() => {
    localStorage.setItem(`noc_${organization}_alarmsPage`, alarmsPage.toString());
  }, [alarmsPage, organization]);

  useEffect(() => {
    localStorage.setItem(`noc_${organization}_performancePage`, performancePage.toString());
  }, [performancePage, organization]);

  // Reset pagination when search term changes (CRITICAL FIX)
  useEffect(() => {
    if (deviceSearchTerm.trim()) {
      setInventoryPage(1);
      setAlarmsPage(1);
      setPerformancePage(1);
    }
  }, [deviceSearchTerm]);

  // Navigate to system detail
  const navigateToSystemDetail = (filter) => {
    navigate(`/organization/${organization}/systems`, { state: { filter } });
  };

  // Filter alarms by severity
  const criticalAlarms = useMemo(() => 
    allAlarms.filter(a => a.severity === 'critical'), [allAlarms]
  );
  const majorAlarms = useMemo(() => 
    allAlarms.filter(a => a.severity === 'major'), [allAlarms]
  );
  const minorAlarms = useMemo(() => 
    allAlarms.filter(a => a.severity === 'minor'), [allAlarms]
  );

  // STEP 1: Create normalized searchable text for each device (computed once)
  const devicesWithSearchText = useMemo(() => {
    return allHosts.map(h => {
      // FLATTEN ALL DEVICE DATA - collect every possible field
      const allFields = [
        h.device,
        h.name,
        h.hostname,
        h.host,
        h.id,
        h.ip,
        h.ipAddress,
        h.ipAddr,
        h.os,
        h.osType,
        h.operatingSystem,
        h.platform,
        h.type,
        h.category,
        h.department,
        h.lab,
        h.location,
        h.site,
        h.floor,
        h.room,
        h.rack,
        h.status,
        h.state,
        h.health,
        h.model,
        h.manufacturer,
        h.vendor,
        h.serialNumber,
        h.assetTag,
        h.description,
        h.notes,
        h.role,
        h.environment,
        h.owner,
        h.contact,
        // Array fields
        h.tags ? (Array.isArray(h.tags) ? h.tags.join(' ') : h.tags) : '',
        h.labels ? (Array.isArray(h.labels) ? h.labels.join(' ') : h.labels) : '',
        h.groups ? (Array.isArray(h.groups) ? h.groups.join(' ') : h.groups) : '',
        h.interfaces ? (Array.isArray(h.interfaces) ? h.interfaces.join(' ') : h.interfaces) : '',
        // Nested fields
        h.topology ? h.topology.name : '',
        h.topology ? h.topology.label : '',
        h.metrics ? h.metrics.cpu : '',
        h.metrics ? h.metrics.memory : '',
        h.cpu,
        h.memory,
        h.mem,
        h.disk,
        h.uptime,
        h.uptimeFormatted
      ];

      // NORMALIZE: convert all to string, handle undefined/null, lowercase, clean special chars
      const normalizedText = allFields
        .map(field => {
          if (field === null || field === undefined) return '';
          return String(field);
        })
        .join(' ')
        .toLowerCase()
        .replace(/[-_./:\\]/g, ' ') // Replace special characters with spaces
        .replace(/\s+/g, ' ') // Collapse multiple spaces
        .trim();

      return {
        ...h,
        _searchText: normalizedText
      };
    });
  }, [allHosts]);

  // STEP 2: Filter hosts with bulletproof search logic
  const filteredHosts = useMemo(() => {
    let hosts = devicesWithSearchText;
    
    // If search is active, search takes priority - ignore status filter
    if (deviceSearchTerm.trim()) {
      // NORMALIZE SEARCH INPUT
      const normalizedSearch = deviceSearchTerm
        .toLowerCase()
        .trim()
        .replace(/[-_./:\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      // INCLUSIVE SUBSTRING MATCHING - NO EXCEPTIONS
      hosts = hosts.filter(h => {
        // Empty search after normalization = return all
        if (!normalizedSearch) return true;
        
        // Use the pre-computed normalized search text
        return h._searchText.includes(normalizedSearch);
      });
    } else {
      // Only apply status filter when search is NOT active
      switch (inventoryFilter) {
        case 'online':
          hosts = hosts.filter(h => h.status === 'Up' || h.status === 'online');
          break;
        case 'offline':
          hosts = hosts.filter(h => h.status === 'Down' || h.status === 'offline');
          break;
        case 'warning':
          hosts = hosts.filter(h => 
            parseInt(h.cpu) > 80 || parseInt(h.memory) > 80
          );
          break;
        default:
          break;
      }
    }
    
    return hosts;
  }, [devicesWithSearchText, inventoryFilter, deviceSearchTerm]);

  // Pagination helper functions
  const paginate = (array, pageNumber, pageSize) => {
    const startIndex = (pageNumber - 1) * pageSize;
    return array.slice(startIndex, startIndex + pageSize);
  };

  const getTotalPages = (totalItems, pageSize) => {
    return Math.ceil(totalItems / pageSize);
  };

  const renderPagination = (currentPage, totalItems, pageSize, onPageChange) => {
    const totalPages = getTotalPages(totalItems, pageSize);
    if (totalPages <= 1) return null;

    const startItem = (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalItems);

    const getPageNumbers = () => {
      const pages = [];
      const maxVisible = 5;
      
      if (totalPages <= maxVisible) {
        for (let i = 1; i <= totalPages; i++) {
          pages.push(i);
        }
      } else {
        if (currentPage <= 3) {
          for (let i = 1; i <= 4; i++) pages.push(i);
          pages.push('...');
          pages.push(totalPages);
        } else if (currentPage >= totalPages - 2) {
          pages.push(1);
          pages.push('...');
          for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
        } else {
          pages.push(1);
          pages.push('...');
          pages.push(currentPage - 1);
          pages.push(currentPage);
          pages.push(currentPage + 1);
          pages.push('...');
          pages.push(totalPages);
        }
      }
      return pages;
    };

    return (
      <div className="pagination-container">
        <div className="pagination-info">
          Showing {startItem}-{endItem} of {totalItems}
        </div>
        <div className="pagination-controls">
          <button
            className="pagination-btn"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            ‹
          </button>
          {getPageNumbers().map((page, idx) => (
            page === '...' ? (
              <span key={`ellipsis-${idx}`} className="pagination-ellipsis">...</span>
            ) : (
              <button
                key={page}
                className={`pagination-btn ${currentPage === page ? 'active' : ''}`}
                onClick={() => onPageChange(page)}
              >
                {page}
              </button>
            )
          ))}
          <button
            className="pagination-btn"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            ›
          </button>
        </div>
      </div>
    );
  };

  // Paginated data
  const paginatedInventory = useMemo(() => 
    paginate(filteredHosts, inventoryPage, inventoryPageSize),
    [filteredHosts, inventoryPage, inventoryPageSize]
  );

  const displayAlarms = useMemo(() => {
    let alarms = showMinorAlarms 
      ? allAlarms 
      : allAlarms.filter(a => a.severity === 'critical' || a.severity === 'major');
    
    // Apply comprehensive device search filter with same normalization
    if (deviceSearchTerm.trim()) {
      // NORMALIZE SEARCH INPUT (same as hosts)
      const normalizedSearch = deviceSearchTerm
        .toLowerCase()
        .trim()
        .replace(/[-_./:\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      alarms = alarms.filter(alarm => {
        // FLATTEN ALL ALARM FIELDS
        const allFields = [
          alarm.device,
          alarm.source,
          alarm.hostname,
          alarm.host,
          alarm.system,
          alarm.ip,
          alarm.ipAddress,
          alarm.message,
          alarm.msg,
          alarm.description,
          alarm.location,
          alarm.department,
          alarm.lab,
          alarm.floor,
          alarm.type,
          alarm.category,
          alarm.severity,
          alarm.level,
          alarm.status,
          alarm.time,
          alarm.timestamp
        ];

        // NORMALIZE TEXT
        const normalizedText = allFields
          .map(field => field === null || field === undefined ? '' : String(field))
          .join(' ')
          .toLowerCase()
          .replace(/[-_./:\\]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        
        return normalizedText.includes(normalizedSearch);
      });
    }
    
    return alarms;
  }, [allAlarms, showMinorAlarms, deviceSearchTerm]);

  const paginatedAlarms = useMemo(() => 
    paginate(displayAlarms, alarmsPage, alarmsPageSize),
    [displayAlarms, alarmsPage, alarmsPageSize]
  );

  // Generate performance heatmap data
  const performanceHeatmap = useMemo(() => {
    // Use the already-filtered hosts with normalized search
    return filteredHosts.map(h => ({
      name: h.device || h.name || h.hostname || h.host || 'Unknown',
      cpu: parseInt(h.cpu) || 0,
      memory: parseInt(h.memory || h.mem) || 0,
      disk: parseInt(h.disk) || 0,
    }));
  }, [filteredHosts]);

  // Compute department-based topology from filtered hosts
  const departmentTopology = useMemo(() => {
    const deptMap = new Map();
    
    filteredHosts.forEach(host => {
      const dept = host.lab || host.department || host.type || 'Unknown';
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          name: dept,
          hosts: [],
          totalHosts: 0,
          onlineHosts: 0,
          offlineHosts: 0,
          criticalCount: 0,
          warningCount: 0,
          avgCpu: 0,
          avgMemory: 0
        });
      }
      
      const deptData = deptMap.get(dept);
      deptData.hosts.push(host);
      deptData.totalHosts++;
      
      if (host.status === 'Up' || host.status === 'online') {
        deptData.onlineHosts++;
      } else {
        deptData.offlineHosts++;
      }
      
      const cpu = parseInt(host.cpu) || 0;
      const mem = parseInt(host.memory || host.mem) || 0;
      
      if (cpu >= 90 || mem >= 90) deptData.criticalCount++;
      else if (cpu >= 75 || mem >= 75) deptData.warningCount++;
    });
    
    // Calculate averages
    deptMap.forEach(dept => {
      if (dept.totalHosts > 0) {
        dept.avgCpu = Math.round(
          dept.hosts.reduce((sum, h) => sum + (parseInt(h.cpu) || 0), 0) / dept.totalHosts
        );
        dept.avgMemory = Math.round(
          dept.hosts.reduce((sum, h) => sum + (parseInt(h.memory || h.mem) || 0), 0) / dept.totalHosts
        );
      }
    });
    
    return Array.from(deptMap.values());
  }, [filteredHosts]);

  // Get health status for department
  const getDepartmentHealth = (dept) => {
    if (dept.criticalCount > 0) return 'critical';
    if (dept.warningCount > 0) return 'warning';
    if (dept.offlineHosts > dept.totalHosts * 0.2) return 'warning';
    return 'good';
  };

  // Sort departments by health priority
  const sortedDepartments = useMemo(() => {
    const healthOrder = { critical: 0, warning: 1, good: 2 };
    return [...departmentTopology].sort((a, b) => {
      const healthA = getDepartmentHealth(a);
      const healthB = getDepartmentHealth(b);
      return healthOrder[healthA] - healthOrder[healthB];
    });
  }, [departmentTopology]);

  // Analytics Tab Data Computations
  const analyticsData = useMemo(() => {
    // 1. Alarm Distribution
    const alarmDistribution = [
      { name: 'Critical', value: healthSummary.criticalAlarms, color: '#dc2626' },
      { name: 'Major', value: healthSummary.majorAlarms, color: '#f59e0b' },
      { name: 'Minor', value: healthSummary.minorAlarms, color: '#eab308' },
    ].filter(item => item.value > 0);

    // 2. System Availability
    const totalSystems = allHosts.length;
    const onlineSystems = allHosts.filter(h => h.status === 'Up' || h.status === 'online' || h.status === 'Online').length;
    const offlineSystems = totalSystems - onlineSystems;
    
    const availability = [
      { name: 'Online', value: onlineSystems || 0, color: '#10b981' },
      { name: 'Offline', value: offlineSystems || 0, color: '#ef4444' },
    ].filter(item => item.value > 0);

    // 3. Resource Utilization Ranges
    const cpuRanges = { low: 0, medium: 0, high: 0 };
    const memRanges = { low: 0, medium: 0, high: 0 };
    
    allHosts.forEach(host => {
      const cpu = parseInt(host.cpu) || 0;
      const mem = parseInt(host.memory || host.mem) || 0;
      
      if (cpu <= 40) cpuRanges.low++;
      else if (cpu <= 70) cpuRanges.medium++;
      else cpuRanges.high++;
      
      if (mem <= 40) memRanges.low++;
      else if (mem <= 70) memRanges.medium++;
      else memRanges.high++;
    });

    const resourceUtilization = [
      { range: '0-40%', CPU: cpuRanges.low, Memory: memRanges.low },
      { range: '41-70%', CPU: cpuRanges.medium, Memory: memRanges.medium },
      { range: '71-100%', CPU: cpuRanges.high, Memory: memRanges.high },
    ];

    // 4. Top 5 Affected Departments
    const topDepartments = [...departmentTopology]
      .map(dept => ({
        name: dept.name.length > 15 ? dept.name.substring(0, 15) + '...' : dept.name,
        issues: dept.criticalCount + dept.warningCount,
      }))
      .filter(dept => dept.issues > 0)
      .sort((a, b) => b.issues - a.issues)
      .slice(0, 5);

    // 5. Alarm Trend (Real data from API or fallback)
    const alarmTrend = realData.alarmTrend && realData.alarmTrend.length > 0
      ? realData.alarmTrend
      : Array.from({ length: 7 }, (_, i) => {
          const variance = Math.floor(Math.random() * 5) - 2;
          return {
            time: `T-${6 - i}`,
            alarms: Math.max(0, (healthSummary.criticalAlarms + healthSummary.majorAlarms) + variance),
          };
        });

    return {
      alarmDistribution,
      availability,
      resourceUtilization,
      topDepartments,
      alarmTrend,
    };
  }, [healthSummary, allHosts, departmentTopology, realData.alarmTrend]);

  // Smart filter functions - Click KPI to navigate and filter
  const handleSmartFilter = (tab, filter = null) => {
    setActiveTab(tab);
    if (tab === 'inventory' && filter) {
      setInventoryFilter(filter);
      setInventoryPage(1);
    }
    if (tab === 'alarms' && filter === 'all') {
      setShowMinorAlarms(true);
      setAlarmsPage(1);
    }
  };

  // Calculate deltas for "What Changed" panel
  const calculateDeltas = useMemo(() => {
    if (!previousData) return null;
    
    const deltas = [];
    
    // Offline systems delta
    const offlineDelta = healthSummary.offline - previousData.offline;
    if (offlineDelta !== 0) {
      deltas.push({
        label: 'Offline Systems',
        value: Math.abs(offlineDelta),
        direction: offlineDelta > 0 ? 'up' : 'down',
        severity: offlineDelta > 0 ? 'danger' : 'success'
      });
    }
    
    // Critical alarms delta
    const criticalDelta = healthSummary.criticalAlarms - previousData.criticalAlarms;
    if (criticalDelta !== 0) {
      deltas.push({
        label: 'Critical Alarms',
        value: Math.abs(criticalDelta),
        direction: criticalDelta > 0 ? 'up' : 'down',
        severity: criticalDelta > 0 ? 'danger' : 'success'
      });
    }
    
    // Major alarms delta
    const majorDelta = healthSummary.majorAlarms - previousData.majorAlarms;
    if (majorDelta !== 0) {
      deltas.push({
        label: 'Major Alarms',
        value: Math.abs(majorDelta),
        direction: majorDelta > 0 ? 'up' : 'down',
        severity: majorDelta > 0 ? 'warning' : 'success'
      });
    }
    
    return deltas.slice(0, 5); // Limit to 5 changes
  }, [previousData, healthSummary]);

  // Render Device Search Bar
  const renderDeviceSearch = () => (
    <div className="device-search-container">
      <div className="device-search-wrapper">
        <Search className="device-search-icon" size={18} />
        <input
          type="text"
          className="device-search-input"
          placeholder="Search any device detail... (name, IP, status, location, etc.)"
          value={deviceSearchTerm}
          onChange={(e) => setDeviceSearchTerm(e.target.value)}
        />
        {deviceSearchTerm && (
          <button
            className="device-search-clear"
            onClick={() => setDeviceSearchTerm('')}
            title="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>
      {deviceSearchTerm && (
        <div className="device-search-results-count">
          {filteredHosts.length > 0 ? (
            <span style={{ color: 'var(--noc-success)' }}>
              ✓ Found {filteredHosts.length} device{filteredHosts.length !== 1 ? 's' : ''} matching "{deviceSearchTerm}"
            </span>
          ) : (
            <span style={{ color: 'var(--noc-warning)' }}>
              🔍 No matching devices found. Try a different keyword.
            </span>
          )}
        </div>
      )}
    </div>
  );

  // Render KPI Strip
  const renderKPIStrip = () => (
    <div className="kpi-strip">
      <div 
        className="kpi-item kpi-clickable" 
        onClick={() => handleSmartFilter('inventory', 'all')} 
        title={`Total monitored systems in ${organization}`}
        data-tooltip="All systems being monitored across the infrastructure"
      >
        <div className="kpi-icon">🖥️</div>
        <div className="kpi-content">
          <div className="kpi-value">{healthSummary.totalSystems}</div>
          <div className="kpi-label">Total</div>
        </div>
      </div>
      
      <div 
        className="kpi-item kpi-online kpi-clickable" 
        onClick={() => handleSmartFilter('inventory', 'online')} 
        title={`${healthSummary.online} systems are responding to health checks`}
        data-tooltip="Systems actively responding with healthy heartbeat signals"
      >
        <div className="kpi-icon">✓</div>
        <div className="kpi-content">
          <div className="kpi-value">{healthSummary.online}</div>
          <div className="kpi-label">Online</div>
        </div>
      </div>
      
      <div 
        className="kpi-item kpi-offline kpi-clickable" 
        onClick={() => handleSmartFilter('inventory', 'offline')} 
        title={healthSummary.offline > 0 ? `${healthSummary.offline} systems are not responding (requires attention)` : 'All systems are responding normally'}
        data-tooltip="Systems not sending heartbeat data for >15 minutes"
      >
        <div className="kpi-icon">✕</div>
        <div className="kpi-content">
          <div className="kpi-value">{healthSummary.offline}</div>
          <div className="kpi-label">Offline</div>
        </div>
      </div>
      
      <div 
        className="kpi-item kpi-availability" 
        title={healthSummary.totalSystems === 0 ? "No monitored systems - waiting for telemetry data" : `${Number(healthSummary.availability).toFixed(2)}% of systems are operational`}
        data-tooltip={healthSummary.totalSystems === 0 ? "Availability requires at least one monitored system" : "Percentage of online systems vs total monitored"}
      >
        <div className="kpi-icon">📊</div>
        <div className="kpi-content">
          <div className="kpi-value">
            {healthSummary.totalSystems === 0 ? 'N/A' : `${Number(healthSummary.availability).toFixed(2)}%`}
          </div>
          <div className="kpi-label">Availability</div>
        </div>
      </div>
      
      <div className="kpi-divider"></div>
      
      <div 
        className="kpi-item kpi-critical kpi-clickable" 
        onClick={() => handleSmartFilter('alarms', 'all')} 
        title={healthSummary.criticalAlarms > 0 ? `${healthSummary.criticalAlarms} critical issues require immediate action` : 'No critical alarms - system stable'}
        data-tooltip="Severe issues affecting service availability or data integrity"
      >
        <div className="kpi-icon">🔴</div>
        <div className="kpi-content">
          <div className="kpi-value">{healthSummary.criticalAlarms}</div>
          <div className="kpi-label">Critical</div>
        </div>
      </div>
      
      <div 
        className="kpi-item kpi-major kpi-clickable" 
        onClick={() => handleSmartFilter('alarms', 'all')} 
        title={healthSummary.majorAlarms > 0 ? `${healthSummary.majorAlarms} significant issues affecting performance` : 'No major alarms'}
        data-tooltip="Degraded performance or minor service impact"
      >
        <div className="kpi-icon">🟠</div>
        <div className="kpi-content">
          <div className="kpi-value">{healthSummary.majorAlarms}</div>
          <div className="kpi-label">Major</div>
        </div>
      </div>
      
      <div 
        className="kpi-item kpi-minor kpi-clickable" 
        onClick={() => handleSmartFilter('alarms', 'all')} 
        title={healthSummary.minorAlarms > 0 ? `${healthSummary.minorAlarms} minor warnings detected` : 'No minor alarms'}
        data-tooltip="Low-impact issues or informational warnings"
      >
        <div className="kpi-icon">🟡</div>
        <div className="kpi-content">
          <div className="kpi-value">{healthSummary.minorAlarms}</div>
          <div className="kpi-label">Minor</div>
        </div>
      </div>
    </div>
  );

  // Render Overview Tab
  const renderOverviewTab = () => {
    const hasAlarms = healthSummary.criticalAlarms > 0 || healthSummary.majorAlarms > 0 || healthSummary.minorAlarms > 0;
    
    return (
      <div className="tab-content overview-tab">
        {/* Delta Panel - What Changed */}
        {calculateDeltas && calculateDeltas.length > 0 && (
          <div className="delta-panel">
            <div className="delta-header">
              <span className="delta-title">📊 Changes Since Last Update</span>
              <span className="delta-timestamp">{lastUpdated && lastUpdated.toLocaleTimeString()}</span>
            </div>
            <div className="delta-items">
              {calculateDeltas.map((delta, idx) => (
                <div key={idx} className={`delta-item delta-${delta.severity}`}>
                  <span className="delta-arrow">{delta.direction === 'up' ? '↑' : '↓'}</span>
                  <span className="delta-value">{delta.value}</span>
                  <span className="delta-label">{delta.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        
        <div className="overview-grid">
          <div className="overview-left">
            <h3 className="section-title">Alarm Summary</h3>
            {!hasAlarms ? (
              <div className="no-alarms-overview">
                <div className="no-alarms-icon-large">✓</div>
                <div className="no-alarms-text-large">System stable. No active alarms.</div>
                <div className="no-alarms-subtext">All monitored systems operating normally</div>
              </div>
            ) : (
              <div className="alarm-cards-horizontal">
                <div 
                  className="alarm-card alarm-critical kpi-clickable" 
                  onClick={() => handleSmartFilter('alarms', 'all')}
                  title="View critical alarms"
                >
                  <div className="alarm-indicator"></div>
                  <div className="alarm-count">{healthSummary.criticalAlarms}</div>
                  <div className="alarm-label">Critical</div>
                </div>
                <div 
                  className="alarm-card alarm-major kpi-clickable" 
                  onClick={() => handleSmartFilter('alarms', 'all')}
                  title="View major alarms"
                >
                  <div className="alarm-indicator"></div>
                  <div className="alarm-count">{healthSummary.majorAlarms}</div>
                  <div className="alarm-label">Major</div>
                </div>
                <div 
                  className="alarm-card alarm-minor kpi-clickable" 
                  onClick={() => handleSmartFilter('alarms', 'all')}
                  title="View minor alarms"
                >
                  <div className="alarm-indicator"></div>
                  <div className="alarm-count">{healthSummary.minorAlarms}</div>
                  <div className="alarm-label">Minor</div>
                </div>
              </div>
            )}
          </div>
          
          <div className="overview-right">
            <h3 className="section-title">System Status</h3>
            <div className="system-metrics">
              <div className="metric-row">
                <div className="metric-item">
                  <div className="metric-label">Total Systems</div>
                  <div className="metric-value">{healthSummary.totalSystems || '—'}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-label">Online</div>
                  <div className="metric-value metric-success">{healthSummary.online}</div>
                </div>
                <div className="metric-item">
                  <div className="metric-label">Offline</div>
                  <div className="metric-value metric-danger">{healthSummary.offline}</div>
                </div>
              </div>
              <div className="metric-row">
                <div className="metric-item metric-wide">
                  <div className="metric-label">System Availability</div>
                  <div className="metric-value-large">
                    {healthSummary.totalSystems === 0 ? 'N/A' : `${Number(healthSummary.availability).toFixed(2)}%`}
                  </div>
                  {healthSummary.totalSystems === 0 && (
                    <div className="metric-note">Waiting for telemetry data...</div>
                  )}
                </div>
                <div className="metric-item metric-wide">
                  <div className="metric-label">Health Status</div>
                  <div className="metric-value-large">
                    {healthSummary.availability >= 95 ? '✓ Healthy' : 
                     healthSummary.availability >= 80 ? '⚠ Degraded' : '✕ Critical'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Render Alarms Tab
  const renderAlarmsTab = () => {
    const displayAlarms = showMinorAlarms 
      ? [...criticalAlarms, ...majorAlarms, ...minorAlarms]
      : [...criticalAlarms, ...majorAlarms];
    
    const paginatedAlarms = paginate(displayAlarms, alarmsPage, alarmsPageSize);

    return (
      <div className="tab-content alarms-tab">
        <div className="alarms-header">
          <div className="alarms-counters">
            <span className="alarm-counter critical">Critical: {criticalAlarms.length}</span>
            <span className="alarm-counter major">Major: {majorAlarms.length}</span>
            <span className="alarm-counter minor">Minor: {minorAlarms.length}</span>
          </div>
          <label className="minor-toggle">
            <input 
              type="checkbox" 
              checked={showMinorAlarms}
              onChange={(e) => {
                setShowMinorAlarms(e.target.checked);
                setAlarmsPage(1);
              }}
            />
            Show Minor Alarms
          </label>
        </div>
        
        <div className="alarms-list">
          {paginatedAlarms.length > 0 ? (
            paginatedAlarms.map((alarm, idx) => (
              <div 
                key={idx} 
                className={`alarm-row alarm-${alarm.severity} ${expandedAlarmId === idx ? 'expanded' : ''}`}
              >
                <div className="alarm-severity-indicator"></div>
                <div 
                  className="alarm-main"
                  onClick={() => setExpandedAlarmId(expandedAlarmId === idx ? null : idx)}
                >
                  <div className="alarm-summary">
                    <span className="alarm-time">{alarm.time}</span>
                    <span className="alarm-device">{alarm.device}</span>
                    <span className="alarm-severity-badge">{alarm.severity}</span>
                  </div>
                  <div className="alarm-message">{alarm.message}</div>
                </div>
                <button 
                  className="alarm-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/device/${organization}/${alarm.device}`);
                  }}
                  title="View device details"
                >
                  View Device
                </button>
                {expandedAlarmId === idx && (
                  <div className="alarm-details">
                    <div className="alarm-detail-row">
                      <span className="detail-label">Source:</span>
                      <span className="detail-value">{alarm.device}</span>
                    </div>
                    <div className="alarm-detail-row">
                      <span className="detail-label">Time:</span>
                      <span className="detail-value">{alarm.time}</span>
                    </div>
                    <div className="alarm-detail-row">
                      <span className="detail-label">Severity:</span>
                      <span className="detail-value">{alarm.severity}</span>
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="no-alarms">
              <div className="no-alarms-icon">
                {deviceSearchTerm ? '🔍' : '✓'}
              </div>
              <div className="no-alarms-text">
                {deviceSearchTerm 
                  ? 'No devices match your search in this organization'
                  : 'No alarms to display'}
              </div>
            </div>
          )}
        </div>
        
        {renderPagination(alarmsPage, displayAlarms.length, alarmsPageSize, setAlarmsPage)}
      </div>
    );
  };

  // Render Performance Tab
  const renderPerformanceTab = () => {
    const paginatedPerformance = paginate(performanceHeatmap, performancePage, performancePageSize);
    
    return (
      <div className="tab-content performance-tab">
        <h3>Resource Utilization Heatmap</h3>
        <div className="performance-heatmap">
          {performanceHeatmap.length > 0 ? (
            <>
              <div className="heatmap-header">
                <div className="heatmap-cell heatmap-label">Host</div>
                <div className="heatmap-cell heatmap-label">CPU</div>
                <div className="heatmap-cell heatmap-label">Memory</div>
                <div className="heatmap-cell heatmap-label">Disk</div>
              </div>
              <div className="heatmap-body">
                {paginatedPerformance.map((host, idx) => (
                  <div key={idx} className="heatmap-row">
                    <div className="heatmap-cell host-name">{host.name}</div>
                    <div className="heatmap-cell">
                      <div className={`heatmap-value heatmap-${getHeatmapLevel(host.cpu)}`}>
                        {Number(host.cpu).toFixed(2)}%
                      </div>
                    </div>
                    <div className="heatmap-cell">
                      <div className={`heatmap-value heatmap-${getHeatmapLevel(host.memory)}`}>
                        {Number(host.memory).toFixed(2)}%
                      </div>
                    </div>
                    <div className="heatmap-cell">
                      <div className={`heatmap-value heatmap-${getHeatmapLevel(host.disk)}`}>
                        {host.disk !== undefined && host.disk !== null ? Number(host.disk).toFixed(2) : '0.00'}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="no-data">
              {deviceSearchTerm 
                ? 'No devices match your search in this organization'
                : 'No performance data available'}
            </div>
          )}
        </div>
        
        {renderPagination(performancePage, performanceHeatmap.length, performancePageSize, setPerformancePage)}
        
        <div className="performance-legend">
          <span className="legend-label">Utilization:</span>
          <span className="legend-item"><span className="legend-color heatmap-low"></span> 0-60%</span>
          <span className="legend-item"><span className="legend-color heatmap-medium"></span> 61-80%</span>
          <span className="legend-item"><span className="legend-color heatmap-high"></span> 81-90%</span>
          <span className="legend-item"><span className="legend-color heatmap-critical"></span> 91-100%</span>
        </div>
      </div>
    );
  };

  // Helper function for heatmap color levels
  const getHeatmapLevel = (value) => {
    if (value > 90) return 'critical';
    if (value > 80) return 'high';
    if (value > 60) return 'medium';
    return 'low';
  };

  // Render Topology Tab
  // Sortable Topology Card Component
  const SortableTopologyCard = ({ dept, health, isSearchActive, hasMatch }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: dept.id });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
    };

    return (
      <div 
        ref={setNodeRef}
        style={style}
        className={`topology-card topology-${health} ${!hasMatch ? 'topology-faded' : ''} ${isSearchActive && hasMatch ? 'topology-highlighted' : ''} ${isDragging ? 'topology-dragging' : ''}`}
        title={`${dept.name}: ${dept.onlineHosts}/${dept.totalHosts} online`}
      >
        <div className="topology-card-header">
          <div className="drag-handle" {...attributes} {...listeners}>
            <GripVertical size={18} />
          </div>
          <h4 className="topology-dept-name">{dept.name}</h4>
          <span className={`topology-health-badge topology-badge-${health}`}>
            {health === 'critical' ? '🔴' : health === 'warning' ? '🟠' : '🟢'}
          </span>
        </div>
        
        <div className="topology-card-body">
          <div className="topology-stat">
            <span className="stat-label">Hosts:</span>
            <span className="stat-value">{dept.totalHosts}</span>
          </div>
          <div className="topology-stat">
            <span className="stat-label">Online:</span>
            <span className="stat-value stat-online">{dept.onlineHosts}</span>
          </div>
          {dept.offlineHosts > 0 && (
            <div className="topology-stat">
              <span className="stat-label">Offline:</span>
              <span className="stat-value stat-offline">{dept.offlineHosts}</span>
            </div>
          )}
          {(dept.criticalCount > 0 || dept.warningCount > 0) && (
            <div className="topology-stat">
              <span className="stat-label">Issues:</span>
              <span className="stat-value stat-issues">
                {dept.criticalCount > 0 && `${dept.criticalCount} critical`}
                {dept.criticalCount > 0 && dept.warningCount > 0 && ', '}
                {dept.warningCount > 0 && `${dept.warningCount} warning`}
              </span>
            </div>
          )}
        </div>
        
        <div className="topology-card-footer">
          <span className="footer-metric" title={`Average CPU usage: ${dept.avgCpu}%`}>
            CPU {dept.avgCpu}%
          </span>
          <span className="footer-metric" title={`Average Memory usage: ${dept.avgMemory}%`}>
            MEM {dept.avgMemory}%
          </span>
          {dept.hosts && dept.hosts.length > 0 && (
            <button 
              className="topology-view-btn"
              onClick={() => navigate(`/device/${organization}/${dept.hosts[0].device || dept.hosts[0].name}`)}
              title="View first device details"
            >
              View
            </button>
          )}
        </div>
      </div>
    );
  };

  // Handler for topology card drag end
  const handleTopologyDragEnd = (event) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = orderedDepartments.findIndex(d => d.id === active.id);
      const newIndex = orderedDepartments.findIndex(d => d.id === over.id);
      
      const newOrder = arrayMove(orderedDepartments, oldIndex, newIndex);
      const orderIds = newOrder.map(d => d.id);
      setTopologyCardOrder(orderIds);
      localStorage.setItem(`noc_${organization}_topologyCardOrder`, JSON.stringify(orderIds));
    }
  };

  // Ordered departments based on saved order or default sort
  const orderedDepartments = useMemo(() => {
    const deptsWithIds = sortedDepartments.map((dept, idx) => ({
      ...dept,
      id: `dept-${dept.name}-${idx}`
    }));
    
    if (topologyCardOrder && topologyCardOrder.length > 0) {
      const ordered = [];
      const remaining = [...deptsWithIds];
      
      topologyCardOrder.forEach(id => {
        const index = remaining.findIndex(d => d.id === id);
        if (index !== -1) {
          ordered.push(remaining.splice(index, 1)[0]);
        }
      });
      
      return [...ordered, ...remaining];
    }
    
    return deptsWithIds;
  }, [sortedDepartments, topologyCardOrder]);

  const renderTopologyTab = () => {
    // Find most affected area
    const mostAffected = sortedDepartments.length > 0 && getDepartmentHealth(sortedDepartments[0]) !== 'good'
      ? sortedDepartments[0]
      : null;
    
    // Check if search is active
    const isSearchActive = deviceSearchTerm.trim().length > 0;
    
    return (
      <div className="tab-content topology-tab">
        {mostAffected && (
          <div className="topology-callout">
            <span className="callout-icon">⚠️</span>
            <span className="callout-text">
              Most Affected Area: <strong>{mostAffected.name}</strong> 
              ({mostAffected.criticalCount + mostAffected.warningCount} issues, {mostAffected.offlineHosts} offline)
            </span>
          </div>
        )}
        
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleTopologyDragEnd}
        >
          <SortableContext 
            items={orderedDepartments.map(d => d.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="topology-grid">
              {orderedDepartments.length > 0 ? (
                orderedDepartments.map((dept) => {
                  const health = getDepartmentHealth(dept);
                  const hasMatch = !isSearchActive;
                  
                  return (
                    <SortableTopologyCard
                      key={dept.id}
                      dept={dept}
                      health={health}
                      isSearchActive={isSearchActive}
                      hasMatch={hasMatch}
                    />
                  );
                })
              ) : (
                <div className="no-topology">
                  <div className="no-topology-icon">🗺️</div>
                  <div className="no-topology-text">
                    {deviceSearchTerm ? 'No departments match your search' : 'No topology data available'}
                  </div>
                </div>
              )}
            </div>
          </SortableContext>
        </DndContext>
      </div>
    );
  };

  // Render Inventory Tab
  const renderInventoryTab = () => (
    <div className="tab-content inventory-tab">
      <div className="inventory-controls">
        <div className="inventory-filters">
          <button 
            className={`filter-btn ${inventoryFilter === 'all' ? 'active' : ''}`}
            onClick={() => { setInventoryFilter('all'); setInventoryPage(1); }}
          >
            All ({allHosts.length})
          </button>
          <button 
            className={`filter-btn ${inventoryFilter === 'online' ? 'active' : ''}`}
            onClick={() => { setInventoryFilter('online'); setInventoryPage(1); }}
          >
            Online ({allHosts.filter(h => h.status === 'Up' || h.status === 'online').length})
          </button>
          <button 
            className={`filter-btn ${inventoryFilter === 'offline' ? 'active' : ''}`}
            onClick={() => { setInventoryFilter('offline'); setInventoryPage(1); }}
          >
            Offline ({allHosts.filter(h => h.status === 'Down' || h.status === 'offline').length})
          </button>
          <button 
            className={`filter-btn ${inventoryFilter === 'warning' ? 'active' : ''}`}
            onClick={() => { setInventoryFilter('warning'); setInventoryPage(1); }}
          >
            Warning ({allHosts.filter(h => parseInt(h.cpu) > 80 || parseInt(h.memory) > 80).length})
          </button>
        </div>
      </div>
      
      <div className="inventory-table">
        <table>
          <thead>
            <tr>
              <th>Status</th>
              <th>Device Name</th>
              <th>Type</th>
              <th>Uptime</th>
              <th>CPU</th>
              <th>Memory</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedInventory.length > 0 ? (
              paginatedInventory.map((host, idx) => (
                <React.Fragment key={idx}>
                  <tr 
                    className={`inventory-row ${expandedHostId === idx ? 'expanded' : ''}`}
                  >
                    <td>
                      <span className={`status-dot status-${(host.status || '').toLowerCase()}`}></span>
                    </td>
                    <td 
                      className="device-name device-name-link"
                      onClick={() => navigate(`/device/${organization}/${host.device || host.name}`)}
                      title="Click to view device details"
                    >
                      {host.device || host.name}
                    </td>
                    <td>{host.type}</td>
                    <td>{host.uptime}</td>
                    <td>
                      <span className={`metric-badge metric-${getHeatmapLevel(parseInt(host.cpu))}`}>
                        {host.cpu !== undefined && host.cpu !== null ? Number(host.cpu).toFixed(2) : '0.00'}
                      </span>
                    </td>
                    <td>
                      <span className={`metric-badge metric-${getHeatmapLevel(parseInt(host.memory))}`}>
                        {host.memory !== undefined && host.memory !== null ? Number(host.memory).toFixed(2) : '0.00'}
                      </span>
                    </td>
                    <td>
                      <button 
                        className="action-btn view-device-btn" 
                        title="View Device Details"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/device/${organization}/${host.device || host.name}`);
                        }}
                      >
                        View Device
                      </button>
                      <button 
                        className="action-btn expand-btn" 
                        title="Expand Details"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedHostId(expandedHostId === idx ? null : idx);
                        }}
                      >
                        {expandedHostId === idx ? '▲' : '▼'}
                      </button>
                    </td>
                  </tr>
                  {expandedHostId === idx && (
                    <tr className="inventory-details-row">
                      <td colSpan="7">
                        <div className="host-details">
                          <div className="detail-section">
                            <h4>System Information</h4>
                            <div className="detail-grid">
                              <div><strong>Device:</strong> {host.device || host.name}</div>
                              <div><strong>Type:</strong> {host.type}</div>
                              <div><strong>Status:</strong> {host.status}</div>
                            </div>
                          </div>
                          <div className="detail-section">
                            <h4>Performance Metrics</h4>
                            <div className="detail-grid">
                              <div><strong>CPU:</strong> {Number(host.cpu).toFixed(2)}%</div>
                              <div><strong>Memory:</strong> {Number(host.memory).toFixed(2)}%</div>
                              <div><strong>Uptime:</strong> {host.uptime}</div>
                              <div><strong>Interfaces:</strong> {host.interfaces || 'N/A'}</div>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            ) : (
              <tr>
                <td colSpan="7" className="no-data-row">
                  {deviceSearchTerm 
                    ? 'No devices match your search in this organization'
                    : 'No systems match the selected filter'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      
      {renderPagination(inventoryPage, filteredHosts.length, inventoryPageSize, setInventoryPage)}
    </div>
  );

  // Render Analytics Tab
  // Sortable Analytics Card Component
  const SortableAnalyticsCard = ({ id, children, className = 'analytics-card' }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
    };

    return (
      <div 
        ref={setNodeRef}
        style={style}
        className={`${className} ${isDragging ? 'analytics-dragging' : ''}`}
      >
        <div className="drag-handle analytics-drag-handle" {...attributes} {...listeners}>
          <GripVertical size={16} />
        </div>
        {children}
      </div>
    );
  };

  // Handler for analytics card drag end
  const handleAnalyticsDragEnd = (event) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = analyticsChartOrder.indexOf(active.id);
      const newIndex = analyticsChartOrder.indexOf(over.id);
      
      const newOrder = arrayMove(analyticsChartOrder, oldIndex, newIndex);
      setAnalyticsChartOrder(newOrder);
      localStorage.setItem(`noc_${organization}_analyticsChartOrder`, JSON.stringify(newOrder));
    }
  };

  // Analytics chart components
  const analyticsCharts = {
    alarmDist: (
      <SortableAnalyticsCard key="alarmDist" id="alarmDist">
        <div className="card-header">
          <h4>Alarm Distribution</h4>
          <span className="card-subtitle">Current alarm severity breakdown</span>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={analyticsData.alarmDistribution}
              cx="50%"
              cy="50%"
              innerRadius={0}
              outerRadius={80}
              paddingAngle={2}
              dataKey="value"
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(2)}%`}
              labelLine={false}
            >
              {analyticsData.alarmDistribution.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
              formatter={(value) => [`${Number(value).toFixed(2)} alarms`, 'Count']}
            />
          </PieChart>
        </ResponsiveContainer>
      </SortableAnalyticsCard>
    ),
    availability: (
      <SortableAnalyticsCard key="availability" id="availability">
        <div className="card-header">
          <h4>System Availability</h4>
          <span className="card-subtitle">Online vs offline systems</span>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          {analyticsData.availability.length > 0 ? (
            <PieChart>
              <Pie
                data={analyticsData.availability}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={85}
                paddingAngle={3}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
                labelLine={true}
              >
                {analyticsData.availability.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
                formatter={(value) => [`${Number(value).toFixed(2)} systems`, 'Count']}
              />
              <Legend 
                verticalAlign="bottom"
                height={36}
                iconType="circle"
              />
            </PieChart>
          ) : (
            <div className="no-data-analytics">
              <div className="no-data-icon">📊</div>
              <div className="no-data-text">No system data available</div>
            </div>
          )}
        </ResponsiveContainer>
      </SortableAnalyticsCard>
    ),
    resources: (
      <SortableAnalyticsCard key="resources" id="resources">
        <div className="card-header">
          <h4>Resource Utilization Ranges</h4>
          <span className="card-subtitle">CPU & Memory distribution</span>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={analyticsData.resourceUtilization} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis 
              dataKey="range" 
              stroke="#94a3b8" 
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />
            <YAxis 
              stroke="#94a3b8" 
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />
            <Tooltip 
              contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
              formatter={(value) => [`${Number(value).toFixed(2)} systems`, '']}
            />
            <Legend wrapperStyle={{ paddingTop: '10px' }} />
            <Bar dataKey="CPU" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            <Bar dataKey="Memory" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </SortableAnalyticsCard>
    ),
    topDepts: (
      <SortableAnalyticsCard key="topDepts" id="topDepts">
        <div className="card-header">
          <h4>Top 5 Affected Departments</h4>
          <span className="card-subtitle">Departments with most issues</span>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          {analyticsData.topDepartments.length > 0 ? (
            <BarChart data={analyticsData.topDepartments} layout="vertical" margin={{ top: 10, right: 20, left: 80, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis 
                type="number" 
                stroke="#94a3b8" 
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <YAxis 
                type="category" 
                dataKey="name" 
                stroke="#94a3b8" 
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                width={75}
              />
              <Tooltip 
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
                formatter={(value) => [`${Number(value).toFixed(2)} issues`, 'Total']}
              />
              <Bar dataKey="issues" fill="#f59e0b" radius={[0, 4, 4, 0]} />
            </BarChart>
          ) : (
            <div className="no-data-analytics">
              <div className="no-data-icon">✓</div>
              <div className="no-data-text">No departments with issues</div>
            </div>
          )}
        </ResponsiveContainer>
      </SortableAnalyticsCard>
    ),
    alarmTrend: (
      <SortableAnalyticsCard key="alarmTrend" id="alarmTrend" className="analytics-card analytics-card-full">
        <div className="card-header">
          <h4>Alarm Trend Over Time</h4>
          <span className="card-subtitle">Recent alarm activity pattern</span>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={analyticsData.alarmTrend} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis 
              dataKey="time" 
              stroke="#94a3b8" 
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />
            <YAxis 
              stroke="#94a3b8" 
              tick={{ fill: '#94a3b8', fontSize: 12 }}
            />
            <Tooltip 
              contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }}
              formatter={(value) => [`${Number(value).toFixed(2)} alarms`, 'Count']}
            />
            <Line 
              type="monotone" 
              dataKey="alarms" 
              stroke="#ef4444" 
              strokeWidth={3}
              dot={{ fill: '#ef4444', r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </SortableAnalyticsCard>
    ),
  };

  const renderAnalyticsTab = () => (
    <div className="tab-content analytics-tab">
      <div className="analytics-header">
        <h3>Management Insights & Trends</h3>
        <p className="analytics-subtitle">High-level analytics for strategic decision-making</p>
      </div>

      <DndContext 
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleAnalyticsDragEnd}
      >
        <SortableContext 
          items={analyticsChartOrder}
          strategy={verticalListSortingStrategy}
        >
          <div className="analytics-grid">
            {analyticsChartOrder.map((chartId) => analyticsCharts[chartId])}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );

  return (
    <div className="noc-dashboard-professional">
      {/* Minimal Header */}
      <div className="noc-header-minimal">
        <div className="header-left">
          <h1 className="org-name">{organization || 'NOC Dashboard'}</h1>
          <span className="environment-badge">Production</span>
        </div>
        <div className="header-center">
          <div className={`live-indicator ${dataFreshness}`}>
            <span className="live-dot"></span>
            <span className="live-text">
              {dataFreshness === 'fresh' && 'LIVE'}
              {dataFreshness === 'refreshing' && 'UPDATING'}
              {dataFreshness === 'stale' && 'STALE'}
            </span>
          </div>
          {lastUpdated && (
            <span className="last-updated">
              Last update: {lastUpdated.toLocaleTimeString()}
            </span>
          )}
        </div>
        <div className="header-right">
          <ThemeSwitcher />
        </div>
      </div>

      {/* KPI Strip */}
      {renderKPIStrip()}

      {/* Device Search Bar */}
      {renderDeviceSearch()}

      {/* Tab Navigation */}
      <div className="tab-navigation">
        <button 
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button 
          className={`tab-btn ${activeTab === 'alarms' ? 'active' : ''}`}
          onClick={() => setActiveTab('alarms')}
        >
          Alarms
          {(healthSummary.criticalAlarms + healthSummary.majorAlarms) > 0 && (
            <span className="tab-badge">{healthSummary.criticalAlarms + healthSummary.majorAlarms}</span>
          )}
        </button>
        <button 
          className={`tab-btn ${activeTab === 'performance' ? 'active' : ''}`}
          onClick={() => setActiveTab('performance')}
        >
          Performance
        </button>
        <button 
          className={`tab-btn ${activeTab === 'topology' ? 'active' : ''}`}
          onClick={() => setActiveTab('topology')}
        >
          Topology
        </button>
        <button 
          className={`tab-btn ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => setActiveTab('inventory')}
        >
          Inventory
          <span className="tab-count">{allHosts.length}</span>
        </button>
        <button 
          className={`tab-btn ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          Analytics
        </button>
      </div>

      {/* Tab Content */}
      <div className="tab-container">
        {error ? (
          <div className="error-state">
            <div className="error-icon">⚠️</div>
            <div className="error-text">Error loading data: {error}</div>
            <button onClick={() => window.location.reload()}>Retry</button>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && renderOverviewTab()}
            {activeTab === 'alarms' && renderAlarmsTab()}
            {activeTab === 'performance' && renderPerformanceTab()}
            {activeTab === 'topology' && renderTopologyTab()}
            {activeTab === 'inventory' && renderInventoryTab()}
            {activeTab === 'analytics' && renderAnalyticsTab()}
          </>
        )}
      </div>
    </div>
  );
};

export default NOCDashboard;
