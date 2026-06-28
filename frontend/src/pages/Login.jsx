// Import React and useState hook
import React, { useState } from 'react';
// Import Axios for connecting to the authentication backend
import axios from 'axios';
// Import React Router components for programmatic navigation and links
import { useNavigate, Link } from 'react-router-dom';
// Import the global authentication store to persist login state across the app
import { useAuthStore } from '../store/authStore';
// Import Framer Motion for entrance animations
import { motion } from 'framer-motion';
// Import Lucide icons
import { AlertCircle, ChevronRight, Activity } from 'lucide-react';
// Import custom UI components
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import AlertBox from '../components/AlertBox';

// ------------------------------------------------------------------------------------------------
// Main Component: Login
// The authentication gateway for existing users
// ------------------------------------------------------------------------------------------------
export default function Login() {
  // State for form inputs
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // State to hold any error messages returned by the API
  const [error, setError] = useState('');
  
  // Router hook to redirect the user after a successful login
  const navigate = useNavigate();
  // Extract the setAuth action from Zustand to globally store the JWT and user profile
  const { setAuth } = useAuthStore();

  // Handle form submission
  const handleLogin = async (e) => {
    // Prevent the default browser form submission (which reloads the page)
    e.preventDefault();
    try {
      // Step 1: POST credentials to the login endpoint to receive a JWT access token
      const res = await axios.post("/api/auth/login", { email, password });
      
      // Step 2: Use the newly acquired token to fetch the full user profile (including their role: user vs doctor)
      const userRes = await axios.get("/api/auth/me", {
        headers: { Authorization: `Bearer ${res.data.access_token}` }
      });
      
      // Step 3: Save both the token and the user profile to global state
      setAuth(res.data.access_token, userRes.data);
      
      // Step 4: Redirect the user to the dashboard/home page
      navigate('/');
    } catch (err) {
      // Define a generic fallback error message
      let errorMsg = "Login failed";
      
      // Parse specific error details if the FastAPI backend provided them
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          // Standard HTTP Exception
          errorMsg = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          // Pydantic validation error (e.g. malformed email)
          errorMsg = err.response.data.detail[0].msg;
        }
      } else if (err.message) {
        // Fallback for network errors (e.g. server is down)
        errorMsg = `Login failed: ${err.message}`;
      }
      
      // Update state to render the AlertBox
      setError(errorMsg);
    }
  };

  // --- Animation Variants ---
  // Controls the staggered fade-in effect of the form fields
  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "tween", duration: 0.3 } }
  };

  return (
    // Centered layout matching the aesthetic of the Register and DoctorRegistration pages
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4">
      <GlassCard className="w-full max-w-md !p-10 relative overflow-hidden">
        
        {/* Animated Wrapper */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          {/* Header Section */}
          <motion.div variants={itemVariants} className="mb-8 text-center">
            {/* Logo Icon */}
            <div className="w-12 h-12 mx-auto bg-black/5 border border-black/10 rounded-xl flex items-center justify-center mb-6 shadow-sm">
              <Activity className="w-6 h-6 text-text-primary" />
            </div>
            <h2 className="text-2xl font-semibold text-text-primary tracking-tight">Welcome back</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Don't have an account?{' '}
              {/* Link to the Registration page */}
              <Link to="/register" className="font-medium text-accent hover:text-blue-600 transition-colors">
                Sign up
              </Link>
            </p>
          </motion.div>

          {/* Form Section */}
          <motion.div variants={itemVariants}>
            <form onSubmit={handleLogin} className="space-y-5">
              
              {/* Error display component (hidden if error is empty) */}
              <AlertBox message={error} />
              
              {/* Email Input */}
              <motion.div variants={itemVariants}>
                <InputField 
                  label="Email address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient@clinic.com"
                  required
                />
              </motion.div>

              {/* Password Input */}
              <motion.div variants={itemVariants}>
                <InputField 
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </motion.div>

              {/* Form Utility Row: Remember Me & Forgot Password */}
              <motion.div variants={itemVariants} className="flex items-center justify-between">
                {/* Remember Me Checkbox (UI only right now, JWT usually handles persistence) */}
                <div className="flex items-center">
                  <input id="remember-me" name="remember-me" type="checkbox" className="h-4 w-4 text-accent bg-surface border-border focus:ring-accent rounded" />
                  <label htmlFor="remember-me" className="ml-2 block text-sm text-text-secondary">
                    Remember me
                  </label>
                </div>
                {/* Forgot Password Link */}
                <div className="text-sm">
                  <Link to="/forgot-password" className="font-medium text-accent hover:text-blue-600 transition-colors">
                    Forgot Password?
                  </Link>
                </div>
              </motion.div>

              {/* Submit Button */}
              <motion.div variants={itemVariants}>
                <button type="submit" className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm mt-2">
                  Sign In
                  <ChevronRight className="w-4 h-4" />
                </button>
              </motion.div>
              
            </form>
          </motion.div>
        </motion.div>
      </GlassCard>
    </div>
  );
}
