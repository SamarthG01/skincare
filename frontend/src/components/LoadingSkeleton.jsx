// Import React to build the functional components
import React from 'react';

// Define a basic horizontal line skeleton used to simulate text blocks while data is fetching
export function SkeletonLine({ className = '', width = '100%' }) {
  return (
    // Render a div with a fixed height, rounded corners, and the custom CSS 'skeleton-shimmer' animation
    // The width is passed down via inline styles because Tailwind classes don't support arbitrary dynamic percentages well
    <div
      className={`h-4 rounded-lg skeleton-shimmer ${className}`}
      style={{ width }}
    />
  );
}

// Define a circular skeleton used to simulate avatars or circular icons
export function SkeletonCircle({ size = 40, className = '' }) {
  return (
    // Render a perfectly round div using the same shimmer animation
    <div
      className={`rounded-full skeleton-shimmer ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

// Define a complex skeleton component representing a full UI card (like a community post or doctor profile)
export function SkeletonCard({ className = '' }) {
  return (
    // Container uses the global glass-panel theme to match the look of the real cards it replaces
    <div className={`glass-panel rounded-2xl p-6 space-y-4 ${className}`}>
      {/* Header section simulating an avatar and a name/date block */}
      <div className="flex items-center gap-3">
        {/* Simulate the avatar */}
        <SkeletonCircle size={40} />
        {/* Simulate the text next to the avatar */}
        <div className="flex-1 space-y-2">
          {/* Simulate a name (slightly wider) */}
          <SkeletonLine width="60%" />
          {/* Simulate a secondary sub-header like a date or role (thinner and narrower) */}
          <SkeletonLine width="40%" className="h-3" />
        </div>
      </div>
      {/* Body section simulating a paragraph of text with varying line lengths to look natural */}
      <SkeletonLine />
      <SkeletonLine width="80%" />
      <SkeletonLine width="45%" />
    </div>
  );
}

// Define the default exported component that acts as a wrapper/generator for the smaller skeletons above
export default function LoadingSkeleton({ variant = 'card', count = 1, className = '' }) {
  // If the developer requests just text lines...
  if (variant === 'lines') {
    return (
      // Vertical spacing container
      <div className={`space-y-3 ${className}`}>
        {/* Generate an array of size 'count' and map over it to render multiple lines */}
        {Array.from({ length: count }).map((_, i) => (
          // Make each subsequent line slightly shorter (100%, 85%, 70%) to simulate a ragged text paragraph
          <SkeletonLine key={i} width={`${100 - i * 15}%`} />
        ))}
      </div>
    );
  }

  // If the developer requests cards (the default)...
  return (
    // Vertical spacing container
    <div className={`space-y-4 ${className}`}>
      {/* Generate an array of size 'count' to render multiple fake cards stacked vertically */}
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}
