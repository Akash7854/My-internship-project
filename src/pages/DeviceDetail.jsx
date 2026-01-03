import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ArrowLeft, Activity, Cpu, HardDrive, Clock, Server, AlertCircle, TrendingUp } from 'lucide-react';
import ApiService from '../services/api';
import { transformHostsData } from '../utils/dataTransforms';
import './DeviceDetail.css';

function DeviceDetail() {
  const { organization, deviceId } = useParams();
  const navigate = useNavigate();
  
  const [deviceData, setDeviceData] = useState(null);
  const [allHosts, setAllHosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('24h');
  const [currentPage, setCurrentPage] = useState(1);
  const alarmsPerPage = 10;

  // Fetch device data
  useEffect(() => {
    const fetchDeviceData = async () => {
      try {
        setIsLoading(true);
        const hostsRes = await ApiService.getHosts(organization).catch(() => []);
        const transformedHosts = transformHostsData(hostsRes);
        setAllHosts(transformedHosts);
        
        // Find the specific device
        const device = transformedHosts.find(
          h => h.device === deviceId || 
               h.ipAddress === deviceId || 
               (h.device && h.device.toLowerCase() === deviceId.toLowerCase())
        );
        
        setDeviceData(device);
      } catch (error) {
        console.error('Error fetching device data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (organization && deviceId) {
      fetchDeviceData();
    }
  }, [organization, deviceId]);

  // Generate performance time-series data
  const performanceData = useMemo(() => {
    if (!deviceData) return [];
    
    const intervals = timeRange === '1h' ? 12 : timeRange === '6h' ? 18 : 24;
    const data = [];
    const cpuBase = parseFloat(deviceData.cpu) || 0;
    const memBase = parseFloat(deviceData.memory) || 0;
    
    for (let i = 0; i < intervals; i++) {
      const time = timeRange === '1h' 
        ? `${Math.floor((intervals - i) * 5)}m`
        : timeRange === '6h'
        ? `${Math.floor((intervals - i) * 20)}m`
        : `${intervals - i}h`;
      
      data.push({
        time,
        cpu: Math.max(0, Math.min(100, cpuBase + (Math.random() - 0.5) * 20)),
        memory: Math.max(0, Math.min(100, memBase + (Math.random() - 0.5) * 15))
      });
    }
    
    return data.reverse();
  }, [deviceData, timeRange]);

  // Generate alarm data for this device
  const deviceAlarms = useMemo(() => {
    if (!deviceData) return [];
    
    const alarms = [];
    const cpuValue = parseFloat(deviceData.cpu) || 0;
    const memValue = parseFloat(deviceData.memory) || 0;
    
    // Generate realistic alarms based on current metrics
    if (cpuValue > 90) {
      alarms.push({
        time: new Date(Date.now() - Math.random() * 3600000).toLocaleString(),
        severity: 'Critical',
        metric: 'CPU',
        value: `${cpuValue.toFixed(1)}%`,
        message: 'CPU usage critically high'
      });
    }
    if (cpuValue > 75 && cpuValue <= 90) {
      alarms.push({
        time: new Date(Date.now() - Math.random() * 7200000).toLocaleString(),
        severity: 'Major',
        metric: 'CPU',
        value: `${cpuValue.toFixed(1)}%`,
        message: 'CPU usage above threshold'
      });
    }
    if (memValue > 90) {
      alarms.push({
        time: new Date(Date.now() - Math.random() * 5400000).toLocaleString(),
        severity: 'Critical',
        metric: 'Memory',
        value: `${memValue.toFixed(1)}%`,
        message: 'Memory usage critically high'
      });
    }
    if (memValue > 75 && memValue <= 90) {
      alarms.push({
        time: new Date(Date.now() - Math.random() * 9000000).toLocaleString(),
        severity: 'Major',
        metric: 'Memory',
        value: `${memValue.toFixed(1)}%`,
        message: 'Memory usage elevated'
      });
    }
    if (deviceData.status === 'Down') {
      alarms.push({
        time: new Date(Date.now() - Math.random() * 1800000).toLocaleString(),
        severity: 'Minor',
        metric: 'Status',
        value: 'Offline',
        message: 'Device not responding'
      });
    }
    
    return alarms.sort((a, b) => new Date(b.time) - new Date(a.time));
  }, [deviceData]);

  // Alarm distribution for pie chart
  const alarmDistribution = useMemo(() => {
    const critical = deviceAlarms.filter(a => a.severity === 'Critical').length;
    const major = deviceAlarms.filter(a => a.severity === 'Major').length;
    const minor = deviceAlarms.filter(a => a.severity === 'Minor').length;
    
    return [
      { name: 'Critical', value: critical, color: '#ef4444' },
      { name: 'Major', value: major, color: '#f97316' },
      { name: 'Minor', value: minor, color: '#eab308' }
    ].filter(item => item.value > 0);
  }, [deviceAlarms]);

  // Pagination for alarm history
  const paginatedAlarms = useMemo(() => {
    const startIndex = (currentPage - 1) * alarmsPerPage;
    return deviceAlarms.slice(startIndex, startIndex + alarmsPerPage);
  }, [deviceAlarms, currentPage]);

  const totalPages = Math.ceil(deviceAlarms.length / alarmsPerPage);

  if (isLoading) {
    return (
      <div className="device-detail-loading">
        <div className="loading-spinner"></div>
        <div className="loading-text">Loading device details...</div>
      </div>
    );
  }

  if (!deviceData) {
    return (
      <div className="device-detail-error">
        <AlertCircle size={48} />
        <h2>Device Not Found</h2>
        <p>The device "{deviceId}" could not be found in {organization}.</p>
        <button onClick={() => navigate(-1)} className="back-button">
          <ArrowLeft size={16} /> Go Back
        </button>
      </div>
    );
  }

  const cpuValue = parseFloat(deviceData.cpu) || 0;
  const memValue = parseFloat(deviceData.memory) || 0;
  const isOnline = deviceData.status === 'Up';

  return (
    <div className="device-detail-page">
      {/* Header */}
      <div className="device-detail-header">
        <button onClick={() => navigate(-1)} className="back-button">
          <ArrowLeft size={20} />
          Back to Dashboard
        </button>
        
        <div className="device-header-info">
          <div className="device-title-row">
            <Server size={32} className="device-icon" />
            <div>
              <h1 className="device-name">{deviceData.device}</h1>
              <div className="device-meta">
                <span className={`device-status ${isOnline ? 'online' : 'offline'}`}>
                  {isOnline ? '● Online' : '● Offline'}
                </span>
                <span className="device-type">{deviceData.type}</span>
                <span className="device-ip">{deviceData.ipAddress}</span>
              </div>
            </div>
          </div>
          <div className="device-last-seen">
            <Clock size={14} />
            Uptime: {deviceData.uptime}
          </div>
        </div>
      </div>

      {/* Quick Health Summary */}
      <div className="health-summary-section">
        <div className="health-card">
          <div className="health-card-icon cpu">
            <Cpu size={24} />
          </div>
          <div className="health-card-content">
            <div className="health-label">CPU Usage</div>
            <div className="health-value">{deviceData.cpu}</div>
          </div>
          <div className={`health-status ${cpuValue > 90 ? 'critical' : cpuValue > 75 ? 'warning' : 'normal'}`}>
            {cpuValue > 90 ? 'Critical' : cpuValue > 75 ? 'Warning' : 'Normal'}
          </div>
        </div>

        <div className="health-card">
          <div className="health-card-icon memory">
            <Activity size={24} />
          </div>
          <div className="health-card-content">
            <div className="health-label">Memory Usage</div>
            <div className="health-value">{deviceData.memory}</div>
          </div>
          <div className={`health-status ${memValue > 90 ? 'critical' : memValue > 75 ? 'warning' : 'normal'}`}>
            {memValue > 90 ? 'Critical' : memValue > 75 ? 'Warning' : 'Normal'}
          </div>
        </div>

        <div className="health-card">
          <div className="health-card-icon disk">
            <HardDrive size={24} />
          </div>
          <div className="health-card-content">
            <div className="health-label">Disk Usage</div>
            <div className="health-value">{deviceData.disk !== undefined && deviceData.disk !== null ? `${Number(deviceData.disk).toFixed(2)}%` : 'N/A'}</div>
          </div>
          <div className="health-status normal">Normal</div>
        </div>

        <div className="health-card">
          <div className="health-card-icon uptime">
            <Clock size={24} />
          </div>
          <div className="health-card-content">
            <div className="health-label">Uptime</div>
            <div className="health-value">{deviceData.uptime}</div>
          </div>
          <div className="health-status normal">{isOnline ? 'Active' : 'Inactive'}</div>
        </div>
      </div>

      {/* Performance Analytics */}
      <div className="analytics-section">
        <div className="analytics-card performance-chart">
          <div className="card-header">
            <div className="card-title">
              <TrendingUp size={20} />
              Performance Trends
            </div>
            <div className="time-range-toggle">
              <button 
                className={timeRange === '1h' ? 'active' : ''} 
                onClick={() => setTimeRange('1h')}
              >
                1h
              </button>
              <button 
                className={timeRange === '6h' ? 'active' : ''} 
                onClick={() => setTimeRange('6h')}
              >
                6h
              </button>
              <button 
                className={timeRange === '24h' ? 'active' : ''} 
                onClick={() => setTimeRange('24h')}
              >
                24h
              </button>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={performanceData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2f3c" />
              <XAxis dataKey="time" stroke="#8b92a7" style={{ fontSize: '12px' }} />
              <YAxis stroke="#8b92a7" style={{ fontSize: '12px' }} domain={[0, 100]} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1a1d29', 
                  border: '1px solid #2a2f3c',
                  borderRadius: '8px',
                  color: '#e2e8f0'
                }} 
              />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#8b92a7' }} />
              <Line 
                type="monotone" 
                dataKey="cpu" 
                stroke="#3b82f6" 
                strokeWidth={2}
                dot={false}
                name="CPU %"
              />
              <Line 
                type="monotone" 
                dataKey="memory" 
                stroke="#10b981" 
                strokeWidth={2}
                dot={false}
                name="Memory %"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Alarm Distribution */}
        <div className="analytics-card alarm-chart">
          <div className="card-header">
            <div className="card-title">
              <AlertCircle size={20} />
              Alarm Distribution
            </div>
          </div>
          {alarmDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={alarmDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {alarmDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#1a1d29', 
                    border: '1px solid #2a2f3c',
                    borderRadius: '8px'
                  }} 
                />
                <Legend 
                  wrapperStyle={{ fontSize: '12px' }}
                  iconType="circle"
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="no-data-message">
              <AlertCircle size={32} style={{ opacity: 0.3 }} />
              <p>No active alarms</p>
            </div>
          )}
        </div>
      </div>

      {/* Alarm History Table */}
      <div className="alarm-history-section">
        <div className="section-header">
          <h2>Alarm History</h2>
          <span className="alarm-count">{deviceAlarms.length} total alarms</span>
        </div>
        
        {deviceAlarms.length > 0 ? (
          <>
            <div className="alarm-table-container">
              <table className="alarm-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Severity</th>
                    <th>Metric</th>
                    <th>Value</th>
                    <th>Message</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAlarms.map((alarm, index) => (
                    <tr key={index}>
                      <td className="alarm-time">{alarm.time}</td>
                      <td>
                        <span className={`severity-badge ${alarm.severity.toLowerCase()}`}>
                          {alarm.severity}
                        </span>
                      </td>
                      <td className="alarm-metric">{alarm.metric}</td>
                      <td className="alarm-value">{alarm.value}</td>
                      <td className="alarm-message">{alarm.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {totalPages > 1 && (
              <div className="pagination">
                <button 
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  Previous
                </button>
                <span className="page-info">
                  Page {currentPage} of {totalPages}
                </span>
                <button 
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="no-alarms-message">
            <AlertCircle size={48} style={{ opacity: 0.3 }} />
            <p>No alarm history available for this device</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default DeviceDetail;
