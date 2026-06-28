// Import React library
import React from 'react';

// Define a dictionary of visual variants for the card container
const variants = {
  // Default variant: The core aesthetic of the app, utilizing translucent backgrounds and heavy CSS blurring
  default: 'bg-surface/80 backdrop-blur-2xl border border-surface-border shadow-premium-card rounded-2xl',
  // Outlined variant: Transparent background with just a subtle border, used for secondary info panels
  outlined: 'bg-transparent border border-surface-border rounded-2xl',
  // Elevated variant: Solid background with a strong drop shadow, used to bring focus to specific elements
  elevated: 'bg-surface border border-surface-border shadow-[0_8px_30px_rgb(0,0,0,0.12)] rounded-2xl',
};

// Define the GlassCard component
export default function GlassCard({ 
  // The content to render inside the card
  children, 
  // Custom Tailwind classes injected by the parent component
  className = '', 
  // The specific visual style (defaults to the glassmorphism 'default')
  variant = 'default', 
  // Boolean flag to enable a floating hover animation (useful for clickable cards)
  hover = false, 
  // Catch all other HTML properties
  ...props 
}) {
  return (
    <div
      // Concatenate the selected variant styles, standard padding (p-8), conditional hover animations, and custom classes
      className={`${variants[variant] || variants.default} p-8 ${hover ? 'hover:-translate-y-1 hover:border-border-hover transition-all duration-300' : ''} ${className}`}
      // Spread any additional props onto the div (like onClick handlers)
      {...props}
    >
      {/* Render the inner content */}
      {children}
    </div>
  );
}
