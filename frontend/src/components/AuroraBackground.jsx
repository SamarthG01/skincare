// Import React to define the functional component
import React from 'react';

// Define the AuroraBackground wrapper component, which accepts child elements and optional custom CSS classes
export default function AuroraBackground({ children, className = '' }) {
  return (
    // The outermost wrapper: ensures it spans the full viewport height, sets global typography colors, and customizes text selection color
    <div className={`relative min-h-screen w-full bg-bg-deep text-text-primary selection:bg-accent/30 selection:text-text-primary flex flex-col ${className}`}>
      
      {/* 
        Vercel/Linear style subtle grid background:
        This div is absolutely positioned behind the content (z-0) and ignores mouse clicks (pointer-events-none).
      */}
      <div className="absolute inset-0 z-0 pointer-events-none" 
        style={{
          // Use CSS linear gradients to draw a very faint 1px grid pattern across the entire screen
          backgroundImage: 'linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)',
          // Set the exact dimensions of each grid square
          backgroundSize: '64px 64px',
          // Use a radial mask to fade the grid out towards the edges of the screen, creating a spotlight effect
          maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)',
          // Vendor prefix for Safari compatibility
          WebkitMaskImage: 'radial-gradient(ellipse at top, black 20%, transparent 80%)'
        }}
      ></div>
      
      {/* 
        Subtle top glow:
        A decorative div that creates a soft, blurred "aurora" light bleeding down from the top edge of the screen.
      */}
      <div className="absolute top-0 inset-x-0 h-[500px] bg-gradient-to-b from-accent/5 to-transparent blur-3xl pointer-events-none opacity-50"></div>

      {/* 
        Content Wrapper:
        This container holds the actual children components (like the Navbar and Pages).
        It is elevated to z-10 so it sits physically above the grid and glow backgrounds.
      */}
      <div className="relative z-10 w-full flex flex-col flex-grow">
        {children}
      </div>
    </div>
  );
}
