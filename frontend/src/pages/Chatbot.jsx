// Import React and standard hooks
import React, { useState, useRef, useEffect } from 'react';
// Import Axios for connecting to the FastAPI /api/chatbot/ endpoint
import axios from 'axios';
// Import auth store to retrieve the JWT token
import { useAuthStore } from '../store/authStore';
// Import React Router hook to access state passed during navigation
import { useLocation } from 'react-router-dom';
// Import Lucide icons
import { Bot, Download, AlertTriangle, Send, Activity } from 'lucide-react';
// Import the global glassmorphism card component
import GlassCard from '../components/GlassCard';

// ------------------------------------------------------------------------------------------------
// Helper Component: TypewriterText
// Simulates the AI "typing" out its response character by character rather than snapping in instantly
// ------------------------------------------------------------------------------------------------
function TypewriterText({ text, onComplete }) {
  // State to hold the slowly growing string of text
  const [displayedText, setDisplayedText] = useState('');
  
  useEffect(() => {
    let i = 0;
    // Set an interval to run every 15 milliseconds
    const intervalId = setInterval(() => {
      // Update the state with a substring of the target text
      setDisplayedText(text.slice(0, i + 1));
      // Increase index by 2 characters per tick to speed up typing slightly without losing the effect
      i += 2; 
      
      // Attempt to find the chat container DOM element
      const chatContainer = document.getElementById('chat-container');
      if (chatContainer) {
        // Automatically scroll to the bottom as the text grows, so the user doesn't have to scroll manually
        chatContainer.scrollTop = chatContainer.scrollHeight;
      }

      // If we've reached the end of the string...
      if (i >= text.length) {
        // Set exactly to the final string just in case 'i += 2' overshot
        setDisplayedText(text);
        // Clear the interval to stop the loop
        clearInterval(intervalId);
        // Fire the callback to let the parent know the animation is done
        if (onComplete) onComplete();
      }
    }, 15);

    // Cleanup: Clear the interval if the component unmounts mid-animation
    return () => clearInterval(intervalId);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <span>
      {/* Render the calculated substring */}
      {displayedText}
      {/* Render a blinking cursor block at the end of the text */}
      <span className="inline-block w-2 h-4 ml-1 bg-gray-400 align-middle animate-pulse"></span>
    </span>
  );
}

// ------------------------------------------------------------------------------------------------
// Main Component: Chatbot
// ------------------------------------------------------------------------------------------------
export default function Chatbot() {
  // Retrieve token from Zustand
  const { token } = useAuthStore();
  // Location hook gives us access to data passed via navigate('/chat', { state: { ... } })
  const location = useLocation();
  
  // Extract AI prediction and symptom data if the user arrived here from the Telemedicine scanner
  const p = location.state?.prediction;
  const s = location.state?.symptoms;
  // Boolean flag to quickly check if we are in a follow-up context or a blank slate context
  const hasPrediction = !!p;

  // Initialize the message list using a lazy initializer function
  const [messages, setMessages] = useState(() => {
    // If the user scanned an image before arriving here...
    if (hasPrediction) {
      // Build a natural language string summarizing their reported symptoms
      const symps = [];
      if (s.itchy === 'Yes') symps.push('itchy');
      if (s.painful === 'Yes') symps.push('painful');
      
      const symptomsStr = symps.length > 0 
        ? `You noted it is ${symps.join(' and ')}, lasting for ${s.duration}.` 
        : `You noted it has lasted for ${s.duration}.`;

      // Seed the chat history with a massive context block that acts as the Bot's "first message"
      return [
        { 
          role: 'bot', 
          // Inject the prediction name, confidence, symptoms, and medical advice
          text: `I've analyzed your image scan. **Our AI detected ${p.disease}** (${Math.round(p.confidence * 100)}% confidence).\n\n${symptomsStr}\n\n**Advice:** ${p.advice}\n\nHow can I help you understand or manage this condition?`, 
          // Extract any critical medical warnings (like 'Seek immediate care')
          warning: p.warning 
        }
      ];
    }
    // If they navigated directly to the chat without scanning an image, provide a generic greeting
    return [
      { role: 'bot', text: 'Hello! I am your AI clinical assistant. How can I help you with your health concerns today?', warning: false }
    ];
  });

  // State for the user's text input box
  const [input, setInput] = useState('');
  // Loading state to disable the send button and show a typing indicator while waiting for the LLM
  const [loading, setLoading] = useState(false);
  // Ref used for auto-scrolling
  const messagesEndRef = useRef(null);

  // Helper function to scroll to the bottom of the message list
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Trigger scroll whenever messages change or loading state toggles
  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Callback passed to TypewriterText. Once typing finishes, update the message to 'isNew: false' 
  // so it renders instantly (without typewriter effect) on subsequent re-renders
  const handleTypingComplete = (index) => {
    setMessages(prev => prev.map((msg, i) => i === index ? { ...msg, isNew: false } : msg));
  };

  // Function to submit a new message to the LLM backend
  const sendMessage = async (e) => {
    // Prevent form default reload
    e.preventDefault();
    // Do nothing if input is empty
    if (!input.trim()) return;

    const userMessage = input.trim();
    // Immediately append the user's message to the UI
    setMessages((prev) => [...prev, { role: 'user', text: userMessage }]);
    // Clear the input box
    setInput('');
    // Trigger the loading animation (three bouncing dots)
    setLoading(true);

    try {
      // POST the message to the FastAPI LangChain endpoint
      const res = await axios.post("/api/chatbot/", 
        { message: userMessage },
        { headers: { "Authorization": `Bearer ${token}` } }
      );
      
      // Append the bot's response to the UI. Set isNew: true so the Typewriter effect triggers
      setMessages((prev) => [
        ...prev, 
        { role: 'bot', text: res.data.response, warning: res.data.warning, isNew: true }
      ]);
    } catch (err) {
      console.error(err);
      // Fallback error handling
      const errorDetail = err.response?.data?.detail || err.message;
      setMessages((prev) => [
        ...prev, 
        { role: 'bot', text: `Sorry, I encountered an error: ${typeof errorDetail === 'object' ? JSON.stringify(errorDetail) : errorDetail}`, warning: false, isNew: true }
      ]);
    } finally {
      // Clear loading state regardless of success/fail
      setLoading(false);
    }
  };

  // Triggers the browser's native print dialog
  const generatePDF = () => {
    window.print();
  };

  return (
    // Main container
    <div className="container mx-auto py-8 px-4 max-w-4xl h-[calc(100vh-80px)] flex flex-col font-sans relative bg-transparent">
      
      {/* 
        Chat Interface Window 
        NOTE: 'print:hidden' hides this entire complex UI when the user hits print, 
        allowing the hidden PDF template at the bottom of the file to render instead
      */}
      <GlassCard className="flex flex-col flex-grow overflow-hidden relative print:hidden !p-0 border border-border">
        
        {/* Sticky Chat Header */}
        <div className="bg-surface/80 backdrop-blur-md border-b border-border p-4 flex items-center justify-between z-10 sticky top-0">
          <div className="flex items-center">
            {/* Bot Avatar Icon */}
            <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center text-accent mr-3 border border-accent/20 relative">
              <Activity className="w-5 h-5" />
              {/* Little green 'online' indicator dot */}
              <span className="absolute -bottom-1 -right-1 w-3 h-3 bg-success border-2 border-surface rounded-full"></span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary leading-tight">DermaCare AI</h2>
              <p className="text-text-secondary text-xs mt-0.5">Clinical Assistant</p>
            </div>
          </div>
          
          {/* Only show the Download Report button if they came from the scanner with a prediction */}
          {hasPrediction && (
            <div className="flex flex-col items-end">
              <button 
                onClick={generatePDF}
                className="flex items-center gap-2 bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary font-medium py-1.5 px-3 rounded-lg transition-colors border border-border cursor-pointer text-xs"
              >
                <Download className="w-4 h-4" />
                Report
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Chat Area */}
        <div id="chat-container" className="flex-grow overflow-y-auto bg-white flex flex-col custom-scrollbar pb-10">
          {/* Iterate over message state */}
          {messages.map((msg, idx) => {
            const isBot = msg.role === 'bot';
            return (
            // Alternate background colors depending on who sent the message (ChatGPT style)
            <div key={idx} className={`w-full py-6 ${isBot ? 'bg-gray-50 border-y border-gray-100' : 'bg-white'} animate-fade-in-up`} style={{ animationDelay: '0.1s' }}>
              <div className="max-w-3xl mx-auto flex gap-4 md:gap-6 px-4">
                {/* Avatar */}
                <div className={`w-8 h-8 rounded-sm flex-shrink-0 flex items-center justify-center mt-0.5 ${isBot ? 'bg-[#10a37f] text-white' : 'bg-gray-800 text-white'}`}>
                  {isBot ? <Bot className="w-5 h-5" /> : <div className="text-sm font-semibold">U</div>}
                </div>
                {/* Text Content */}
                <div className="flex-grow flex flex-col pt-1 min-w-0">
                  <div className="text-gray-800 whitespace-pre-wrap leading-relaxed text-[15px]">
                    {/* If it's a new bot message, use the Typewriter. Otherwise, render plain text */}
                    {isBot && msg.isNew ? (
                      <TypewriterText text={msg.text} onComplete={() => handleTypingComplete(idx)} />
                    ) : (
                      msg.text
                    )}
                  </div>
                  
                  {/* If the message object contains a 'warning' string, render it as a distinct red alert box below the text */}
                  {msg.warning && (
                    <div className="mt-4 bg-red-50 text-red-700 p-3 rounded-md border border-red-200 flex items-start gap-2 max-w-2xl">
                      <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span className="text-sm font-medium">{msg.warning}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )})}
          
          {/* Loading Indicator (Shown when waiting for the API to respond) */}
          {loading && (
            <div className="w-full py-6 bg-gray-50 border-y border-gray-100 animate-fade-in-up">
              <div className="max-w-3xl mx-auto flex gap-4 md:gap-6 px-4">
                <div className="w-8 h-8 rounded-sm flex-shrink-0 flex items-center justify-center mt-0.5 bg-[#10a37f] text-white">
                  <Bot className="w-5 h-5" />
                </div>
                {/* Three bouncing dots container */}
                <div className="flex-grow flex items-center h-8 gap-1.5">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.15s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-pulse" style={{ animationDelay: '0.3s' }}></div>
                </div>
              </div>
            </div>
          )}
          {/* Invisible spacer div used as target for scrollIntoView */}
          <div ref={messagesEndRef} className="h-4" />
        </div>

        {/* User Input Area */}
        <div className="p-4 bg-surface/80 border-t border-border backdrop-blur-md">
          <form onSubmit={sendMessage} className="flex gap-2 relative max-w-4xl mx-auto">
            <input 
              type="text" 
              // Large horizontal padding on right (pr-12) to ensure text doesn't flow underneath the absolutely positioned send button
              className="flex-grow pl-4 pr-12 py-3 border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent transition-colors bg-surface text-text-primary placeholder-text-tertiary text-sm backdrop-blur-sm shadow-sm"
              value={input} 
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe your symptoms..."
            />
            {/* Absolute positioning places the button inside the input field */}
            <button 
              type="submit" 
              disabled={loading || !input.trim()}
              className="absolute right-1.5 top-1.5 bottom-1.5 aspect-square bg-accent hover:bg-accent/90 text-white rounded-lg transition-all disabled:opacity-50 flex items-center justify-center border border-accent/50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          {/* Mandatory AI disclaimer */}
          <div className="text-center mt-2">
            <p className="text-xs text-text-tertiary">DermaCare AI can make mistakes. Verify critical information.</p>
          </div>
        </div>
      </GlassCard>

      {/* 
        ------------------------------------------------------------------------------------------------
        HIDDEN PDF REPORT TEMPLATE 
        This section is completely hidden from the user (`hidden`) UNLESS they trigger window.print() (`print:block`).
        It strips out the dark mode, animations, and input fields to create a clean, clinical-looking document.
        ------------------------------------------------------------------------------------------------
      */}
      {hasPrediction && (
        <div className="hidden print:block w-full bg-white text-gray-900 font-sans absolute top-0 left-0 p-8">
          
          {/* Report Header: Logo and Timestamp */}
          <div className="flex items-center justify-between border-b border-gray-300 pb-4 mb-6 mt-4">
            <div>
              <h1 className="text-3xl font-semibold text-gray-900 mb-1">DermaCare</h1>
              <p className="text-sm text-gray-600">Clinical Assessment Report</p>
            </div>
            <div className="text-right text-gray-500 text-xs">
              <p>Date: {new Date().toLocaleDateString()}</p>
              <p>Time: {new Date().toLocaleTimeString()}</p>
              {/* Generate a random "Patient ID" string to look professional */}
              <p>ID: {Math.random().toString(36).substring(2, 10).toUpperCase()}</p>
            </div>
          </div>

          {/* Primary Diagnosis Banner */}
          <div className="bg-gray-50 p-6 rounded border border-gray-200 mb-6">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-widest mb-1">Primary Finding</p>
            <div className="flex items-end justify-between">
              <h2 className="text-2xl font-bold text-gray-900 capitalize">{p.disease}</h2>
              <div className="text-right">
                <span className="text-xl font-bold text-gray-900">{Math.round(p.confidence * 100)}%</span>
                <span className="text-xs text-gray-500 ml-1">Confidence</span>
              </div>
            </div>
          </div>

          {/* Two-column layout: Symptoms on left, AI Advice on right */}
          <div className="grid grid-cols-2 gap-6 mb-6">
            <div>
              <h3 className="text-sm font-semibold border-b border-gray-200 pb-1 mb-3 text-gray-900">Patient Symptoms</h3>
              <ul className="space-y-1.5 text-gray-700 text-sm">
                <li><span className="font-medium">Itchy:</span> {s.itchy}</li>
                <li><span className="font-medium">Painful:</span> {s.painful}</li>
                <li><span className="font-medium">Duration:</span> {s.duration}</li>
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold border-b border-gray-200 pb-1 mb-3 text-gray-900">Clinical Advice</h3>
              <p className="text-gray-700 text-sm leading-relaxed">{p.advice}</p>
            </div>
          </div>

          {/* Detailed Action Plan (If provided by the AI) */}
          {p.action_plan && (
            // break-inside-avoid prevents the printer from splitting this section across two physical pages
            <div className="mb-6 break-inside-avoid">
              <h3 className="text-sm font-semibold border-b border-gray-200 pb-1 mb-3 text-gray-900">Treatment Protocol</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded border border-gray-200">
                  <h4 className="font-semibold text-gray-900 mb-2 text-xs uppercase">Skincare</h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-gray-700">
                    {p.action_plan.skincare?.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </div>
                <div className="bg-white p-4 rounded border border-gray-200">
                  <h4 className="font-semibold text-gray-900 mb-2 text-xs uppercase">Dietary</h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-gray-700">
                    {p.action_plan.diet?.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Critical Warnings (If applicable) */}
          {p.warning && (
            <div className="bg-red-50 p-4 rounded border border-red-100 mb-6 flex items-start gap-3 break-inside-avoid">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-red-900 font-medium text-xs leading-relaxed">{p.warning}</p>
            </div>
          )}

          {/* Full Chat Transcript appended to the bottom of the PDF */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <h3 className="text-sm font-semibold mb-4 text-gray-900">Consultation Transcript</h3>
            <div className="space-y-3">
              {messages.map((msg, idx) => (
                <div key={idx} className={`p-3 rounded border break-inside-avoid ${msg.role === 'user' ? 'bg-gray-50 border-gray-200 ml-12' : 'bg-white border-gray-200 mr-12'}`}>
                  <p className="text-[10px] font-medium text-gray-500 mb-1 uppercase tracking-widest">{msg.role === 'user' ? 'Patient' : 'DermaCare AI'}</p>
                  <p className="text-xs text-gray-900 whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Legal Medical Disclaimer for the PDF */}
          <div className="mt-12 pt-4 border-t border-gray-200 text-center break-inside-avoid pb-8">
            <p className="text-[10px] text-gray-500 font-medium uppercase tracking-widest mb-1">Medical Disclaimer</p>
            <p className="text-[10px] text-gray-500 max-w-2xl mx-auto leading-relaxed">
              This report was generated automatically by an AI algorithm. 
              It is intended for informational purposes only and DOES NOT substitute for professional medical advice, diagnosis, or treatment. 
              Please consult a licensed dermatologist.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
