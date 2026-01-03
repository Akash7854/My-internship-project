import { useParams, useNavigate } from 'react-router-dom';
import NOCDashboard from '../NOCDashboard_Professional';
import '../NOCDashboard_Professional.css';

const OrganizationDashboard = () => {
  const { organization } = useParams();
  const navigate = useNavigate();

  const handleBackToOverview = () => {
    navigate('/');
  };

  return (
    <div>
      <div style={{
        position: 'fixed',
        top: '10px',
        left: '10px',
        zIndex: 1000
      }}>
        <button
          onClick={handleBackToOverview}
          style={{
            padding: '0.75rem 1.5rem',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontWeight: '600',
            cursor: 'pointer',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
            transition: 'all 0.3s ease'
          }}
          onMouseEnter={(e) => {
            e.target.style.opacity = '0.9';
            e.target.style.transform = 'translateX(-5px)';
          }}
          onMouseLeave={(e) => {
            e.target.style.opacity = '1';
            e.target.style.transform = 'translateX(0)';
          }}
        >
          ← Back to All Organizations
        </button>
      </div>
      <NOCDashboard organization={organization} />
    </div>
  );
};

export default OrganizationDashboard;
