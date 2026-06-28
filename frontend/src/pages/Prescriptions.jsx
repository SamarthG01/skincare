// Import React and lifecycle hooks
import React, { useState, useEffect } from 'react';
// Import global authentication store
import { useAuthStore } from '../store/authStore';
// Import routing hook for unauthenticated redirects
import { useNavigate } from 'react-router-dom';
// Import Axios for interacting with the backend API
import axios from 'axios';
// Import custom UI component for consistent card styling
import GlassCard from '../components/GlassCard';

// ------------------------------------------------------------------------------------------------
// Main Component: Prescriptions
// Allows patients to view a grid of their received prescriptions and print them as PDFs
// ------------------------------------------------------------------------------------------------
export default function Prescriptions() {
  // Extract auth status and JWT token
  const { isAuthenticated, token } = useAuthStore();
  const navigate = useNavigate();
  
  // State to hold the array of prescription objects returned by the backend
  const [prescriptions, setPrescriptions] = useState([]);
  // Loading state to display skeleton/spinner during API fetch
  const [loading, setLoading] = useState(true);

  // Primary effect hook: Security check and data fetch on mount
  useEffect(() => {
    // Hard security redirect: If user is not logged in, bounce them to the login page
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    // Fetch the prescriptions
    fetchData();
  }, [isAuthenticated, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Function to pull all prescriptions linked to the currently authenticated patient
  const fetchData = async () => {
    try {
      setLoading(true);
      // GET request to the secure patient prescription endpoint
      const res = await axios.get('http://127.0.0.1:8000/prescriptions/patient', {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Update state with the returned array
      setPrescriptions(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      // Always clear the loading state regardless of success/failure
      setLoading(false);
    }
  };

  // Function to generate a printable "PDF" view of a specific prescription
  // It works by opening a new browser tab, writing raw HTML/CSS into it, and calling window.print()
  const printPrescription = (rx) => {
    // Open a new blank browser tab
    const win = window.open('', '_blank');
    // Write the HTML document into the new tab
    win.document.write(`
      <html>
        <head>
          <title>Prescription #${rx.id}</title>
          <style>
            /* Basic styling for the printed document to make it look like a formal medical Rx */
            body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
            .header { border-bottom: 2px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
            .doc-info { float: right; text-align: right; }
            .rx-title { font-size: 24px; color: #2563eb; font-weight: bold; }
            .date { color: #666; margin-top: 10px; }
            .section { margin-bottom: 30px; }
            .section h3 { border-bottom: 1px solid #ccc; padding-bottom: 5px; }
            .footer { margin-top: 50px; font-size: 12px; color: #888; text-align: center; border-top: 1px solid #eee; padding-top: 20px; }
            pre { font-family: inherit; white-space: pre-wrap; background: #f9fafb; padding: 15px; border-radius: 8px; border: 1px solid #e5e7eb; }
          </style>
        </head>
        <body>
          <!-- Header containing Clinic info and Date -->
          <div class="header">
            <div class="doc-info">
              <strong>Skin Disease AI Platform</strong><br>
              Dr. ID: ${rx.doctor_id}
            </div>
            <div class="rx-title">Prescription</div>
            <div class="date">Date: ${new Date(rx.created_at).toLocaleDateString()}</div>
          </div>
          
          <!-- Patient Details -->
          <div class="section">
            <h3>Patient ID</h3>
            <p>${rx.patient_id}</p>
          </div>
          
          <!-- The core prescription (drugs, dosages, frequencies) -->
          <div class="section">
            <h3>Medicines / Rx</h3>
            <pre>${rx.medicines}</pre>
          </div>
          
          <!-- Additional doctor notes -->
          <div class="section">
            <h3>Clinical Notes & Instructions</h3>
            <pre>${rx.notes || 'None provided.'}</pre>
          </div>
          
          <!-- Footer with tracking ID -->
          <div class="footer">
            This is an electronically generated prescription from the Skin Disease Detection API platform.
            <br>Appointment ID: ${rx.appointment_id}
          </div>
          
          <!-- Automatically trigger the browser's print dialog once the DOM is loaded -->
          <script>window.print();</script>
        </body>
      </html>
    `);
    // Close the document stream
    win.document.close();
  };

  // Render a simple fallback while initial data fetches
  if (loading) return <div className="p-8 text-center text-text-primary">Loading...</div>;

  return (
    // Main full-height page container
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      <div className="max-w-7xl mx-auto w-full relative z-10">
        
        {/* Page Header */}
        <div className="mb-8 mt-4">
          <h1 className="text-3xl font-semibold text-text-primary tracking-tight">My Prescriptions</h1>
          <p className="text-text-secondary mt-1">View and print your digital prescriptions.</p>
        </div>
        
        {/* Responsive Grid layout for prescription cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Conditional Rendering: Check if the array is empty */}
          {prescriptions.length === 0 ? (
            // Empty State UI
            <GlassCard className="col-span-full text-center py-16 flex flex-col items-center">
              <div className="w-16 h-16 bg-surface-hover border border-border rounded-full flex items-center justify-center mb-4 shadow-sm text-2xl">
                📝
              </div>
              <h3 className="text-lg font-medium text-text-primary">No Prescriptions Yet</h3>
              <p className="text-text-secondary mt-1 text-sm">You haven't received any prescriptions from your doctors.</p>
            </GlassCard>
          ) : (
            // Map over the prescriptions array to render a GlassCard for each
            prescriptions.map((rx) => (
              <GlassCard key={rx.id} className="flex flex-col h-full !p-6 border border-border group hover:shadow-lg transition-all">
                
                {/* Card Header: ID, Date, and Print Button */}
                <div className="flex justify-between items-start mb-4">
                  <div>
                    {/* Prescription ID Badge */}
                    <span className="inline-block px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider bg-accent/10 text-accent border border-accent/20 font-medium">
                      Rx #{rx.id}
                    </span>
                    {/* Formatted Creation Date */}
                    <p className="text-sm text-text-secondary mt-2 font-medium">{new Date(rx.created_at).toLocaleDateString()}</p>
                  </div>
                  {/* Print Action Button */}
                  <button 
                    onClick={() => printPrescription(rx)} 
                    className="text-text-tertiary hover:text-accent bg-surface-hover hover:bg-accent/10 transition-colors p-2 rounded-xl shadow-sm border border-transparent hover:border-accent/20" 
                    title="Print Prescription"
                  >
                    {/* Printer Icon SVG */}
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2-2v4h10z" /></svg>
                  </button>
                </div>
                
                {/* Card Body: Medicine List */}
                <div className="flex-1 space-y-3 mt-2 pt-4 border-t border-border">
                  <div>
                    <h4 className="text-xs font-medium text-text-secondary uppercase tracking-wider mb-1">Medicines</h4>
                    {/* Display medicines text, clamping to 3 lines to keep cards uniform height */}
                    <p className="text-text-primary whitespace-pre-wrap text-sm line-clamp-3 bg-surface p-3 rounded-lg border border-border shadow-sm">{rx.medicines}</p>
                  </div>
                </div>
                
              </GlassCard>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
