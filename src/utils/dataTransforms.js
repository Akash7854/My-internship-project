// Data transformation utilities to convert API data to dashboard format

// Transform summary data for health metrics
export const transformSummaryData = (apiResponse) => {
  // Accept either { data: {...} } or direct summary object
  if (!apiResponse) return null;

  const summaryData = apiResponse.data ? apiResponse.data : apiResponse;
  if (!summaryData) return null;

  return {
    total: summaryData.total || 0,
    health: Math.round(summaryData.availability || summaryData.health || 0),
    down: summaryData.offline || summaryData.down || 0,
    warning: summaryData.majorAlarms || 0,
    production: summaryData.online || summaryData.production || 0,
    activeAlarms: (summaryData.criticalAlarms || 0) + (summaryData.majorAlarms || 0) + (summaryData.minorAlarms || 0),
    criticalAlarms: summaryData.criticalAlarms || 0,
    majorAlarms: summaryData.majorAlarms || 0,
    minorAlarms: summaryData.minorAlarms || 0,
  };
};

// Transform hosts data for all devices table and interface metrics
export const transformHostsData = (apiResponse) => {
  // Accept: array, { data: [] }, or legacy { hosts: [] }
  if (!apiResponse) return [];

  let hostsData = [];
  if (Array.isArray(apiResponse)) hostsData = apiResponse;
  else if (Array.isArray(apiResponse.data)) hostsData = apiResponse.data;
  else if (Array.isArray(apiResponse.hosts)) hostsData = apiResponse.hosts;
  else return [];

  return hostsData.map((host, index) => ({
    device: host.name || host.device || host.hostname || host.id || `Device-${index + 1}`,
    ipAddress: host.ipAddress || host.ip || 'N/A',
    type: host.lab || host.type || 'Unknown',
    status: (host.status || '').toLowerCase() === 'online' || (host.status || '').toLowerCase() === 'up' ? 'Up' : 'Down',
    uptime: host.uptimeFormatted || host.uptime || 'N/A',
    cpu: typeof host.cpu === 'number' ? host.cpu : (parseFloat(host.cpu) || 0),
    memory: typeof host.mem === 'number' ? host.mem : typeof host.memory === 'number' ? host.memory : (parseFloat(host.mem) || parseFloat(host.memory) || 0),
    disk: typeof host.disk === 'number' ? host.disk : (parseFloat(host.disk) || 0),
    interfaces: host.interfaces || 'N/A',
  }));
};

// Transform labs data for topology and layer map
export const transformTopologyData = (labsData) => {
  if (!labsData || !Array.isArray(labsData)) return [];

  return labsData.map((lab, index) => ({
    id: `lab-${index}`,
    type: 'location',
    name: lab.name || `Lab ${index + 1}`,
    x: 200 + (index * 150),
    y: 150 + (index % 2) * 100,
    status: lab.status === 'online' ? 'up' : 'down',
    connections: [],
    devices: lab.count || 0,
  }));
};

// Transform alarms data for alert messages and recent alerts
export const transformAlarmsData = (apiResponse) => {
  // Accept array or wrapped formats
  if (!apiResponse) return [];

  let alarmsData = [];
  if (Array.isArray(apiResponse)) alarmsData = apiResponse;
  else if (Array.isArray(apiResponse.data)) alarmsData = apiResponse.data;
  else if (Array.isArray(apiResponse.alarms)) alarmsData = apiResponse.alarms;
  else return [];

  return alarmsData.map((alarm, index) => ({
    id: alarm.id || index + 1,
    time: new Date(alarm.timestamp || alarm.time || Date.now()).toLocaleString(),
    device: alarm.system || alarm.device || alarm.hostname || 'Unknown Device',
    message: alarm.message || alarm.msg || 'No message available',
    severity: alarm.severity || alarm.level || 'info',
  }));
};

// Transform alarms for pie chart
export const transformAlarmsPieData = (alarmsData) => {
  if (!alarmsData || !Array.isArray(alarmsData)) {
    return [
      { name: 'Critical', value: 0, color: '#ff4757' },
      { name: 'Major', value: 0, color: '#ff7675' },
      { name: 'Minor', value: 0, color: '#fdcb6e' },
      { name: 'Warning', value: 0, color: '#f39c12' },
      { name: 'Info', value: 0, color: '#74b9ff' },
    ];
  }

  const severityCounts = alarmsData.reduce((acc, alarm) => {
    const severity = alarm.severity || 'info';
    acc[severity] = (acc[severity] || 0) + 1;
    return acc;
  }, {});

  return [
    { name: 'Critical', value: severityCounts.critical || 0, color: '#ff4757' },
    { name: 'Major', value: severityCounts.major || 0, color: '#ff7675' },
    { name: 'Minor', value: severityCounts.minor || 0, color: '#fdcb6e' },
    { name: 'Warning', value: severityCounts.warning || 0, color: '#f39c12' },
    { name: 'Info', value: severityCounts.info || 0, color: '#74b9ff' },
  ];
};

// Generate interface metrics from hosts data
export const transformInterfaceMetrics = (hostsData) => {
  if (!hostsData || !Array.isArray(hostsData)) return [];

  return hostsData.slice(0, 4).map((host, index) => ({
    device: host.hostname || `Device-${index + 1}`,
    interfaces: Array.from({length: 24}, (_, i) => ({
      port: i + 1,
      status: Math.random() > 0.1 ? 'up' : 'down',
      utilization: Math.random() * 100
    }))
  }));
};

// Transform trend data for 24h chart
export const transformTrendData = (trendData) => {
  if (!trendData || !Array.isArray(trendData)) {
    // Fallback to sample data
    return [
      { time: 'T-24h', value: 6500 },
      { time: 'T-12h', value: 12400 },
      { time: 'T-6h', value: 18200 },
      { time: 'T-2h', value: 25800 },
      { time: 'Now', value: 29500 },
    ];
  }

  return trendData.map((item, index) => ({
    time: item.timeLabel || `T-${index}h`,
    value: item.value || Math.random() * 30000,
  }));
};

// Generate bandwidth data (mock for now)
export const generateBandwidthData = () => {
  return Array.from({length: 12}, (_, i) => ({
    time: `${i * 2}:00`.padStart(5, '0'),
    inbound: Math.floor(Math.random() * 50) + 40,
    outbound: Math.floor(Math.random() * 50) + 35,
  }));
};

// Generate top interfaces data from hosts
export const transformTopInterfaces = (hostsData) => {
  if (!hostsData || !Array.isArray(hostsData)) return [];

  return hostsData.slice(0, 10).map((host, index) => ({
    rank: index + 1,
    device: host.hostname || `Device-${index + 1}`,
    interface: `eth0/${index + 1}`,
    utilization: Math.max(60, Math.random() * 100),
    speed: Math.random() > 0.5 ? '1000M' : '100M',
  }));
};