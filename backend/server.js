// backend/server-live.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { influx, testConnection } from "./services/influxdb.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Test InfluxDB v1 connection at startup
testConnection();

// =====================================================
// DATA CACHE - Updated every 30 seconds
// =====================================================
const dataCache = {
  summary: null,
  hosts: null,
  osDistribution: null,
  labs: null,
  alarms: null,
  topology: null,
  businessTopology: null,
  layers: null,
  organizations: null,
  lastUpdate: null,
};

// =====================================================
// Utility Functions
// =====================================================

function calculateHealth(cpu, mem, disk) {
  const avg = (cpu + mem + disk) / 3;
  if (avg >= 90) return "critical";
  if (avg >= 75) return "warning";
  return "good";
}

// ❤️ THIS IS THE CORRECT COMPANY LOGIC → 15 MIN WINDOW
function isOnline(timestamp) {
  if (!timestamp) return false;
  const diffMinutes = (Date.now() - new Date(timestamp).getTime()) / 60000;
  return diffMinutes <= 15;
}

function formatUptime(sec) {
  if (!sec) return "N/A";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  return `${d}d ${h}h`;
}

// =====================================================
// BACKGROUND DATA FETCH FUNCTIONS
// =====================================================

// ============= SUMMARY =============
// Generic function to fetch summary data for any organization
async function fetchSummaryDataForOrg(orgPattern) {
  try {
    // Log to debug KOTAK issue
    if (orgPattern === 'KOTAK') {
      console.log(`🔍 Fetching summary for KOTAK with exact match`);
    }
    
    const cpuQuery = `
      SELECT LAST("usage_user") AS cpu, host, time
      FROM cpu
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    const memQuery = `
      SELECT LAST("used_percent") AS mem, host, time
      FROM mem
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    const diskQuery = `
      SELECT LAST("used_percent") AS disk, host, time
      FROM disk
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    // ❤️ SYSTEM measurement = TRUE HEARTBEAT
    const systemQuery = `
      SELECT LAST("uptime") AS uptime, host, time
      FROM system
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    const [cpuRows, memRows, diskRows, systemRows] = await Promise.all([
      influx.query(cpuQuery),
      influx.query(memQuery),
      influx.query(diskQuery),
      influx.query(systemQuery),
    ]);

    // Log system count for KOTAK
    if (orgPattern === 'KOTAK') {
      console.log(`📊 KOTAK systems found: ${systemRows.length}`);
      console.log(`📊 KOTAK hosts: ${systemRows.map(r => r.host).join(', ')}`);
    }

    const hostMap = new Map();

    // System heartbeat sets lastSeen (ONLY THIS)
    systemRows.forEach((r) => {
      hostMap.set(r.host, {
        cpu: 0,
        mem: 0,
        disk: 0,
        lastSeen: r.time,
      });
    });

    cpuRows.forEach((r) => {
  if (hostMap.has(r.host)) {
    hostMap.get(r.host).cpu = r.cpu || 0;
  }
});

    memRows.forEach((r) => {
      if (hostMap.has(r.host)) {
        hostMap.get(r.host).mem = r.mem || 0;
      }
    });

    diskRows.forEach((r) => {
      if (hostMap.has(r.host)) {
        hostMap.get(r.host).disk = r.disk || 0;
      }
    });

    const hosts = Array.from(hostMap.values());
    const total = hosts.length;

    const online = hosts.filter((h) => isOnline(h.lastSeen)).length;
    const offline = total - online;

    const avgCpu =
      total > 0
        ? Math.round(hosts.reduce((s, h) => s + (h.cpu || 0), 0) / total)
        : 0;

    const avgMem =
      total > 0
        ? Math.round(hosts.reduce((s, h) => s + (h.mem || 0), 0) / total)
        : 0;

    const availability = total > 0 ? Math.round((online / total) * 100) : 0;

    const criticalAlarms = hosts.filter(
      (h) => h.cpu >= 90 || h.mem >= 90 || h.disk >= 90
    ).length;

    const majorAlarms = hosts.filter(
      (h) =>
        ((h.cpu >= 75 && h.cpu < 90) ||
          (h.mem >= 75 && h.mem < 90) ||
          (h.disk >= 75 && h.disk < 90)) &&
        !(h.cpu >= 90 || h.mem >= 90 || h.disk >= 90)
    ).length;

    const minorAlarms = hosts.filter((h) => !isOnline(h.lastSeen)).length;

    return {
      total,
      online,
      offline,
      maintenance: 0,
      availability,
      avgCpu,
      avgMem,
      criticalAlarms,
      majorAlarms,
      minorAlarms,
    };
  } catch (error) {
    console.error("fetchSummaryData Error:", error.message);
    return null;
  }
}

