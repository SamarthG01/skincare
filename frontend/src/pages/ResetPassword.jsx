import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, ChevronRight, KeyRound } from 'lucide-react';
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import AlertBox from '../components/AlertBox';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  useEffect(() => {
    if (!token) {
      setError("Invalid or missing reset token. Please request a new password reset link.");
    }
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token) return;

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      await axios.post("/api/auth/reset-password", { 
        token: token,
        new_password: password 
      });
      setIsSuccess(true);
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch (err) {
      let errorMsg = "Failed to reset password";
      if (err.response?.data?.detail) {
        if (typeof err.response.data.detail === 'string') {
          errorMsg = err.response.data.detail;
        } else if (Array.isArray(err.response.data.detail)) {
          errorMsg = err.response.data.detail[0].msg;
        }
      }
      setError(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "tween", duration: 0.3 } }
  };

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center p-4">
      <GlassCard className="w-full max-w-md !p-10 relative overflow-hidden">
        <motion.div variants={containerVariants} initial="hidden" animate="show">
          <motion.div variants={itemVariants} className="mb-8 text-center">
            <div className="w-12 h-12 mx-auto bg-black/5 border border-black/10 rounded-xl flex items-center justify-center mb-6 shadow-sm">
              <KeyRound className="w-6 h-6 text-text-primary" />
            </div>
            <h2 className="text-2xl font-semibold text-text-primary tracking-tight">Set New Password</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Must be at least 8 characters with letters, numbers, and symbols.
            </p>
          </motion.div>

          {isSuccess ? (
            <motion.div variants={itemVariants} className="text-center space-y-4">
              <h3 className="text-xl font-medium text-green-600">Password Reset Complete!</h3>
              <p className="text-text-secondary text-sm">
                Your password has been successfully updated. Redirecting to login...
              </p>
              <Link to="/login" className="mt-6 w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm">
                Go to Login Now
              </Link>
            </motion.div>
          ) : (
            <motion.div variants={itemVariants}>
              <form onSubmit={handleSubmit} className="space-y-5">
                <AlertBox message={error} />
                
                <motion.div variants={itemVariants}>
                  <InputField 
                    label="New Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    disabled={!token}
                  />
                </motion.div>

                <motion.div variants={itemVariants}>
                  <InputField 
                    label="Confirm New Password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    disabled={!token}
                  />
                </motion.div>

                <motion.div variants={itemVariants}>
                  <button 
                    type="submit" 
                    disabled={isSubmitting || !token}
                    className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm mt-2 disabled:opacity-70"
                  >
                    {isSubmitting ? "Resetting..." : "Reset Password"}
                    {!isSubmitting && <ChevronRight className="w-4 h-4" />}
                  </button>
                </motion.div>
              </form>
            </motion.div>
          )}
        </motion.div>
      </GlassCard>
    </div>
  );
}
