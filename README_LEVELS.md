# Multi-Level End User Monitoring Dashboard

A comprehensive monitoring dashboard system with 3 levels of drill-down functionality for managing multiple organizations.

## 🏗️ Architecture

- **Database**: InfluxDB v1 (`end_user_monitoring`)
- **Organizations**: 6 fixed organizations (AHS, KOTAK, REDINGTON, AUTOINTELLI, KOTAKASSET, MCE)
- **Backend**: Single `server-live.js` (Express + InfluxDB)
- **Frontend**: React + Vite + React Router

## 📊 Dashboard Levels

### Level 0 - Login (Optional)
- User authentication (to be implemented)
- Redirects to Level 1

### Level 1 - All Organizations Overview
**Route**: `/`

**Displays**:
- Grid of all 6 organizations
- For each organization:
  - Total systems count
  - Online systems count
  - Offline systems count
  - Overall status indicator (Good/Warning/Critical)
  - Availability percentage
  - Last heartbeat time

**Data Source**: 
- Uses `heartbeat` measurement only
- No CPU/MEM/DISK calculations
- Cached data refreshed every 30 seconds

**Click Action**: Navigate to Level 2 for selected organization

### Level 2 - Single Organization Dashboard
**Route**: `/organization/:orgName`

**Displays**:
- Organization-specific NOC dashboard
- Health summary with clickable metrics:
  - Total systems
  - Online vs Offline count
  - Health summary (Good/Warning/Critical)
  - Critical/Major alarms
- Small trend chart (24h)
- Full topology view
- All device tables
- Real-time alerts

**Data Source**:
- Heartbeat for online/offline status
- CPU/MEM/DISK for health calculations
- Cached summary data

**Click Action**: 
- Click metric cards (Online, Offline, Critical, etc.) → Navigate to Level 3
- Click "Back to All Organizations" → Return to Level 1

### Level 3 - System Detail View
**Route**: `/organization/:orgName/systems?filter=...`

**Displays**:
- Detailed system/host table with:
  - Hostname
  - Status (Online/Offline)
  - CPU usage (%)
  - Memory usage (%)
  - Disk usage (%)
  - Health status
  - Last heartbeat time
- Sortable columns
- Time-range selector (1h, 6h, 24h, 7d)
- Click any row to see performance charts
- Time-series charts for CPU/Memory/Disk over selected time range

**Filters**:
- `?filter=online` - Show only online systems
- `?filter=offline` - Show only offline systems
- `?filter=critical` - Show systems with critical health
- `?filter=warning` - Show systems with warning health
- `?filter=all` - Show all systems

**Data Source**:
- Real-time queries to InfluxDB
- No caching (fresh data on each load)

## 🚀 Setup Instructions

### 1. Backend Setup

```bash
cd backend
npm install
```

Create `.env` file in `backend/` directory:

```env
PORT=5000
INFLUX_HOST=195.201.164.158
INFLUX_PORT=9086
INFLUX_DB=end_user_monitoring
INFLUX_USER=
INFLUX_PASS=
```

Start the backend server:

```bash
node server-live.js
```

The backend will:
- Connect to InfluxDB
- Start caching data for all organizations (refreshes every 30s)
- Listen on port 5000

### 2. Frontend Setup

```bash
cd ..
npm install
```

Install React Router (if not already installed):

```bash
npm install react-router-dom
```

Start the frontend development server:

