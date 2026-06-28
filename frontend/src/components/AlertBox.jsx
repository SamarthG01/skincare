// Import React library for defining the component
import React from 'react';
// Import framer-motion to provide a subtle "pop-in" animation when the alert appears
import { motion } from 'framer-motion';
// Import the AlertCircle icon from Lucide to visually reinforce the message
import { AlertCircle } from 'lucide-react';

// Define the AlertBox component, accepting a message string and an optional type (defaults to "error")
export default function AlertBox({ message, type = "error" }) {
  // If no message is provided, render nothing to avoid taking up empty space in the DOM
  if (!message) return null;

  // Determine if the alert is an error (red) or success (green)
  const isError = type === "error";

  return (
    // Wrap the alert in a motion.div to animate it sliding in smoothly
    <motion.div 
      // Initial state: slightly transparent and scaled down
      initial={{ opacity: 0, scale: 0.98 }}
      // Animated state: fully opaque and full size
      animate={{ opacity: 1, scale: 1 }}
      // Apply dynamic Tailwind CSS classes based on whether it's an error or a success message
      className={`p-3 rounded-lg border text-sm flex items-start gap-2 ${isError ? 'bg-error/10 text-error border-error/20' : 'bg-green-500/10 text-green-600 border-green-500/20'}`}
    >
      {/* Render the icon alongside the text, preventing it from shrinking if the text wraps to multiple lines */}
      <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
      {/* Display the actual message passed from the parent component */}
      {message}
    </motion.div>
  );
}
