// Import React and standard state/lifecycle hooks
import React, { useState, useEffect } from 'react';
// Import global authentication store to check if user is logged in
import { useAuthStore } from '../store/authStore';
// Import routing hook to bounce unauthenticated users back to login
import { useNavigate } from 'react-router-dom';
// Import Axios for interacting with the telemedicine API endpoints
import axios from 'axios';
// Import custom UI components for consistent design
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';

// ------------------------------------------------------------------------------------------------
// Main Component: PatientAppointments
// The control center for patients to view, book, and join telemedicine consultations
// ------------------------------------------------------------------------------------------------
export default function PatientAppointments() {
  // Extract auth status and JWT token from Zustand store
  const { isAuthenticated, token } = useAuthStore();
  const navigate = useNavigate();
  
  // State for holding the patient's existing appointments
  const [appointments, setAppointments] = useState([]);
  // State for populating the "Select Doctor" dropdown in the booking form
  const [doctors, setDoctors] = useState([]);
  // Loading state to prevent rendering tables before data arrives
  const [loading, setLoading] = useState(true);
  
  // Modal toggle state for the booking form
  const [showBookingModal, setShowBookingModal] = useState(false);
  // State to track form inputs for a new booking
  const [bookingData, setBookingData] = useState({ doctor_id: '', date_time: '' });

  // Primary effect hook: Security redirect and initial data fetch
  useEffect(() => {
    // Hard check: Kick users back to login if they aren't authenticated
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    // Pull the data
    fetchData();
  }, [isAuthenticated, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Function to pull both the doctor list and the patient's appointments
  const fetchData = async () => {
    setLoading(true);
    
    // Fetch doctors independently first. We wrap this in its own try/catch
    // so that if it fails, it doesn't break the appointments fetch below.
    try {
      const docRes = await axios.get('http://127.0.0.1:8000/doctors/');
      setDoctors(docRes.data);
    } catch (err) {
      console.error("Error fetching doctors:", err);
    }
    
    // Fetch the patient's specific appointments
    try {
      const aptRes = await axios.get('http://127.0.0.1:8000/appointments/patient', { 
        headers: { Authorization: `Bearer ${token}` } 
      });
      setAppointments(aptRes.data);
    } catch (err) {
      console.error("Error fetching appointments:", err);
    }
    
    // Clear the loading skeleton
    setLoading(false);
  };

  // Handler for submitting the booking form
  const handleBook = async (e) => {
    // Prevent default form submission page reload
    e.preventDefault();
    try {
      // POST the new appointment request to the backend
      await axios.post('http://127.0.0.1:8000/appointments/', bookingData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Appointment booked successfully!');
      // Close the modal upon success
      setShowBookingModal(false);
      // Refetch the data so the new appointment appears in the table immediately
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Failed to book appointment');
    }
  };

  // Render a simple fallback while initial data fetches
  if (loading) return <div className="p-8 text-center text-text-primary">Loading...</div>;

  return (
    // Main full-height page container
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      <div className="max-w-7xl mx-auto w-full relative z-10">
        
        {/* Header Section with Title and Book Button */}
        <div className="flex justify-between items-center mb-8 mt-4">
          <div>
            <h1 className="text-3xl font-semibold text-text-primary tracking-tight">My Appointments</h1>
            <p className="text-text-secondary mt-1">Manage and book your consultations.</p>
          </div>
          {/* Action Button: Opens the booking modal and clears any previous form state */}
          <button 
            onClick={() => { setBookingData({ doctor_id: '', date_time: '' }); setShowBookingModal(true); }} 
            className="flex items-center gap-2 px-5 py-2.5 bg-black text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors shadow-md"
          >
            <span className="font-bold">+</span> Book Appointment
          </button>
        </div>
        
        {/* Main Content Area (GlassCard wrapping the table) */}
        <GlassCard className="!p-0 border border-border overflow-hidden">
          {appointments.length === 0 ? (
            // Empty State: Rendered if the patient has no appointments
            <div className="p-12 text-center">
              <div className="w-16 h-16 mx-auto bg-surface border border-border rounded-full flex items-center justify-center mb-4 shadow-sm">
                <span className="text-2xl">📅</span>
              </div>
              <h3 className="text-lg font-medium text-text-primary">No appointments yet</h3>
              <p className="text-text-secondary mt-1 text-sm">Book one to get started with your consultation.</p>
            </div>
          ) : (
            // Table View: Rendered if appointments exist
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                {/* Table Header */}
                <thead className="bg-surface-hover">
                  <tr className="border-b border-border text-xs text-text-secondary uppercase tracking-wider">
                    <th className="p-4 font-medium">Date & Time</th>
                    <th className="p-4 font-medium">Doctor</th>
                    <th className="p-4 font-medium">Status</th>
                    <th className="p-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                {/* Table Body */}
                <tbody className="divide-y divide-border bg-surface">
                  {appointments.map((apt) => (
                    // Individual Row
                    <tr key={apt.id} className="hover:bg-surface-hover transition-colors">
                      {/* Formatted Date */}
                      <td className="p-4 text-sm font-medium text-text-primary">{new Date(apt.date_time).toLocaleString()}</td>
                      {/* Doctor Name */}
                      <td className="p-4 text-sm text-text-primary font-semibold">Dr. {apt.doctor_name}</td>
                      {/* Dynamic Status Pill */}
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-medium border ${
                          // Set color based on exact status string matching the backend ENUM
                          apt.status === 'Pending' ? 'bg-warning/10 text-warning border-warning/20' :
                          apt.status === 'Accepted' ? 'bg-success/10 text-success border-success/20' :
                          apt.status === 'Completed' ? 'bg-primary/10 text-primary border-primary/20' :
                          'bg-error/10 text-error border-error/20' // Default to red for 'Rejected'
                        }`}>
                          {apt.status}
                        </span>
                      </td>
                      {/* Contextual Actions */}
                      <td className="p-4 text-right">
                        {/* Only show the "Open Chat" button if the doctor has Accepted the appointment */}
                        {apt.status === 'Accepted' && (
                          <button onClick={() => navigate(`/chat/${apt.id}`)} className="text-xs bg-success/10 hover:bg-success/20 text-success border border-success/20 px-3 py-1.5 rounded-lg font-medium transition-colors inline-flex items-center gap-1.5">
                            {/* Chat Icon */}
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                            Open Chat
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* --- BOOKING MODAL OVERLAY --- */}
      {showBookingModal && (
        // Darkened background backdrop (click shield)
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          {/* Modal Container */}
          <div className="w-full max-w-lg bg-surface border border-border rounded-2xl shadow-xl overflow-hidden flex flex-col">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-border flex justify-between items-center bg-surface-hover">
              <h3 className="text-lg font-semibold text-text-primary">Book Appointment</h3>
              {/* Close Button */}
              <button onClick={() => setShowBookingModal(false)} className="text-text-tertiary hover:text-text-primary transition-colors">✕</button>
            </div>
            
            {/* Form Form */}
            <form onSubmit={handleBook}>
              <div className="p-6 space-y-4">
                
                {/* Doctor Selection Dropdown */}
                <div>
                  <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1.5">Select Doctor</label>
                  <select 
                    required
                    className="w-full p-2.5 bg-surface border border-border rounded-xl focus:border-accent focus:ring-1 focus:ring-accent text-sm transition-colors text-text-primary shadow-sm custom-scrollbar"
                    value={bookingData.doctor_id}
                    // Update state on change
                    onChange={(e) => setBookingData({...bookingData, doctor_id: e.target.value})}
                  >
                    <option value="">-- Select a Doctor --</option>
                    {/* Map through the fetched doctors array to build the dropdown options */}
                    {doctors.map(doc => (
                      <option key={doc.id} value={doc.id}>Dr. {doc.name} - {doc.specialization}</option>
                    ))}
                  </select>
                </div>
                
                {/* Date and Time Picker */}
                <div>
                  <InputField 
                    label="Date & Time"
                    // Leverages the native browser datetime-local picker
                    type="datetime-local" 
                    required
                    value={bookingData.date_time}
                    onChange={(e) => setBookingData({...bookingData, date_time: e.target.value})}
                  />
                </div>
                
              </div>
              
              {/* Modal Footer (Action Buttons) */}
              <div className="p-5 border-t border-border bg-surface flex justify-end gap-3">
                <button type="button" onClick={() => setShowBookingModal(false)} className="px-5 py-2.5 text-sm font-medium text-text-secondary bg-surface border border-border hover:bg-surface-hover rounded-xl transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 text-sm font-medium text-white bg-black hover:bg-gray-800 rounded-xl transition-colors shadow-md">Book Now</button>
              </div>
              
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
