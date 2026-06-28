// Import React and specific hooks for state and DOM references
import React, { useState, useRef, useEffect } from 'react';
// Import Axios for connecting to the FastAPI backend
import axios from 'axios';
// Import global auth store to handle user sessions
import { useAuthStore } from '../store/authStore';
// Import React Router components for navigation
import { Link, useNavigate } from 'react-router-dom';
// Import Framer Motion for complex animations and page transitions
import { motion, AnimatePresence } from 'framer-motion';
// Import UI components
import GlassCard from '../components/GlassCard';
import ToggleGroup from '../components/ToggleGroup';
import RadioGroupVertical from '../components/RadioGroupVertical';
import AlertBox from '../components/AlertBox';

// ------------------------------------------------------------------------------------------------
// Main Component: Home
// The core Telemedicine feature where users upload images for AI analysis
// ------------------------------------------------------------------------------------------------
export default function Home() {
  // Extract auth variables from Zustand store
  const { isAuthenticated, token } = useAuthStore();
  const navigate = useNavigate();
  
  // State to hold the user's uploaded image file or camera capture
  const [file, setFile] = useState(null);
  // State to hold the temporary local URL used to preview the image before upload
  const [previewUrl, setPreviewUrl] = useState(null);
  
  // Clean up object URL to prevent memory leaks when the file changes or component unmounts
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      // Cleanup function
      return () => URL.revokeObjectURL(url);
    } else {
      setPreviewUrl(null);
    }
  }, [file]);
  
  // State to toggle between file upload and direct camera capture
  const [inputMethod, setInputMethod] = useState('upload');
  
  // --- Camera States & Refs ---
  // Ref to the hidden HTML5 video element used for the camera feed
  const videoRef = useRef(null);
  // Ref to the hidden canvas element used to snapshot the video feed
  const canvasRef = useRef(null);
  // Boolean flag tracking if the camera stream is currently active
  const [isCameraActive, setIsCameraActive] = useState(false);
  // State to hold errors if the user denies camera permission or has no camera
  const [cameraError, setCameraError] = useState('');

  // --- Symptom States ---
  const [itchy, setItchy] = useState("");
  const [painful, setPainful] = useState("");
  const [duration, setDuration] = useState("");

  // --- Submission States ---
  // State to hold the returned AI prediction JSON payload
  const [prediction, setPrediction] = useState(null);
  // Loading state while waiting for the deep learning model to respond
  const [loading, setLoading] = useState(false);
  // Visual state to highlight the dropzone when a file is dragged over it
  const [dragActive, setDragActive] = useState(false);
  // State for displaying API errors (e.g. backend offline)
  const [submitError, setSubmitError] = useState("");

  // Handler for standard file input clicks
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  // Handler for drag enter/leave events to toggle CSS classes
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // Handler for when a user releases a dragged file onto the dropzone
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    // Grab the first file from the drag event
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  // Function to request camera permissions and attach the stream to the video element
  const startCamera = async () => {
    setCameraError('');
    try {
      // Prioritize the rear camera on mobile devices ('environment')
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsCameraActive(true);
      }
    } catch (err) {
      console.error("Camera error:", err);
      setCameraError('Unable to access camera. Please check permissions.');
    }
  };

  // Function to kill the camera stream (important for privacy and battery)
  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      // Loop through all tracks (video/audio) and stop them
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
    setIsCameraActive(false);
  };

  // Function to grab a single frame from the live video feed
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      // Match canvas size to the raw video resolution, not the CSS size
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      // Paint the current video frame onto the 2D canvas context
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convert the canvas painting to a JPEG blob
      canvas.toBlob((blob) => {
        if (blob) {
          // Wrap the blob in a File object so it perfectly mimics a standard file upload
          const captureFile = new File([blob], "camera_capture.jpg", { type: "image/jpeg" });
          setFile(captureFile);
          // Immediately stop the camera feed once we have our photo
          stopCamera();
        }
      }, 'image/jpeg', 0.9); // 0.9 quality compression
    }
  };

  // Function to handle tabs switching between 'Upload' and 'Camera' modes
  const switchTab = (tab) => {
    // If we're leaving the camera tab, make sure the light goes off
    if (isCameraActive && tab === 'upload') stopCamera();
    setInputMethod(tab);
  };

  // Final submission function to send the image and symptoms to the AI
  const handleUpload = async () => {
    // Double check a file exists
    if (!file) return;
    setLoading(true);
    setSubmitError("");
    
    // Construct a multipart/form-data payload required for file uploads
    const formData = new FormData();
    formData.append("file", file);
    // Append the clinical questionnaire data
    if (itchy) formData.append("itchy", itchy);
    if (painful) formData.append("painful", painful);
    if (duration) formData.append("duration", duration);

    try {
      // Execute POST request to the prediction engine
      const res = await axios.post("/api/predict/", formData, {
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "multipart/form-data"
        }
      });
      // Store the result, which triggers the UI to switch to the "Analysis Complete" screen
      setPrediction(res.data);
    } catch (err) {
      console.error(err);
      // Attempt to extract specific error strings from the FastAPI response
      if (err.response && err.response.data && err.response.data.detail) {
        setSubmitError(err.response.data.detail);
      } else {
        setSubmitError("Error predicting disease. Ensure you are logged in and the backend is running.");
      }
    } finally {
      // Clear loading state
      setLoading(false);
    }
  };

  return (
    // Main full-height page container with flex layout
    <div className="min-h-screen bg-transparent flex flex-col font-sans">
      
      {/* 
        ------------------------------------------------------------------------------------------------
        HERO SECTION
        Premium, Apple-style introductory header for the landing page
        ------------------------------------------------------------------------------------------------
      */}
      <header className="pt-24 pb-16 lg:pt-32 lg:pb-24 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center animate-fade-in-up">
          {/* Animated pill badge */}
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-black/5 text-text-secondary font-medium text-xs tracking-wide uppercase mb-6 bg-surface backdrop-blur-md shadow-sm"
          >
            {/* Blinking green dot */}
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse"></span>
            Enterprise Grade Diagnosis
          </motion.div>
          {/* Main Headline */}
          <h1 className="text-4xl md:text-6xl font-semibold text-text-primary mb-6 tracking-tight">
            Advanced Clinical Skin <br className="hidden md:block"/>
            <span className="text-text-secondary">Analysis Engine</span>
          </h1>
          {/* Subheadline */}
          <p className="text-lg md:text-xl max-w-2xl mx-auto text-text-secondary mb-10 leading-relaxed font-light">
            Securely capture or upload an image of a dermal condition. Our specialized neural network instantly analyzes the morphology to provide clinical insights.
          </p>
        </div>
      </header>

      {/* 
        ------------------------------------------------------------------------------------------------
        MAIN INTERACTIVE CONTENT AREA
        ------------------------------------------------------------------------------------------------
      */}
      <main className="flex-grow max-w-5xl w-full mx-auto px-4 pb-32 relative z-20">
        
        {/* State Machine: Are they logged in? */}
        {isAuthenticated ? (
          
          /* State Machine: Do we have a prediction to show? */
          prediction ? (
            
            /* --- ANALYSIS COMPLETE VIEW --- */
            <GlassCard className="!p-8 md:!p-12 animate-fade-in-up">
              
              {/* Success Header */}
              <div className="text-center mb-8">
                <div className="w-16 h-16 mx-auto bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4 shadow-sm">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                </div>
                <h2 className="text-3xl font-semibold text-text-primary tracking-tight">Analysis Complete</h2>
                <p className="text-text-secondary mt-2">Here are your clinical insights based on the image provided.</p>
              </div>

              {/* Main Insights Panel */}
              <div className="bg-surface/80 rounded-2xl p-6 md:p-8 border border-border shadow-sm mb-8">
                
                {/* Disease Name and Confidence Score */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-border pb-6 mb-6 gap-4">
                  <div>
                    <p className="text-sm text-text-tertiary font-medium uppercase tracking-wider mb-1">Detected Condition</p>
                    <h3 className="text-2xl md:text-3xl font-bold text-text-primary">{prediction.disease}</h3>
                  </div>
                  {/* Highlighted Confidence Box */}
                  <div className="bg-white border border-border px-5 py-3 rounded-xl shadow-sm text-center min-w-[120px]">
                    <p className="text-xs text-text-secondary font-medium uppercase tracking-wider mb-1">Confidence</p>
                    {/* Format float to a nice percentage */}
                    <p className="text-xl font-bold text-accent">{(prediction.confidence * 100).toFixed(1)}%</p>
                  </div>
                </div>

                {/* Narrative Clinical Advice */}
                <div className="mb-8">
                  <h4 className="text-lg font-semibold text-text-primary mb-3 flex items-center gap-2">
                    <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    Clinical Advice
                  </h4>
                  {/* Subtle blue background to draw attention */}
                  <p className="text-text-secondary leading-relaxed bg-blue-50/50 p-4 rounded-xl border border-blue-100">{prediction.advice}</p>
                </div>

                {/* Dual Lists: Action Plans */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  
                  {/* Skincare Tips */}
                  <div className="bg-white p-5 rounded-xl border border-border shadow-sm">
                    <h4 className="font-semibold text-text-primary mb-4 flex items-center gap-2">
                      <svg className="w-5 h-5 text-pink-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      Skincare Action Plan
                    </h4>
                    <ul className="space-y-3">
                      {prediction.action_plan.skincare.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-text-secondary">
                          <span className="text-accent mt-0.5">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  {/* Diet Tips */}
                  <div className="bg-white p-5 rounded-xl border border-border shadow-sm">
                    <h4 className="font-semibold text-text-primary mb-4 flex items-center gap-2">
                      <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                      Dietary Recommendations
                    </h4>
                    <ul className="space-y-3">
                      {prediction.action_plan.diet.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-sm text-text-secondary">
                          <span className="text-accent mt-0.5">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Critical Medical Warning Block (Yellow Box) */}
                <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200 flex items-start gap-3">
                  <svg className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  <p className="text-sm text-yellow-800 font-medium leading-relaxed">{prediction.warning}</p>
                </div>
              </div>

              {/* Action Footer Buttons */}
              <div className="flex flex-col sm:flex-row justify-center gap-4">
                {/* Reset button entirely clears state to allow a new photo */}
                <button 
                  onClick={() => { setPrediction(null); setFile(null); }}
                  className="px-6 py-3 border border-border rounded-xl text-text-secondary hover:text-text-primary hover:bg-black/5 transition-colors font-medium text-sm"
                >
                  Start New Analysis
                </button>
                {/* Button that forwards the entire prediction context to the Chatbot page for follow-up questions */}
                <button 
                  onClick={() => navigate('/chatbot', { state: { prediction, symptoms: { itchy, painful, duration } } })}
                  className="premium-btn px-6 py-3 rounded-xl font-medium text-sm flex items-center justify-center gap-2"
                >
                  Discuss with AI Assistant
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z" /></svg>
                </button>
              </div>
            </GlassCard>

          ) : (
          
          /* --- UPLOAD / SCANNER VIEW --- */
          <GlassCard className="!p-8 md:!p-12">
            <div className="text-center mb-12">
              <h2 className="text-2xl font-semibold text-text-primary tracking-tight">New Analysis</h2>
              <p className="text-text-secondary mt-2">Please answer a few quick questions and provide a clear photo of the area.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              
              {/* Left Column: Symptom Questionnaire */}
              <div className="space-y-8 bg-surface/50 p-6 rounded-3xl border border-border">
                <h3 className="text-lg font-medium text-text-primary border-b border-border pb-4">1. Symptom Check</h3>
                
                  {/* Reusable pill toggle components */}
                  <ToggleGroup 
                    label="Is the affected area itchy?"
                    options={["Yes", "No"]}
                    selectedValue={itchy}
                    onChange={setItchy}
                  />

                  <ToggleGroup 
                    label="Is the affected area painful?"
                    options={["Yes", "No"]}
                    selectedValue={painful}
                    onChange={setPainful}
                  />

                  {/* Vertical radio stack for longer answers */}
                  <RadioGroupVertical 
                    label="How long have you had this condition?"
                    options={["Less than a week", "1 to 4 weeks", "More than a month"]}
                    selectedValue={duration}
                    onChange={setDuration}
                  />
              </div>

              {/* Right Column: Image Intake (Upload or Camera) */}
              <div className="flex flex-col h-full">
                {/* Image Intake Header & Tab Switcher */}
                <div className="flex items-center justify-between border-b border-border pb-4 mb-6">
                  <h3 className="text-lg font-medium text-text-primary">2. Image Scan</h3>
                  <div className="bg-surface-hover p-1 rounded-xl flex text-sm font-medium border border-border">
                    <button 
                      onClick={() => switchTab('upload')}
                      className={`px-4 py-1.5 rounded-lg transition-all ${inputMethod === 'upload' ? 'bg-surface shadow-sm text-text-primary border border-black/5' : 'text-text-secondary hover:text-text-primary'}`}
                    >Upload</button>
                    <button 
                      onClick={() => switchTab('camera')}
                      className={`px-4 py-1.5 rounded-lg transition-all ${inputMethod === 'camera' ? 'bg-surface shadow-sm text-text-primary border border-black/5' : 'text-text-secondary hover:text-text-primary'}`}
                    >Camera</button>
                  </div>
                </div>

                {/* The actual input area (Framer Motion handles the crossfade between upload/camera) */}
                <div className="flex-grow flex flex-col justify-center">
                  <AnimatePresence mode="wait">
                    
                    {/* OPTION A: File Upload Drag & Drop Zone */}
                    {inputMethod === 'upload' ? (
                      <motion.div 
                        key="upload"
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        // Dynamic classNames based on drag state and whether a file is loaded
                        className={`relative flex flex-col items-center justify-center w-full h-72 rounded-3xl border transition-all duration-300 group cursor-pointer overflow-hidden bg-surface-hover/50
                          ${dragActive ? 'border-accent bg-accent/5' : 'border-border hover:border-black/20'}
                          ${file ? 'border-solid border-accent bg-accent/5' : 'border-dashed'}
                        `}
                        onDragEnter={handleDrag}
                        onDragLeave={handleDrag}
                        onDragOver={handleDrag}
                        onDrop={handleDrop}
                      >
                        {/* The actual HTML file input, stretched to fill the box but completely transparent */}
                        <input 
                          type="file" 
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
                          onChange={handleFileChange} 
                          accept="image/*" 
                        />
                        
                        {!file ? (
                          // UI when NO file is selected
                          <div className="flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                            <div className={`w-12 h-12 mb-4 rounded-full flex items-center justify-center transition-all duration-300 ${dragActive ? 'bg-accent/20 text-accent' : 'bg-black/5 text-text-secondary group-hover:bg-black/10 group-hover:text-text-primary'}`}>
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                            </div>
                            <p className="text-sm text-text-primary font-medium mb-1">
                              {dragActive ? "Drop image here" : "Click or drag & drop"}
                            </p>
                            <p className="text-xs text-text-tertiary">High resolution JPG or PNG</p>
                          </div>
                        ) : (
                          // UI when a file IS selected (shows image preview)
                          <div className="flex flex-col items-center justify-center w-full h-full p-6 text-center z-20 pointer-events-none relative overflow-hidden bg-black/20">
                            {previewUrl && <img src={previewUrl} className="absolute inset-0 w-full h-full object-cover z-0" alt="Preview" />}
                            <div className="absolute inset-0 bg-black/40 z-10"></div>
                            
                            <div className="z-20 flex flex-col items-center">
                              <div className="w-16 h-16 mb-4 rounded-full bg-accent border border-accent/20 text-white flex items-center justify-center animate-fade-in-up backdrop-blur-sm shadow-lg">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                              </div>
                              <p className="text-sm font-medium text-white truncate w-full max-w-xs drop-shadow-md">{file.name}</p>
                              <p className="text-xs text-white/80 mt-1 drop-shadow-md">Image ready for analysis</p>
                              <button 
                                type="button" 
                                onClick={(e) => { e.preventDefault(); setFile(null); setPrediction(null); }}
                                className="mt-4 text-xs text-white hover:text-red-200 cursor-pointer z-30 pointer-events-auto bg-black/50 px-4 py-1.5 rounded-full border border-white/20 hover:bg-black/70 transition-colors backdrop-blur-md shadow-sm"
                              >
                                Remove photo
                              </button>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      
                      /* OPTION B: Live Camera Feed */
                      <motion.div 
                        key="camera"
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        className="relative flex flex-col items-center justify-center w-full h-72 rounded-3xl border border-border bg-surface-hover overflow-hidden"
                      >
                        {/* State 1: Camera not started yet */}
                        {!isCameraActive && !file ? (
                          <div className="text-center p-6 flex flex-col items-center">
                            <div className="w-12 h-12 bg-black/5 rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border shadow-sm">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                            </div>
                            {cameraError ? (
                              <p className="text-error text-sm font-medium mb-4">{cameraError}</p>
                            ) : (
                              <p className="text-text-secondary text-sm font-medium mb-4">Allow camera access to capture photo</p>
                            )}
                            <button onClick={startCamera} className="premium-btn px-4 py-2 rounded-lg text-sm z-20">
                              Start Camera
                            </button>
                          </div>
                          
                        /* State 2: Photo captured from camera (Review Mode) */
                        ) : file ? (
                          <div className="flex flex-col items-center justify-center w-full h-full p-6 text-center bg-black/20 border border-accent/20 rounded-3xl absolute inset-0 z-20 overflow-hidden">
                            {previewUrl && <img src={previewUrl} className="absolute inset-0 w-full h-full object-cover z-0" alt="Preview" />}
                            <div className="absolute inset-0 bg-black/40 z-10"></div>
                            
                            <div className="z-20 flex flex-col items-center">
                              <div className="w-16 h-16 mb-4 rounded-full bg-accent border border-accent/20 text-white flex items-center justify-center backdrop-blur-sm shadow-lg">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                              </div>
                              <p className="text-sm font-medium text-white truncate w-full max-w-xs drop-shadow-md">{file.name}</p>
                              <button 
                                type="button" 
                                onClick={() => { setFile(null); startCamera(); }}
                                className="mt-4 text-xs text-white hover:text-red-200 z-30 pointer-events-auto bg-black/50 px-4 py-1.5 rounded-full border border-white/20 hover:bg-black/70 transition-colors backdrop-blur-md shadow-sm"
                              >
                                Retake photo
                              </button>
                            </div>
                          </div>
                          
                        /* State 3: Live Camera Viewfinder Active */
                        ) : (
                          <>
                            {/* The live video element */}
                            <video 
                              ref={videoRef} 
                              autoPlay 
                              playsInline 
                              className="absolute inset-0 w-full h-full object-cover z-0"
                            />
                            {/* Camera Controls Overlay */}
                            <div className="absolute bottom-4 inset-x-0 flex justify-center pb-2 z-10 gap-4">
                              {/* Close Camera Button */}
                              <button 
                                onClick={stopCamera} 
                                className="bg-surface/80 hover:bg-surface text-text-primary w-12 h-12 rounded-full border border-border flex items-center justify-center transition-transform hover:scale-105 backdrop-blur-md shadow-sm"
                                title="Stop Camera"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                              </button>
                              {/* Capture Button (Shutter ring style) */}
                              <button 
                                onClick={capturePhoto} 
                                className="bg-white/50 hover:bg-white/80 backdrop-blur-md text-text-primary w-14 h-14 rounded-full border border-black/10 flex items-center justify-center transition-transform hover:scale-105 shadow-sm"
                                title="Capture Photo"
                              >
                                <div className="w-10 h-10 rounded-full bg-white pointer-events-none shadow-sm"></div>
                              </button>
                            </div>
                          </>
                        )}
                        {/* Hidden canvas used solely for extracting the JPEG from the video stream */}
                        <canvas ref={canvasRef} className="hidden" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Final Submit Button */}
                <motion.button 
                  // Fun little 'squish' animation if they try to click it when disabled
                  whileTap={{ scale: (file && itchy && painful && duration) ? 0.98 : 1 }}
                  onClick={handleUpload} 
                  // Disable the button until all required data is provided
                  disabled={!file || loading || !itchy || !painful || !duration}
                  className="mt-8 w-full premium-btn py-4 px-6 rounded-2xl disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium flex items-center justify-center gap-2"
                >
                  {loading ? (
                    // Button Loading Spinner
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Running Analysis...
                    </>
                  ) : (
                    // Default Button State
                    <>
                      Analyze Condition
                      <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                    </>
                  )}
                </motion.button>
                
                {/* Submit Error Display */}
                <AlertBox message={submitError ? submitError.charAt(0).toUpperCase() + submitError.slice(1) : ''} />
                
                {/* Helper text explaining why the button is disabled */}
                {(!file || !itchy || !painful || !duration) && !submitError && (
                  <p className="text-center text-xs text-text-tertiary mt-3">Complete all fields to enable AI analysis</p>
                )}
              </div>
            </div>
          </GlassCard>
          )
        ) : (
          
          /* --- LOGGED OUT VIEW --- */
          /* Prevents guests from using the expensive AI models without creating an account */
          <GlassCard className="text-center flex flex-col items-center justify-center p-12 py-20">
            <div className="w-16 h-16 mx-auto bg-surface border border-border rounded-full flex items-center justify-center mb-6 shadow-sm">
              <svg className="w-6 h-6 text-text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
            </div>
            <h2 className="text-2xl md:text-3xl font-semibold text-text-primary mb-3 tracking-tight">Authentication Required</h2>
            <p className="text-text-secondary mb-8 max-w-lg mx-auto font-light">
              Sign in to access our proprietary deep learning models for accurate dermatological screening and personalized advice.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3 w-full max-w-sm mx-auto">
              <Link to="/login" className="premium-btn px-6 py-3 rounded-xl w-full sm:w-auto text-sm">
                Sign In
              </Link>
              <Link to="/register" className="premium-btn-secondary px-6 py-3 rounded-xl w-full sm:w-auto text-sm">
                Create Account
              </Link>
            </div>
          </GlassCard>
        )}
      </main>
    </div>
  );
}