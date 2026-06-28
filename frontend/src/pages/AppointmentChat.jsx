// Import React and hooks for managing state and lifecycle
import React, { useState, useEffect, useRef } from 'react';
// Import routing hooks to get the appointment ID from the URL and to navigate
import { useParams, useNavigate } from 'react-router-dom';
// Import Axios for standard HTTP requests
import axios from 'axios';
// Import global auth store for user credentials
import { useAuthStore } from '../store/authStore';
// Import UI component
import GlassCard from '../components/GlassCard';

// Define the AppointmentChat component, enabling real-time communication between patients and doctors
export default function AppointmentChat() {
  // Extract the appointment ID from the URL path (e.g., /chat/123 -> 123)
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  // Extract user data and JWT token from the global Zustand store
  const { isAuthenticated, user, token } = useAuthStore();
  
  // State to hold the array of chat messages
  const [messages, setMessages] = useState([]);
  // State for the text input field
  const [newMessage, setNewMessage] = useState('');
  // State to hold the active WebSocket connection object
  const [ws, setWs] = useState(null);
  // Loading state while fetching initial chat history
  const [loading, setLoading] = useState(true);
  
  // Ref used to automatically scroll the chat window to the bottom when new messages arrive
  const messagesEndRef = useRef(null);

  // Primary effect hook: handles initial data load AND establishes the WebSocket connection
  useEffect(() => {
    // Security redirect: Ensure only logged-in users can access the chat
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    
    // Function to fetch historical messages from the database before starting the live socket
    const fetchHistory = async () => {
      try {
        const res = await axios.get(`http://127.0.0.1:8000/chat/${appointmentId}/history`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setMessages(res.data);
      } catch (err) {
        console.error("Failed to load chat history:", err);
      } finally {
        setLoading(false); // Clear loading state whether successful or not
      }
    };
    
    // Trigger the history fetch
    fetchHistory();
    
    // Establish the WebSocket connection directly to the FastAPI backend route handling this specific appointment
    const websocket = new WebSocket(`ws://127.0.0.1:8000/chat/ws/${appointmentId}`);
    
    // Event listener: Triggers when connection is successfully established
    websocket.onopen = () => {
      console.log("WebSocket connected");
    };
    
    // Event listener: Triggers whenever the server pushes a new message to the client
    websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      // Handle the custom 'delete' action
      if (message.action === 'delete') {
        // Remove the deleted message from local state
        setMessages(prev => prev.filter(m => m.id !== message.message_id));
      } else {
        // Append new standard chat messages to the local state
        setMessages(prev => [...prev, message]);
      }
    };
    
    // Event listener: Triggers if the connection drops
    websocket.onclose = () => {
      console.log("WebSocket disconnected");
    };
    
    // Store the WebSocket object in state so we can use it later in handleSend()
    setWs(websocket);
    
    // Cleanup function: Closes the socket when the user leaves the page to prevent memory leaks
    return () => {
      if (websocket) websocket.close();
    };
  }, [appointmentId, isAuthenticated, navigate, token]);

  // Effect hook that triggers every time the 'messages' array changes
  useEffect(() => {
    // Automatically scroll to the empty div placed at the very bottom of the message list
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handler for submitting a new message
  const handleSend = (e) => {
    // Prevent default form submission reload
    e.preventDefault();
    // Do not send empty messages, and ensure the socket is actually connected
    if (!newMessage.trim() || !ws) return;
    
    // Construct the payload matching the FastAPI backend schema expectation
    const messageData = {
      sender_id: user?.id,
      sender_name: user?.name,
      message: newMessage.trim()
    };
    
    // Send the payload over the live WebSocket connection (not an HTTP POST!)
    ws.send(JSON.stringify(messageData));
    // Clear the input field
    setNewMessage('');
  };

  // Handler for deleting a previously sent message
  const handleDelete = (messageId) => {
    if (!ws) return;
    // Send a specifically formatted action payload that the backend router recognizes as a delete command
    ws.send(JSON.stringify({
      action: "delete",
      message_id: messageId
    }));
  };

  // Helper function to format ugly ISO timestamps into clean local time (e.g., '14:30' -> '02:30 PM')
  const formatTime = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    // Main page layout with standard padding and typography
    <div className="min-h-[calc(100vh-80px)] bg-transparent flex flex-col font-sans p-4 sm:p-8 relative">
      {/* Restrict maximum width for better readability on large screens */}
      <div className="max-w-4xl mx-auto w-full relative z-10 flex flex-col h-[calc(100vh-120px)]">
        
        {/* Chat Header Area */}
        <div className="flex justify-between items-center mb-6 mt-2">
          <div className="flex items-center gap-4">
            {/* Back Button */}
            <button 
              onClick={() => navigate(-1)} 
              className="w-10 h-10 flex items-center justify-center rounded-full bg-surface border border-border hover:bg-surface-hover transition-colors shadow-sm"
            >
              <svg className="w-5 h-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            <div>
              <h1 className="text-2xl font-semibold text-text-primary tracking-tight">Appointment Chat</h1>
              <p className="text-text-secondary text-sm">Real-time consultation</p>
            </div>
          </div>
        </div>
        
        {/* Main Chat Interface Container */}
        <GlassCard className="flex-1 flex flex-col !p-0 border border-border overflow-hidden bg-surface relative shadow-xl">
          {/* Subtle decorative background pattern to mimic WhatsApp/iMessage backgrounds */}
          <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
          
          {/* Message List Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 relative z-10 custom-scrollbar">
            {loading ? (
              // Loading State
              <div className="flex justify-center items-center h-full text-text-secondary">Loading messages...</div>
            ) : messages.length === 0 ? (
              // Empty State
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="w-16 h-16 bg-surface-hover rounded-full flex items-center justify-center mb-4 border border-border shadow-sm">
                  <span className="text-2xl">👋</span>
                </div>
                <h3 className="text-text-primary font-medium">Start the conversation</h3>
                <p className="text-text-secondary text-sm mt-1">Send a message to begin your consultation.</p>
              </div>
            ) : (
              // Active State: Iterate and render messages
              messages.map((msg, index) => {
                // Determine if the current logged in user sent this specific message
                const isMe = msg.sender_id === user?.id;
                
                return (
                  // Align 'my' messages to the right, 'their' messages to the left
                  <div key={msg.id || index} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group relative`}>
                    {/* Sender Name Label */}
                    <div className="text-[10px] text-text-tertiary mb-1 px-1 uppercase tracking-wider font-medium">
                      {isMe ? 'You' : msg.sender_name}
                    </div>
                    {/* Message Bubble Styling */}
                    <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl shadow-sm text-sm relative flex items-center gap-2 ${
                      isMe 
                        ? 'bg-black text-white rounded-br-sm' // Black bubble for current user
                        : 'bg-surface-hover text-text-primary border border-border rounded-bl-sm' // Gray bubble for other user
                    }`}>
                      
                      {/* Delete Button (Only visible on hover, and only for messages YOU sent) */}
                      {isMe && (
                        <button 
                          onClick={() => handleDelete(msg.id)}
                          className="absolute -left-8 opacity-0 group-hover:opacity-100 p-1.5 text-error/70 hover:text-error bg-surface rounded-full shadow-sm border border-border transition-all"
                          title="Delete message"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      )}
                      
                      <div>
                        {/* The actual text content. whitespace-pre-wrap ensures multi-line inputs render correctly */}
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                        {/* Timestamp styling */}
                        <div className={`text-[10px] mt-1.5 text-right ${isMe ? 'text-white/70' : 'text-text-tertiary'}`}>
                          {formatTime(msg.timestamp)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            {/* Invisible div used by the scrollIntoView hook to keep the chat pinned to the bottom */}
            <div ref={messagesEndRef} />
          </div>
          
          {/* Input Area */}
          <div className="p-4 border-t border-border bg-surface relative z-10">
            <form onSubmit={handleSend} className="flex items-end gap-3">
              <div className="flex-1 relative">
                {/* Textarea used instead of input to allow for multi-line messages */}
                <textarea 
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  // Allow pressing 'Enter' to send, but 'Shift+Enter' to add a new line
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                  placeholder="Type your message..."
                  // Hide scrollbar but allow resizing up to a max-height
                  className="w-full bg-surface border border-border rounded-2xl py-3 px-4 pr-12 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent resize-none max-h-32 custom-scrollbar shadow-sm transition-all"
                  rows="1"
                  style={{ minHeight: '48px' }}
                />
              </div>
              {/* Send Button */}
              <button 
                type="submit" 
                // Disable the button if the input field is purely whitespace
                disabled={!newMessage.trim()}
                className="w-12 h-12 flex-shrink-0 flex items-center justify-center bg-black text-white rounded-2xl hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md active:scale-95"
              >
                {/* Paper Airplane Icon */}
                <svg className="w-5 h-5 ml-1" fill="currentColor" viewBox="0 0 20 20"><path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" /></svg>
              </button>
            </form>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
