# Asset Management Dashboard

A modern, responsive web dashboard for monitoring computer hardware specifications and live performance metrics in an engineering college environment. Built with React, Vite, and Recharts with a stunning dark theme featuring glass-morphism effects.

## 🚀 Features

- **Real-time Monitoring**: Track CPU, RAM, and disk usage across multiple systems
- **Overview Dashboard**: Quick stats for total systems, average CPU usage, and at-risk systems
- **Advanced Filtering**: Search by ID, hostname, owner, OS, or department
- **Department-Based Organization**: Track assets across engineering departments (CSE, ECE, IT, Mechanical, EEE, Civil)
- **Detailed Asset View**: Click any row to view complete hardware specifications with smooth scrolling
- **Interactive Charts**: 
  - CPU usage trend line chart (updates per selected asset)
  - OS distribution pie chart
  - Color-coded usage bars with animations (green → yellow → red)
- **Status Tracking**: Monitor system health with badges (Online, Offline, Warning, At Risk)
- **Collapsible Sidebar**: Clean interface with toggleable navigation
- **Sticky Table Headers**: Non-scrollable headers for better data viewing
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **Modern UI**: Dark theme with neon highlights, glass blur effects, and smooth animations

## 📦 Installation

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Setup Steps

1. **Navigate to the project directory**:
   ```bash
   cd asset-dashboard
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

4. **Open your browser** and navigate to:
   ```
   http://localhost:5173
   ```

## 📁 Project Structure

```
asset-dashboard/
├── index.html          # HTML entry point
├── package.json        # Project dependencies
├── vite.config.js      # Vite configuration
└── src/
    ├── main.jsx        # React entry point
    ├── App.jsx         # Main application component (includes mock data)
    └── index.css       # Global styles (dark theme)
```

## 🎨 UI Components

### Sidebar
- Collapsible navigation panel with glass-blur effect
- Search functionality for quick asset lookup
- Department filter dropdown
- Navigation menu with hover effects

### Overview Cards
- Total Systems count with online status
- Average CPU Usage across all systems
- Systems at Risk counter
- OS Distribution summary

### Asset Table
- Sortable columns: ID, Hostname, Owner, Department, OS, Status, CPU%, RAM%
- Row selection with highlight effect
- Scrollable with sticky header
- Color-coded status badges

### Details Panel
- Complete asset information (owner, department, location, last seen)
- Hardware specifications (CPU, RAM, Storage, GPU, OS)
- Real-time resource usage bars with gradient fills
- Health status badge

### Performance Charts
- **CPU Trend Chart**: Line chart showing usage over time
- **OS Distribution**: Pie chart with percentage breakdown
- Built with Recharts for smooth animations

## 🎯 Mock Data

The dashboard includes 7 sample assets representing an engineering college environment:
- **Departments**: Computer Science & Engineering, Electronics & Communication, Information Technology, Mechanical Engineering, Electrical & Electronics, Civil Engineering
- **Operating Systems**: Windows 11 Pro, Windows 10 Pro, Ubuntu 22.04 LTS, Ubuntu 20.04 LTS, CentOS 8
- **Locations**: Department-specific labs (CSE Lab, VLSI Lab, CAD Lab, AI & ML Lab, Server Rooms, etc.)
- **Owners**: Professors and faculty members (Dr., Prof., Mr./Ms. titles)
- **Hardware**: Workstations, servers, and lab computers with varied specifications
- **Health Statuses**: Good, Warning, At Risk, Offline
- **Realistic Usage**: CPU, RAM, and disk usage percentages with trend data

## 🛠️ Technologies Used

- **React 18**: Modern React with hooks
- **Vite**: Lightning-fast build tool
- **Recharts**: Composable charting library
- **CSS3**: Modern styling with gradients, animations, and glass-morphism

## 🎨 Design Features

- **Dark Theme**: Professional color scheme with #0f0f1e and #1a1a2e base colors
- **Glass Morphism**: Frosted glass effect on sidebar and cards with backdrop blur
- **Neon Accents**: Cyan (#00d4ff) and purple (#a855f7) gradient highlights
- **Smooth Animations**: Hover effects, transitions, shimmer effects on usage bars
- **Smooth Scrolling**: Auto-scroll to charts when selecting assets
- **Sticky Positioning**: Details panel and table headers stay visible while scrolling
- **Color-Coded Metrics**: 
  - Green: 0-59% (Good)
  - Yellow: 60-79% (Warning)
  - Red: 80-100% (Critical)
- **Fixed Column Layouts**: Optimized grid proportions (60/40 split for table/details)

## 📱 Responsive Breakpoints

- **Desktop**: Full 2-column layout (> 1200px)
- **Tablet**: Single column, collapsible sidebar (768px - 1200px)
- **Mobile**: Stacked layout, hidden sidebar (< 768px)
### Adding More Assets

Edit the `mockAssets` array in `src/App.jsx`:

```javascript
const mockAssets = [
  {
    id: 'WKS-001',
    hostname: 'CSE-LAB-01',
    owner: 'Dr. Rajesh Kumar',
    department: 'Computer Science & Engineering',
    os: 'Windows 11 Pro',
    status: 'Online', // Online, Offline, Warning
    cpu: 45,
    ram: 62,
    disk: 78,
    location: 'CSE Block - Lab 301',
    lastSeen: '2025-12-06 10:30 AM',
    cpuModel: 'Intel Core i7-12700K',
    cores: 12,
    ramSize: '32 GB DDR4',
    storage: '1TB NVMe SSD',
    gpu: 'NVIDIA RTX 3070',
    health: 'Good', // Good, Warning, At Risk, Offline
    cpuTrend: [
      { time: '00:00', value: 25 },
      { time: '04:00', value: 30 },
      // ... more time points
    ]
  },
  // Add more assets here
];
```,
  // Add more assets here
];
```

### Changing Theme Colors

Modify CSS variables in `src/index.css`:

```css
/* Primary colors */
--cyan: #00d4ff;
--purple: #a855f7;
--background: #0f0f1e;
--surface: #1a1a2e;
```
## 📝 Future Enhancements (API Integration)

This is currently a frontend-only dashboard. To connect to a real backend:

1. Replace `mockAssets` with API calls using `fetch` or `axios`
2. Add real-time updates with WebSockets or Server-Sent Events (SSE)
3. Implement authentication and role-based access control (faculty/admin)
4. Add data export functionality (CSV, PDF, Excel)
5. Create alert notifications for critical systems
6. Add maintenance scheduling and asset lifecycle tracking
7. Integrate with college IT management systems
8. Add historical data and trend analysis
9. Implement bulk operations and batch updates
10. Add custom reporting and dashboard customization
To preview the production build:

```bash
npm run preview
```

## 📝 Future Enhancements (API Integration)

This is currently a frontend-only dashboard. To connect to a real backend:

1. Replace `mockAssets` with API calls using `fetch` or `axios`
2. Add real-time updates with WebSockets or polling
3. Implement authentication and user management
4. Add data export functionality (CSV, PDF)
5. Create alert notifications for critical systems

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

**Developed with ⚡ by AI Assistant**
