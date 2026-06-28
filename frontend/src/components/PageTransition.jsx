// Import React
import React from 'react';
// Import motion from Framer Motion to handle complex DOM entrance and exit animations
import { motion } from 'framer-motion';

// Define the exact CSS states the page should transition between
const pageVariants = {
  // initial: The starting state of the component just before it mounts into the DOM
  initial: {
    // Completely transparent
    opacity: 0,
    // Shifted slightly downwards (16 pixels)
    y: 16,
  },
  // in: The final resting state after the entrance animation finishes
  in: {
    // Fully opaque
    opacity: 1,
    // Snapped back to its natural position
    y: 0,
  },
  // out: The state it transitions to when the user clicks a link and navigates away
  out: {
    // Fades out
    opacity: 0,
    // Shifts slightly upwards to create a "floating away" effect
    y: -8,
  }
};

// Define the physics of the animation
const pageTransition = {
  // Use a tween (linear-ish calculation) rather than spring physics for a smoother, less bouncy feel on full pages
  type: "tween",
  // A custom cubic-bezier easing curve to make the animation start fast and slow down at the end
  ease: [0.25, 0.46, 0.45, 0.94],
  // The total duration of the animation in seconds
  duration: 0.35
};

// Define the wrapper component
const PageTransition = ({ children }) => {
  return (
    // Wrap the children in a motion.div
    <motion.div
      // Tell Framer Motion to start at the 'initial' variant when mounting
      initial="initial"
      // Tell it to animate towards the 'in' variant
      animate="in"
      // Tell it to animate towards the 'out' variant when unmounting (triggered by AnimatePresence in App.jsx)
      exit="out"
      // Pass the defined variant dictionary
      variants={pageVariants}
      // Pass the physics configuration
      transition={pageTransition}
    >
      {/* Render the actual page component inside the animated wrapper */}
      {children}
    </motion.div>
  );
};

// Export the component
export default PageTransition;
