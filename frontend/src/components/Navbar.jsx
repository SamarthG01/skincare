// Import React and the useState hook for managing mobile menu toggles
import React, { useState } from 'react';
// Import Link for client-side routing (prevents full page reloads) and useLocation to highlight the active tab
import { Link, useLocation } from 'react-router-dom';
// Import the global authentication store to adapt the UI based on login status and role
import { useAuthStore } from '../store/authStore';
// Import framer-motion components for smooth dropdown and underline animations
import { motion, AnimatePresence } from 'framer-motion';
// Import scalable vector icons from Lucide
import { Activity, Menu, X, LogOut } from 'lucide-react';

// Define the Navbar component exported as default
export default function Navbar() {
  // Extract auth state and the logout function from Zustand
  const { isAuthenticated, user, logout } = useAuthStore();
  // Hook into the current URL to determine which nav link should be styled as active
  const location = useLocation();
  // Local state boolean to track whether the mobile hamburger menu is open
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Define the base array of navigation links available to authenticated users
  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Community', path: '/community', requiresAuth: true },
    { name: 'Analyzer', path: '/ingredients', requiresAuth: true },
    { name: 'Environment', path: '/environment', requiresAuth: true },
    { name: 'Diagnosis', path: '/chatbot', requiresAuth: true },
    { name: 'Find Care', path: '/map', requiresAuth: true },
  ];

  // Dynamically inject role-specific links into the array based on the user's permissions
  if (user?.role === 'admin') {
    // Admins get access to the moderation portal
    navLinks.push({ name: 'Admin Portal', path: '/admin', requiresAuth: true });
  } else if (user?.role === 'doctor') {
    // Verified doctors get access to their patient queue
    navLinks.push({ name: 'Doctor Dashboard', path: '/doctor-dashboard', requiresAuth: true });
  } else if (user?.role === 'user') {
    // Standard patients get access to their personal medical records
    navLinks.push({ name: 'Appointments', path: '/appointments', requiresAuth: true });
    navLinks.push({ name: 'Prescriptions', path: '/prescriptions', requiresAuth: true });
  }

  return (
    // The main navigation wrapper: fixed to the top, high z-index, with a glassmorphism blur effect
    <nav className="fixed w-full z-50 top-0 bg-surface/80 backdrop-blur-2xl border-b border-border">
      {/* Centered container defining max width and horizontal padding */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Flex container pushing logo to the left and links to the right */}
        <div className="flex justify-between items-center h-16">

          {/* Logo Section */}
          <Link to="/" className="flex items-center gap-3 group">
            {/* Animated logo icon container */}
            <div className="w-8 h-8 bg-black/5 backdrop-blur-sm text-text-primary rounded-lg flex items-center justify-center border border-black/10 transition-all duration-300 group-hover:bg-black group-hover:text-white">
              <Activity className="w-4 h-4" strokeWidth={2.5} />
            </div>
            {/* Brand Name */}
            <span className="text-lg font-semibold text-text-primary tracking-tight">
              DermaCare
            </span>
          </Link>

          {/* Desktop Navigation Links (Hidden on small screens) */}
          <div className="hidden md:flex items-center gap-1">
            {/* Map over the dynamic array of links */}
            {navLinks.map(link => {
              // Skip rendering this specific link if it requires auth but the user is a guest
              if (link.requiresAuth && !isAuthenticated) return null;
              // Check if the current browser URL matches this link's path exactly
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.name}
                  to={link.path}
                  // Apply active styling conditionally
                  className={`relative px-4 py-2 rounded-lg font-medium text-sm transition-all ${
                    isActive
                      ? 'text-text-primary' // Active state: pure black/white
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover' // Inactive: gray with hover effects
                  }`}
                >
                  {/* The visible link text */}
                  {link.name}
                  {/* If this link is active, render the animated underline */}
                  {isActive && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="absolute bottom-0 inset-x-2 h-0.5 bg-text-primary rounded-full"
                      // Spring physics for the sliding underline effect
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                </Link>
              );
            })}
          </div>

          {/* User Actions Section (Login/Logout/Profile) */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              // If logged in, show profile button and logout icon
              <div className="flex items-center gap-3">
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg hover:bg-surface-hover transition-colors"
                >
                  {/* Generate a circular avatar using the first letter of their name */}
                  <div className="w-7 h-7 rounded-full bg-black text-white flex items-center justify-center font-bold text-xs">
                    {user?.full_name?.charAt(0) || user?.name?.charAt(0) || 'U'}
                  </div>
                  {/* Display their full name */}
                  <span className="text-sm font-medium text-text-secondary">
                    {user?.full_name || user?.name}
                  </span>
                </Link>
                {/* Logout button triggering the Zustand store action */}
                <button
                  onClick={logout}
                  className="p-2 rounded-lg text-text-tertiary hover:text-error hover:bg-error/10 transition-colors"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              // If logged out, show Sign In / Register buttons
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className="text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover rounded-lg transition-colors px-3 py-2"
                >
                  Sign In
                </Link>
                {/* Use the global premium-btn CSS class for the primary call-to-action */}
                <Link
                  to="/register"
                  className="premium-btn px-5 py-2 rounded-lg text-sm"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Menu Toggle Button (Visible only on small screens) */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors"
            >
              {/* Toggle icon based on state */}
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown Panel */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            // Dropdown slide animation
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="md:hidden overflow-hidden border-t border-border bg-surface/95 backdrop-blur-2xl"
          >
            <div className="px-4 pt-3 pb-5 space-y-1">
              {/* Map over links for the mobile view */}
              {navLinks.map(link => {
                if (link.requiresAuth && !isAuthenticated) return null;
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.name}
                    to={link.path}
                    // Close the menu automatically when a link is clicked
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block px-4 py-3 rounded-xl font-medium text-sm transition-colors ${
                      isActive
                        ? 'bg-black/5 text-text-primary' // Active background highlight
                        : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                    }`}
                  >
                    {link.name}
                  </Link>
                );
              })}

              {/* Mobile User Actions Separator */}
              <div className="border-t border-border mt-4 pt-4">
                {isAuthenticated ? (
                  <>
                    {/* Mobile Profile Link */}
                    <Link
                      to="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-text-secondary hover:bg-surface-hover transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-bold text-xs">
                        {user?.full_name?.charAt(0) || user?.name?.charAt(0) || 'U'}
                      </div>
                      My Profile
                    </Link>
                    {/* Mobile Logout Button */}
                    <button
                      onClick={() => { logout(); setMobileMenuOpen(false); }}
                      className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-error hover:bg-error/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  // Mobile Auth Buttons Grid
                  <div className="grid grid-cols-2 gap-3">
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center justify-center py-3 rounded-xl border border-border font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors text-sm"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="premium-btn py-3 rounded-xl text-sm"
                    >
                      Get Started
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
