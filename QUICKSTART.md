# Quick Start Guide

Follow these steps to run the multi-level dashboard:

## Step 1: Install Dependencies

### Backend
```powershell
cd backend
npm install
```

### Frontend
```powershell
cd ..
npm install
```

## Step 2: Configure Environment

Create a `.env` file in the `backend/` directory:

```env
PORT=5000
INFLUX_HOST=195.201.164.158
INFLUX_PORT=9086
INFLUX_DB=end_user_monitoring
INFLUX_USER=
INFLUX_PASS=
```

## Step 3: Start Backend Server

Open a PowerShell terminal:

```powershell
cd backend
node server-live.js
```

You should see:
```
✅ Connected to InfluxDB v1 | Databases: X
✅ Server running on port 5000
📊 Database: end_user_monitoring
🏢 Organizations: AHS, KOTAK, REDINGTON, AUTOINTELLI, KOTAKASSET, MCE
🔄 Refreshing cache...
✅ Cache refreshed successfully
```

## Step 4: Start Frontend

Open another PowerShell terminal:

```powershell
npm run dev
```

You should see:
```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

## Step 5: Access Dashboard

Open your browser and navigate to:
```
http://localhost:5173/
```

## Navigation Guide

1. **Level 1** (`/`) - All Organizations Overview
   - See all 6 organizations at a glance
   - Click any organization card to view its dashboard

2. **Level 2** (`/organization/MCE`) - Single Organization Dashboard
   - View detailed metrics for one organization
   - Click metric cards (Online, Offline, Critical, etc.) to drill down

3. **Level 3** (`/organization/MCE/systems?filter=online`) - System Details
   - View detailed host table
   - Click any row to see performance charts
   - Use time range selector for historical data

## Troubleshooting

### Backend Issues

**"Could not connect to InfluxDB"**
- Check `.env` configuration
- Verify InfluxDB is accessible: `curl http://195.201.164.158:9086/ping`
- Check network/firewall settings

**"Data not ready yet"**
- Wait 30 seconds for initial cache refresh
- Check backend logs for query errors

### Frontend Issues

**"Cannot GET /"** or blank page
- Ensure frontend dev server is running (`npm run dev`)
- Check browser console for errors
- Verify correct port (5173)

**"Failed to fetch organizations"**
- Ensure backend is running on port 5000
- Check CORS configuration
- Verify API endpoints are accessible

**Routes not working**
- Clear browser cache
- Ensure `react-router-dom` is installed
- Check browser console for routing errors

## Testing Each Level

### Test Level 1
1. Go to `http://localhost:5173/`
2. You should see 6 organization cards
3. Each card shows total/online/offline counts
4. Status indicators should be color-coded

### Test Level 2
1. Click any organization card (e.g., MCE)
2. You should see the full NOC dashboard
3. Title should show "[ORG] Dashboard"
4. Health summary should display metrics

### Test Level 3
1. On Level 2 dashboard, click "ONLINE" or "OFFLINE" metric
2. You should see a detailed system table
3. Table should show hostname, status, CPU, memory, disk, health
4. Click any row to see charts
5. Change time range to see different data

## Development Notes

- Backend refreshes cache every 30 seconds
- Frontend auto-refreshes data every 30 seconds
- Level 3 queries are real-time (no caching)
- Organization names are case-sensitive

## Stopping the Servers

### Stop Backend
Press `Ctrl+C` in the backend terminal

### Stop Frontend
Press `Ctrl+C` in the frontend terminal

## Next Steps

- Review [README_LEVELS.md](README_LEVELS.md) for detailed documentation
- Customize organization list if needed
- Add authentication (Level 0)
- Deploy to production environment
