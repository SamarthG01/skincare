// Import the create function from Zustand, a lightweight state management library
import { create } from 'zustand';

// ------------------------------------------------------------------------------------------------
// Helper Function: Safe Local Storage Parsing
// ------------------------------------------------------------------------------------------------
const getUserFromStorage = () => {
  try {
    // Attempt to retrieve the serialized user object from browser localStorage
    const user = localStorage.getItem('user');
    // If it exists, parse the JSON string back into a JavaScript object. Otherwise, return null.
    return user ? JSON.parse(user) : null;
  } catch (e) {
    // Catch any JSON parsing errors (e.g. if the data was corrupted) and fallback safely
    return null;
  }
};

// ------------------------------------------------------------------------------------------------
// Zustand Store: Auth Store
// Manages global authentication state (JWT token, User Profile, and Auth boolean) across the React app
// ------------------------------------------------------------------------------------------------
export const useAuthStore = create((set) => ({
  // Initialize token from localStorage to persist sessions across page reloads
  token: localStorage.getItem('token') || null,
  
  // Initialize the user profile object using the safe parsing helper
  user: getUserFromStorage(),
  
  // Boolean flag derived from the existence of the token, used for rapid router guards
  isAuthenticated: !!localStorage.getItem('token'),
  
  // Action: setAuth
  // Used during Login/Registration to set both the token and the full user profile simultaneously
  setAuth: (token, user) => {
    // Persist token to storage
    localStorage.setItem('token', token);
    // Persist serialized user object to storage
    if (user) localStorage.setItem('user', JSON.stringify(user));
    // Update the reactive Zustand state so React components re-render immediately
    set({ token, user, isAuthenticated: true });
  },
  
  // Action: login
  // Used in simpler flows where only the token is provided initially
  login: (token) => {
    // Persist token to storage
    localStorage.setItem('token', token);
    // Update state
    set({ token, isAuthenticated: true });
  },
  
  // Action: logout
  // Clears all authentication data from both local storage and the reactive state
  logout: () => {
    // Purge browser storage
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Reset state to default unauthenticated values
    set({ token: null, user: null, isAuthenticated: false });
  },
}));
