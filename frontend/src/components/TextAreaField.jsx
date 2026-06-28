// Import React
import React from 'react';

// Define a reusable textarea component, similar to InputField but for multi-line text (e.g., forum posts, symptoms)
export default function TextAreaField({ 
  // The label text shown above the box
  label, 
  // Controlled component value
  value, 
  // Callback when text changes
  onChange, 
  // Ghost text
  placeholder, 
  // Standard HTML required flag
  required = false, 
  // Number of visible text lines before scrolling occurs
  rows = 3, 
  // HTML id attribute
  id, 
  // HTML name attribute
  name, 
  // Custom Tailwind class overrides
  className 
}) {
  return (
    // Outer wrapper for vertical flow
    <div>
      {/* Conditionally render the label if provided */}
      {label && (
        <label className="block text-xs font-medium text-text-secondary uppercase tracking-wider mb-1.5">
          {label}
        </label>
      )}
      {/* The actual HTML textarea element */}
      <textarea 
        required={required} 
        value={value} 
        onChange={onChange} 
        rows={rows}
        id={id}
        name={name}
        // Apply the global styling theme: rounded corners, specific border colors, and the custom thin scrollbar styling
        className={`w-full p-2.5 bg-surface border border-border rounded-xl focus:border-accent focus:ring-1 focus:ring-accent text-sm min-h-[80px] transition-colors text-text-primary shadow-sm custom-scrollbar ${className || ''}`} 
        placeholder={placeholder} 
      />
    </div>
  );
}
