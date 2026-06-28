// Import React
import React from 'react';
// Import Framer Motion for complex SVG and DOM animations
import { motion } from 'framer-motion';
// Import a medical-themed icon
import { Activity } from 'lucide-react';

// Define an array of highly technical-sounding status strings to cycle through while the AI processes an image
const statusMessages = [
  'Analyzing dermal morphology...',
  'Cross-referencing BCN20000 dataset...',
  'Evaluating lesion boundaries...',
  'Mapping tissue classification...',
  'Generating clinical insights...',
];

// Define the core component, which optionally accepts a base64 or URL image source string
export default function ScannerAnimation({ imageSrc = null }) {
  return (
    // Outer container: centers everything and adds vertical padding
    <div className="relative flex flex-col items-center justify-center py-12 px-8">
      
      {/* Container for the circular scanning graphic */}
      <div className="relative w-48 h-48 flex items-center justify-center">
        
        {/* Ring 1 - Outermost expanding pulse ring */}
        <motion.div
          className="absolute inset-0 rounded-full border border-sage/20"
          // Animate scale up to 115% and back, while fading opacity in and out
          animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.1, 0.3] }}
          // Loop forever over a 3-second duration
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        />
        
        {/* Ring 2 - Middle expanding pulse ring */}
        <motion.div
          // inset-3 makes this ring slightly smaller than the outer one
          className="absolute inset-3 rounded-full border border-sage/30"
          animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.15, 0.4] }}
          // Add a delay so it pulses out of sync with the first ring
          transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
        />
        
        {/* Ring 3 - Innermost expanding pulse ring */}
        <motion.div
          className="absolute inset-6 rounded-full border border-sage/40"
          animate={{ scale: [1, 1.05, 1], opacity: [0.5, 0.2, 0.5] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
        />

        {/* Outer Rotating SVG Arc (Clockwise) */}
        <motion.svg
          className="absolute inset-0 w-full h-full"
          // viewBox must match the width/height of the container to render the circle correctly
          viewBox="0 0 200 200"
          // Rotate a full 360 degrees constantly
          animate={{ rotate: 360 }}
          // Linear ease ensures the rotation never slows down or speeds up
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
        >
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="none"
            // Apply the custom linear gradient defined below
            stroke="url(#sage-gradient)"
            strokeWidth="2"
            // strokeDasharray breaks the solid circle into segments. 140 is the length of the stroke, 425 is the gap.
            // This creates the illusion of a single curved line wrapping around the edge.
            strokeDasharray="140 425"
            strokeLinecap="round"
          />
          <defs>
            {/* Define the gradient: transparent -> solid sage -> transparent */}
            <linearGradient id="sage-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6B8F71" stopOpacity="0" />
              <stop offset="50%" stopColor="#8AB58F" stopOpacity="1" />
              <stop offset="100%" stopColor="#6B8F71" stopOpacity="0" />
            </linearGradient>
          </defs>
        </motion.svg>

        {/* Inner Rotating SVG Arc (Counter-Clockwise) */}
        <motion.svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 200 200"
          // Rotate backwards (-360)
          animate={{ rotate: -360 }}
          // Rotate slower (6 seconds instead of 4) to create visual complexity
          transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
        >
          <circle
            cx="100"
            cy="100"
            // Smaller radius (80 instead of 90) so it sits inside the outer arc
            r="80"
            fill="none"
            stroke="url(#gold-gradient)"
            strokeWidth="1.5"
            strokeDasharray="80 425"
            strokeLinecap="round"
          />
          <defs>
            {/* Use the gold theme colors for the inner arc */}
            <linearGradient id="gold-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#C9A96E" stopOpacity="0" />
              <stop offset="50%" stopColor="#DBBB82" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#C9A96E" stopOpacity="0" />
            </linearGradient>
          </defs>
        </motion.svg>

        {/* Orbiting Particles (Small dots flying around the center) */}
        {/* Map over an array of 6 elements to generate 6 dots */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <motion.div
            key={i}
            className="absolute w-1.5 h-1.5 rounded-full bg-sage-light"
            // Center the dot exactly
            style={{ top: '50%', left: '50%', marginTop: -3, marginLeft: -3 }}
            // Use Trigonometry to animate the dot along a perfect circular path
            animate={{
              // Math.cos calculates the X coordinate on a circle
              x: [
                Math.cos((i * Math.PI) / 3) * 70, // Start position
                Math.cos((i * Math.PI) / 3 + Math.PI * 2) * 70, // End position (360 degrees later)
              ],
              // Math.sin calculates the Y coordinate on a circle
              y: [
                Math.sin((i * Math.PI) / 3) * 70,
                Math.sin((i * Math.PI) / 3 + Math.PI * 2) * 70,
              ],
              opacity: [0.3, 0.8, 0.3],
            }}
            transition={{
              // Give each dot a slightly different orbital speed so they don't bunch up
              duration: 5 + i * 0.5,
              repeat: Infinity,
              ease: 'linear',
            }}
          />
        ))}

        {/* Center Content (Either the uploaded image or a placeholder icon) */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {imageSrc ? (
            // If the user has uploaded an image, display it inside the scanner
            <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-sage/30 shadow-lg">
              <img src={imageSrc} alt="Scan target" className="w-full h-full object-cover" />
              
              {/* Scan Line Overlay (A horizontal beam that sweeps up and down over the image) */}
              <motion.div
                className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-sage-light to-transparent"
                // Animate CSS 'top' property to move the line vertically
                animate={{ top: ['0%', '100%', '0%'] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
              />
              
              {/* Shimmer Overlay (Makes the image look like a hologram) */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-b from-sage/10 to-transparent"
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              />
            </div>
          ) : (
            // If no image is provided, display a pulsing medical icon
            <motion.div
              className="w-16 h-16 rounded-full bg-sage/15 border border-sage/30 flex items-center justify-center sage-glow"
              animate={{ scale: [0.95, 1.05, 0.95] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Activity className="w-7 h-7 text-sage-light" />
            </motion.div>
          )}
        </div>
      </div>

      {/* Dynamic Status Text Cycler */}
      <div className="mt-8 text-center">
        {/* Hide overflow to create a scrolling marquee effect */}
        <motion.div className="h-6 overflow-hidden">
          <motion.div
            // Shift the entire column of text up by 24px (the height of one line) every step
            animate={{ y: [0, -24, -48, -72, -96, 0] }}
            transition={{
              duration: 10,
              repeat: Infinity,
              // easeInOut makes it pause briefly on each word before sliding to the next
              ease: 'easeInOut',
              // Exact keyframe timings ensuring it spends equal time on each word
              times: [0, 0.2, 0.4, 0.6, 0.8, 1],
            }}
          >
            {/* Map over the status messages and render them as a vertical stack */}
            {statusMessages.map((msg, i) => (
              <p key={i} className="h-6 text-sm font-medium text-sage-light leading-6">
                {msg}
              </p>
            ))}
          </motion.div>
        </motion.div>

        {/* Small Progress Dots (Simulates "thinking...") */}
        <div className="flex items-center justify-center gap-1.5 mt-4">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-sage"
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
              transition={{
                duration: 1.2,
                repeat: Infinity,
                ease: 'easeInOut',
                // Stagger the animation start time so they bounce sequentially (left to right)
                delay: i * 0.2,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
