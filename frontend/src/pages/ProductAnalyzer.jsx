// Import React and hooks
import React, { useState, useEffect } from 'react';
// Import Axios for connecting to the product analysis API endpoints
import axios from 'axios';
// Import CSS stylesheet (This page still relies on standard CSS instead of Tailwind)
import './ProductAnalyzer.css';
// Import custom UI components
import InputField from '../components/InputField';
import TextAreaField from '../components/TextAreaField';

// ------------------------------------------------------------------------------------------------
// Main Component: ProductAnalyzer
// Allows users to input skincare products and their ingredients for a safety analysis based on skin type
// ------------------------------------------------------------------------------------------------
const ProductAnalyzer = () => {
  // Form state
  const [productName, setProductName] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [skinType, setSkinType] = useState('normal');
  
  // App state
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  
  // History state
  const [analysisHistory, setAnalysisHistory] = useState([]);
  
  // Tab state to toggle between 'analyze' and 'history'
  const [activeTab, setActiveTab] = useState('analyze');
  
  // Grab token directly from local storage
  const token = localStorage.getItem('token');

  // Effect hook: Fetch history only if the user navigates to the history tab and is logged in
  useEffect(() => {
    if (activeTab === 'history' && token) {
      fetchAnalysisHistory();
    }
  }, [activeTab, token]);

  // Function to pull the list of past product analyses from the database
  const fetchAnalysisHistory = async () => {
    try {
      const response = await axios.get('/products/history', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAnalysisHistory(response.data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  // Handler for submitting a new product for analysis
  const handleAnalyzeProduct = async (e) => {
    // Prevent default form reload
    e.preventDefault();
    
    // Basic validation
    if (!productName.trim() || !ingredients.trim()) {
      setError('Please fill in all fields');
      return;
    }

    // Reset states
    setLoading(true);
    setError('');
    setResults(null);

    try {
      // POST request to the analyzer endpoint
      const response = await axios.post('/products/analyze', {
        product_name: productName,
        ingredients: ingredients,
        skin_type: skinType
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Update state with the analysis JSON payload
      setResults(response.data);
      // Clear the form inputs on success
      setProductName('');
      setIngredients('');
    } catch (err) {
      // Show backend error if available, else generic error
      setError(err.response?.data?.detail || 'Failed to analyze product. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Helper function to map risk strings to CSS class names defined in ProductAnalyzer.css
  const getRiskColor = (riskLevel) => {
    switch (riskLevel) {
      case 'Safe':
        return 'safe';
      case 'Low Risk':
        return 'low-risk';
      case 'Medium Risk':
        return 'medium-risk';
      case 'High Risk':
        return 'high-risk';
      default:
        return 'neutral';
    }
  };

  // Helper function (currently just passes the score through, but could be used to format it)
  const getSafetyPercentage = (score) => {
    return score;
  };

  return (
    // Main container using standard CSS classes
    <div className="product-analyzer-container">
      
      {/* Header */}
      <header className="analyzer-header">
        <h1>🧴 Product Safety Analyzer</h1>
        <p>Analyze the safety of skincare and cosmetic products</p>
      </header>

      {/* Tab Navigation */}
      <div className="analyzer-tabs">
        <button
          className={`tab ${activeTab === 'analyze' ? 'active' : ''}`}
          onClick={() => setActiveTab('analyze')}
        >
          Analyze Product
        </button>
        <button
          className={`tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Analysis History
        </button>
      </div>

      <div className="analyzer-content">
        
        {/* --- TAB 1: ANALYZE --- */}
        {activeTab === 'analyze' && (
          <section className="analyze-section">
            
            {/* Input Form */}
            <form onSubmit={handleAnalyzeProduct} className="analyzer-form">
              <div className="form-group">
                <InputField
                  id="productName"
                  label="Product Name"
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g., CeraVe Moisturizing Cream"
                  className="form-input"
                  disabled={loading}
                />
              </div>

              <div className="form-group">
                <label htmlFor="skinType">Your Skin Type</label>
                <select
                  id="skinType"
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  className="form-input"
                  disabled={loading}
                >
                  <option value="normal">Normal</option>
                  <option value="oily">Oily</option>
                  <option value="dry">Dry</option>
                  <option value="combination">Combination</option>
                  <option value="sensitive">Sensitive</option>
                </select>
              </div>

              <div className="form-group">
                <TextAreaField
                  id="ingredients"
                  label="Ingredients List (comma-separated)"
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                  placeholder="e.g., Water, Glycerin, Cetyl Alcohol, Niacinamide, Ceramide NP..."
                  className="form-textarea"
                  rows={6}
                  disabled={loading}
                />
              </div>

              {/* Error message display */}
              {error && (
                <div className="error-message">
                  ⚠️ {error}
                </div>
              )}

              {/* Submit button with loading state text */}
              <button
                type="submit"
                className="submit-button"
                disabled={loading || !productName.trim() || !ingredients.trim()}
              >
                {loading ? 'Analyzing...' : 'Analyze Product'}
              </button>
            </form>

            {/* Analysis Results Display */}
            {results && (
              <div className="results-section">
                <h2>Analysis Results</h2>

                <div className="product-summary">
                  <h3>{results.product_name}</h3>
                  <p className="skin-type">Analyzed for: {skinType} skin</p>
                </div>

                {/* Circular Score Badge */}
                <div className="safety-card">
                  <h3>Safety Score</h3>
                  <div className="score-display">
                    <div className="score-circle">
                      <div className="score-number">{results.safety_score}</div>
                      <div className="score-label">/ 100</div>
                    </div>
                  </div>
                </div>

                {/* Risk Level Badge and Description */}
                <div className={`risk-card risk-${getRiskColor(results.risk_level)}`}>
                  <h3>Risk Level</h3>
                  <p className="risk-badge">{results.risk_level}</p>
                  <div className="risk-description">
                    {/* Render static text based on the dynamic risk string */}
                    {results.risk_level === 'Safe' && 'This product appears to be safe for use.'}
                    {results.risk_level === 'Low Risk' && 'Minimal risk. Generally safe for most people.'}
                    {results.risk_level === 'Medium Risk' && 'Use caution. May cause irritation for sensitive skin.'}
                    {results.risk_level === 'High Risk' && 'High risk. May cause serious reactions. Consult a dermatologist.'}
                  </div>
                </div>

                {/* Skin Types List */}
                <div className="suitability-card">
                  <h3>Suitable for Skin Types</h3>
                  <div className="skin-types-list">
                    {/* Parse the JSON string stored in the DB back into a JS array to map over it */}
                    {results.skin_type_suitability ? (
                      JSON.parse(results.skin_type_suitability).map((type, idx) => (
                        <span key={idx} className="skin-type-badge">{type}</span>
                      ))
                    ) : (
                      <p className="no-data">Information not available</p>
                    )}
                  </div>
                </div>

                {/* Side Effects List */}
                {results.side_effects && JSON.parse(results.side_effects).length > 0 && (
                  <div className="warnings-card">
                    <h3>⚠️ Potential Side Effects</h3>
                    <ul className="side-effects-list">
                      {/* Parse the JSON string into an array and map into list items */}
                      {JSON.parse(results.side_effects).map((effect, idx) => (
                        <li key={idx}>{effect}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Static Disclaimer */}
                <div className="disclaimer">
                  <p>
                    ℹ️ This analysis is for informational purposes only. 
                    For persistent skin reactions, consult a dermatologist.
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* --- TAB 2: HISTORY --- */}
        {activeTab === 'history' && (
          <section className="history-section">
            <h2>Your Analysis History</h2>
            {analysisHistory.length > 0 ? (
              // List of previously analyzed products
              <div className="history-list">
                {analysisHistory.map((analysis) => (
                  <div key={analysis.id} className="history-item">
                    <div className="history-header">
                      <h3>{analysis.product_name}</h3>
                      {/* Dynamic risk badge */}
                      <span className={`risk-badge risk-${getRiskColor(analysis.risk_level)}`}>
                        {analysis.risk_level}
                      </span>
                    </div>
                    <div className="history-details">
                      <div className="detail-item">
                        <span className="label">Safety Score:</span>
                        <span className="value">{analysis.safety_score}/100</span>
                      </div>
                      <div className="detail-item">
                        <span className="label">Analyzed:</span>
                        <span className="value">{new Date(analysis.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              // Empty state
              <div className="no-history">
                <p>No analyses yet. Start by analyzing a product!</p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default ProductAnalyzer;
