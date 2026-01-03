# 🚀 NOC Dashboard - MCE Organization

## Production-Ready Network Operations Center Dashboard

A modern, real-time monitoring dashboard for the MCE organization, built with React + Vite frontend and Express backend, pulling live data from InfluxDB.

---

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Testing Checklist](#testing-checklist)
- [Troubleshooting](#troubleshooting)

---

## ✨ Features

### Real-Time Monitoring
- ✅ Live system metrics from InfluxDB
- ✅ Auto-refresh every 30 seconds
- ✅ Health status tracking (Online/Offline/Critical/Warning)
- ✅ CPU, Memory, Disk utilization monitoring
- ✅ OS distribution analytics

### Interactive Dashboard
- ✅ Lab/Department filtering
- ✅ Time range selection (1h, 24h, 7d)
- ✅ Dynamic health matrix
- ✅ Top usage panels (CPU/RAM/Disk)
- ✅ Recent alarms & alerts
- ✅ Trend charts with Recharts

### Responsive Design
- ✅ Desktop optimized (1600px max-width)
- ✅ Tablet friendly
- ✅ Mobile responsive
- ✅ Dark theme with glow effects

---

## 🛠 Tech Stack

### Frontend
- **React 18.2** - UI framework
- **Vite 5.0** - Build tool & dev server
- **Recharts 2.10** - Charts library
- **Axios 1.6** - HTTP client
- **Pure CSS3** - No framework dependencies

### Backend
- **Node.js** - Runtime
- **Express 4.18** - Web framework
- **InfluxDB Node Client 5.9** - Database client
- **CORS** - Cross-origin support
- **dotenv** - Environment variables

### Database
- **InfluxDB** - Time-series database
- **Database**: `end_user_monitoring`
- **Organization**: `MCE`

---

## 📦 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 18.x or higher ([Download](https://nodejs.org/))
- **npm** 9.x or higher (comes with Node.js)
- **InfluxDB Access** - Connection to `195.201.164.158:9086`

Check versions:
```bash
node --version
npm --version
```

---

## 📥 Installation

### 1. Clone/Navigate to Project Directory
```bash
cd "c:\react dashboard with db details"
```

### 2. Install Backend Dependencies
```bash
cd backend
npm install
```

Expected packages:
- express
- cors
- dotenv
- influx

### 3. Install Frontend Dependencies
```bash
cd ..
npm install
```

Expected packages:
- react & react-dom
- axios
- recharts
- vite
- @vitejs/plugin-react

---

## ⚙️ Configuration

### Backend Configuration

1. **Navigate to backend folder**:
```bash
cd backend
```

2. **Copy environment template**:
```bash
copy .env.example .env
```

3. **Edit `.env` file**:
```env
# InfluxDB Configuration
INFLUX_HOST=195.201.164.158
INFLUX_PORT=9086
INFLUX_DB=end_user_monitoring
INFLUX_USER=
INFLUX_PASS=

# Server Configuration
PORT=5000
NODE_ENV=development
```

> **Note**: Leave `INFLUX_USER` and `INFLUX_PASS` empty if authentication is not required.

### Frontend Configuration

1. **Navigate to root folder**:
```bash
cd ..
```

2. **Copy environment template**:
```bash
copy .env.example .env
```

3. **Edit `.env` file**:
```env
# API Configuration
VITE_API_URL=http://localhost:5000/api
```

---

## 🚀 Running the Application

### Option 1: Manual Start (Recommended for Development)

**Terminal 1 - Start Backend**:
```bash
cd backend
npm start
```

Expected output:
```
============================================================
🚀 NOC Dashboard API Server
============================================================
📡 Server running on: http://localhost:5000
🗄️  InfluxDB Host: 195.201.164.158:9086
📊 Database: end_user_monitoring
🏢 Organization: MCE
============================================================

Available Endpoints:
  GET /api/health              - Health check
  GET /api/mce/summary         - Summary statistics
  GET /api/mce/hosts           - All hosts with metrics
  GET /api/mce/os-distribution - OS distribution
  GET /api/mce/labs            - Available labs
  GET /api/mce/alarms/recent   - Recent alarms
  GET /api/mce/metrics/:host   - Host metrics trend
  GET /api/mce/metrics/aggregate - Aggregated trends
```

**Terminal 2 - Start Frontend**:
```bash
npm run dev
```

Expected output:
```
VITE v5.0.0  ready in 500 ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
```

### Option 2: Quick Start Script

Create `start.bat` in root:
```batch
@echo off
start "Backend Server" cmd /k "cd backend && npm start"
timeout /t 3
start "Frontend Dev Server" cmd /k "npm run dev"
```

Run:
```bash
start.bat
```

---

## 🔗 API Endpoints

### Health Check
```http
GET /api/health
```

**Response**:
```json
{
  "success": true,
  "status": "healthy",
  "influxdb": "connected",
  "databases": 1,
  "timestamp": "2025-12-09T00:00:00.000Z"
}
```

### Summary Statistics
```http
GET /api/mce/summary
```

**Response**:
```json
{
  "success": true,
  "data": {
    "total": 540,
    "online": 487,
    "offline": 53,
    "maintenance": 0,
    "availability": 90,
    "avgCpu": 45,
    "avgMem": 62,
    "criticalAlarms": 5,
    "majorAlarms": 12,
    "minorAlarms": 8
  }
}
```

### All Hosts
```http
GET /api/mce/hosts?lab=CSE LAB
```

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": "ACL22",
      "name": "ACL22",
      "lab": "CSE LAB",
      "floor": "3F",
      "cpu": 45,
      "mem": 62,
      "disk": 55,
      "uptime": 86400,
      "status": "online",
      "health": "good",
      "uptimeFormatted": "1d 0h",
      "lastSeenFormatted": "12/9/2025, 12:00:00 PM"
    }
  ]
}
```

### OS Distribution
```http
GET /api/mce/os-distribution
```

**Response**:
```json
{
  "success": true,
  "data": [
    { "name": "Windows 10", "value": 320 },
    { "name": "Windows 11", "value": 180 },
    { "name": "Ubuntu 22", "value": 40 }
  ]
}
```

### Available Labs
```http
GET /api/mce/labs
```

**Response**:
```json
{
  "success": true,
  "data": [
    "All Labs",
    "CSE LAB",
    "IT LAB",
    "ECE LAB",
    "AIDS LAB"
  ]
}
```

### Recent Alarms
```http
GET /api/mce/alarms/recent?range=6h
```

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "system": "ACL22",
      "severity": "critical",
      "type": "CPU High",
      "message": "CPU usage at 92%",
      "timestamp": 1733712000000,
      "status": "open"
    }
  ]
}
```

