import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import OrganizationsOverview from './pages/OrganizationsOverview';
import OrganizationDashboard from './pages/OrganizationDashboard';
import SystemDetail from './pages/SystemDetail';
import DeviceDetail from './pages/DeviceDetail';
import ThemeSwitcher from './components/ThemeSwitcher';
import './index.css';

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const isAuthenticated = localStorage.getItem('isAuthenticated') === 'true';
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route 
          path="/dashboard" 
          element={
            <ProtectedRoute>
              <OrganizationsOverview />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/organization/:organization" 
          element={
            <ProtectedRoute>
              <OrganizationDashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/organization/:organization/systems" 
          element={
            <ProtectedRoute>
              <SystemDetail />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/device/:organization/:deviceId" 
          element={
            <ProtectedRoute>
              <DeviceDetail />
            </ProtectedRoute>
          } 
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
