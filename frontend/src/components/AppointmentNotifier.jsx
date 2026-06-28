// Import React and hooks required for managing state and side effects (timers/polling)
import React, { useEffect, useState } from 'react';
// Import useNavigate to programmatically redirect the user when they click the notification
import { useNavigate } from 'react-router-dom';
// Import axios to fetch the latest appointment data from the backend
import axios from 'axios';
// Import the global auth store to verify login status and retrieve the JWT token
import { useAuthStore } from '../store/authStore';

// Define the AppointmentNotifier component, which runs invisibly in the background on all pages
export default function AppointmentNotifier() {
  // Extract auth context and the specific user profile
  const { isAuthenticated, user, token } = useAuthStore();
  // State array to hold all upcoming, confirmed appointments fetched from the DB
  const [appointments, setAppointments] = useState([]);
  // State object to hold the data for the specific appointment currently triggering an alert
  const [activeAlert, setActiveAlert] = useState(null);
  // Initialize the router navigation hook
  const navigate = useNavigate();

  // Primary useEffect responsible for polling the backend for appointment updates
  useEffect(() => {
    // If the user isn't fully authenticated yet, do nothing (prevents 401 errors on boot)
    if (!isAuthenticated || !token || !user) return;

    // Define the async fetch function
    const fetchAppointments = async () => {
      try {
        // Dynamically select the correct endpoint depending on whether the logged-in user is a doctor or patient
        const endpoint = user.role === 'doctor' 
          ? 'http://127.0.0.1:8000/appointments/doctor' 
          : 'http://127.0.0.1:8000/appointments/patient';
          
        // Execute the GET request, passing the JWT token in the Authorization header
        const res = await axios.get(endpoint, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        // Filter the raw response array to ONLY include appointments marked as "Accepted"
        // We do not want to alert users about pending or rejected appointments
        const acceptedApts = res.data.filter(apt => apt.status === 'Accepted');
        // Update the local state with the filtered array
        setAppointments(acceptedApts);
      } catch (err) {
        // Log errors silently rather than popping up intrusive toasts, since this runs in the background
        console.error("Notifier failed to fetch appointments:", err);
      }
    };

    // Execute the fetch immediately upon component mount
    fetchAppointments();
    // Set up a polling interval to refresh the appointment list every 2 minutes (120,000 ms)
    // This ensures if a doctor accepts an appointment while the patient is browsing, the notifier will catch it
    const fetchInterval = setInterval(fetchAppointments, 120000);

    // Cleanup function: clear the interval when the component unmounts or dependencies change
    return () => clearInterval(fetchInterval);
  }, [isAuthenticated, token, user]);

  // Secondary useEffect responsible for constantly checking the local system clock against the appointment times
  useEffect(() => {
    // If there are no upcoming appointments, don't waste CPU cycles checking the clock
    if (appointments.length === 0) return;

    // Set up a fast interval that checks the time every 30 seconds
    const checkTimeInterval = setInterval(() => {
      // Get the exact current local time
      const now = new Date();
      
      // Iterate through the array of confirmed appointments
      for (const apt of appointments) {
        // Parse the ISO timestamp from the database into a JS Date object
        const aptTime = new Date(apt.date_time);
        
        // Calculate the raw difference in milliseconds between the appointment and now
        const diffMs = aptTime.getTime() - now.getTime();
        // Convert the millisecond difference into total whole minutes
        const diffMins = Math.floor(diffMs / 60000);

        // Conditional trigger: Fire the alert if the appointment is between exactly now (0) and 5 minutes in the future
        if (diffMins >= 0 && diffMins <= 5) {
          // Prevent the alert from re-firing constantly if the user hasn't dismissed it
          // Only trigger if no alert is currently active, OR if the active alert is for a *different* appointment
          if (!activeAlert || activeAlert.id !== apt.id) {
            // Populate the activeAlert state object with the data needed to render the UI notification
            setActiveAlert({
              id: apt.id,
              // Dynamically set the display name based on role (patients see "Dr. X", doctors see patient name)
              name: user.role === 'doctor' ? apt.patient_name : `Dr. ${apt.doctor_name}`,
              // Format the raw Date object into a clean local time string (e.g., "02:30 PM")
              time: aptTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              // Store the countdown minutes to display in the UI
              startsIn: diffMins
            });
          }
          // Break out of the loop early—we only want to show one alert at a time to prevent UI spam
          return; 
        }
      }
      
      // If the loop finishes and no appointments matched the time window, clear the alert state
      // This automatically hides the notification once the appointment time passes
      setActiveAlert(null);
    }, 30000); // Check every 30 seconds

    // Cleanup function
    return () => clearInterval(checkTimeInterval);
  }, [appointments, activeAlert, user]);

  // If there is no active alert triggered by the clock loop, render absolutely nothing to the DOM
  if (!activeAlert) return null;

  return (
    // Fixed wrapper positioned at the bottom right of the screen, staying above all other content (z-50)
    // The animate-bounce-short class gives it a brief vertical bounce to catch the user's eye
    <div className="fixed bottom-6 right-6 z-50 w-80 bg-surface border border-border rounded-2xl shadow-2xl p-5 animate-bounce-short">
      {/* Header layout: Icon and text aligned left, close button aligned right */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          {/* Decorative bell icon container */}
          <div className="w-10 h-10 bg-accent/10 rounded-full flex items-center justify-center text-accent">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-text-primary">Appointment Starting</h4>
            {/* Dynamic countdown text */}
            <p className="text-xs text-text-secondary mt-0.5">
              {activeAlert.startsIn === 0 ? "Now" : `In ${activeAlert.startsIn} mins`} with <span className="font-medium text-text-primary">{activeAlert.name}</span>
            </p>
          </div>
        </div>
        {/* Dismiss button that manually clears the activeAlert state, unmounting the component */}
        <button onClick={() => setActiveAlert(null)} className="text-text-tertiary hover:text-text-primary">
          ✕
        </button>
      </div>
      {/* Call to action container */}
      <div className="mt-4 flex gap-2">
        {/* Primary action button that instantly routes the user into the specific chat room for this appointment */}
        <button 
          onClick={() => {
            // Dismiss the alert
            setActiveAlert(null);
            // Navigate directly to the chat interface using the extracted appointment ID
            navigate(`/chat/${activeAlert.id}`);
          }} 
          className="flex-1 bg-black text-white py-2 text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors shadow-sm"
        >
          Open Chat
        </button>
      </div>
    </div>
  );
}
