// Import React to define the functional component
import React from 'react';

// Define a custom, fully styled radio button group that looks like a vertical stack of clickable cards
export default function RadioGroupVertical({ 
  // The header text displayed above the options
  label, 
  // An array of string options to display
  options, 
  // The currently selected string value (controlled component)
  selectedValue, 
  // Callback function triggered when the user selects a new option
  onChange 
}) {
  return (
    // Outer wrapper for vertical spacing
    <div>
      {/* Display the main label styling it like a standard form input label */}
      <label className="block text-sm font-medium text-text-secondary mb-3">{label}</label>
      
      {/* CSS Grid container to stack the options vertically with a consistent gap */}
      <div className="grid grid-cols-1 gap-3">
        {/* Iterate over the provided array of options */}
        {options.map((opt) => (
          // Use a <button> instead of a standard <input type="radio"> to gain full control over the styling and layout
          <button 
            // React requires a unique key for list items; since options are unique strings, we use the option text itself
            key={opt}
            // Explicitly set type="button" so clicking this doesn't accidentally submit the surrounding form
            type="button"
            // Execute the callback, passing the clicked option string back up to the parent
            onClick={() => onChange(opt)}
            // Apply dynamic styling based on whether this specific button matches the currently selected value
            className={`w-full py-3 rounded-xl border text-sm transition-all text-left px-5 ${
              selectedValue === opt 
                ? 'border-accent bg-accent/10 text-accent' // Active state: Highlighted border, tinted background, colored text
                : 'border-border bg-transparent text-text-secondary hover:border-black/20 hover:text-text-primary' // Inactive state: Gray border, transparent background, with hover effects
            }`}
          >
            {/* Flex container to align the custom radio circle icon and the text horizontally */}
            <div className="flex items-center gap-3">
              {/* Custom CSS representation of a radio button outer ring */}
              <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                selectedValue === opt ? 'border-accent' : 'border-black/20'
              }`}>
                {/* Custom CSS representation of the inner filled dot (rendered only if selected) */}
                {selectedValue === opt && <div className="w-2 h-2 bg-accent rounded-full"></div>}
              </div>
              {/* Render the actual option text */}
              {opt}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