// MCE-specific wrapper (backward compatibility)
async function fetchSummaryData() {
  return fetchSummaryDataForOrg('MCE');
}

// ============= HOSTS TABLE =============
// Generic function to fetch hosts data for any organization
async function fetchHostsDataForOrg(orgPattern) {
  try {
    // Log to debug KOTAK issue
    if (orgPattern === 'KOTAK') {
      console.log(`🔍 Fetching hosts for KOTAK with exact match`);
    }
    
    const cpuQuery = `
      SELECT LAST("usage_user") AS cpu, host, time 
      FROM cpu 
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    const memQuery = `
      SELECT LAST("used_percent") AS mem, host, time 
      FROM mem 
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    const diskQuery = `
      SELECT LAST("used_percent") AS disk, host, time 
      FROM disk 
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    // ❤️ TRUE ONLINE CHECK → SYSTEM
    const sysQuery = `
      SELECT LAST("uptime") AS uptime, host, department, floor, time
      FROM system 
      WHERE customer_name = '${orgPattern}'
      GROUP BY host
    `;

    const [cpu, mem, disk, sys] = await Promise.all([
      influx.query(cpuQuery),
      influx.query(memQuery),
      influx.query(diskQuery),
      influx.query(sysQuery),
    ]);

    // Log for KOTAK
    if (orgPattern === 'KOTAK') {
      console.log(`📊 KOTAK hosts in system table: ${sys.length}`);
      console.log(`📊 KOTAK host names: ${sys.map(r => r.host).join(', ')}`);
    }

    const hostMap = new Map();

    // System measurement = heartbeat + lab + floor
    sys.forEach((r) => {
      hostMap.set(r.host, {
        id: r.host,
        name: r.host,
        lab: r.department || "Unknown",
        floor: r.floor || "Unknown",
        cpu: 0,
        mem: 0,
        disk: 0,
        uptime: r.uptime || 0,
        lastSeen: r.time, // ONLY system timestamp
      });
    });

    cpu.forEach((r) => {
      if (hostMap.has(r.host)) {
        hostMap.get(r.host).cpu = Math.round(r.cpu || 0);
      }
    });

    mem.forEach((r) => {
      if (hostMap.has(r.host)) {
        hostMap.get(r.host).mem = Math.round(r.mem || 0);
      }
    });

    
    
    disk.forEach((r) => {
      if (hostMap.has(r.host)) {
        hostMap.get(r.host).disk = Math.round(r.disk || 0);
      }
    });

    return Array.from(hostMap.values()).map((h) => {
      const online = isOnline(h.lastSeen);
      return {
        ...h,
        status: online ? "online" : "offline",
        health: calculateHealth(h.cpu, h.mem, h.disk),
        uptimeFormatted: formatUptime(h.uptime),
      };
    });
  } catch (error) {
    console.error("fetchHostsDataForOrg(MCE) Error:", error.message);
    return null;
  }
}

// MCE-specific wrapper (backward compatibility)
async function fetchHostsData() {
  return fetchHostsDataForOrg('MCE');
}

// ============= OS DISTRIBUTION =============
// Generic function
async function fetchOsDistributionForOrg(orgPattern) {
  try {
    const query = `
      SELECT LAST("os") AS os, host
      FROM os_info
      WHERE customer_name = 'MCE'
      GROUP BY host
    `;

    const rows = await influx.query(query);
    const osCount = {};

    rows.forEach((r) => {
      const os = r.os || "Unknown";
      osCount[os] = (osCount[os] || 0) + 1;
    });

    return Object.entries(osCount).map(([name, value]) => ({
      name,
      value,
    }));
  } catch (error) {
    console.error("fetchOsDistribution Error:", error.message);
    return null;
  }
}

// MCE-specific wrapper
async function fetchOsDistribution() {
  return fetchOsDistributionForOrg('MCE');
}

// ============= LABS =============
// Generic function
async function fetchLabsForOrg(orgPattern) {
  try {
    const query = `
      SHOW TAG VALUES FROM system
      WITH KEY = "department"
      WHERE customer_name = '${orgPattern}'
    `;

    const results = await influx.query(query);

    const labs = ["All Labs"];
    results.forEach((r) => {
      const value = r.value;
      if (value && !labs.includes(value)) labs.push(value);
    });

    return labs;
  } catch (error) {
    console.error(`fetchLabsForOrg(${orgPattern}) Error:`, error.message);
    return null;
  }
}

// MCE-specific wrapper
async function fetchLabs() {
  return fetchLabsForOrg('MCE');
}

// ============= TOPOLOGY GENERATION =============
async function generateTopology() {
  try {
    if (!dataCache.hosts || !dataCache.labs) {
      return null;
    }

    const nodes = [];
    const edges = [];
    const layers = [];
    
    // Create layers from labs data (original layer map view)
    dataCache.labs.forEach((lab, index) => {
      if (lab !== 'All Labs') {
        layers.push({
          id: `layer-${index}`,
          name: lab,
          order: index,
          type: 'location'
        });
      }
    });

    // Group hosts by lab/department
    const hostsByLab = {};
    dataCache.hosts.forEach(host => {
      const lab = host.lab || 'Unknown';
      if (!hostsByLab[lab]) hostsByLab[lab] = [];
      hostsByLab[lab].push(host);
    });

    // Create nodes for each host with positioning (original detailed view)
    let nodeId = 1;
    Object.entries(hostsByLab).forEach(([lab, hosts], labIndex) => {
      hosts.forEach((host, hostIndex) => {
        const x = 150 + (labIndex * 200) + (hostIndex % 3) * 80;
        const y = 100 + Math.floor(hostIndex / 3) * 100;
        
        nodes.push({
          id: `host-${nodeId}`,
          label: host.name || host.id,
          type: host.status === 'online' ? 'server' : 'server-down',
          status: host.status,
          layer: lab,
          x: x,
          y: y,
          meta: {
            ip: host.ip || 'N/A',
            cpu: host.cpu || 0,
            mem: host.mem || 0,
            uptime: host.uptimeFormatted || 'N/A',
            health: host.health || 'unknown'
          }
        });
        
        // Create connections between hosts in same lab
        if (hostIndex > 0 && Math.random() > 0.7) {
          edges.push({
            id: `edge-${nodeId}`,
            source: `host-${nodeId - 1}`,
            target: `host-${nodeId}`,
            type: 'network',
            status: host.status === 'online' ? 'active' : 'inactive'
          });
        }
        
        nodeId++;
      });
    });

    return {
      nodes,
      edges,
      layers,
      lastUpdate: new Date()
    };
  } catch (error) {
    console.error('generateTopology Error:', error.message);
    return null;
  }
}

// ============= BUSINESS VIEW TOPOLOGY =============
async function generateBusinessTopology() {
  try {
    if (!dataCache.hosts || !dataCache.labs) {
      return null;
    }

    const nodes = [];
    const edges = [];
    const layers = [];
    
    // Create layers from labs data (departments only)
    dataCache.labs.forEach((lab, index) => {
      if (lab !== 'All Labs') {
        layers.push({
          id: `layer-${index}`,
          name: lab,
          order: index,
          type: 'department'
        });
      }
    });

    // Group hosts by lab/department
    const hostsByLab = {};
    dataCache.hosts.forEach(host => {
      const lab = host.lab || 'Unknown';
      if (!hostsByLab[lab]) hostsByLab[lab] = [];
      hostsByLab[lab].push(host);
    });

    let nodeId = 1;
    
    // Create department nodes only (simplified business view)
    Object.entries(hostsByLab).forEach(([lab, hosts], labIndex) => {
      if (lab === 'Unknown') return; // Skip unknown departments
      
      const onlineCount = hosts.filter(h => h.status === 'online').length;
      const totalCount = hosts.length;
      const avgCpu = hosts.reduce((sum, h) => sum + (h.cpu || 0), 0) / totalCount;
      const avgMem = hosts.reduce((sum, h) => sum + (h.mem || 0), 0) / totalCount;
      
      // Position departments horizontally
      const x = 100 + (labIndex * 250);
      const y = 200;
      
      nodes.push({
        id: `dept-${nodeId}`,
        label: lab,
        type: 'department',
        status: onlineCount > totalCount * 0.8 ? 'online' : onlineCount > 0 ? 'warning' : 'offline',
        layer: lab,
        x: x,
        y: y,
        meta: {
          totalHosts: totalCount,
          onlineHosts: onlineCount,
          avgCpu: Math.round(avgCpu),
          avgMem: Math.round(avgMem),
          health: avgCpu > 80 || avgMem > 80 ? 'critical' : avgCpu > 60 || avgMem > 60 ? 'warning' : 'good'
        }
      });

      // Create connections between departments (simplified network flow)
      if (labIndex > 0) {
        edges.push({
          id: `dept-edge-${nodeId}`,
          source: `dept-${nodeId - 1}`,
          target: `dept-${nodeId}`,
          type: 'network',
          status: 'active'
        });
      }
      
      nodeId++;
    });

    return {
      nodes,
      edges,
      layers,
      lastUpdate: new Date()
    };
  } catch (error) {
    console.error('generateBusinessTopology Error:', error.message);
    return null;
  }
}

// ============= ALARMS =============
// Generic function for alarms
async function fetchAlarmsForOrg(orgPattern) {
  try {
    // Get current host data to generate alarms from current state
    const hosts = await fetchHostsDataForOrg(orgPattern);
    if (!hosts) return [];

    let alarms = [];
    let id = 1;

    hosts.forEach((host) => {
      const now = Date.now();
      
      // Critical alarms (CPU/Memory/Disk >= 90%)
      if (host.cpu >= 90) {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "critical",
          type: "CPU High",
          message: `CPU usage ${host.cpu}%`,
          timestamp: now,
          status: "open",
        });
      }
      if (host.mem >= 90) {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "critical",
          type: "Memory High",
          message: `Memory usage ${host.mem}%`,
          timestamp: now,
          status: "open",
        });
      }
      if (host.disk >= 90) {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "critical",
          type: "Disk High",
          message: `Disk usage ${host.disk}%`,
          timestamp: now,
          status: "open",
        });
      }

      // Major alarms (75% <= usage < 90%)
      if (host.cpu >= 75 && host.cpu < 90) {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "major",
          type: "CPU High",
          message: `CPU usage ${host.cpu}%`,
          timestamp: now,
          status: "open",
        });
      }
      if (host.mem >= 75 && host.mem < 90) {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "major",
          type: "Memory High",
          message: `Memory usage ${host.mem}%`,
          timestamp: now,
          status: "open",
        });
      }
      if (host.disk >= 75 && host.disk < 90) {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "major",
          type: "Disk High",
          message: `Disk usage ${host.disk}%`,
          timestamp: now,
          status: "open",
        });
      }

      // Minor alarms (offline devices)
      if (host.status === "offline") {
        alarms.push({
          id: id++,
          system: host.name,
          severity: "minor",
          type: "Device Offline",
          message: `Device is offline`,
          timestamp: now,
          status: "open",
        });
      }
    });

    // Sort by severity (critical first) then by system name
    const severityOrder = { critical: 0, major: 1, minor: 2 };
    alarms.sort((a, b) => {
      if (severityOrder[a.severity] !== severityOrder[b.severity]) {
        return severityOrder[a.severity] - severityOrder[b.severity];
      }
      return a.system.localeCompare(b.system);
    });

    return alarms;
  } catch (error) {
    console.error(`fetchAlarmsForOrg(${orgPattern}) Error:`, error.message);
    return [];
  }
}

// MCE-specific wrapper
async function fetchAlarms() {
  return fetchAlarmsForOrg('MCE');
}

// ============= ORGANIZATIONS AGGREGATION =============
async function fetchAllOrganizations() {
  try {
    const orgMapping = {
      MCE: "MCE",
      AUTOINTELLI: "AUTOINTELLI",
      REDINGTON: "REDINGTON",
      AHS: "AHS",
      KOTAK: "KOTAK",
      KOTAKASSET: "KOTAKASSET",
    };

    const organizations = [];
    const now = Date.now();
    const ONLINE_WINDOW_MS = 15 * 60 * 1000;

    for (const [org, pattern] of Object.entries(orgMapping)) {
      const systemQuery = `
        SELECT LAST("uptime") AS uptime, host, time
        FROM system
        WHERE customer_name = '${pattern}'
        GROUP BY host
      `;

      const rows = await influx.query(systemQuery);

      const totalSystems = rows.length;
      let onlineSystems = 0;
      let lastHeartbeat = null;

      rows.forEach(r => {
        const ts = new Date(r.time).getTime();
        if (!lastHeartbeat || ts > lastHeartbeat) lastHeartbeat = ts;
        if (ts >= now - ONLINE_WINDOW_MS) onlineSystems++;
      });

      const offlineSystems = totalSystems - onlineSystems;
      const availability =
        totalSystems > 0
          ? Math.round((onlineSystems / totalSystems) * 100)
          : 0;

      organizations.push({
        organization: org,
        totalSystems,
        onlineSystems,
        offlineSystems,
        availability,
        status:
          availability >= 80
            ? "good"
            : availability >= 50
            ? "warning"
            : "critical",
        lastHeartbeat: lastHeartbeat
          ? new Date(lastHeartbeat).toISOString()
          : null,
      });
    }

    return organizations;
  } catch (err) {
    console.error("fetchAllOrganizations error:", err.message);
    return [];
  }
}

// =====================================================
// CACHE REFRESH
// =====================================================
async function refreshCache() {
  console.log("🔄 Refreshing data cache...");
  const startTime = Date.now();

  const [summary, hosts, osDistribution, labs, alarms, organizations] = await Promise.all([
    fetchSummaryData(),
    fetchHostsData(),
    fetchOsDistribution(),
    fetchLabs(),
    fetchAlarms(),
    fetchAllOrganizations(),
  ]);

  dataCache.summary = summary;
  dataCache.hosts = hosts;
  dataCache.osDistribution = osDistribution;
  dataCache.labs = labs;
  dataCache.alarms = alarms;
  dataCache.organizations = organizations;
  
  // Generate topology after hosts and labs are available
  dataCache.topology = await generateTopology();
  dataCache.businessTopology = await generateBusinessTopology();
  
  dataCache.lastUpdate = new Date();

  const duration = Date.now() - startTime;
  console.log(
    `✅ Cache refreshed in ${duration}ms at ${dataCache.lastUpdate.toLocaleTimeString()}`
  );
}

setInterval(refreshCache, 30000);
refreshCache();

// =====================================================
// API ENDPOINTS
// =====================================================

// Summary
app.get("/api/mce/summary", (req, res) => {
  if (dataCache.summary) {
    res.json({
      success: true,
      data: dataCache.summary,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Data not yet available" });
  }
});

// Hosts
app.get("/api/mce/hosts", (req, res) => {
  if (dataCache.hosts) {
    const { lab } = req.query;
    let hosts = dataCache.hosts;

    if (lab && lab !== "All Labs") {
      hosts = hosts.filter((h) => h.lab === lab);
    }

    res.json({
      success: true,
      data: hosts,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Data not yet available" });
  }
});

// OS Distribution
app.get("/api/mce/os-distribution", (req, res) => {
  if (dataCache.osDistribution) {
    res.json({
      success: true,
      data: dataCache.osDistribution,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Data not yet available" });
  }
});

// Labs
app.get("/api/mce/labs", (req, res) => {
  if (dataCache.labs) {
    res.json({
      success: true,
      data: dataCache.labs,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Data not yet available" });
  }
});

// Recent Alarms
app.get("/api/mce/alarms/recent", (req, res) => {
  if (dataCache.alarms) {
    res.json({
      success: true,
      data: dataCache.alarms,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Data not yet available" });
  }
});

// Alarm Trend Over Time (Historical) - Generic for all organizations
app.get("/api/:org/alarms/trend", async (req, res) => {
  try {
    const orgPattern = req.params.org.toUpperCase();
    const range = req.query.range || '7d';
    const intervals = 7; // 7 data points
    
    // Calculate time intervals
    const now = Date.now();
    const rangeMs = range === '24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const intervalMs = rangeMs / intervals;
    
    const trendData = [];
    
    // Query alarms for each time interval
    for (let i = intervals - 1; i >= 0; i--) {
      const endTime = now - (i * intervalMs);
      const startTime = endTime - intervalMs;
      
      const cpuQuery = `
        SELECT COUNT(usage_user) AS count
        FROM cpu
        WHERE customer_name = '${orgPattern}' AND usage_user > 75
        AND time >= ${startTime * 1000000} AND time < ${endTime * 1000000}
      `;
      
      const memQuery = `
        SELECT COUNT(used_percent) AS count
        FROM mem
        WHERE customer_name = '${orgPattern}' AND used_percent > 75
        AND time >= ${startTime * 1000000} AND time < ${endTime * 1000000}
      `;
      
      try {
        const [cpuResult, memResult] = await Promise.all([
          influx.query(cpuQuery),
          influx.query(memQuery)
        ]);
        
        const cpuCount = cpuResult[0]?.count || 0;
        const memCount = memResult[0]?.count || 0;
        const totalAlarms = cpuCount + memCount;
        
        trendData.push({
          time: range === '24h' ? `${intervals - i - 1}h ago` : `T-${intervals - 1 - i}`,
          alarms: totalAlarms,
          timestamp: endTime
        });
      } catch (err) {
        trendData.push({
          time: range === '24h' ? `${intervals - i - 1}h ago` : `T-${intervals - 1 - i}`,
          alarms: 0,
          timestamp: endTime
        });
      }
    }
    
    res.json({
      success: true,
      data: trendData,
      lastUpdate: Date.now()
    });
  } catch (error) {
    console.error('Alarm trend error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Legacy MCE-specific endpoint (kept for backward compatibility)
app.get("/api/mce/alarms/trend", async (req, res) => {
  try {
    const range = req.query.range || '7d';
    const intervals = 7; // 7 data points
    
    // Calculate time intervals
    const now = Date.now();
    const rangeMs = range === '24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const intervalMs = rangeMs / intervals;
    
    const trendData = [];
    
    // Query alarms for each time interval
    for (let i = intervals - 1; i >= 0; i--) {
      const endTime = now - (i * intervalMs);
      const startTime = endTime - intervalMs;
      
      const cpuQuery = `
        SELECT COUNT(usage_user) AS count
        FROM cpu
        WHERE customer_name = 'MCE' AND usage_user > 75
        AND time >= ${startTime * 1000000} AND time < ${endTime * 1000000}
      `;
      
      const memQuery = `
        SELECT COUNT(used_percent) AS count
        FROM mem
        WHERE customer_name = 'MCE' AND used_percent > 75
        AND time >= ${startTime * 1000000} AND time < ${endTime * 1000000}
      `;
      
      try {
        const [cpuResult, memResult] = await Promise.all([
          influx.query(cpuQuery),
          influx.query(memQuery)
        ]);
        
        const cpuCount = cpuResult[0]?.count || 0;
        const memCount = memResult[0]?.count || 0;
        const totalAlarms = cpuCount + memCount;
        
        trendData.push({
          time: range === '24h' ? `${intervals - i - 1}h ago` : `T-${intervals - 1 - i}`,
          alarms: totalAlarms,
          timestamp: endTime
        });
      } catch (err) {
        trendData.push({
          time: range === '24h' ? `${intervals - i - 1}h ago` : `T-${intervals - 1 - i}`,
          alarms: 0,
          timestamp: endTime
        });
      }
    }
    
    res.json({
      success: true,
      data: trendData,
      lastUpdate: Date.now()
    });
  } catch (error) {
    console.error('Alarm trend error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Topology (Layer Map - detailed view)
app.get("/api/mce/topology", (req, res) => {
  if (dataCache.topology) {
    res.json({
      success: true,
      data: dataCache.topology,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Topology data not yet available" });
  }
});

// Business Topology (Business View - department level)
app.get("/api/mce/business-topology", (req, res) => {
  if (dataCache.businessTopology) {
    res.json({
      success: true,
      data: dataCache.businessTopology,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Business topology data not yet available" });
  }
});

// Layers
app.get("/api/mce/layers", (req, res) => {
  if (dataCache.topology && dataCache.topology.layers) {
    res.json({
      success: true,
      data: dataCache.topology.layers,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ success: false, error: "Layer data not yet available" });
  }
});

// Organizations overview
app.get("/api/organizations", (req, res) => {
  if (dataCache.organizations) {
    res.json({
      organizations: dataCache.organizations,
      lastUpdate: dataCache.lastUpdate,
    });
  } else {
    res.status(503).json({ error: "Organizations data not yet available" });
  }
});

// Generic endpoint for any organization's summary
app.get("/api/:org/summary", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const data = await fetchSummaryDataForOrg(pattern);
    res.json({ success: true, data, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's hosts
app.get("/api/:org/hosts", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const data = await fetchHostsDataForOrg(pattern);
    res.json({ success: true, data, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's OS distribution
app.get("/api/:org/os-distribution", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const data = await fetchOsDistributionForOrg(pattern);
    res.json({ success: true, data, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's labs
app.get("/api/:org/labs", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const data = await fetchLabsForOrg(pattern);
    res.json({ success: true, data, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's alarms
app.get("/api/:org/alarms/recent", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const data = await fetchAlarmsForOrg(pattern);
    res.json({ success: true, data, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's topology
app.get("/api/:org/topology", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    // Generate topology on-demand for this organization
    const hosts = await fetchHostsDataForOrg(pattern);
    const labs = await fetchLabsForOrg(pattern);
    
    if (!hosts || !labs) {
      return res.json({ success: true, data: { nodes: [], edges: [], layers: [] }, lastUpdate: new Date() });
    }

    const nodes = [];
    const edges = [];
    const layers = [];
    
    // Create layers from labs data
    labs.forEach((lab, index) => {
      if (lab !== 'All Labs') {
        layers.push({
          id: `layer-${index}`,
          name: lab,
          order: index,
          type: 'location'
        });
      }
    });

    // Create nodes from hosts with positioning
    hosts.forEach((host, index) => {
      const layerIndex = labs.indexOf(host.lab);
      const hostsInLayer = hosts.filter(h => h.lab === host.lab).length;
      const positionInLayer = hosts.filter(h => h.lab === host.lab).indexOf(host);
      
      nodes.push({
        id: host.id,
        label: host.name,
        type: host.status === 'online' ? 'server' : 'server-down',
        status: host.status,
        layer: host.lab || 'Unknown',
        x: 100 + (positionInLayer * 150),
        y: 100 + (layerIndex * 120),
        meta: {
          cpu: host.cpu,
          mem: host.mem,
          disk: host.disk
        }
      });
    });

    res.json({ success: true, data: { nodes, edges, layers }, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's business topology
app.get("/api/:org/business-topology", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    // Generate business topology on-demand
    const hosts = await fetchHostsDataForOrg(pattern);
    const labs = await fetchLabsForOrg(pattern);
    
    if (!hosts || !labs) {
      return res.json({ success: true, data: { nodes: [], edges: [], layers: [] }, lastUpdate: new Date() });
    }

    const nodes = [];
    const edges = [];
    const layers = [];
    
    // Create layers from labs data
    labs.forEach((lab, index) => {
      if (lab !== 'All Labs') {
        layers.push({
          id: `layer-${index}`,
          name: lab,
          order: index,
          type: 'department'
        });
      }
    });

    // Group hosts by lab/department
    const hostsByLab = {};
    hosts.forEach(host => {
      const lab = host.lab || 'Unknown';
      if (!hostsByLab[lab]) hostsByLab[lab] = [];
      hostsByLab[lab].push(host);
    });

    let nodeId = 1;
    
    // Create department nodes
    Object.entries(hostsByLab).forEach(([lab, deptHosts], labIndex) => {
      if (lab === 'Unknown') return;
      
      const onlineCount = deptHosts.filter(h => h.status === 'online').length;
      const totalCount = deptHosts.length;
      const avgCpu = deptHosts.reduce((sum, h) => sum + (h.cpu || 0), 0) / totalCount;
      const avgMem = deptHosts.reduce((sum, h) => sum + (h.mem || 0), 0) / totalCount;
      
      const x = 100 + (labIndex * 250);
      const y = 200;
      
      nodes.push({
        id: `dept-${nodeId}`,
        label: lab,
        type: 'department',
        status: onlineCount > totalCount * 0.8 ? 'online' : onlineCount > 0 ? 'warning' : 'offline',
        layer: lab,
        x: x,
        y: y,
        meta: {
          totalHosts: totalCount,
          onlineHosts: onlineCount,
          avgCpu: Math.round(avgCpu),
          avgMem: Math.round(avgMem),
          health: avgCpu > 80 || avgMem > 80 ? 'critical' : avgCpu > 60 || avgMem > 60 ? 'warning' : 'good'
        }
      });

      if (labIndex > 0) {
        edges.push({
          id: `dept-edge-${nodeId}`,
          source: `dept-${nodeId - 1}`,
          target: `dept-${nodeId}`,
          type: 'network',
          status: 'active'
        });
      }
      
      nodeId++;
    });

    res.json({ success: true, data: { nodes, edges, layers }, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Generic endpoint for any organization's layers
app.get("/api/:org/layers", async (req, res) => {
  const org = req.params.org.toUpperCase();
  const orgPatterns = {
    'MCE': 'MCE',
    'AUTOINTELLI': 'AUTOINTELLI',
    'REDINGTON': 'REDINGTON',
    'AHS': 'AHS',
    'KOTAK': 'KOTAK',
    'KOTAKASSET': 'KOTAKASSET'
  };
  
  const pattern = orgPatterns[org];
  if (!pattern) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const labs = await fetchLabsForOrg(pattern);
    
    if (!labs) {
      return res.json({ success: true, data: [], lastUpdate: new Date() });
    }

    const layers = [];
    labs.forEach((lab, index) => {
      if (lab !== 'All Labs') {
        layers.push({
          id: `layer-${index}`,
          name: lab,
          order: index,
          type: 'location'
        });
      }
    });

    res.json({ success: true, data: layers, lastUpdate: new Date() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health Check
app.get("/api/health", async (req, res) => {
  try {
    await influx.getDatabaseNames();
    res.json({ success: true, status: "InfluxDB v1 Connected" });
  } catch (error) {
    res.status(503).json({ success: false, status: "InfluxDB Down" });
  }
});

// START SERVER
app.listen(PORT, () => {
  console.log(`🚀 NOC Dashboard API Server Running at http://localhost:${PORT}`);
  console.log(`📊 Live data refresh enabled - Updates every 30 seconds`);
});
