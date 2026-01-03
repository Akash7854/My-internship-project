import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Clock, Pause, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import './AutoRefreshControl.css';

const REFRESH_INTERVALS = [
  { value: 0, label: 'Off' },
  { value: 10, label: '10s' },
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 300, label: '5m' },
];

const AutoRefreshControl = ({ onRefresh, defaultInterval = 30 }) => {
  const [interval, setInterval] = useState(() => {
    const saved = localStorage.getItem('noc-refresh-interval');
    return saved ? parseInt(saved) : defaultInterval;
  });
  const [isPaused, setIsPaused] = useState(false);
  const [countdown, setCountdown] = useState(interval);
  const [isOpen, setIsOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Save interval to localStorage
  useEffect(() => {
    localStorage.setItem('noc-refresh-interval', interval.toString());
    setCountdown(interval);
  }, [interval]);

  // Countdown and refresh logic
  useEffect(() => {
    if (interval === 0 || isPaused) return;

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          handleRefresh();
          return interval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [interval, isPaused]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await onRefresh?.();
    setTimeout(() => setIsRefreshing(false), 500);
    setCountdown(interval);
  }, [onRefresh, interval]);

  const handleManualRefresh = () => {
    handleRefresh();
  };

  const formatTime = (seconds) => {
    if (seconds >= 60) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    }
    return `${seconds}s`;
  };

  return (
    <div className="auto-refresh-control">
      <div className="refresh-main" onClick={() => setIsOpen(!isOpen)}>
        <motion.div 
          className={`refresh-icon ${isRefreshing ? 'spinning' : ''}`}
          animate={isRefreshing ? { rotate: 360 } : {}}
          transition={{ duration: 0.5, ease: 'linear' }}
        >
          <RefreshCw size={16} />
        </motion.div>
        
        {interval > 0 && !isPaused ? (
          <span className="refresh-countdown">{formatTime(countdown)}</span>
        ) : (
          <span className="refresh-status">{isPaused ? 'Paused' : 'Manual'}</span>
        )}
        
        <Clock size={14} className="refresh-clock" />
      </div>

      {isOpen && (
        <motion.div 
          className="refresh-dropdown"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="refresh-dropdown-header">
            <span>Auto-refresh interval</span>
            {interval > 0 && (
              <button 
                className="refresh-pause-btn"
                onClick={(e) => { e.stopPropagation(); setIsPaused(!isPaused); }}
              >
                {isPaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
            )}
          </div>
          
          <div className="refresh-options">
            {REFRESH_INTERVALS.map(opt => (
              <button
                key={opt.value}
                className={`refresh-option ${interval === opt.value ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setInterval(opt.value);
                  setIsPaused(false);
                  setIsOpen(false);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button 
            className="refresh-now-btn"
            onClick={(e) => { e.stopPropagation(); handleManualRefresh(); setIsOpen(false); }}
          >
            <RefreshCw size={14} />
            Refresh Now
          </button>
        </motion.div>
      )}
    </div>
  );
};

export default AutoRefreshControl;
