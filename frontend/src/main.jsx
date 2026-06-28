// Import StrictMode from React to enable strict development checks (e.g., detecting unsafe lifecycles, legacy API usage)
import { StrictMode } from 'react'
// Import createRoot from the new React 18 DOM client API to initialize the component tree
import { createRoot } from 'react-dom/client'
// Import axios for making HTTP requests to the FastAPI backend
import axios from 'axios'
// Import the global CSS file containing Tailwind directives and custom root variables
import './index.css'
// Import the root App component that contains all routing and layout logic
import App from './App.jsx'

// Globally configure Axios to point to the backend URL defined in the Vite environment variables, falling back to localhost during local dev
axios.defaults.baseURL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

// Intercept all outgoing Axios requests right before they leave the browser
axios.interceptors.request.use(config => {
  // If the frontend code accidentally prepends '/api' to the URL...
  if (config.url && config.url.startsWith('/api')) {
    // Strip '/api' from the path because the FastAPI backend does not use an /api prefix in its routers
    config.url = config.url.replace('/api', '');
  }
  // Return the modified configuration object to proceed with the network request
  return config;
});

// Select the raw HTML div with id="root", initialize the React 18 rendering engine, and inject the App tree
createRoot(document.getElementById('root')).render(
  // Wrap the entire app in StrictMode to catch potential bugs early during development (does not affect production builds)
  <StrictMode>
    <App />
  </StrictMode>,
)
