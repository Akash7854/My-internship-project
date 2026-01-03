// Export utilities for CSV and data download

/**
 * Convert array of objects to CSV string
 */
export function arrayToCSV(data, columns = null) {
  if (!data || data.length === 0) return '';

  // Get column headers
  const headers = columns || Object.keys(data[0]);
  
  // Create CSV rows
  const rows = data.map(row => 
    headers.map(header => {
      let value = row[header];
      
      // Handle null/undefined
      if (value === null || value === undefined) value = '';
      
      // Convert to string
      value = String(value);
      
      // Escape quotes and wrap in quotes if contains comma, newline, or quote
      if (value.includes(',') || value.includes('\n') || value.includes('"')) {
        value = `"${value.replace(/"/g, '""')}"`;
      }
      
      return value;
    }).join(',')
  );

  // Combine headers and rows
  return [headers.join(','), ...rows].join('\n');
}

/**
 * Download CSV file
 */
export function downloadCSV(data, filename = 'export.csv', columns = null) {
  const csv = arrayToCSV(data, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  
  if (navigator.msSaveBlob) {
    // IE 10+
    navigator.msSaveBlob(blob, filename);
  } else {
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  }
}

/**
 * Export organizations data
 */
export function exportOrganizations(organizations) {
  const data = organizations.map(org => ({
    Organization: org.organization,
    'Total Systems': org.totalSystems,
    'Online Systems': org.onlineSystems,
    'Offline Systems': org.offlineSystems,
    'Health (%)': Math.round((org.onlineSystems / org.totalSystems) * 100) || 0,
    'Critical Alarms': org.criticalAlarms || 0,
    'Major Alarms': org.majorAlarms || 0,
    'Minor Alarms': org.minorAlarms || 0,
    Status: org.status || 'unknown'
  }));

  const timestamp = new Date().toISOString().slice(0, 10);
  downloadCSV(data, `organizations_${timestamp}.csv`);
}

/**
 * Export devices/hosts data
 */
export function exportDevices(devices, organization = 'all') {
  const data = devices.map(device => ({
    Device: device.device || device.hostname,
    'IP Address': device.ipAddress || device.ip || 'N/A',
    Type: device.type || 'Unknown',
    Status: device.status,
    Uptime: device.uptime || 'N/A',
    'CPU (%)': device.cpu || 0,
    'Memory (%)': device.memory || 0,
    Interfaces: device.interfaces || 'N/A',
    Health: device.health || 'N/A',
    Organization: organization
  }));

  const timestamp = new Date().toISOString().slice(0, 10);
  downloadCSV(data, `devices_${organization}_${timestamp}.csv`);
}

/**
 * Export alarms data
 */
export function exportAlarms(alarms, organization = 'all') {
  const data = alarms.map(alarm => ({
    Time: alarm.time,
    Device: alarm.device || alarm.host,
    Severity: alarm.severity || 'Unknown',
    Message: alarm.message,
    Metric: alarm.metric || 'N/A',
    Value: alarm.value || 'N/A',
    Organization: organization
  }));

  const timestamp = new Date().toISOString().slice(0, 10);
  downloadCSV(data, `alarms_${organization}_${timestamp}.csv`);
}

/**
 * Export dashboard summary
 */
export function exportSummary(summary, organization) {
  const data = [{
    Organization: organization,
    'Total Systems': summary.totalSystems,
    'Online': summary.online,
    'Offline': summary.offline,
    'Maintenance': summary.maintenance || 0,
    'Availability (%)': summary.availability,
    'Critical Alarms': summary.criticalAlarms,
    'Major Alarms': summary.majorAlarms,
    'Minor Alarms': summary.minorAlarms,
    'Export Time': new Date().toISOString()
  }];

  const timestamp = new Date().toISOString().slice(0, 10);
  downloadCSV(data, `summary_${organization}_${timestamp}.csv`);
}

export default {
  arrayToCSV,
  downloadCSV,
  exportOrganizations,
  exportDevices,
  exportAlarms,
  exportSummary
};
