import React, { useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, ChevronRight, CheckCircle } from 'lucide-react';
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';
import AlertBox from '../components/AlertBox';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      await axios.post("/api/auth/forgot-password", { email });
      setIsSuccess(true);
    } catch (err) {
      let errorMsg = "Failed to send reset link";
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
              <Activity className="w-6 h-6 text-text-primary" />
            </div>
            <h2 className="text-2xl font-semibold text-text-primary tracking-tight">Reset Password</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Remembered your password?{' '}
              <Link to="/login" className="font-medium text-accent hover:text-blue-600 transition-colors">
                Sign in
              </Link>
            </p>
          </motion.div>

          {isSuccess ? (
            <motion.div variants={itemVariants} className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-green-500/10 rounded-full flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-500" />
              </div>
              <h3 className="text-xl font-medium text-text-primary">Check your email</h3>
              <p className="text-text-secondary text-sm">
                If an account exists for <span className="font-medium text-text-primary">{email}</span>, we have sent a password reset link.
              </p>
              <Link to="/login" className="mt-6 w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm">
                Return to Login
              </Link>
            </motion.div>
          ) : (
            <motion.div variants={itemVariants}>
              <form onSubmit={handleSubmit} className="space-y-5">
                <AlertBox message={error} />
                <p className="text-sm text-text-secondary mb-4">
                  Enter your email address and we'll send you a link to reset your password.
                </p>
                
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

                <motion.div variants={itemVariants}>
                  <button 
                    type="submit" 
                    disabled={isSubmitting}
                    className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-xl premium-btn text-sm mt-2 disabled:opacity-70"
                  >
                    {isSubmitting ? "Sending..." : "Send Reset Link"}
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
