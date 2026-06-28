// Import React
import React from 'react';
// Import framer-motion (unused in this specific snippet but often used for form validation shake animations)
import { motion } from 'framer-motion';

// Define a reusable, styled wrapper around the standard HTML <input> element
export default function InputField({ 
  // Text label displayed above the input
  label, 
  // HTML input type (text, password, email, number)
  type = "text", 
  // Controlled component value
  value, 
  // Function to execute when the user types
  onChange, 
  // Ghost text shown when empty
  placeholder, 
  // Standard HTML required attribute for form validation
  required = false, 
  // Unique ID linking the label to the input for accessibility (screen readers)
  id, 
  // HTML name attribute used during form submission
  name, 
  // Allow parent components to inject overrides like margins
  className 
}) {
  return (
    // Outer wrapper for vertical spacing
    <div>
      {/* Conditionally render the label only if a label string was provided */}
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-2">
          {label}
        </label>
      )}
      {/* Wrapper to hold the input itself */}
      <div className="mt-1">
        <input 
          id={id}
          name={name}
          type={type} 
          required={required} 
          // Apply a massive string of Tailwind classes to ensure every input across the app looks identical:
          // - consistent padding (px-4 py-3)
          // - rounded corners (rounded-xl)
          // - colored focus rings (focus:ring-1 focus:ring-accent)
          // - dark mode compatibility (bg-surface text-text-primary)
          className={`block w-full px-4 py-3 border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-accent focus:border-accent transition-colors bg-surface text-text-primary placeholder-text-tertiary text-sm ${className || ''}`}
          value={value} 
          onChange={onChange}
          placeholder={placeholder}
        />
      </div>
    </div>
  );
}
