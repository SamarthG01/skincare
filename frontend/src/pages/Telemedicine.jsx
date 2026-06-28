// Import React and state/lifecycle hooks
import React, { useState, useEffect } from 'react';
// Import global authentication store for security checks
import { useAuthStore } from '../store/authStore';
// Import routing hook for back navigation and unauthenticated redirects
import { useNavigate } from 'react-router-dom';
// Import custom reusable Button component
import Button from '../components/Button';

// ------------------------------------------------------------------------------------------------
// Main Component: Telemedicine
// A visual mockup of a video consultation room connecting patients to dermatologists
// Note: This currently implements the UI state for "Waiting for Doctor"
// ------------------------------------------------------------------------------------------------
export default function Telemedicine() {
  // Extract auth status
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  
  // State for the animated "..." dots in the waiting header
  const [dots, setDots] = useState('');
  // State for tracking how long the user has been in the room (in seconds)
  const [time, setTime] = useState(0);

  // Effect Hook 1: Security Redirect
  // Kicks the user out of the room if their session expires or they aren't logged in
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, navigate]);

  // Effect Hook 2: Room Animations and Timers
  useEffect(() => {
    // Start an interval to animate the dots: "" -> "." -> ".." -> "..." -> ""
    const dotInterval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.');
    }, 500); // Updates every half second
    
    // Start a timer to track session duration
    const timerInterval = setInterval(() => {
      setTime(prev => prev + 1);
    }, 1000); // Updates every second

    // Cleanup function: Clear both intervals when the user leaves the page to prevent memory leaks
    return () => {
      clearInterval(dotInterval);
      clearInterval(timerInterval);
    };
  }, []);

  // Helper function: Convert raw seconds into a formatted MM:SS string
  const formatTime = (seconds) => {
    // Calculate minutes and pad to 2 digits (e.g., 05)
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    // Calculate remaining seconds and pad to 2 digits
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    // Main full-screen wrapper with overflow hidden to prevent scrolling during the call
    <div className="min-h-screen bg-bg-deep flex flex-col font-sans relative overflow-hidden">
      
      {/* Background ambient glow effects to give a "premium tech" feel */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent/10 rounded-full blur-[100px]"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/5 rounded-full blur-[100px]"></div>

      {/* Main content container, lifted above the background glows */}
      <div className="flex-1 flex flex-col p-4 md:p-8 max-w-6xl w-full mx-auto relative z-10">
        
        {/* --- Top Header Bar --- */}
        <header className="flex justify-between items-center mb-8 bg-surface p-4 rounded-2xl backdrop-blur-md border border-border shadow-sm">
          <div className="flex items-center gap-4">
            
            {/* Back Button */}
            <button onClick={() => navigate(-1)} className="text-text-secondary hover:text-text-primary transition-colors bg-surface-hover hover:bg-black/5 p-2 rounded-xl">
              {/* Chevron Left SVG */}
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            </button>
            
            {/* Room Title and Security Status */}
            <div>
              <h1 className="text-xl font-bold text-text-primary tracking-tight">Dermatology Consult</h1>
              <p className="text-xs text-text-secondary flex items-center gap-2">
                {/* Pulsing red dot indicating active secure connection */}
                <span className="w-2 h-2 bg-error rounded-full animate-pulse"></span>
                Secure End-to-End Encryption
              </p>
            </div>
          </div>
          
          {/* Call Timer Display */}
          <div className="text-text-primary font-mono bg-surface-hover px-4 py-2 rounded-xl border border-border shadow-sm">
            {formatTime(time)}
          </div>
        </header>

        {/* --- Main Video Grid Layout --- */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* 1. Main Stage (The Doctor's Video Feed placeholder) */}
          <div className="lg:col-span-2 relative bg-surface-hover rounded-3xl overflow-hidden border border-border shadow-md flex items-center justify-center group">
            
            {/* Animated Waiting Avatar */}
            <div className="relative flex items-center justify-center">
              {/* Outer pulsing glow */}
              <div className="absolute inset-0 bg-accent/20 rounded-full blur-3xl animate-pulse-slow"></div>
              {/* Inner Circle with Emoji */}
              <div className="w-32 h-32 rounded-full border-4 border-surface bg-gradient-to-br from-surface to-surface-hover shadow-sm flex items-center justify-center relative z-10">
                <span className="text-5xl">👨‍⚕️</span>
              </div>
            </div>
            
            {/* Overlay Text (Waiting status) */}
            <div className="absolute inset-0 flex flex-col items-center justify-end pb-12 bg-gradient-to-t from-surface via-transparent to-transparent">
              {/* Dynamic text showing the animated dots */}
              <h2 className="text-3xl font-bold text-text-primary mb-2 drop-shadow-sm">Waiting for Specialist{dots}</h2>
              <p className="text-text-secondary font-medium">Dr. Sarah Johnson has been notified and will join shortly.</p>
            </div>
            
            {/* HIPAA Compliance Badge in Top Right Corner */}
            <div className="absolute top-4 right-4 bg-surface/80 backdrop-blur px-3 py-1.5 rounded-lg border border-border flex items-center gap-2 shadow-sm">
              {/* Shield Check SVG */}
              <svg className="w-4 h-4 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
              <span className="text-xs font-bold text-text-secondary">HIPAA Compliant</span>
            </div>
          </div>

          {/* 2. Side Panel (User's Camera and Meeting Details) */}
          <div className="flex flex-col gap-6">
            
            {/* User Self View (Camera Disabled State Placeholder) */}
            <div className="h-64 bg-surface rounded-3xl overflow-hidden border border-border shadow-md relative group">
              {/* Faint background image to simulate an inactive camera feed */}
              <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1517849845537-4d257902454a?w=800&auto=format&fit=crop&q=60')] bg-cover bg-center opacity-30 mix-blend-multiply"></div>
              
              {/* Camera Disabled Overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center backdrop-blur-sm bg-surface/50">
                <div className="w-16 h-16 rounded-full bg-surface shadow-sm border border-border flex items-center justify-center mb-3">
                  {/* Camera Off SVG */}
                  <svg className="w-8 h-8 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                </div>
                <p className="text-text-primary font-medium">Camera Disabled</p>
                {/* Button to request camera permissions (Mockup) */}
                <Button className="mt-3 text-xs" variant="primary">Enable Camera</Button>
              </div>
              
              {/* Participant Label */}
              <div className="absolute bottom-3 left-3 bg-surface/80 backdrop-blur px-2.5 py-1 rounded-md text-xs text-text-primary font-medium border border-border shadow-sm">
                You
              </div>
            </div>

            {/* Meeting Details and Call Controls */}
            <div className="flex-1 bg-surface rounded-3xl border border-border shadow-md p-6 flex flex-col">
              <h3 className="text-text-primary font-bold mb-4 border-b border-border pb-3">Session Details</h3>
              
              {/* Informational Blocks */}
              <div className="flex-1 space-y-4">
                <div className="bg-surface-hover p-4 rounded-xl border border-border shadow-sm">
                  <p className="text-xs text-text-secondary uppercase font-bold tracking-wider mb-1">Reason for Visit</p>
                  <p className="text-sm text-text-primary">Follow-up on Melanoma AI analysis.</p>
                </div>
                <div className="bg-surface-hover p-4 rounded-xl border border-border shadow-sm">
                  <p className="text-xs text-text-secondary uppercase font-bold tracking-wider mb-1">Clinic</p>
                  <p className="text-sm text-text-primary flex items-center gap-2">City Skin Clinic <span className="text-[10px] bg-accent/10 text-accent px-2 py-0.5 rounded-full font-medium">Primary</span></p>
                </div>
              </div>

              {/* Bottom Action Bar (Mic, Camera, Hang Up) */}
              <div className="mt-6 flex items-center justify-center gap-4">
                
                {/* Mute Microphone Button */}
                <button className="w-14 h-14 rounded-full bg-surface-hover border border-border shadow-sm hover:bg-black/5 flex items-center justify-center text-text-secondary transition-colors">
                  {/* Mic SVG */}
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                </button>
                
                {/* Disable Camera Button (Currently showing disabled state with red line) */}
                <button className="w-14 h-14 rounded-full bg-surface-hover border border-border shadow-sm hover:bg-black/5 flex items-center justify-center text-text-secondary transition-colors relative">
                  {/* Camera SVG */}
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  {/* Strike-through line */}
                  <span className="absolute w-full h-0.5 bg-error rotate-45 rounded-full"></span>
                </button>
                
                {/* Hang Up Button (Red) */}
                <button onClick={() => navigate('/')} className="w-16 h-16 rounded-full bg-error hover:bg-red-600 flex items-center justify-center text-white shadow-lg transition-colors border border-error">
                  {/* Phone Down SVG */}
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z" /></svg>
                </button>
              </div>
              
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
