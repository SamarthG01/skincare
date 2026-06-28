// Import the core React library required for all JSX rendering
import React from 'react';
// Import routing components from React Router DOM to manage single-page application navigation
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
// Import AnimatePresence from Framer Motion to enable exit animations when components unmount
import { AnimatePresence } from 'framer-motion';

// Import the global navigation bar component rendered on every page
import Navbar from './components/Navbar';
// Import the core page components corresponding to specific routes
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Chatbot from './pages/Chatbot';
import MapPage from './pages/MapPage';
import Profile from './pages/Profile';

// Import the global state management hook (Zustand) to check authentication status
import { useAuthStore } from './store/authStore';
// Import a wrapper component that applies enter/exit animations to route changes
import PageTransition from './components/PageTransition';
// Import the dynamic, animated background component used as the app's visual foundation
import AuroraBackground from './components/AuroraBackground';

// Import specialized feature pages
import Environment from './pages/Environment';
import Community from './pages/Community';
import Ingredients from './pages/Ingredients';
import AppointmentChat from './pages/AppointmentChat';
import Admin from './pages/Admin';
import DoctorRegistration from './pages/DoctorRegistration';
import DoctorDashboard from './pages/DoctorDashboard';
import PatientAppointments from './pages/PatientAppointments';
import Prescriptions from './pages/Prescriptions';
// Import the global notification listener that alerts users to upcoming appointments
import AppointmentNotifier from './components/AppointmentNotifier';

// Define a Higher-Order Component (HOC) acting as a route guard
const ProtectedRoute = ({ children }) => {
  // Extract the boolean authentication flag from the global Zustand store
  const { isAuthenticated } = useAuthStore();
  // If the user is logged in, render the protected component; otherwise, redirect to the login screen
  return isAuthenticated ? children : <Navigate to="/login" />;
};

// Define a dedicated component to manage route transitions cleanly
function AnimatedRoutes() {
  // Hook into the current URL location to trigger React re-renders when the path changes
  const location = useLocation();
  
  return (
    // Wrap the router in AnimatePresence; 'wait' mode ensures the old page exits BEFORE the new page enters
    <AnimatePresence mode="wait">
      {/* Provide the location object and key to force Framer Motion to recognize route changes */}
      <Routes location={location} key={location.pathname}>
        {/* Public Routes - Accessible to anyone */}
        <Route path="/" element={<PageTransition><Home /></PageTransition>} />
        <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
        <Route path="/register" element={<PageTransition><Register /></PageTransition>} />
        <Route path="/forgot-password" element={<PageTransition><ForgotPassword /></PageTransition>} />
        <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
        
        {/* Protected Routes - Wrapped in the ProtectedRoute HOC to block guests */}
        <Route path="/chatbot" element={<ProtectedRoute><PageTransition><Chatbot /></PageTransition></ProtectedRoute>} />
        <Route path="/map" element={<ProtectedRoute><PageTransition><MapPage /></PageTransition></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><PageTransition><Profile /></PageTransition></ProtectedRoute>} />
        <Route path="/environment" element={<ProtectedRoute><PageTransition><Environment /></PageTransition></ProtectedRoute>} />
        <Route path="/community" element={<ProtectedRoute><PageTransition><Community /></PageTransition></ProtectedRoute>} />
        <Route path="/ingredients" element={<ProtectedRoute><PageTransition><Ingredients /></PageTransition></ProtectedRoute>} />
        {/* Dynamic Route: Uses the :appointmentId param to fetch the correct chat room */}
        <Route path="/chat/:appointmentId" element={<ProtectedRoute><PageTransition><AppointmentChat /></PageTransition></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute><PageTransition><Admin /></PageTransition></ProtectedRoute>} />
        <Route path="/doctor-registration" element={<ProtectedRoute><PageTransition><DoctorRegistration /></PageTransition></ProtectedRoute>} />
        <Route path="/doctor-dashboard" element={<ProtectedRoute><PageTransition><DoctorDashboard /></PageTransition></ProtectedRoute>} />
        <Route path="/appointments" element={<ProtectedRoute><PageTransition><PatientAppointments /></PageTransition></ProtectedRoute>} />
        <Route path="/prescriptions" element={<ProtectedRoute><PageTransition><Prescriptions /></PageTransition></ProtectedRoute>} />
      </Routes>
    </AnimatePresence>
  );
}

// Define the root App component that assembles the global layout
function App() {
  return (
    // Wrap the entire application in the BrowserRouter context
    <Router>
      {/* Wrap the app in the global animated Aurora background */}
      <AuroraBackground>
        {/* Ensure the layout spans at least the full height of the viewport using Flexbox */}
        <div className="flex flex-col min-h-screen">
          {/* Render the fixed top navigation bar */}
          <Navbar />
          {/* Mount the invisible listener that checks for upcoming appointments and fires toast notifications */}
          <AppointmentNotifier />
          {/* The main content area: grows to fill space, with pt-16 (4rem) padding to prevent content from slipping under the fixed Navbar */}
          <div className="flex-grow pt-16">
            {/* Inject the route manager */}
            <AnimatedRoutes />
          </div>
        </div>
      </AuroraBackground>
    </Router>
  );
}

// Export the App component to be mounted by main.jsx
export default App;
