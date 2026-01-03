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
// ORGANIZATIONS - FIXED LIST
// =====================================================
const ORGANIZATIONS = ["AHS", "KOTAK", "REDINGTON", "AUTOINTELLI", "KOTAKASSET", "MCE"];

// =====================================================
// DATA CACHE - Updated every 30 seconds
// =====================================================
const dataCache = {
  allOrgs: null,
  byOrg: {},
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

// =====================================================
// LEVEL 1 - ALL ORGANIZATIONS OVERVIEW
// =====================================================
async function fetchAllOrganizationsData() {
  try {
    const results = [];

    for (const org of ORGANIZATIONS) {
      // Query heartbeat data for online/offline
      const heartbeatQuery = `
        SELECT last("value") AS last_heartbeat
        FROM "heartbeat"
        WHERE "organization" = '${org}'
        AND time > now() - 1h
        GROUP BY "hostname"
      `;

      const heartbeatData = await influx.query(heartbeatQuery);
      
      let totalSystems = 0;
      let onlineSystems = 0;
      let offlineSystems = 0;
      let lastHeartbeat = null;

      // Process heartbeat data
      const hostMap = {};
      heartbeatData.forEach(row => {
        const hostname = row.hostname;
        const timestamp = row.time;
        
        if (!hostMap[hostname] || new Date(timestamp) > new Date(hostMap[hostname])) {
          hostMap[hostname] = timestamp;
        }
      });

      // Count systems
      Object.entries(hostMap).forEach(([hostname, timestamp]) => {
        totalSystems++;
        if (isOnline(timestamp)) {
          onlineSystems++;
        } else {
          offlineSystems++;
        }
        
        if (!lastHeartbeat || new Date(timestamp) > new Date(lastHeartbeat)) {
          lastHeartbeat = timestamp;
        }
      });

      // Calculate overall status
      const availabilityPercent = totalSystems > 0 ? ((onlineSystems / totalSystems) * 100).toFixed(1) : 0;
      let status = "good";
      if (availabilityPercent < 50) status = "critical";
      else if (availabilityPercent < 80) status = "warning";

      results.push({
        organization: org,
        totalSystems,
        onlineSystems,
        offlineSystems,
        status,
        availability: parseFloat(availabilityPercent),
        lastHeartbeat: lastHeartbeat ? new Date(lastHeartbeat).toISOString() : null
      });
    }

    return results;
  } catch (error) {
    console.error("❌ Error fetching all organizations:", error.message);
    return [];
  }
}

// =====================================================
// LEVEL 2 - SINGLE ORGANIZATION OVERVIEW
// =====================================================
async function fetchOrganizationSummary(org) {
  try {
    // Heartbeat for online/offline
    const heartbeatQuery = `
      SELECT last("value") AS last_heartbeat
      FROM "heartbeat"
      WHERE "organization" = '${org}'
      AND time > now() - 1h
      GROUP BY "hostname"
    `;

    // CPU, Memory, Disk for health
    const performanceQuery = `
      SELECT last("value") AS last_value
      FROM "system"
      WHERE "organization" = '${org}'
      AND ("metric" = 'cpu_usage' OR "metric" = 'memory_usage' OR "metric" = 'disk_usage')
      AND time > now() - 15m
      GROUP BY "hostname", "metric"
    `;

    const [heartbeatData, performanceData] = await Promise.all([
      influx.query(heartbeatQuery),
      influx.query(performanceQuery)
    ]);

    // Process heartbeat
    const hostMap = {};
    heartbeatData.forEach(row => {
      const hostname = row.hostname;
      const timestamp = row.time;
      
      if (!hostMap[hostname]) {
        hostMap[hostname] = { lastHeartbeat: timestamp, metrics: {} };
      } else if (new Date(timestamp) > new Date(hostMap[hostname].lastHeartbeat)) {
        hostMap[hostname].lastHeartbeat = timestamp;
      }
    });

    // Process performance metrics
    performanceData.forEach(row => {
      const hostname = row.hostname;
      const metric = row.metric;
      const value = row.last_value;

      if (!hostMap[hostname]) {
        hostMap[hostname] = { metrics: {} };
      }
      hostMap[hostname].metrics[metric] = value;
    });

    // Calculate summary
    let totalSystems = 0;
    let onlineSystems = 0;
    let offlineSystems = 0;
    let goodHealth = 0;
    let warningHealth = 0;
    let criticalHealth = 0;

    Object.entries(hostMap).forEach(([hostname, data]) => {
      totalSystems++;
      
      const online = isOnline(data.lastHeartbeat);
      if (online) {
        onlineSystems++;
      } else {
        offlineSystems++;
      }

      // Calculate health
      const cpu = data.metrics.cpu_usage || 0;
      const mem = data.metrics.memory_usage || 0;
      const disk = data.metrics.disk_usage || 0;
      const health = calculateHealth(cpu, mem, disk);

      if (health === "good") goodHealth++;
      else if (health === "warning") warningHealth++;
      else if (health === "critical") criticalHealth++;
    });

    return {
      organization: org,
      totalSystems,
      onlineSystems,
      offlineSystems,
      healthSummary: {
        good: goodHealth,
        warning: warningHealth,
        critical: criticalHealth
      },
      availability: totalSystems > 0 ? ((onlineSystems / totalSystems) * 100).toFixed(1) : 0
    };
  } catch (error) {
    console.error(`❌ Error fetching summary for ${org}:`, error.message);
    return null;
  }
}

// =====================================================
// LEVEL 2 - TREND DATA FOR SINGLE ORG
// =====================================================
async function fetchOrganizationTrend(org, timeRange = "24h") {
  try {
    const query = `
      SELECT mean("value") AS avg_cpu
      FROM "system"
      WHERE "organization" = '${org}'
      AND "metric" = 'cpu_usage'
      AND time > now() - ${timeRange}
      GROUP BY time(1h) fill(null)
    `;

    const data = await influx.query(query);
    
    return data.map(row => ({
      time: new Date(row.time).toISOString(),
      value: row.avg_cpu ? parseFloat(row.avg_cpu.toFixed(2)) : null
    }));
  } catch (error) {
    console.error(`❌ Error fetching trend for ${org}:`, error.message);
    return [];
  }
}

// =====================================================
// LEVEL 3 - DETAILED HOST TABLE
// =====================================================
async function fetchDetailedHosts(org, filters = {}) {
  try {
    const { status, metric, timeRange = "1h" } = filters;

    // Get heartbeat
    const heartbeatQuery = `
      SELECT last("value") AS last_heartbeat
      FROM "heartbeat"
      WHERE "organization" = '${org}'
      AND time > now() - 1h
      GROUP BY "hostname"
    `;

    // Get performance metrics
    const performanceQuery = `
      SELECT last("value") AS last_value
      FROM "system"
      WHERE "organization" = '${org}'
      AND ("metric" = 'cpu_usage' OR "metric" = 'memory_usage' OR "metric" = 'disk_usage')
      AND time > now() - 15m
      GROUP BY "hostname", "metric"
    `;

    const [heartbeatData, performanceData] = await Promise.all([
      influx.query(heartbeatQuery),
      influx.query(performanceQuery)
    ]);

    // Build host map
    const hostMap = {};
    
    heartbeatData.forEach(row => {
      const hostname = row.hostname;
      const timestamp = row.time;
      
      if (!hostMap[hostname]) {
        hostMap[hostname] = { hostname, lastHeartbeat: timestamp, metrics: {} };
      } else if (new Date(timestamp) > new Date(hostMap[hostname].lastHeartbeat)) {
        hostMap[hostname].lastHeartbeat = timestamp;
      }
    });

    performanceData.forEach(row => {
      const hostname = row.hostname;
      const metric = row.metric;
      const value = row.last_value;

      if (!hostMap[hostname]) {
        hostMap[hostname] = { hostname, metrics: {} };
      }
      hostMap[hostname].metrics[metric] = value;
    });

    // Build result array
    const hosts = Object.values(hostMap).map(host => {
      const cpu = host.metrics.cpu_usage || 0;
      const mem = host.metrics.memory_usage || 0;
      const disk = host.metrics.disk_usage || 0;
      const online = isOnline(host.lastHeartbeat);
      const health = calculateHealth(cpu, mem, disk);

      return {
        hostname: host.hostname,
        status: online ? "online" : "offline",
        lastHeartbeat: host.lastHeartbeat ? new Date(host.lastHeartbeat).toISOString() : null,
        cpu: parseFloat(cpu.toFixed(2)),
        memory: parseFloat(mem.toFixed(2)),
        disk: parseFloat(disk.toFixed(2)),
        health
      };
    });

    // Apply filters
    let filteredHosts = hosts;

    if (status) {
      filteredHosts = filteredHosts.filter(h => h.status === status);
    }

    if (metric) {
      // Sort by specific metric
      filteredHosts = filteredHosts.sort((a, b) => b[metric] - a[metric]);
    }

    return filteredHosts;
  } catch (error) {
    console.error(`❌ Error fetching detailed hosts for ${org}:`, error.message);
    return [];
  }
}

// =====================================================
// LEVEL 3 - TIME SERIES CHARTS FOR SPECIFIC HOST
// =====================================================
async function fetchHostTimeSeries(org, hostname, metric, timeRange = "24h") {
  try {
    const query = `
      SELECT mean("value") AS avg_value
      FROM "system"
      WHERE "organization" = '${org}'
      AND "hostname" = '${hostname}'
      AND "metric" = '${metric}'
      AND time > now() - ${timeRange}
      GROUP BY time(1h) fill(null)
    `;

    const data = await influx.query(query);
    
    return data.map(row => ({
      time: new Date(row.time).toISOString(),
      value: row.avg_value ? parseFloat(row.avg_value.toFixed(2)) : null
    }));
  } catch (error) {
    console.error(`❌ Error fetching time series:`, error.message);
    return [];
  }
}

// =====================================================
// CACHE REFRESH FUNCTION
// =====================================================
async function refreshCache() {
  console.log("🔄 Refreshing cache...");
  
  try {
    // Fetch all organizations data for Level 1
    const allOrgsData = await fetchAllOrganizationsData();
    dataCache.allOrgs = allOrgsData;

    // Fetch summary for each organization for Level 2
    for (const org of ORGANIZATIONS) {
      const summary = await fetchOrganizationSummary(org);
      const trend = await fetchOrganizationTrend(org, "24h");
      
      dataCache.byOrg[org] = {
        summary,
        trend
      };
    }

    dataCache.lastUpdate = new Date().toISOString();
    console.log("✅ Cache refreshed successfully");
  } catch (error) {
    console.error("❌ Cache refresh failed:", error.message);
  }
}

// Start cache refresh interval (every 30 seconds)
refreshCache();
setInterval(refreshCache, 30000);

// =====================================================
// API ENDPOINTS
// =====================================================

// Health check
app.get("/api/health", (req, res) => {
  res.json({ 
    status: "ok", 
    database: process.env.INFLUX_DB || "end_user_monitoring",
    organizations: ORGANIZATIONS.length,
    lastCacheUpdate: dataCache.lastUpdate 
  });
});

// =====================================================
// LEVEL 1 - ALL ORGANIZATIONS OVERVIEW
// =====================================================
app.get("/api/organizations", (req, res) => {
  if (!dataCache.allOrgs) {
    return res.status(503).json({ error: "Data not ready yet" });
  }
  
  res.json({
    organizations: dataCache.allOrgs,
    lastUpdate: dataCache.lastUpdate
  });
});

// =====================================================
// LEVEL 2 - SINGLE ORGANIZATION OVERVIEW
// =====================================================
app.get("/api/organizations/:org/summary", (req, res) => {
  const { org } = req.params;
  
  if (!ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(404).json({ error: "Organization not found" });
  }

  const orgData = dataCache.byOrg[org.toUpperCase()];
  
  if (!orgData) {
    return res.status(503).json({ error: "Data not ready yet" });
  }

  res.json({
    summary: orgData.summary,
    trend: orgData.trend,
    lastUpdate: dataCache.lastUpdate
  });
});

// =====================================================
// LEVEL 3 - DETAILED HOSTS TABLE
// =====================================================
app.get("/api/organizations/:org/hosts", async (req, res) => {
  const { org } = req.params;
  const { status, metric, timeRange } = req.query;
  
  if (!ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const hosts = await fetchDetailedHosts(org.toUpperCase(), {
      status,
      metric,
      timeRange
    });

    res.json({
      organization: org.toUpperCase(),
      hosts,
      count: hosts.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// LEVEL 3 - HOST TIME SERIES
// =====================================================
app.get("/api/organizations/:org/hosts/:hostname/metrics", async (req, res) => {
  const { org, hostname } = req.params;
  const { metric = "cpu_usage", timeRange = "24h" } = req.query;
  
  if (!ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(404).json({ error: "Organization not found" });
  }

  try {
    const data = await fetchHostTimeSeries(
      org.toUpperCase(),
      hostname,
      metric,
      timeRange
    );

    res.json({
      organization: org.toUpperCase(),
      hostname,
      metric,
      data
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// LEGACY ENDPOINTS (for backward compatibility with existing dashboard)
// =====================================================
app.get("/api/summary", async (req, res) => {
  const { org } = req.query;
  
  if (!org || !ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(400).json({ error: "Organization parameter required" });
  }

  const orgData = dataCache.byOrg[org.toUpperCase()];
  
  if (!orgData || !orgData.summary) {
    return res.status(503).json({ error: "Data not ready yet" });
  }

  const summary = orgData.summary;
  
  res.json({
    production: summary.onlineSystems,
    down: summary.offlineSystems,
    health: parseFloat(summary.availability),
    activeAlarms: summary.healthSummary.critical + summary.healthSummary.warning
  });
});

app.get("/api/hosts", async (req, res) => {
  const { org } = req.query;
  
  if (!org || !ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(400).json({ error: "Organization parameter required" });
  }

  try {
    const hosts = await fetchDetailedHosts(org.toUpperCase());
    
    const formatted = hosts.map(h => ({
      device: h.hostname,
      ipAddress: "N/A",
      type: "System",
      status: h.status === "online" ? "Up" : "Down",
      uptime: "N/A",
      cpu: `${h.cpu}%`,
      memory: `${h.memory}%`,
      interfaces: "N/A"
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/alarms", async (req, res) => {
  const { org } = req.query;
  
  if (!org || !ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(400).json({ error: "Organization parameter required" });
  }

  // Return empty alarms for now
  res.json([]);
});

app.get("/api/trend", async (req, res) => {
  const { org, timeRange = "24h" } = req.query;
  
  if (!org || !ORGANIZATIONS.includes(org.toUpperCase())) {
    return res.status(400).json({ error: "Organization parameter required" });
  }

  try {
    const trend = await fetchOrganizationTrend(org.toUpperCase(), timeRange);
    
    const formatted = trend.map(t => ({
      hour: new Date(t.time).getHours(),
      online: 0,
      offline: 0,
      alerts: 0
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// START SERVER
// =====================================================
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📊 Database: ${process.env.INFLUX_DB || "end_user_monitoring"}`);
  console.log(`🏢 Organizations: ${ORGANIZATIONS.join(", ")}`);
});
