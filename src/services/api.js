// API service for fetching data from backend
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

class ApiService {
  async fetchData(endpoint) {
    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data;
    } catch (error) {
      // Only log errors for critical endpoints, not optional ones
      if (!endpoint.includes('/trend')) {
        console.error(`❌ Error fetching ${endpoint}:`, error);
      }
      throw error;
    }
  }

  // Dashboard summary data - with organization parameter
  async getSummary(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/summary`);
  }

  // All hosts data for devices table
  async getHosts(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/hosts`);
  }

  // Operating system distribution
  async getOsDistribution(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/os-distribution`);
  }

  // Labs/locations data
  async getLabs(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/labs`);
  }

  // Recent alarms/alerts
  async getAlarms(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/alarms/recent`);
  }

  // Alarm trend data for Analytics tab
  async getAlarmTrend(organization, timeRange = '7d') {
    try {
      const org = organization || 'MCE';
      return await this.fetchData(`/${org.toLowerCase()}/alarms/trend?range=${timeRange}`);
    } catch (error) {
      console.error('Alarm trend fetch error:', error);
      return [];
    }
  }

  // Dynamic topology data (layer map - detailed view)
  async getTopology(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/topology`);
  }

  // Business topology data (department level view)
  async getBusinessTopology(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/business-topology`);
  }

  // Layer map data
  async getLayers(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/layers`);
  }

  // Interface metrics
  async getInterfaces(organization) {
    const org = organization || 'MCE';
    return this.fetchData(`/${org.toLowerCase()}/interfaces`);
  }

  // Bandwidth utilization data
  async getBandwidth(organization) {
    if (!organization || organization.toUpperCase() === 'MCE') {
      return this.fetchData('/mce/bandwidth');
    }
    return this.fetchData(`/bandwidth?org=${organization}`);
  }

  // Trend data for 24h chart (optional endpoint)
  async getTrendData(organization, timeRange = '24h') {
    try {
      if (!organization || organization.toUpperCase() === 'MCE') {
        return await this.fetchData(`/mce/trend?range=${timeRange}`);
      }
      return await this.fetchData(`/trend?org=${organization}&range=${timeRange}`);
    } catch (error) {
      // Silently return empty array if trend endpoint not available
      return [];
    }
  }
}

export default new ApiService();