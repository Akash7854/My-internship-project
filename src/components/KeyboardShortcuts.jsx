import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Keyboard, Search, Home, RefreshCw, Download, Moon, HelpCircle } from 'lucide-react';
import './KeyboardShortcuts.css';

const shortcuts = [
  { keys: ['Ctrl', 'K'], description: 'Quick search', icon: <Search size={16} /> },
  { keys: ['Ctrl', 'H'], description: 'Go to dashboard', icon: <Home size={16} /> },
  { keys: ['Ctrl', 'R'], description: 'Refresh data', icon: <RefreshCw size={16} /> },
  { keys: ['Ctrl', 'E'], description: 'Export to CSV', icon: <Download size={16} /> },
  { keys: ['Ctrl', 'D'], description: 'Toggle dark/light mode', icon: <Moon size={16} /> },
  { keys: ['Ctrl', '/'], description: 'Show shortcuts', icon: <HelpCircle size={16} /> },
  { keys: ['Esc'], description: 'Close modal/dialog', icon: <X size={16} /> },
  { keys: ['↑', '↓'], description: 'Navigate lists', icon: <Keyboard size={16} /> },
  { keys: ['Enter'], description: 'Select/confirm', icon: <Keyboard size={16} /> },
];

const KeyboardShortcuts = ({ isOpen, onClose }) => {
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleEscape);
      return () => window.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="shortcuts-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="shortcuts-modal"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shortcuts-header">
              <div className="shortcuts-title">
                <Keyboard size={24} />
                <h2>Keyboard Shortcuts</h2>
              </div>
              <button className="shortcuts-close" onClick={onClose}>
                <X size={20} />
              </button>
            </div>

            <div className="shortcuts-content">
              <p className="shortcuts-description">
                Use these keyboard shortcuts to navigate faster
              </p>

              <div className="shortcuts-list">
                {shortcuts.map((shortcut, index) => (
                  <motion.div
                    key={index}
                    className="shortcut-item"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                  >
                    <div className="shortcut-icon">{shortcut.icon}</div>
                    <span className="shortcut-description">{shortcut.description}</span>
                    <div className="shortcut-keys">
                      {shortcut.keys.map((key, i) => (
                        <span key={i}>
                          <kbd>{key}</kbd>
                          {i < shortcut.keys.length - 1 && <span className="key-separator">+</span>}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="shortcuts-footer">
              <span>Press <kbd>Esc</kbd> to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default KeyboardShortcuts;
