import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import './SystemDetail.css';

const SystemDetail = () => {
  const { organization } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const filter = searchParams.get('filter'); // 'online', 'offline', 'cpu', 'memory', 'disk', 'critical', 'warning'
  const metric = searchParams.get('metric'); // 'cpu_usage', 'memory_usage', 'disk_usage'
  
  const [hosts, setHosts] = useState([]);
  const [selectedHost, setSelectedHost] = useState(null);
  const [timeSeries, setTimeSeries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeRange, setTimeRange] = useState('24h');
  const [sortBy, setSortBy] = useState('hostname');
  const [sortOrder, setSortOrder] = useState('asc');

  useEffect(() => {
    fetchHosts();
  }, [organization, filter, metric]);

  useEffect(() => {
    if (selectedHost && metric) {
      fetchTimeSeries(selectedHost, metric);
    }
  }, [selectedHost, metric, timeRange]);

  const fetchHosts = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (filter && (filter === 'online' || filter === 'offline')) {
        params.append('status', filter);
      }
      if (metric) {
        params.append('metric', metric);
      }

      const response = await fetch(
        `http://localhost:5000/api/organizations/${organization}/hosts?${params}`
      );
      
      if (!response.ok) throw new Error('Failed to fetch hosts');
      
      const data = await response.json();
      let filteredHosts = data.hosts;

      // Apply health filter
      if (filter === 'critical' || filter === 'warning' || filter === 'good') {
        filteredHosts = filteredHosts.filter(h => h.health === filter);
      }

      setHosts(filteredHosts);
      setIsLoading(false);
    } catch (err) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  const fetchTimeSeries = async (hostname, metricName) => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/organizations/${organization}/hosts/${hostname}/metrics?metric=${metricName}&timeRange=${timeRange}`
      );
      
      if (!response.ok) throw new Error('Failed to fetch time series');
      
      const data = await response.json();
      setTimeSeries(data.data);
    } catch (err) {
      console.error('Error fetching time series:', err);
    }
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const sortedHosts = [...hosts].sort((a, b) => {
    let aVal = a[sortBy];
    let bVal = b[sortBy];
    
    if (typeof aVal === 'string') {
      aVal = aVal.toLowerCase();
      bVal = bVal.toLowerCase();
    }
    
    if (sortOrder === 'asc') {
      return aVal > bVal ? 1 : -1;
    } else {
      return aVal < bVal ? 1 : -1;
    }
  });

  const getStatusColor = (status) => {
    return status === 'online' ? '#22c55e' : '#ef4444';
  };

  const getHealthColor = (health) => {
    switch (health) {
      case 'good': return '#22c55e';
      case 'warning': return '#f59e0b';
      case 'critical': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getMetricColor = (value) => {
    if (value >= 90) return '#ef4444';
    if (value >= 75) return '#f59e0b';
    return '#22c55e';
  };

  const handleBackToDashboard = () => {
    navigate(`/organization/${organization}`);
  };

  const handleRowClick = (host) => {
    setSelectedHost(host.hostname);
  };

  const getFilterTitle = () => {
    if (!filter) return 'All Systems';
    return filter.charAt(0).toUpperCase() + filter.slice(1) + ' Systems';
  };

  if (isLoading) {
    return (
      <div className="system-detail-container">
        <div className="loading">Loading systems...</div>
      </div>
    );
  }

  return (
    <div className="system-detail-container">
      <div className="detail-header">
        <button className="back-btn" onClick={handleBackToDashboard}>
          ← Back to Dashboard
        </button>
        <div className="detail-title">
          <h1>{organization} - {getFilterTitle()}</h1>
          <p>{hosts.length} system{hosts.length !== 1 ? 's' : ''} found</p>
        </div>
        <div className="time-range-selector">
          <label>Time Range:</label>
          <select value={timeRange} onChange={(e) => setTimeRange(e.target.value)}>
            <option value="1h">Last Hour</option>
            <option value="6h">Last 6 Hours</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="error-message">
          ❌ Error: {error}
        </div>
      )}

      <div className="detail-content">
        <div className="hosts-table-section">
          <table className="hosts-table">
            <thead>
              <tr>
                <th onClick={() => handleSort('hostname')}>
                  Hostname {sortBy === 'hostname' && (sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th onClick={() => handleSort('status')}>
                  Status {sortBy === 'status' && (sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th onClick={() => handleSort('cpu')}>
                  CPU {sortBy === 'cpu' && (sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th onClick={() => handleSort('memory')}>
                  Memory {sortBy === 'memory' && (sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th onClick={() => handleSort('disk')}>
                  Disk {sortBy === 'disk' && (sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th onClick={() => handleSort('health')}>
                  Health {sortBy === 'health' && (sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th>Last Heartbeat</th>
              </tr>
            </thead>
            <tbody>
              {sortedHosts.map((host, index) => (
                <tr 
                  key={index}
                  onClick={() => handleRowClick(host)}
                  className={selectedHost === host.hostname ? 'selected' : ''}
                >
                  <td className="hostname-cell">{host.hostname}</td>
                  <td>
                    <span 
                      className="status-badge"
                      style={{ backgroundColor: getStatusColor(host.status) }}
                    >
                      {host.status}
                    </span>
                  </td>
                  <td>
                    <span style={{ color: getMetricColor(host.cpu) }}>
                      {host.cpu.toFixed(1)}%
                    </span>
                  </td>
                  <td>
                    <span style={{ color: getMetricColor(host.memory) }}>
                      {host.memory.toFixed(1)}%
                    </span>
                  </td>
                  <td>
                    <span style={{ color: getMetricColor(host.disk) }}>
                      {host.disk.toFixed(1)}%
                    </span>
                  </td>
                  <td>
                    <span 
                      className="health-badge"
                      style={{ backgroundColor: getHealthColor(host.health) }}
                    >
                      {host.health}
                    </span>
                  </td>
                  <td className="timestamp-cell">
                    {host.lastHeartbeat ? new Date(host.lastHeartbeat).toLocaleString() : 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {hosts.length === 0 && !isLoading && (
            <div className="no-data">
              No systems found matching the selected criteria.
            </div>
          )}
        </div>

        {selectedHost && metric && timeSeries.length > 0 && (
          <div className="chart-section">
            <h3>
              {selectedHost} - {metric.replace('_', ' ').toUpperCase()} Over Time
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={timeSeries}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="time" 
                  tickFormatter={(time) => new Date(time).toLocaleTimeString()}
                />
                <YAxis 
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                />
                <Tooltip 
                  labelFormatter={(time) => new Date(time).toLocaleString()}
                  formatter={(value) => [`${value.toFixed(2)}%`, metric.replace('_', ' ')]}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#667eea" 
                  strokeWidth={2}
                  dot={false}
                  name={metric.replace('_', ' ')}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};

export default SystemDetail;
