import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, X, RefreshCw, Download, Search, 
  Settings, Moon, Sun, HelpCircle, Home,
  Bell, Zap, BarChart3, MapPin
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './QuickActions.css';

const QuickActions = ({ onExport, onRefresh, onToggleTheme, theme, onShowShortcuts }) => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  // Close on Escape
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const actions = [
    {
      icon: <Home size={20} />,
      label: 'Dashboard',
      color: '#8b5cf6',
      onClick: () => { navigate('/dashboard'); setIsOpen(false); }
    },
    {
      icon: <RefreshCw size={20} />,
      label: 'Refresh Data',
      color: '#10b981',
      onClick: () => { onRefresh?.(); setIsOpen(false); }
    },
    {
      icon: <Download size={20} />,
      label: 'Export CSV',
      color: '#3b82f6',
      onClick: () => { onExport?.(); setIsOpen(false); }
    },
    {
      icon: theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />,
      label: theme === 'dark' ? 'Light Mode' : 'Dark Mode',
      color: '#f59e0b',
      onClick: () => { onToggleTheme?.(); setIsOpen(false); }
    },
    {
      icon: <HelpCircle size={20} />,
      label: 'Shortcuts',
      color: '#ec4899',
      onClick: () => { onShowShortcuts?.(); setIsOpen(false); }
    }
  ];

  return (
    <div className="quick-actions-container">
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              className="quick-actions-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              className="quick-actions-menu"
              initial={{ opacity: 0, scale: 0.8, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 20 }}
            >
              {actions.map((action, index) => (
                <motion.button
                  key={action.label}
                  className="quick-action-item"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={action.onClick}
                  style={{ '--action-color': action.color }}
                >
                  <span className="quick-action-icon" style={{ background: action.color }}>
                    {action.icon}
                  </span>
                  <span className="quick-action-label">{action.label}</span>
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <motion.button
        className={`quick-actions-fab ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
      >
        <motion.div
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ duration: 0.2 }}
        >
          {isOpen ? <X size={24} /> : <Zap size={24} />}
        </motion.div>
      </motion.button>
    </div>
  );
};

export default QuickActions;
