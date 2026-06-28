// Import React and useState hook
import React, { useState } from 'react';
// Import Axios for connecting to the authentication backend
import axios from 'axios';
// Import React Router components for programmatic navigation and linking
import { useNavigate, Link } from 'react-router-dom';
// Import Framer Motion for entrance animations
import { motion } from 'framer-motion';
// Import Lucide icons for UI embellishment
import { AlertCircle, ChevronRight, CheckSquare } from 'lucide-react';
// Import custom reusable UI components
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import AlertBox from '../components/AlertBox';

// ------------------------------------------------------------------------------------------------
// Main Component: Register
// Handles the creation of new patient accounts
// ------------------------------------------------------------------------------------------------
export default function Register() {
  // State for form inputs
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // State to hold any error messages returned by the API
  const [error, setError] = useState('');
  
  // Router hook to redirect the user to login after successful registration
  const navigate = useNavigate();

  // Handle form submission
  const handleRegister = async (e) => {
    // Prevent the default browser form submission (which reloads the page)
    e.preventDefault();
    try {
      // POST registration data to the FastAPI backend
      // Note: By default, this endpoint creates a 'user' (patient) role, not a doctor
      await axios.post("/api/auth/register", { name, email, password });
      
      // On success, show a simple alert and redirect to the login screen
      alert("Registration successful! Please login.");
      navigate('/login');
    } catch (err) {
      // Define a generic fallback error message
      let errorMsg = "Registration failed";
      
      // Parse specific error details if the FastAPI backend provided them
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          // Standard HTTP Exception (e.g. "Email already registered")
          errorMsg = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          // Pydantic validation error
          errorMsg = err.response.data.detail[0].msg;
        }
      } else if (err.message) {
        // Fallback for network errors
        errorMsg = `Registration failed: ${err.message}`;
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
    // Centered layout matching the aesthetic of the Login and DoctorRegistration pages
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
            {/* Decorative Icon */}
            <div className="w-12 h-12 mx-auto bg-black/5 border border-black/10 rounded-xl flex items-center justify-center mb-6 shadow-sm">
              <CheckSquare className="w-6 h-6 text-text-primary" />
            </div>
            <h2 className="text-2xl font-semibold text-text-primary tracking-tight">Create an account</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Already have an account?{' '}
              {/* Link back to the Login page */}
              <Link to="/login" className="font-medium text-accent hover:text-blue-600 transition-colors">
                Sign in
              </Link>
            </p>
          </motion.div>

          {/* Form Section */}
          <motion.div variants={itemVariants}>
            <form onSubmit={handleRegister} className="space-y-5">
              
              {/* Error display component (hidden if error is empty) */}
              <AlertBox message={error} />
              
              {/* Name Input */}
              <motion.div variants={itemVariants}>
                <InputField 
                  label="Legal Name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  required
                />
              </motion.div>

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

              {/* Submit Button */}
              <motion.div variants={itemVariants} className="pt-2">
                <button type="submit" className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm mt-2">
                  Create Profile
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
