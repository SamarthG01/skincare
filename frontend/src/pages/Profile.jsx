// Import React and hooks
import React, { useEffect, useState } from 'react';
// Import the global authentication store to get the user context and token
import { useAuthStore } from '../store/authStore';
// Import routing hook for navigation
import { useNavigate } from 'react-router-dom';
// Import Framer Motion for UI animations (fade ins, staggered lists)
import { motion } from 'framer-motion';
// Import Lucide icons for UI enhancement
import { Calendar, CheckSquare, Activity, FileText, Stethoscope } from 'lucide-react';
// Import standard GlassCard component
import GlassCard from '../components/GlassCard';

// ------------------------------------------------------------------------------------------------
// Main Component: Profile (Patient Dashboard)
// Displays patient data, daily habit logs, and a history/trend of their skin AI scans
// ------------------------------------------------------------------------------------------------
export default function Profile() {
  // Extract user details and auth functions from Zustand
  const { isAuthenticated, user, token } = useAuthStore();
  const navigate = useNavigate();
  
  // State to hold the user's habit tracking for the current day (0 = false, 1 = true)
  const [habits, setHabits] = useState({ sunscreen: 0, hydration: 0, treatment: 0 });
  // State to hold the user's historical AI scan results
  const [historyData, setHistoryData] = useState([]);

  // Primary effect hook: Security redirect and data fetching
  useEffect(() => {
    // If not logged in, boot to the login screen
    if (!isAuthenticated) {
      navigate('/login');
    } else {
      // Fetch user specific data
      fetchHabits();
      fetchHistory();
    }
  }, [isAuthenticated, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Helper function to get today's date formatted as YYYY-MM-DD for the backend
  const getTodayStr = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  // Function to pull the patient's habit log from the backend
  const fetchHabits = async () => {
    try {
      // GET request to the habit endpoint
      const res = await fetch('http://127.0.0.1:8000/habits/', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const todayStr = getTodayStr();
        // Look for a habit record matching today's date
        const todayLog = data.find(log => log.date_logged === todayStr);
        if (todayLog) {
          // If found, update the local state to match the DB
          setHabits({
            sunscreen: todayLog.sunscreen,
            hydration: todayLog.hydration,
            treatment: todayLog.treatment
          });
        }
      }
    } catch (err) {
      console.error("Error fetching habits:", err);
    }
  };

  // Function to pull the history of AI predictions made by the user
  const fetchHistory = async () => {
    try {
      // GET request to the prediction history endpoint
      const res = await fetch('http://127.0.0.1:8000/predict/history', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        
        // Map the backend data to format dates and calculate a "Severity Score" for the graph
        const formatted = data.map((item, idx) => {
          let severity = 5; // Default low severity
          const diseaseLower = item.disease.toLowerCase();
          
          // Heuristics: Assign higher base severity to known dangerous conditions
          if (diseaseLower.includes("melanoma") || diseaseLower.includes("basal") || diseaseLower.includes("squamous")) {
            // High severity: scale confidence 0-100%
            severity = Math.round(item.confidence * 100);
          } else if (diseaseLower.includes("keratosis") || diseaseLower.includes("lesion")) {
            // Medium severity: scale confidence 0-60%
            severity = Math.round(item.confidence * 60);
          } else {
            // Low severity: scale confidence 0-20%
            severity = Math.round(item.confidence * 20);
          }

          // Return formatted object for the UI
          return {
            id: item.id,
            // Format date e.g., "Oct 12, 2023"
            date: new Date(item.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            disease: item.disease,
            confidence: item.confidence,
            severity: severity
          };
        });
        // Reverse array so newest items are first, then store in state
        setHistoryData(formatted.reverse());
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    }
  };

  // Handler for when the user clicks a habit checkbox
  const handleHabitToggle = async (habitKey) => {
    // Toggle between 0 and 1
    const newValue = habits[habitKey] === 1 ? 0 : 1;
    // Optimistic UI update: update state immediately before API call finishes
    const newHabits = { ...habits, [habitKey]: newValue };
    setHabits(newHabits);

    try {
      // POST the updated habit state to the backend
      // Note: The backend uses POST for upserts based on the user ID and date
      await fetch('http://127.0.0.1:8000/habits/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          date_logged: getTodayStr(),
          sunscreen: newHabits.sunscreen,
          hydration: newHabits.hydration,
          treatment: newHabits.treatment
        })
      });
    } catch (err) {
      console.error("Error saving habit:", err);
    }
  };

  // --- Framer Motion Animation Variants ---
  // Controls the staggered fade-in of table rows
  const tableVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const rowVariants = {
    hidden: { opacity: 0, x: -10 },
    show: { opacity: 1, x: 0, transition: { type: "tween", duration: 0.3 } }
  };

  return (
    // Main full-height page layout
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      <div className="max-w-6xl mx-auto w-full relative z-10">
        
        {/* Page Header */}
        <div className="mb-8 mt-4">
          <h1 className="text-3xl font-semibold text-text-primary tracking-tight">Patient Dashboard</h1>
          <p className="text-text-secondary mt-1">Welcome back, <span className="text-text-primary">{user?.name || 'User'}</span>. Track your clinical progress below.</p>
        </div>

        {/* CSS Grid layout: 1 column on mobile, 3 columns on large screens */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* --- LEFT COLUMN (Profile Info, Appointments, Habits) --- */}
          <div className="space-y-6">
            
            {/* 1. Profile Summary Card */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <GlassCard className="text-center !p-6">
                {/* Circular Avatar Placeholder */}
                <div className="w-20 h-20 mx-auto rounded-full bg-accent/10 flex items-center justify-center text-accent text-2xl font-semibold mb-4 border border-accent/20">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                {/* User Info */}
                <h2 className="text-xl font-medium text-text-primary">{user?.name || 'User'}</h2>
                <p className="text-text-tertiary mb-6 text-sm">{user?.email}</p>
                
                {/* Stat block */}
                <div className="flex justify-center gap-4 border-t border-border pt-5">
                  <div className="text-center">
                    <p className="text-3xl font-semibold text-text-primary">{historyData.length}</p>
                    <p className="text-xs text-text-tertiary uppercase tracking-wider mt-1">Total Scans</p>
                  </div>
                </div>

                {/* Conditional Button: If the user isn't a doctor, let them apply */}
                {(!user?.is_verified_doctor && user?.role !== 'doctor') && (
                  <div className="mt-6 pt-4 border-t border-border">
                    <button 
                      onClick={() => navigate('/doctor-registration')}
                      className="w-full text-xs font-medium bg-surface-hover hover:bg-black/5 text-text-secondary hover:text-text-primary py-2 rounded-xl transition-colors border border-border shadow-sm flex items-center justify-center gap-2"
                    >
                      <Stethoscope className="w-4 h-4" />
                      Apply for Doctor Verification
                    </button>
                  </div>
                )}
              </GlassCard>
            </motion.div>

            {/* 2. Upcoming Appointments Widget (Currently Static Mockup) */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <GlassCard className="!p-6">
                <h3 className="text-sm font-medium text-text-secondary mb-4 flex items-center gap-2 uppercase tracking-wide">
                  <Calendar className="w-4 h-4" />
                  Upcoming Appointments
                </h3>
                {/* Mockup Data block */}
                <div className="bg-surface-hover border border-border p-4 rounded-xl shadow-sm">
                  <p className="text-xs font-medium text-accent uppercase tracking-wider mb-1">TOMORROW, 10:00 AM</p>
                  <p className="font-medium text-text-primary text-sm">Dr. Sarah Johnson</p>
                  <p className="text-xs text-text-tertiary mt-0.5">City Skin Clinic</p>
                </div>
              </GlassCard>
            </motion.div>

            {/* 3. Daily Habit Log Form */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <GlassCard className="!p-6">
                <h3 className="text-sm font-medium text-text-secondary mb-4 flex items-center gap-2 uppercase tracking-wide">
                  <CheckSquare className="w-4 h-4" />
                  Daily Log
                </h3>
                <div className="space-y-3">
                  
                  {/* Habit Checkbox: Sunscreen */}
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-surface hover:bg-surface-hover border border-border shadow-sm cursor-pointer transition-all group">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-accent bg-surface border-border focus:ring-accent transition-colors" 
                      checked={habits.sunscreen === 1}
                      onChange={() => handleHabitToggle('sunscreen')}
                    />
                    <span className="font-medium text-text-secondary text-sm group-hover:text-text-primary transition-colors">Applied Sunscreen</span>
                  </label>
                  
                  {/* Habit Checkbox: Hydration */}
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-surface hover:bg-surface-hover border border-border shadow-sm cursor-pointer transition-all group">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-accent bg-surface border-border focus:ring-accent transition-colors" 
                      checked={habits.hydration === 1}
                      onChange={() => handleHabitToggle('hydration')}
                    />
                    <span className="font-medium text-text-secondary text-sm group-hover:text-text-primary transition-colors">Hydration Goal Met</span>
                  </label>
                  
                  {/* Habit Checkbox: Treatment */}
                  <label className="flex items-center gap-3 p-3 rounded-xl bg-surface hover:bg-surface-hover border border-border shadow-sm cursor-pointer transition-all group">
                    <input 
                      type="checkbox" 
                      className="w-4 h-4 rounded text-accent bg-surface border-border focus:ring-accent transition-colors" 
                      checked={habits.treatment === 1}
                      onChange={() => handleHabitToggle('treatment')}
                    />
                    <span className="font-medium text-text-secondary text-sm group-hover:text-text-primary transition-colors">Completed Regimen</span>
                  </label>
                  
                </div>
              </GlassCard>
            </motion.div>
          </div>

          {/* --- RIGHT COLUMN (Data Visualization & Tables) --- */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* 4. Severity Trend Bar Graph */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <GlassCard className="!p-6">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-sm font-medium text-text-secondary uppercase tracking-wide flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Severity Trend
                  </h3>
                </div>
                
                {/* Graph Container */}
                <div className="h-48 flex items-end justify-between gap-2 border-b border-border pb-2 relative">
                  
                  {/* Horizontal Y-Axis Guide Lines */}
                  <div className="absolute inset-x-0 bottom-1/4 border-b border-border border-dashed"></div>
                  <div className="absolute inset-x-0 bottom-2/4 border-b border-border border-dashed"></div>
                  <div className="absolute inset-x-0 bottom-3/4 border-b border-border border-dashed"></div>
                  
                  {/* Empty state for graph */}
                  {historyData.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <p className="text-text-tertiary font-medium text-sm">No telemetry available. Upload a scan to initialize.</p>
                    </div>
                  )}

                  {/* Render Bar Chart Elements */}
                  {historyData.map((data, idx) => (
                    <div key={idx} className="flex flex-col items-center w-full group relative z-10">
                      {/* Tooltip visible on hover */}
                      <div className="absolute -top-10 bg-surface/90 text-text-primary shadow-sm text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-20 border border-border">
                        {data.disease}: {Math.round(data.confidence*100)}%
                      </div>
                      {/* The animated vertical bar */}
                      <motion.div 
                        initial={{ height: 0 }}
                        // Dynamic height based on pre-calculated severity
                        animate={{ height: `${data.severity}%` }}
                        // Dynamic styling based on severity thresholds
                        transition={{ duration: 0.6, type: "tween", delay: 0.2 + (idx * 0.05) }}
                        className={`w-full max-w-[32px] rounded-t-sm transition-colors ${data.severity > 50 ? 'bg-error/80 hover:bg-error' : data.severity > 20 ? 'bg-warning/80 hover:bg-warning' : 'bg-accent/80 hover:bg-accent'}`}
                      ></motion.div>
                      {/* X-Axis Date Label */}
                      <p className="text-[9px] text-text-tertiary font-medium mt-2 rotate-45 origin-left truncate w-full pl-1">{data.date}</p>
                    </div>
                  ))}
                </div>
              </GlassCard>
            </motion.div>

            {/* 5. Scan History Details Table */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <GlassCard className="!p-6">
                <h3 className="text-sm font-medium text-text-secondary mb-4 uppercase tracking-wide flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Scan History
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    
                    {/* Table Header */}
                    <thead>
                      <tr className="border-b border-border text-[11px] text-text-tertiary uppercase tracking-widest">
                        <th className="pb-3 font-medium">Date</th>
                        <th className="pb-3 font-medium">Condition</th>
                        <th className="pb-3 font-medium">Confidence</th>
                        <th className="pb-3 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    
                    {/* Table Body (Animated list) */}
                    <motion.tbody 
                      variants={tableVariants}
                      initial="hidden"
                      animate="show"
                      className="divide-y divide-border"
                    >
                      {/* Render history row by row */}
                      {[...historyData].reverse().map((scan) => (
                        <motion.tr variants={rowVariants} key={scan.id} className="hover:bg-surface-hover transition-colors group">
                          {/* Scan Date */}
                          <td className="py-4 text-sm text-text-secondary group-hover:text-text-primary">{scan.date}</td>
                          {/* Disease Name */}
                          <td className="py-4 text-sm font-medium text-text-primary capitalize">{scan.disease}</td>
                          {/* Model Confidence Percentage */}
                          <td className="py-4 text-sm text-text-secondary">{Math.round(scan.confidence * 100)}%</td>
                          {/* Calculated Status Badge */}
                          <td className="py-4 text-right">
                            <span className={`inline-block px-3 py-1 rounded-md text-[10px] uppercase tracking-wider border ${scan.severity > 50 ? 'bg-error/10 text-error border-error/20' : scan.severity > 20 ? 'bg-warning/10 text-warning border-warning/20' : 'bg-success/10 text-success border-success/20'}`}>
                              {scan.severity > 50 ? 'Critical' : scan.severity > 20 ? 'Monitor' : 'Clear'}
                            </span>
                          </td>
                        </motion.tr>
                      ))}
                    </motion.tbody>
                  </table>
                  
                  {/* Empty state for the table */}
                  {historyData.length === 0 && (
                    <p className="text-center text-text-tertiary text-sm py-8">No scan history available.</p>
                  )}
                  
                </div>
              </GlassCard>
            </motion.div>

          </div>
        </div>

      </div>
    </div>
  );
}
