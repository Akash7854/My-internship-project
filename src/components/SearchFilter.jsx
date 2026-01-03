import { useState, useEffect, useRef } from 'react';
import { Search, X, Server, Activity, HardDrive, Cpu, TrendingUp, MapPin, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import './SearchFilter.css';

const SearchFilter = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState(null);
  const searchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const delayDebounce = setTimeout(async () => {
      if (searchTerm.trim().length >= 2) {
        setIsLoading(true);
        setError(null);
        try {
          const response = await api.searchDevices(searchTerm);
          setResults(response.results || []);
          setIsOpen(true);
        } catch (err) {
          console.error('Search error:', err);
          setError(err.message);
          setResults([]);
        } finally {
          setIsLoading(false);
        }
      } else {
        setResults([]);
        setIsOpen(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchTerm]);

  const handleClear = () => {
    setSearchTerm('');
    setResults([]);
    setIsOpen(false);
    setError(null);
  };

  const handleResultClick = (result) => {
    navigate(`/organization/${result.organization.toLowerCase()}`);
    setIsOpen(false);
    setSearchTerm('');
  };

  const getStatusColor = (status) => {
    return status === 'online' ? 'var(--success)' : 'var(--danger)';
  };

  const getHealthColor = (health) => {
    switch (health) {
      case 'good': return 'var(--success)';
      case 'warning': return 'var(--warning)';
      case 'critical': return 'var(--danger)';
      default: return 'var(--text-tertiary)';
    }
  };

  const highlightMatch = (text, search) => {
    if (!search) return text;
    const parts = text.split(new RegExp(`(${search})`, 'gi'));
    return parts.map((part, i) => 
      part.toLowerCase() === search.toLowerCase() 
        ? <mark key={i} className="search-highlight">{part}</mark> 
        : part
    );
  };

  return (
    <div className="search-filter-container" ref={searchRef}>
      <div className="search-input-wrapper">
        <Search className="search-icon" size={20} />
        <input
          type="text"
          className="search-input"
          placeholder="Search devices, components, departments..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
        />
        {searchTerm && (
          <button className="search-clear" onClick={handleClear}>
            <X size={16} />
          </button>
        )}
        {isLoading && <div className="search-spinner"></div>}
      </div>

      {isOpen && (searchTerm.length >= 2) && (
        <div className="search-results">
          {error && (
            <div className="search-error">
              <p>❌ {error}</p>
            </div>
          )}

          {!error && results.length === 0 && !isLoading && (
            <div className="search-empty">
              <Server size={32} />
              <p>No devices or components found</p>
              <span>Try a different search term</span>
            </div>
          )}

          {!error && results.length > 0 && (
            <>
              <div className="search-header">
                <span>{results.length} result{results.length !== 1 ? 's' : ''} found</span>
              </div>
              <div className="search-results-list">
                {results.map((result, index) => (
                  <div
                    key={`${result.organization}-${result.hostname}-${index}`}
                    className="search-result-item"
                    onClick={() => handleResultClick(result)}
                  >
                    <div className="result-header">
                      <div className="result-title">
                        <Server size={16} />
                        <span className="result-hostname">
                          {highlightMatch(result.hostname, searchTerm)}
                        </span>
                      </div>
                      <div className="result-badges">
                        <span 
                          className="result-status-badge"
                          style={{ 
                            backgroundColor: `${getStatusColor(result.status)}22`,
                            color: getStatusColor(result.status),
                            border: `1px solid ${getStatusColor(result.status)}`
                          }}
                        >
                          {result.status}
                        </span>
                        <span 
                          className="result-health-badge"
                          style={{ 
                            backgroundColor: `${getHealthColor(result.health)}22`,
                            color: getHealthColor(result.health),
                            border: `1px solid ${getHealthColor(result.health)}`
                          }}
                        >
                          {result.health}
                        </span>
                      </div>
                    </div>

                    <div className="result-organization">
                      <Building2 size={14} />
                      <span>{result.organization}</span>
                    </div>

                    <div className="result-details">
                      <div className="result-detail">
                        <MapPin size={14} />
                        <span>
                          {highlightMatch(result.department, searchTerm)} • Floor {highlightMatch(result.floor, searchTerm)}
                        </span>
                      </div>
                    </div>

                    <div className="result-metrics">
                      <div className="result-metric">
                        <Cpu size={14} style={{ color: 'var(--primary)' }} />
                        <span>CPU: {result.cpu}%</span>
                      </div>
                      <div className="result-metric">
                        <Activity size={14} style={{ color: 'var(--secondary)' }} />
                        <span>MEM: {result.memory}%</span>
                      </div>
                      <div className="result-metric">
                        <HardDrive size={14} style={{ color: 'var(--warning)' }} />
                        <span>DISK: {result.disk}%</span>
                      </div>
                      <div className="result-metric">
                        <TrendingUp size={14} style={{ color: 'var(--success)' }} />
                        <span>{result.uptime}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchFilter;
