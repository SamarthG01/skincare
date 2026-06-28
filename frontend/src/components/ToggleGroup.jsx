// Import React to build the functional component
import React from 'react';

// Define a horizontal toggle group (acts like a radio button group, but styled as side-by-side buttons)
export default function ToggleGroup({ 
  // The header label displayed above the toggle buttons
  label, 
  // An array of string options to display
  options, 
  // The currently selected string value (controlled component state)
  selectedValue, 
  // Callback function triggered when a button is clicked
  onChange 
}) {
  return (
    // Outer wrapper for vertical flow
    <div>
      {/* Display the main label styling it like a standard form input label */}
      <label className="block text-sm font-medium text-text-secondary mb-3">{label}</label>
      
      {/* Flex container to place the toggle buttons side-by-side with a gap */}
      <div className="flex gap-4">
        {/* Iterate over the options array */}
        {options.map((opt) => (
          // Use a <button> instead of a radio input to allow full CSS control
          <button 
            // React key
            key={opt}
            // Explicitly set type="button" to prevent it from submitting forms
            type="button"
            // Trigger the onChange callback with the selected option string
            onClick={() => onChange(opt)}
            // Flex-1 ensures all buttons in the group take up exactly equal width, regardless of text length
            className={`flex-1 py-2.5 rounded-xl border text-sm transition-all ${
              selectedValue === opt 
                ? 'border-accent bg-accent/10 text-accent' // Active state: Colored border, tinted background, colored text
                : 'border-border bg-transparent text-text-secondary hover:border-black/20 hover:text-text-primary' // Inactive state: Subtle borders with hover effects
            }`}
          >
            {/* Render the option text inside the button */}
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
