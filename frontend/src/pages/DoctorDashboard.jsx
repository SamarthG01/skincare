// Import React and standard hooks
import React, { useState, useEffect } from 'react';
// Import global auth store to verify user role and grab tokens
import { useAuthStore } from '../store/authStore';
// Import routing hook for protecting the route
import { useNavigate } from 'react-router-dom';
// Import Axios for interacting with the telemedicine API endpoints
import axios from 'axios';
// Import custom UI components
import GlassCard from '../components/GlassCard';
import TextAreaField from '../components/TextAreaField';

// Define the DoctorDashboard component: The control center for verified doctors to manage their patient queue
export default function DoctorDashboard() {
  // Pull authentication context from Zustand
  const { isAuthenticated, user, token } = useAuthStore();
  const navigate = useNavigate();
  
  // State to hold the array of telemedicine appointments assigned to this doctor
  const [appointments, setAppointments] = useState([]);
  // Global loading state while fetching the appointment list
  const [loading, setLoading] = useState(true);
  
  // State for the prescription modal form
  const [prescriptionData, setPrescriptionData] = useState({ appointment_id: null, medicines: '', notes: '' });
  // Boolean flag to toggle visibility of the prescription modal
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);

  // Primary effect hook: Authorization check and data fetch
  useEffect(() => {
    // Hard security check: Boot the user to login if they are not authenticated OR if they aren't explicitly flagged as a 'doctor'
    if (!isAuthenticated || user?.role !== 'doctor') {
      navigate('/login');
      return;
    }
    // Fetch their specific appointments
    fetchAppointments();
  }, [isAuthenticated, user, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Function to pull all appointments linked to the current doctor's ID from the FastAPI backend
  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const res = await axios.get('http://127.0.0.1:8000/appointments/doctor', {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Update local state with the returned array
      setAppointments(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      // Clear loading state whether the request succeeded or failed
      setLoading(false);
    }
  };

  // Function to transition an appointment through its state machine (Pending -> Accepted -> Completed, or Pending -> Rejected)
  const updateStatus = async (id, status) => {
    try {
      // Send PUT request to update the status string on the backend
      await axios.put(`http://127.0.0.1:8000/appointments/${id}/status?status_str=${status}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Refresh the table to reflect the new status and update available action buttons
      fetchAppointments();
    } catch (err) {
      console.error(err);
      alert('Failed to update status');
    }
  };

  // Handler to open the prescription modal for a specific appointment
  const handlePrescribe = (apt) => {
    // Pre-fill the form state with the target appointment ID
    setPrescriptionData({ appointment_id: apt.id, medicines: '', notes: '' });
    // Reveal the modal
    setShowPrescriptionModal(true);
  };

  // Function to finalize a telemedicine consultation
  const submitPrescription = async (e) => {
    // Prevent default form submission reload
    e.preventDefault();
    try {
      // POST the new prescription record to the database
      await axios.post('http://127.0.0.1:8000/prescriptions/', prescriptionData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Prescription created successfully');
      // Hide the modal
      setShowPrescriptionModal(false);
      // Automatically mark the appointment as "Completed" now that the prescription is issued
      updateStatus(prescriptionData.appointment_id, 'Completed');
    } catch (err) {
      console.error(err);
      // Show backend validation errors if any
      alert(err.response?.data?.detail || 'Failed to create prescription');
    }
  };

  // Render a simple loading state if the initial fetch is still running
  if (loading) return <div className="p-8 text-center text-text-primary">Loading...</div>;

  return (
    // Main layout container
    <div className="min-h-screen bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      <div className="max-w-7xl mx-auto w-full relative z-10">
        
        {/* Header Area */}
        <div className="mb-8 mt-4">
          <h1 className="text-3xl font-semibold text-text-primary tracking-tight">Doctor Dashboard</h1>
          <p className="text-text-secondary mt-1">Manage your appointments and prescriptions.</p>
        </div>
        
        {/* Main Appointment Table wrapped in a GlassCard */}
        <GlassCard className="!p-0 border border-border overflow-hidden">
          <div className="p-6 border-b border-border bg-surface">
            <h2 className="text-xl font-bold text-text-primary">Your Appointments</h2>
          </div>
          
          {appointments.length === 0 ? (
            // Empty State
            <div className="p-8 text-center text-text-secondary">No appointments found.</div>
          ) : (
            // Table Container (overflow-x-auto ensures mobile responsiveness)
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                {/* Table Headers */}
                <thead className="bg-surface-hover">
                  <tr className="border-b border-border text-xs text-text-secondary uppercase tracking-wider">
                    <th className="p-4 font-medium">Date & Time</th>
                    <th className="p-4 font-medium">Patient</th>
                    <th className="p-4 font-medium">Status</th>
                    <th className="p-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                {/* Table Body */}
                <tbody className="divide-y divide-border bg-surface">
                  {appointments.map((apt) => (
                    // Row for each appointment
                    <tr key={apt.id} className="hover:bg-surface-hover transition-colors">
                      {/* Date formatting */}
                      <td className="p-4 text-sm font-medium text-text-primary">{new Date(apt.date_time).toLocaleString()}</td>
                      {/* Patient Name */}
                      <td className="p-4 text-sm text-text-secondary">{apt.patient_name}</td>
                      
                      {/* Dynamic Status Badge */}
                      <td className="p-4">
                        <span className={`inline-block px-2.5 py-1 rounded-md text-[10px] uppercase tracking-wider font-medium border ${
                          // Style changes based on exact status string
                          apt.status === 'Pending' ? 'bg-warning/10 text-warning border-warning/20' :
                          apt.status === 'Accepted' ? 'bg-success/10 text-success border-success/20' :
                          apt.status === 'Completed' ? 'bg-primary/10 text-primary border-primary/20' :
                          'bg-error/10 text-error border-error/20' // Default / Rejected
                        }`}>
                          {apt.status}
                        </span>
                      </td>
                      
                      {/* Contextual Action Buttons */}
                      <td className="p-4 text-right">
                        <div className="flex justify-end gap-2">
                          
                          {/* If Pending: Show Accept/Reject buttons */}
                          {apt.status === 'Pending' && (
                            <>
                              <button onClick={() => updateStatus(apt.id, 'Accepted')} className="px-3 py-1.5 text-xs font-medium text-white bg-success hover:bg-success/90 rounded-lg transition-colors">Accept</button>
                              <button onClick={() => updateStatus(apt.id, 'Rejected')} className="px-3 py-1.5 text-xs font-medium text-error bg-error/10 hover:bg-error/20 border border-error/20 rounded-lg transition-colors">Reject</button>
                            </>
                          )}
                          
                          {/* If Accepted: Show Chat button and Prescribe button */}
                          {apt.status === 'Accepted' && (
                            <>
                              {/* Open Chat Room */}
                              <button onClick={() => navigate(`/chat/${apt.id}`)} className="text-xs bg-success/10 hover:bg-success/20 text-success border border-success/20 px-3 py-1.5 rounded-lg font-medium transition-colors inline-flex items-center gap-1.5" title="Open Chat">
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
                                Open Chat
                              </button>
                              {/* Trigger the prescription modal to finalize the visit */}
                              <button onClick={() => handlePrescribe(apt)} className="px-3 py-1.5 text-xs font-medium text-white bg-accent hover:bg-accent/90 rounded-lg transition-colors">Complete & Prescribe</button>
                            </>
                          )}
                          
                          {/* Note: Completed and Rejected appointments show no action buttons */}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* --- MODAL: CREATE PRESCRIPTION --- */}
      {showPrescriptionModal && (
        // Dark overlay backdrop
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-surface border border-border rounded-2xl shadow-xl overflow-hidden flex flex-col">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-border flex justify-between items-center bg-surface-hover">
              <h3 className="text-lg font-semibold text-text-primary">Create Prescription</h3>
              {/* Close button */}
              <button onClick={() => setShowPrescriptionModal(false)} className="text-text-tertiary hover:text-text-primary transition-colors">✕</button>
            </div>
            
            {/* Modal Body & Form */}
            <form onSubmit={submitPrescription}>
              <div className="p-6 space-y-4">
                {/* Medicines Input */}
                <div>
                  <TextAreaField 
                    label="Medicines"
                    required
                    rows={3}
                    placeholder="E.g., Paracetamol 500mg, twice a day"
                    value={prescriptionData.medicines}
                    onChange={(e) => setPrescriptionData({...prescriptionData, medicines: e.target.value})}
                  />
                </div>
                {/* Additional Clinical Notes */}
                <div>
                  <TextAreaField 
                    label="Notes / Instructions"
                    rows={2}
                    placeholder="Rest for 3 days, drink plenty of water"
                    value={prescriptionData.notes}
                    onChange={(e) => setPrescriptionData({...prescriptionData, notes: e.target.value})}
                  />
                </div>
              </div>
              
              {/* Modal Footer (Actions) */}
              <div className="p-5 border-t border-border bg-surface flex justify-end gap-3">
                <button type="button" onClick={() => setShowPrescriptionModal(false)} className="px-5 py-2.5 text-sm font-medium text-text-secondary bg-surface border border-border hover:bg-surface-hover rounded-xl transition-colors">Cancel</button>
                <button type="submit" className="px-5 py-2.5 text-sm font-medium text-white bg-black hover:bg-gray-800 rounded-xl transition-colors shadow-md">Submit</button>
              </div>
            </form>
            
          </div>
        </div>
      )}
    </div>
  );
}
