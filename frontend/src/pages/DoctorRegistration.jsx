// Import React and standard hooks
import React, { useState, useEffect } from 'react';
// Import Axios for connecting to the authentication/verification endpoints
import axios from 'axios';
// Import routing hook for programmatically redirecting users after submission
import { useNavigate } from 'react-router-dom';
// Import Framer Motion for smooth form entry animations
import { motion } from 'framer-motion';
// Import Lucide icons for UI embellishment
import { AlertCircle, ChevronRight, Stethoscope } from 'lucide-react';
// Import custom UI components to maintain consistent design language
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import AlertBox from '../components/AlertBox';
// Import the global auth store to verify login status and get the JWT token
import { useAuthStore } from '../store/authStore';

// Define the DoctorRegistration component: a form for regular users to apply for elevated 'doctor' privileges
export default function DoctorRegistration() {
  // State for the medical specialization field
  const [specialization, setSpecialization] = useState('Dermatologist');
  // State for the medical license number (used by admins for manual verification)
  const [licenseNumber, setLicenseNumber] = useState('');
  // State for years of experience
  const [experienceYears, setExperienceYears] = useState(1);
  // State to describe when the doctor is generally available for telemedicine calls
  const [availability, setAvailability] = useState('Monday - Friday, 9AM - 5PM');
  // State for displaying API submission errors
  const [error, setError] = useState('');
  // State flag to toggle the UI to a "Success" screen after submitting
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  
  // Extract auth status and the active JWT token
  const { isAuthenticated, token } = useAuthStore();

  // Primary effect hook: Security redirect
  useEffect(() => {
    // If the user isn't logged in, they can't apply to be a doctor. Kick them to login.
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, navigate]);

  // Function to handle the form submission
  const handleRegister = async (e) => {
    // Prevent default HTML form reload
    e.preventDefault();
    try {
      // POST the application data to the backend
      await axios.post(
        "/api/auth/doctor-register", 
        { 
          specialization, 
          license_number: licenseNumber, 
          // Ensure experience is sent as an integer to match Pydantic schema validation
          experience_years: parseInt(experienceYears), 
          availability 
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      // On success, hide the form and show the success message
      setSuccess(true);
      // Automatically redirect the user back to their profile page after 3 seconds
      setTimeout(() => navigate('/profile'), 3000);
    } catch (err) {
      // Extensive error parsing logic to handle the various ways FastAPI/Pydantic returns validation errors
      let errorMsg = "Registration failed";
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          // Handle standard HTTP exceptions raised manually in the backend
          errorMsg = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          // Handle automatic Pydantic validation errors (which return as arrays)
          errorMsg = err.response.data.detail[0].msg;
        }
      }
      // Display the parsed error to the user
      setError(errorMsg);
    }
  };

  // Define Framer Motion variants for staggering the entrance of form elements
  const containerVariants = {
    hidden: { opacity: 0 },
    // staggerChildren causes each child element to wait 0.1s longer than the previous one before animating in
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "tween", duration: 0.3 } }
  };

  // Conditional Rendering: If the form was submitted successfully, show this confirmation screen instead
  if (success) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4">
        <GlassCard className="w-full max-w-md !p-10 text-center">
          <div className="w-16 h-16 mx-auto bg-success/10 text-success rounded-full flex items-center justify-center mb-6">
            <Stethoscope className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-semibold text-text-primary mb-2">Application Submitted</h2>
          <p className="text-text-secondary">
            Your application to become a verified doctor has been submitted to the admin for review. You will be notified once approved.
          </p>
          <p className="text-sm text-text-tertiary mt-4">Redirecting to profile...</p>
        </GlassCard>
      </div>
    );
  }

  // Default Rendering: The application form
  return (
    // Centered layout to match login/register screens
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4">
      <GlassCard className="w-full max-w-md !p-10 relative overflow-hidden">
        {/* Animated container wrapper */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
        >
          {/* Form Header */}
          <motion.div variants={itemVariants} className="mb-8 text-center">
            <div className="w-12 h-12 mx-auto bg-black/5 border border-black/10 rounded-xl flex items-center justify-center mb-6 shadow-sm">
              <Stethoscope className="w-6 h-6 text-text-primary" />
            </div>
            <h2 className="text-2xl font-semibold text-text-primary tracking-tight">Doctor Verification</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Apply to become a verified medical professional on our platform.
            </p>
          </motion.div>

          {/* Registration Form */}
          <motion.div variants={itemVariants}>
            <form onSubmit={handleRegister} className="space-y-5">
              
              {/* Reusable alert box component to display error messages */}
              <AlertBox message={error} />
              
              {/* Specialization Input */}
              <motion.div variants={itemVariants}>
                <InputField 
                  label="Specialization"
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Dermatologist"
                  required
                />
              </motion.div>

              {/* License Number Input (Critical for verification) */}
              <motion.div variants={itemVariants}>
                <InputField 
                  label="License Number"
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="MD-12345678"
                  required
                />
              </motion.div>

              {/* Experience Years Input */}
              <motion.div variants={itemVariants} className="grid grid-cols-2 gap-4">
                <InputField 
                  label="Experience (Years)"
                  type="number"
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  required
                />
              </motion.div>

              {/* Availability Input */}
              <motion.div variants={itemVariants}>
                <InputField 
                  label="Availability"
                  type="text"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="e.g. Mon-Fri, 9AM-5PM"
                  required
                />
              </motion.div>

              {/* Submit Button */}
              <motion.div variants={itemVariants} className="pt-2">
                <button type="submit" className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm mt-2">
                  Submit Application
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
