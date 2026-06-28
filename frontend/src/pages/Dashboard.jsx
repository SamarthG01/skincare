// Import React and standard hooks
import React, { useEffect, useState } from 'react';
// Import routing hook for programmatically redirecting unauthorized users
import { useNavigate } from 'react-router-dom';
// Import Axios for API calls
import axios from 'axios';
// Import traditional CSS stylesheet (pre-Tailwind styling)
import './Dashboard.css';
// Import custom UI components
import GlassCard from '../components/GlassCard';
import Button from '../components/Button';

// Define the Dashboard component
const Dashboard = () => {
  const navigate = useNavigate();
  // State to hold the aggregate statistics and recent activity returned by the backend
  const [dashboardData, setDashboardData] = useState(null);
  // Loading state to block rendering until data is fetched
  const [loading, setLoading] = useState(true);
  // State to track which content tab is currently selected
  const [activeTab, setActiveTab] = useState('overview');
  // Retrieve the JWT token from local storage
  const token = localStorage.getItem('token');

  // Primary effect hook: fetch data when the component mounts
  useEffect(() => {
    // Security check: Immediately kick the user to the login page if they have no token
    if (!token) {
      navigate('/login');
      return;
    }

    // Trigger the data fetch
    fetchDashboardData();
  }, [token, navigate]);

  // Function to pull the comprehensive overview payload from the FastAPI backend
  const fetchDashboardData = async () => {
    try {
      const response = await axios.get('/api/dashboard/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Store the massive JSON object containing user details, stats, and history
      setDashboardData(response.data);
      // Disable loading spinner
      setLoading(false);
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
      // Disable loading spinner even if it fails, so we can render the error state
      setLoading(false);
    }
  };

  // --- Render Handling ---

  // Render a full-screen loading state if data is still fetching
  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  // Render an error message if data fetching completed but no data was returned
  if (!dashboardData) {
    return <div className="dashboard-error">Failed to load dashboard</div>;
  }

  return (
    // Main wrapper
    <div className="dashboard-container">
      {/* Header section displaying the user's name and authorization role */}
      <header className="dashboard-header">
        <h1>Welcome, {dashboardData.user.name}!</h1>
        <p className="user-role">Role: {dashboardData.user.role}</p>
      </header>

      {/* Top row: 4 critical statistics displayed as GlassCards */}
      <section className="statistics-grid">
        <GlassCard className="stat-card">
          <h3>Total Predictions</h3>
          <p className="stat-value">{dashboardData.statistics.total_predictions}</p>
          <p className="stat-subtitle">All time</p>
        </GlassCard>
        <GlassCard className="stat-card">
          <h3>Predictions (30 Days)</h3>
          <p className="stat-value">{dashboardData.statistics.predictions_last_30_days}</p>
          <p className="stat-subtitle">Recent activity</p>
        </GlassCard>
        <GlassCard className="stat-card">
          <h3>Avg Confidence</h3>
          {/* Display the average confidence percentage across all their scans */}
          <p className="stat-value">{dashboardData.statistics.average_confidence}%</p>
          <p className="stat-subtitle">Prediction accuracy</p>
        </GlassCard>
        <GlassCard className="stat-card">
          <h3>Chat Sessions</h3>
          <p className="stat-value">{dashboardData.statistics.total_chat_sessions}</p>
          <p className="stat-subtitle">Total chats</p>
        </GlassCard>
      </section>

      {/* Navigation Tabs Bar */}
      <div className="dashboard-tabs">
        {/* Each button changes the activeTab state, driving which content section is rendered below */}
        <Button 
          variant={activeTab === 'overview' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </Button>
        <Button 
          variant={activeTab === 'predictions' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('predictions')}
        >
          Predictions
        </Button>
        <Button 
          variant={activeTab === 'community' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('community')}
        >
          Community
        </Button>
        <Button 
          variant={activeTab === 'products' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('products')}
        >
          Products
        </Button>
        <Button 
          variant={activeTab === 'environment' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('environment')}
        >
          Environment
        </Button>
      </div>

      {/* Dynamic Tab Content Area */}
      <div className="dashboard-content">
        
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <section className="overview-section">
            <h2>Recent Activity</h2>
            
            {/* Sub-section: List of the most recent AI predictions */}
            <div className="activity-section">
              <h3>Recent Predictions</h3>
              {dashboardData.recent_activity.predictions.length > 0 ? (
                <div className="activity-list">
                  {dashboardData.recent_activity.predictions.map((pred) => (
                    <div key={pred.id} className="activity-item">
                      <div className="activity-icon">📸</div>
                      <div className="activity-details">
                        <h4>{pred.disease}</h4>
                        <p>Confidence: {pred.confidence}%</p>
                        <p className="activity-date">{new Date(pred.timestamp).toLocaleDateString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                // Empty state
                <p className="no-data">No predictions yet. Start by uploading an image!</p>
              )}
            </div>

            {/* Sub-section: Aggregate distribution of diseases found in their scans */}
            {/* Only renders if the dictionary has keys (meaning they've scanned at least one image) */}
            {Object.keys(dashboardData.statistics.disease_distribution).length > 0 && (
              <div className="activity-section">
                <h3>Disease Distribution (Last 30 Days)</h3>
                <div className="distribution-list">
                  {Object.entries(dashboardData.statistics.disease_distribution).map(([disease, count]) => (
                    <div key={disease} className="distribution-item">
                      <span>{disease}</span>
                      <span className="count">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PREDICTIONS GALLERY */}
        {activeTab === 'predictions' && (
          <section className="predictions-section">
            <h2>Your Predictions</h2>
            {dashboardData.recent_activity.predictions.length > 0 ? (
              // Renders as a grid of cards with the uploaded image visible
              <div className="predictions-grid">
                {dashboardData.recent_activity.predictions.map((pred) => (
                  <div key={pred.id} className="prediction-card">
                    {/* Render the actual uploaded image */}
                    <img src={pred.image_url} alt={pred.disease} className="prediction-image" />
                    <h3>{pred.disease}</h3>
                    <p className="confidence">Confidence: {pred.confidence}%</p>
                    <p className="date">{new Date(pred.timestamp).toLocaleDateString()}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="no-data">No predictions yet</p>
            )}
          </section>
        )}

        {/* TAB 3: COMMUNITY HISTORY */}
        {activeTab === 'community' && (
          <section className="community-section">
            <h2>Your Community Activity</h2>
            {/* Top row summaries */}
            <div className="community-stats">
              <div className="stat">
                <h4>Posts</h4>
                <p>{dashboardData.statistics.total_posts}</p>
              </div>
              <div className="stat">
                <h4>Comments</h4>
                <p>{dashboardData.statistics.total_comments}</p>
              </div>
            </div>
            {/* List of their actual recent posts */}
            {dashboardData.recent_activity.community_posts.length > 0 && (
              <div className="community-list">
                <h3>Recent Posts</h3>
                {dashboardData.recent_activity.community_posts.map((post) => (
                  <div key={post.id} className="community-item">
                    <h4>{post.title}</h4>
                    <p className="category">{post.category}</p>
                    <p className="likes">❤️ {post.likes} likes</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: PRODUCT ANALYSES */}
        {activeTab === 'products' && (
          <section className="products-section">
            <h2>Product Analyses</h2>
            <p>Total: {dashboardData.statistics.total_product_analyses}</p>
            {dashboardData.recent_activity.product_analyses.length > 0 ? (
              // List view of skincare products they've scanned
              <div className="products-list">
                {dashboardData.recent_activity.product_analyses.map((product) => (
                  <div key={product.id} className="product-item">
                    <h4>{product.product_name}</h4>
                    <p>Safety Score: {product.safety_score}/100</p>
                    <p className="risk-level">Risk: {product.risk_level}</p>
                    <p className="date">{new Date(product.created_at).toLocaleDateString()}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="no-data">No product analyses yet</p>
            )}
          </section>
        )}

        {/* TAB 5: ENVIRONMENTAL ALERTS */}
        {activeTab === 'environment' && (
          <section className="environment-section">
            <h2>Environmental Alerts</h2>
            {dashboardData.recent_activity.environmental_alerts.length > 0 ? (
              // List view of location-based UV/Air Quality alerts they've received
              <div className="alerts-list">
                {dashboardData.recent_activity.environmental_alerts.map((alert) => (
                  <div key={alert.id} className="alert-item">
                    <h4>{alert.location}</h4>
                    <p className="alert-message">{alert.alert_message}</p>
                    <p className="risk">Risk Score: {alert.risk_score}/100</p>
                    <p className="date">{new Date(alert.created_at).toLocaleDateString()}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="no-data">No environmental alerts yet</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
