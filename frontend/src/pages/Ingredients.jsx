// Import React and standard state hook
import React, { useState } from 'react';
// Import Axios for interacting with the backend NLP analysis endpoints
import axios from 'axios';
// Import global auth store to pull JWT token
import { useAuthStore } from '../store/authStore';
// Import Lucide icons for UI embellishment and status indicators
import { Beaker, CheckCircle2, AlertTriangle, Flame, Skull, ShieldAlert, Loader2, Search } from 'lucide-react';
// Import custom GlassCard component for consistent layout styling
import GlassCard from '../components/GlassCard';

// ------------------------------------------------------------------------------------------------
// Main Component: Ingredients
// Allows users to paste a comma-separated list of cosmetic ingredients and receive an AI safety breakdown
// ------------------------------------------------------------------------------------------------
export default function Ingredients() {
  // Extract token for authenticated API requests
  const { token } = useAuthStore();
  
  // State for the raw text input from the textarea
  const [text, setText] = useState('');
  // State to hold the parsed array of analyzed ingredients returned from the backend
  const [results, setResults] = useState(null);
  // Loading state to block repeated submissions and show spinners
  const [loading, setLoading] = useState(false);
  // Error state for displaying API failures to the user
  const [error, setError] = useState('');

  // Primary form submission handler
  const analyzeIngredients = async (e) => {
    // Prevent default browser form reload
    e.preventDefault();
    // Do nothing if input is empty or just whitespace
    if (!text.trim()) return;

    // Reset states before making the request
    setLoading(true);
    setError('');
    setResults(null);

    try {
      // POST the raw string to the FastAPI backend
      const res = await axios.post("/api/ingredients/analyze", 
        { ingredients_text: text },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      // The backend returns an object with an 'analysis' array containing {name, status, reason} objects
      setResults(res.data.analysis);
    } catch (err) {
      console.error(err);
      // Extract specific backend validation error or use generic fallback
      setError(err.response?.data?.detail || "Failed to analyze ingredients. Please try again.");
    } finally {
      // Always clear loading state
      setLoading(false);
    }
  };

  // Helper function to map backend status strings to Tailwind CSS classes
  const getStatusColor = (status) => {
    // Normalizing the string just in case the AI model returns varying cases
    switch(status.toLowerCase()) {
      case 'safe': return 'text-success bg-success/10 border border-success/20'; // Green
      case 'comedogenic': return 'text-warning bg-warning/10 border border-warning/20'; // Yellow
      case 'irritant': return 'text-orange-500 bg-orange-500/10 border border-orange-500/20'; // Orange
      case 'toxic': return 'text-error bg-error/10 border border-error/20'; // Red
      default: return 'text-text-secondary bg-surface border border-border'; // Gray fallback
    }
  };

  // Helper function to map backend status strings to specific Lucide SVG icons
  const getStatusIcon = (status) => {
    switch(status.toLowerCase()) {
      case 'safe': return <CheckCircle2 className="w-5 h-5 text-success" />;
      case 'comedogenic': return <AlertTriangle className="w-5 h-5 text-warning" />;
      case 'irritant': return <Flame className="w-5 h-5 text-orange-500" />;
      case 'toxic': return <Skull className="w-5 h-5 text-error" />;
      default: return <ShieldAlert className="w-5 h-5 text-text-secondary" />;
    }
  };

  return (
    // Main full-height page wrapper
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      {/* Content wrapper centered with max-width */}
      <div className="max-w-3xl mx-auto w-full relative z-10">
        
        {/* Page Header */}
        <div className="mb-8 mt-4 text-center animate-fade-in-up">
          {/* Decorative Icon Circle */}
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-surface shadow-sm border border-border text-accent mb-4">
            <Beaker className="w-6 h-6" />
          </div>
          <h1 className="text-3xl md:text-4xl font-semibold text-text-primary tracking-tight mb-3">Formula Analyzer</h1>
          <p className="text-base text-text-secondary max-w-2xl mx-auto">
            Input product compounds for AI-driven clinical safety classification. Ensure your skincare is safe.
          </p>
        </div>

        {/* Input Section wrapped in GlassCard */}
        {/* Added inline style delay to stagger the fade-in animation */}
        <GlassCard className="mb-8 animate-fade-in-up !p-6" style={{ animationDelay: '0.1s' }}>
          <label className="block text-[13px] font-medium text-text-secondary uppercase tracking-wider mb-3">
            Ingredients List
          </label>
          <form onSubmit={analyzeIngredients} className="space-y-4">
            {/* Custom styled textarea container with focus states */}
            <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden transition-all duration-300 focus-within:ring-1 focus-within:ring-accent focus-within:border-accent">
              <textarea
                className="w-full p-4 bg-transparent border-none focus:outline-none focus:ring-0 text-text-primary placeholder-text-tertiary text-sm min-h-[140px] resize-y leading-relaxed custom-scrollbar"
                placeholder="e.g. Water, Glycerin, Niacinamide, Isopropyl Myristate..."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
            
            {/* Conditionally render error alert box */}
            {error && (
              <div className="p-4 bg-error/10 border border-error/20 rounded-xl flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-error flex-shrink-0" />
                <span className="text-sm font-medium text-error">{error}</span>
              </div>
            )}

            {/* Submit Button aligned to the right */}
            <div className="flex justify-end">
              <button
                type="submit"
                // Disable button if loading or text is empty
                disabled={loading || !text.trim()}
                className="premium-btn py-3 px-6 rounded-xl flex items-center gap-2 text-sm disabled:opacity-50"
              >
                {/* Conditionally render loading spinner or magnifying glass icon */}
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    Analyze Formula
                  </>
                )}
              </button>
            </div>
          </form>
        </GlassCard>

        {/* Dynamic Results Area */}
        {results && (
          <div className="mt-8 animate-fade-in-up">
            
            {/* Results Header: Shows summary counts */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-text-secondary uppercase tracking-wider">
                Analysis Report
              </h2>
              {/* Count badges for Safe vs Flagged ingredients */}
              <div className="flex gap-3 text-xs font-medium uppercase tracking-wider">
                <span className="text-success">
                  {results.filter(r => r.status.toLowerCase() === 'safe').length} Safe
                </span>
                <span className="text-black/20">•</span>
                <span className="text-error">
                  {results.filter(r => r.status.toLowerCase() !== 'safe').length} Flagged
                </span>
              </div>
            </div>

            {/* List of analyzed ingredients */}
            <GlassCard className="!p-0 overflow-hidden">
              <ul className="divide-y divide-border">
                {/* Map through the results array to render each item */}
                {results.map((item, idx) => (
                  <li 
                    key={idx} 
                    className="p-5 flex flex-col sm:flex-row sm:items-start gap-4 transition-colors hover:bg-surface-hover"
                  >
                    {/* Left Column: Icon and Status Badge */}
                    <div className="flex-shrink-0 flex items-center gap-3 sm:w-48 mt-0.5">
                      {getStatusIcon(item.status)}
                      <span className={`inline-flex items-center px-2 py-1 rounded text-[11px] font-semibold uppercase tracking-wider ${getStatusColor(item.status)}`}>
                        {item.status}
                      </span>
                    </div>
                    {/* Right Column: Name and Explanation */}
                    <div className="flex-1">
                      <h3 className="text-base font-semibold text-text-primary mb-1 capitalize">
                        {item.name}
                      </h3>
                      <p className="text-text-secondary text-sm leading-relaxed">
                        {item.reason}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </GlassCard>
          </div>
        )}
      </div>
    </div>
  );
}
