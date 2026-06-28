// Import React for building the component
import React from 'react';
// Import motion from framer-motion to easily add scale and tap animations to the button
import { motion } from 'framer-motion';
// Import the Loader2 icon to display a spinning loading state
import { Loader2 } from 'lucide-react';

// Define the baseline CSS classes applied to ALL buttons regardless of their specific variant
// This ensures consistent flexbox alignment, border radius, and disabled states
const baseStyles = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all focus-ring cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

// Define a dictionary of theme variants, allowing the developer to easily switch the button's appearance
const variantStyles = {
  // Primary call to action: uses the custom 'sage' green theme with a glowing hover effect
  primary: 'bg-sage hover:bg-sage-light text-white border border-sage-light/30 sage-glow hover:shadow-[0_0_32px_rgba(107,143,113,0.5)]',
  // Secondary action: uses the custom 'gold' theme
  secondary: 'bg-gold hover:bg-gold-light text-bg-deep border border-gold-light/30 gold-glow hover:shadow-[0_0_32px_rgba(201,169,110,0.5)]',
  // Ghost variant: transparent background, used for subtle secondary actions like "Cancel"
  ghost: 'bg-white/5 hover:bg-white/10 text-text-primary border border-border hover:border-border-hover',
  // Danger variant: red theme for destructive actions like "Delete Account"
  danger: 'bg-rose/15 hover:bg-rose/25 text-rose border border-rose/30',
  // Outline variant: transparent with a colored border
  outline: 'bg-transparent hover:bg-sage/10 text-sage border border-sage/40 hover:border-sage',
};

// Define a dictionary of size variants to easily scale the button padding and font size
const sizeStyles = {
  // Small button, typically used in tables or tight UI spaces
  sm: 'text-xs px-4 py-2 tracking-wide',
  // Standard default size
  md: 'text-sm px-6 py-3',
  // Large button, typically used for hero sections or main form submissions
  lg: 'text-base px-8 py-4',
};

// Define and export the Button component
export default function Button({
  // The text or elements inside the button
  children,
  // The visual theme (defaults to primary)
  variant = 'primary',
  // The physical size (defaults to medium)
  size = 'md',
  // Boolean flag to show a loading spinner and disable clicks
  loading = false,
  // Standard HTML disabled attribute
  disabled = false,
  // Allows parent components to inject additional custom Tailwind classes
  className = '',
  // Optional Lucide icon to render next to the text
  icon: Icon,
  // Spread operator to catch any other HTML attributes (like onClick, type="submit", etc.)
  ...props
}) {
  return (
    // Render a framer-motion button instead of a standard HTML button to enable animation props
    <motion.button
      // Concatenate the base styles, the chosen variant styles, the chosen size styles, and any custom classes
      className={`${baseStyles} ${variantStyles[variant] || variantStyles.primary} ${sizeStyles[size] || sizeStyles.md} ${className}`}
      // Animation: When hovered, slightly enlarge and move up 1px (if not disabled)
      whileHover={!disabled ? { scale: 1.02, y: -1 } : undefined}
      // Animation: When clicked (tapped), slightly shrink to simulate a physical button press
      whileTap={!disabled ? { scale: 0.98 } : undefined}
      // Disable the button if explicitly told to, OR if it's currently in a loading state
      disabled={disabled || loading}
      // Pass all remaining HTML attributes to the DOM node
      {...props}
    >
      {/* Conditional Rendering based on the 'loading' state */}
      {loading ? (
        // If loading is true, replace the button content with a spinner and "Processing..." text
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Processing...</span>
        </>
      ) : (
        // If not loading, render the normal content
        <>
          {/* If an Icon was provided, render it before the text */}
          {Icon && <Icon className="w-4 h-4" />}
          {/* Render the actual button text */}
          {children}
        </>
      )}
    </motion.button>
  );
}