```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## 📡 API Endpoints

### Level 1 Endpoints

- `GET /api/organizations` - Get all organizations overview
  - Returns: Array of organization summaries with online/offline counts

### Level 2 Endpoints

- `GET /api/organizations/:org/summary` - Get single organization summary
  - Returns: Summary with online/offline, health breakdown, availability

### Level 3 Endpoints

- `GET /api/organizations/:org/hosts` - Get detailed host list
  - Query params: `status`, `metric`, `timeRange`
  - Returns: Array of hosts with full metrics

- `GET /api/organizations/:org/hosts/:hostname/metrics` - Get time series data
  - Query params: `metric`, `timeRange`
  - Returns: Time-series data for specific host and metric

### Legacy Endpoints (Backward Compatibility)

- `GET /api/summary?org=MCE` - Get summary for specific org
- `GET /api/hosts?org=MCE` - Get hosts for specific org
- `GET /api/alarms?org=MCE` - Get alarms for specific org
- `GET /api/trend?org=MCE&timeRange=24h` - Get trend data

## 🎯 Key Rules

### Online/Offline Status
- **Source**: `heartbeat` measurement ONLY
- **Logic**: Last heartbeat within 15 minutes = Online, otherwise Offline
- **No exceptions**: Status is purely time-based

### Health Calculation
- **Source**: `system` measurement (cpu_usage, memory_usage, disk_usage)
- **Formula**: Average of CPU + MEM + DISK
- **Thresholds**:
  - Good: < 75%
  - Warning: 75-90%
  - Critical: ≥ 90%

### Data Architecture
- ✅ ONE `server-live.js` backend
- ✅ ONE InfluxDB connection
- ✅ ONE source of truth (cached data)
- ❌ NO per-organization servers
- ❌ NO hard-coded organization names (except in ORGANIZATIONS array)
- ❌ NO mixed logic (frontend stays UI-only)

## 🎨 Navigation Flow

```
Level 1: All Organizations
    ↓ (Click organization card)
Level 2: Organization Dashboard
    ↓ (Click metric: Online/Offline/Critical)
Level 3: System Detail Table + Charts
    ↓ (Click "Back to Dashboard")
Level 2: Organization Dashboard
    ↓ (Click "Back to All Organizations")
Level 1: All Organizations
```

## 📦 File Structure

```
asset-dashboard/
├── backend/
│   ├── server-live.js          # Main backend server with multi-org support
│   ├── services/
│   │   └── influxdb.js         # InfluxDB connection
│   └── package.json
├── src/
│   ├── App.jsx                 # Router setup
│   ├── NOCDashboard.jsx        # Level 2 - Single org dashboard
│   ├── pages/
│   │   ├── OrganizationsOverview.jsx    # Level 1 - All orgs
│   │   ├── OrganizationsOverview.css
│   │   ├── OrganizationDashboard.jsx    # Wrapper for Level 2
│   │   ├── SystemDetail.jsx             # Level 3 - Detailed view
│   │   └── SystemDetail.css
│   ├── services/
│   │   └── api.js              # API service with org parameter
│   ├── components/
│   │   └── DynamicTopology.jsx
│   └── utils/
│       └── dataTransforms.js
├── package.json
└── README.md
```

## 🔧 Troubleshooting

### Backend not connecting to InfluxDB
- Check `.env` file configuration
- Verify InfluxDB is accessible at the specified host/port
- Test connection: `curl http://195.201.164.158:9086/ping`

### No data showing in dashboard
- Check backend logs for query errors
- Verify organization names match exactly (case-sensitive)
- Ensure `heartbeat` and `system` measurements exist in InfluxDB
- Wait 30 seconds for initial cache refresh

### Routing not working
- Ensure `react-router-dom` is installed
- Check browser console for errors
- Verify all route paths match exactly

### Charts not displaying
- Check browser console for data format errors
- Verify time-series data is being returned from API
- Ensure `recharts` is installed

## 🔐 Security Notes

- InfluxDB credentials should be in `.env` (never commit)
- Add authentication/authorization as needed
- Consider adding CORS restrictions in production
- Validate all organization parameters on backend

## 📈 Performance Optimization

- Backend caches Level 1 and Level 2 data (30s refresh)
- Level 3 queries are real-time (no caching)
- Consider adding query result pagination for large datasets
- Monitor InfluxDB query performance and add indexes if needed

## 🚀 Production Deployment

1. Build frontend: `npm run build`
2. Serve static files from `dist/` directory
3. Run backend with process manager (PM2, systemd)
4. Set up reverse proxy (nginx, Apache)
5. Configure SSL certificates
6. Set production environment variables

## 📝 Future Enhancements

- [ ] Add user authentication (Level 0)
- [ ] Real-time WebSocket updates
- [ ] Custom alert thresholds per organization
- [ ] Export data to CSV/PDF
- [ ] Dark mode persistence per user
- [ ] Advanced filtering and search
- [ ] Notification system for critical alerts
- [ ] Historical data comparison
- [ ] Custom dashboards per user role