### Host Metrics Trend
```http
GET /api/mce/metrics/ACL22?range=24h
```

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "time": "2025-12-09T00:00:00.000Z",
      "cpu": 45,
      "mem": 62
    }
  ]
}
```

### Aggregated Metrics
```http
GET /api/mce/metrics/aggregate?range=24h
```

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "time": "12:00 AM",
      "CSE LAB_cpu": 45,
      "CSE LAB_mem": 62,
      "IT LAB_cpu": 52,
      "IT LAB_mem": 68
    }
  ]
}
```

---

## 📁 Project Structure

```
c:\react dashboard with db details\
├── backend/
│   ├── server.js                 # Express server with all API endpoints
│   ├── package.json              # Backend dependencies
│   ├── .env                      # Backend configuration (not in git)
│   └── .env.example              # Backend config template
│
├── src/
│   ├── App.jsx                   # Main React component
│   ├── App.css                   # Complete dashboard styling (1200+ lines)
│   ├── index.css                 # Global styles
│   ├── main.jsx                  # React entry point
│   │
│   ├── components/
│   │   ├── Header.jsx            # Dashboard header with filters
│   │   ├── SummaryStrip.jsx      # KPI summary cards
│   │   ├── TopologyView.jsx      # Lab topology overview
│   │   ├── HealthDonuts.jsx      # Health & OS pie charts
│   │   ├── PerLabSummary.jsx     # Per-lab metric cards
│   │   ├── IncidentMetrics.jsx   # Alert metrics table
│   │   ├── HealthMatrix.jsx      # System health grid
│   │   ├── SystemsDownTable.jsx  # Offline systems table
│   │   ├── TopUsagePanels.jsx    # Top CPU/RAM/Disk panels
│   │   ├── NetworkCharts.jsx     # Trend line charts
│   │   ├── RecentAlarms.jsx      # Alarms list & severity chart
│   │   └── GroupsOverview.jsx    # Labs overview table
│   │
│   └── services/
│       ├── api.js                # API client with all endpoints
│       └── influxdb.js           # Legacy InfluxDB service (not used)
│
├── package.json                  # Frontend dependencies
├── vite.config.js                # Vite configuration
├── .env                          # Frontend configuration (not in git)
├── .env.example                  # Frontend config template
├── index.html                    # HTML entry point
└── README_SETUP.md               # This file
```

---

## ✅ Testing Checklist

### Backend Tests

1. **Health Check**:
```bash
curl http://localhost:5000/api/health
```
Expected: `"status": "healthy"`

2. **Summary Data**:
```bash
curl http://localhost:5000/api/mce/summary
```
Expected: JSON with totals and averages

3. **Hosts Data**:
```bash
curl http://localhost:5000/api/mce/hosts
```
Expected: Array of host objects

4. **Console Output**:
- ✅ No error messages
- ✅ Server started message
- ✅ InfluxDB connected

### Frontend Tests

1. **Dashboard Loads**:
- ✅ No white screen
- ✅ Header visible with logo
- ✅ Summary strip showing numbers

2. **Data Display**:
- ✅ Systems count correct
- ✅ Charts rendering
- ✅ Tables populated
- ✅ No "Loading..." stuck

3. **Interactivity**:
- ✅ Lab filter dropdown works
- ✅ Time range selector works
- ✅ Data refreshes on change
- ✅ Hover effects working

4. **Console Check** (F12):
- ✅ No red errors
- ✅ "✓ Backend API connected" message
- ✅ "✓ Data refreshed successfully" message

### Visual Tests

