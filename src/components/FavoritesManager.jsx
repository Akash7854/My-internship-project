import { useState, useEffect, createContext, useContext } from 'react';
import { Star } from 'lucide-react';
import './FavoritesManager.css';

// Favorites Context
const FavoritesContext = createContext(null);

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
};

// Favorites Provider
export const FavoritesProvider = ({ children }) => {
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('noc-favorites');
      return saved ? JSON.parse(saved) : { organizations: [], devices: [] };
    } catch (e) {
      console.error('Error parsing favorites from localStorage:', e);
      return { organizations: [], devices: [] };
    }
  });

  useEffect(() => {
    localStorage.setItem('noc-favorites', JSON.stringify(favorites));
  }, [favorites]);

  const toggleOrganization = (orgName) => {
    setFavorites(prev => {
      const exists = prev.organizations.includes(orgName);
      return {
        ...prev,
        organizations: exists
          ? prev.organizations.filter(o => o !== orgName)
          : [...prev.organizations, orgName]
      };
    });
  };

  const toggleDevice = (deviceId, orgName) => {
    const key = `${orgName}:${deviceId}`;
    setFavorites(prev => {
      const exists = prev.devices.includes(key);
      return {
        ...prev,
        devices: exists
          ? prev.devices.filter(d => d !== key)
          : [...prev.devices, key]
      };
    });
  };

  const isOrganizationFavorite = (orgName) => {
    return favorites.organizations.includes(orgName);
  };

  const isDeviceFavorite = (deviceId, orgName) => {
    return favorites.devices.includes(`${orgName}:${deviceId}`);
  };

  const getFavoriteOrganizations = () => favorites.organizations;
  const getFavoriteDevices = () => favorites.devices;

  return (
    <FavoritesContext.Provider value={{
      favorites,
      toggleOrganization,
      toggleDevice,
      isOrganizationFavorite,
      isDeviceFavorite,
      getFavoriteOrganizations,
      getFavoriteDevices
    }}>
      {children}
    </FavoritesContext.Provider>
  );
};

// Favorite Star Button Component
export const FavoriteButton = ({ 
  type = 'organization', 
  id, 
  orgName,
  size = 18,
  showLabel = false 
}) => {
  const { 
    isOrganizationFavorite, 
    isDeviceFavorite, 
    toggleOrganization, 
    toggleDevice 
  } = useFavorites();

  const isFavorite = type === 'organization' 
    ? isOrganizationFavorite(id)
    : isDeviceFavorite(id, orgName);

  const handleClick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (type === 'organization') {
      toggleOrganization(id);
    } else {
      toggleDevice(id, orgName);
    }
  };

  return (
    <button 
      className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
      onClick={handleClick}
      title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
    >
      <Star size={size} fill={isFavorite ? 'currentColor' : 'none'} />
      {showLabel && <span>{isFavorite ? 'Favorited' : 'Add to favorites'}</span>}
    </button>
  );
};

export default FavoritesProvider;