1. **Layout**:
- ✅ No horizontal scrollbar
- ✅ Cards properly aligned
- ✅ Responsive on resize

2. **Styling**:
- ✅ Dark theme applied
- ✅ Glow effects visible
- ✅ Colors correct
- ✅ Fonts readable

3. **Charts**:
- ✅ Pie charts showing segments
- ✅ Line charts showing trends
- ✅ Tooltips working
- ✅ Legends visible

---

## 🔧 Troubleshooting

### Backend Issues

**Problem**: `ECONNREFUSED 127.0.0.1:5000`
- **Solution**: Ensure backend server is running (`cd backend && npm start`)

**Problem**: `InfluxDB Connection failed`
- **Solution**: Check InfluxDB host is accessible
- **Test**: `curl http://195.201.164.158:9086/ping`
- **Fix**: Verify firewall/network settings

**Problem**: `Cannot find module 'influx'`
- **Solution**: Reinstall dependencies
```bash
cd backend
rm -rf node_modules package-lock.json
npm install
```

### Frontend Issues

**Problem**: "Backend API Connection Failed" message
- **Solution**: 
  1. Check backend is running on port 5000
  2. Check `.env` file has correct `VITE_API_URL`
  3. Restart frontend: `Ctrl+C` then `npm run dev`

**Problem**: Empty dashboard / no data
- **Solution**:
  1. Open browser console (F12)
  2. Check for API errors
  3. Verify backend endpoints return data
  4. Check InfluxDB has MCE data

**Problem**: Charts not showing
- **Solution**:
  1. Check `trendData` is not empty in console
  2. Verify API returns data for `/api/mce/metrics/aggregate`
  3. Check Recharts is installed: `npm list recharts`

**Problem**: "Cannot read property 'map' of undefined"
- **Solution**: API data structure mismatch
  1. Check API response format
  2. Add null checks in components
  3. Verify `success: true` in API responses

### Port Conflicts

**Problem**: `Port 5000 is already in use`
- **Solution**: Change port in `backend/.env`:
```env
PORT=5001
```
And update frontend `.env`:
```env
VITE_API_URL=http://localhost:5001/api
```

**Problem**: `Port 5173 is already in use`
- **Solution**: Kill existing Vite process or use different port:
```bash
npx vite --port 5174
```

### Performance Issues

**Problem**: Dashboard slow/laggy
- **Solution**:
  1. Reduce refresh interval in `App.jsx`
  2. Limit number of hosts displayed
  3. Use query filters in backend
  4. Add pagination for large datasets

---

## 📊 Data Flow

```
┌─────────────┐
│  InfluxDB   │  (195.201.164.158:9086)
│     MCE     │  Database: end_user_monitoring
└──────┬──────┘
       │
       │ Queries (InfluxQL)
       ↓
┌─────────────┐
│  Backend    │  (localhost:5000)
│   Express   │  Node.js + Influx Client
└──────┬──────┘
       │
       │ REST API (JSON)
       ↓
┌─────────────┐
│  Frontend   │  (localhost:5173)
│    React    │  Vite + Axios
└─────────────┘
```

---

## 🎯 Key Features Implemented

### Backend
- ✅ InfluxDB connection with error handling
- ✅ 8 REST API endpoints
- ✅ Health calculation (good/warning/critical)
- ✅ Online/offline detection (10-minute threshold)
- ✅ Aggregated metrics by department
- ✅ Time-series data downsampling
- ✅ CORS enabled for frontend
- ✅ Environment variable configuration

### Frontend
- ✅ Auto-refresh every 30 seconds
- ✅ Lab/department filtering
- ✅ Time range selection
- ✅ 12 React components
- ✅ Health status indicators
- ✅ Dynamic trend charts
- ✅ Alarm severity tracking
- ✅ Top usage rankings
- ✅ Responsive CSS grid layouts
- ✅ Loading & error states
- ✅ API connection status

---

## 🚀 Production Deployment

### Backend (Node.js)

1. **Environment Variables**:
```env
NODE_ENV=production
PORT=5000
INFLUX_HOST=<production-host>
```

2. **Process Manager** (PM2):
```bash
npm install -g pm2
cd backend
pm2 start server.js --name noc-backend
pm2 save
pm2 startup
```

### Frontend (Static Build)

1. **Build**:
```bash
npm run build
```

2. **Serve**:
```bash
npm install -g serve
serve -s dist -l 5173
```

3. **Or use nginx/Apache** to serve `dist/` folder

---

## 📝 Notes

- Dashboard auto-refreshes every 30 seconds
- Health ratings: Critical (≥90%), Warning (≥75%), Good (<75%)
- Online threshold: Last seen within 10 minutes
- Trend data downsampled every 5 minutes
- Maximum 540 hosts for MCE organization
- Charts limited to 5 departments for readability

---

## 📞 Support

For issues or questions:
1. Check console logs (Backend terminal)
2. Check browser console (F12)
3. Verify InfluxDB connectivity
4. Review API endpoint responses

---

**Version**: 1.0.0  
**Last Updated**: December 2025  
**Organization**: MCE  
**License**: MIT
