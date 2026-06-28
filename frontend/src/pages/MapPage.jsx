// Import React and hooks for managing map state and lifecycle
import React, { useEffect, useState, useCallback } from 'react';
// Import Axios for connecting to the Map/Location backend endpoints
import axios from 'axios';
// Import Google Maps React bindings for rendering the interactive map
import { GoogleMap, useJsApiLoader, MarkerF, InfoWindowF } from '@react-google-maps/api';
// Import Lucide icons for use inside map popups (InfoWindows)
import { Stethoscope, CheckCircle2, Phone } from 'lucide-react';
// Import custom UI components
import GlassCard from '../components/GlassCard';
import InputField from '../components/InputField';

// ------------------------------------------------------------------------------------------------
// Configuration Constants
// ------------------------------------------------------------------------------------------------

// CSS inline styles defining the size of the Google Map container
const mapContainerStyle = {
  width: '100%',
  height: '100%',
  borderRadius: '1rem'
};

// Fallback coordinates (New York City) used if geolocation fails or is denied
const defaultCenter = {
  lat: 40.7128,
  lng: -74.0060
};

// ------------------------------------------------------------------------------------------------
// Main Component: MapPage
// Renders an interactive map showing nearby clinics and pharmacies, and allows appointment booking
// ------------------------------------------------------------------------------------------------
export default function MapPage() {
  // State for the user's current GPS coordinates
  const [position, setPosition] = useState(null);
  // State arrays holding the fetched location data
  const [hospitals, setHospitals] = useState([]);
  const [pharmacies, setPharmacies] = useState([]);
  
  // State to hold Geolocation or API errors
  const [error, setError] = useState(null);
  
  // State holding the specific facility the user has clicked on (opens the InfoWindow)
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [selectedPharmacy, setSelectedPharmacy] = useState(null);
  
  // Booking state machine: 'idle' -> 'modal_open' -> 'booking' -> 'success'
  const [bookingStatus, setBookingStatus] = useState('idle');
  // State bound to the HTML datetime-local input for scheduling an appointment
  const [appointmentTime, setAppointmentTime] = useState('');

  // Google Maps API Loader hook
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    // Hardcoded API key (Warning: in a real production app, this should be restricted via Google Cloud Console)
    googleMapsApiKey: "AIzaSyCrHIVgtcmXe-KMa6LqchqprTBoqJxzWGc" // Provided by user
  });

  // Primary effect hook: Requests browser geolocation on mount
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        // Success: User allowed tracking
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setPosition(coords);
          // Fetch facilities near their actual location
          fetchMapData(coords.lat, coords.lng);
        },
        // Failure: User denied tracking or hardware issue
        (err) => {
          console.error(err);
          setError("Location access denied. Using default location (New York).");
          setPosition(defaultCenter);
          // Fetch facilities near the fallback location
          fetchMapData(defaultCenter.lat, defaultCenter.lng);
        }
      );
    } else {
      // Browser does not support geolocation
      setError("Geolocation is not supported by your browser.");
    }
  }, []); // Empty dependency array means this runs once on mount

  // Function to pull location data from the FastAPI backend
  const fetchMapData = async (lat, lon) => {
    try {
      // Grab token from local storage directly (bypassing Zustand for this specific fetch)
      const token = localStorage.getItem('token');
      const headers = { "Authorization": `Bearer ${token}` };
      
      // Execute both GET requests in parallel to speed up loading
      const [hospRes, pharmRes] = await Promise.all([
        axios.get(`/api/map/nearby-hospitals?lat=${lat}&lng=${lon}`, { headers }),
        axios.get(`/api/map/nearby-medicines?lat=${lat}&lng=${lon}`, { headers })
      ]);
      
      // Update state with the returned JSON arrays
      setHospitals(hospRes.data);
      setPharmacies(pharmRes.data);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch map data.");
    }
  };

  // Helper function to dynamically generate SVG-style markers for the Google Map
  const getMarkerIcon = (color) => {
    // Safety check: ensure the Google Maps object is fully loaded before referencing its properties
    if (!window.google) return null;
    return {
      path: window.google.maps.SymbolPath.CIRCLE,
      fillColor: color,
      fillOpacity: 1,
      strokeWeight: 2,
      strokeColor: '#FFFFFF', // Adds a white border around the colored circle
      scale: 8, // Controls the size of the marker
    };
  };

  // Critical Failure State: If Google Maps fails to load its script
  if (loadError) {
    return <div className="text-center p-10 text-error font-medium">Error loading Google Maps</div>;
  }

  return (
    // Main full-height page wrapper
    <div className="container mx-auto p-4 sm:p-8 bg-transparent min-h-[calc(100vh-80px)] relative">
      
      {/* Page Header */}
      <h2 className="text-2xl font-semibold text-center mb-2 text-text-primary tracking-tight">Provider Network</h2>
      <p className="text-center text-text-secondary mb-8 text-sm">Locate specialized dermatologists and clinical pharmacies</p>
      
      {/* Conditionally rendered error bar */}
      {error && (
        <div className="bg-error/10 text-error p-4 rounded-xl mb-6 text-center border border-error/20 text-sm font-medium max-w-2xl mx-auto">
          {error}
        </div>
      )}
      
      {/* Main Map Container Card */}
      <GlassCard className="flex flex-col w-full max-w-6xl mx-auto !p-4 sm:!p-6 relative">
        <div className="flex flex-col">
          
          {/* Legend / Filter Bar */}
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 mb-4 bg-surface-hover p-3 rounded-xl border border-border">
            {/* Legend Item: User */}
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div>
              <span className="text-xs font-medium uppercase tracking-wider text-text-secondary">You</span>
            </div>
            {/* Legend Item: Clinics (Red) */}
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-500"></div>
              <span className="text-xs font-medium uppercase tracking-wider text-text-secondary">Clinics ({hospitals.length})</span>
            </div>
            {/* Legend Item: Pharmacies (Green) */}
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
              <span className="text-xs font-medium uppercase tracking-wider text-text-secondary">Pharmacies ({pharmacies.length})</span>
            </div>
          </div>
          
          {/* Map Viewport Wrapper */}
          <div className="h-[500px] lg:h-[600px] w-full border border-border rounded-2xl overflow-hidden relative z-0 bg-surface shadow-sm">
            {/* Loading overlay if the map script is fetching or coordinates are resolving */}
            {!isLoaded || !position ? (
              <div className="absolute inset-0 flex items-center justify-center z-10">
                <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : (
              
              /* --- The Interactive Google Map --- */
              <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={position || defaultCenter} // Center map on user
                zoom={13} // City-level zoom
                options={{
                  disableDefaultUI: false, // Keep basic controls
                  zoomControl: true,
                  // Extensive custom JSON styling array to achieve a clean, muted, "Apple Maps" style aesthetic
                  styles: [
                    {
                      featureType: "water",
                      elementType: "geometry",
                      stylers: [{ color: "#e9e9e9" }, { lightness: 17 }]
                    },
                    {
                      featureType: "landscape",
                      elementType: "geometry",
                      stylers: [{ color: "#f5f5f5" }, { lightness: 20 }]
                    },
                    {
                      featureType: "road.highway",
                      elementType: "geometry.fill",
                      stylers: [{ color: "#ffffff" }, { lightness: 17 }]
                    },
                    {
                      featureType: "road.highway",
                      elementType: "geometry.stroke",
                      stylers: [{ color: "#ffffff" }, { lightness: 29 }, { weight: 0.2 }]
                    },
                    {
                      featureType: "road.arterial",
                      elementType: "geometry",
                      stylers: [{ color: "#ffffff" }, { lightness: 18 }]
                    },
                    {
                      featureType: "road.local",
                      elementType: "geometry",
                      stylers: [{ color: "#ffffff" }, { lightness: 16 }]
                    },
                    {
                      featureType: "poi",
                      elementType: "geometry",
                      stylers: [{ color: "#f5f5f5" }, { lightness: 21 }]
                    },
                    {
                      featureType: "poi.park",
                      elementType: "geometry",
                      stylers: [{ color: "#dedede" }, { lightness: 21 }]
                    },
                    {
                      elementType: "labels.text.stroke",
                      stylers: [{ visibility: "on" }, { color: "#ffffff" }, { lightness: 16 }]
                    },
                    {
                      elementType: "labels.text.fill",
                      stylers: [{ saturation: 36 }, { color: "#333333" }, { lightness: 40 }]
                    },
                    {
                      // Turn off most cluttered icons (restaurants, gas stations, etc)
                      elementType: "labels.icon",
                      stylers: [{ visibility: "off" }]
                    },
                    {
                      featureType: "transit",
                      elementType: "geometry",
                      stylers: [{ color: "#f2f2f2" }, { lightness: 19 }]
                    },
                    {
                      featureType: "administrative",
                      elementType: "geometry.fill",
                      stylers: [{ color: "#fefefe" }, { lightness: 20 }]
                    },
                    {
                      featureType: "administrative",
                      elementType: "geometry.stroke",
                      stylers: [{ color: "#fefefe" }, { lightness: 17 }, { weight: 1.2 }]
                    }
                  ]
                }}
              >
                
                {/* 1. Marker: User's Location (Blue) */}
                {position && (
                  <MarkerF 
                    position={position} 
                    icon={getMarkerIcon('#3b82f6')}
                    title="Your Location"
                  />
                )}

                {/* 2. Markers: Hospitals/Clinics (Red) */}
                {hospitals.map((hospital, idx) => (
                  <MarkerF 
                    key={`hosp-${idx}`} 
                    position={{ lat: hospital.lat, lng: hospital.lng }} 
                    icon={getMarkerIcon('#f43f5e')}
                    // Set this clinic as active when clicked, opening its InfoWindow
                    onClick={() => setSelectedHospital(hospital)}
                  />
                ))}

                {/* 3. Markers: Pharmacies (Green) */}
                {pharmacies.map((pharmacy, idx) => (
                  <MarkerF 
                    key={`pharm-${idx}`} 
                    position={{ lat: pharmacy.lat, lng: pharmacy.lng }} 
                    icon={getMarkerIcon('#10b981')}
                    // Set this pharmacy as active when clicked
                    onClick={() => setSelectedPharmacy(pharmacy)}
                  />
                ))}

                {/* --- Popups (InfoWindows) --- */}

                {/* Popup for Clinics */}
                {selectedHospital && (
                  <InfoWindowF
                    position={{ lat: selectedHospital.lat, lng: selectedHospital.lng }}
                    onCloseClick={() => setSelectedHospital(null)} // Close when X is clicked
                  >
                    {/* Inner content of the popup bubble */}
                    <div className="p-1 min-w-[220px] text-gray-900 font-sans">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-600 mb-1">{selectedHospital.type}</div>
                      <h3 className="font-semibold text-gray-900 text-base leading-tight mb-1">{selectedHospital.name}</h3>
                      <p className="text-gray-500 text-xs">{selectedHospital.address}</p>
                      <p className="text-gray-600 text-xs mt-1 flex items-center gap-1.5"><Phone className="w-3 h-3 text-gray-400" /> {selectedHospital.phone_number}</p>
                      
                      {/* Doctor / Specialist details box */}
                      <div className="mt-3 bg-gray-50 p-2.5 rounded border border-gray-200">
                        <p className="font-medium text-gray-800 text-xs flex items-center gap-1.5"><Stethoscope className="w-3.5 h-3.5 text-gray-500" /> {selectedHospital.specialist}</p>
                        <p className="text-gray-900 font-semibold text-xs mt-1">Fee: <span className="text-gray-600 font-medium">{selectedHospital.consultation_fee}</span></p>
                      </div>
                      
                      {/* Trigger button for the Appointment Booking modal overlay */}
                      <div className="mt-3">
                        <button 
                          onClick={() => {
                            setBookingStatus('modal_open');
                          }}
                          className="w-full bg-black hover:bg-gray-800 text-white font-medium py-1.5 rounded transition-colors text-xs"
                        >
                          Book Appointment
                        </button>
                      </div>
                      
                      {/* Distance reading from backend */}
                      <p className="text-[10px] text-gray-400 mt-2 text-right">{selectedHospital.distance} away</p>
                    </div>
                  </InfoWindowF>
                )}

                {/* Popup for Pharmacies */}
                {selectedPharmacy && (
                  <InfoWindowF
                    position={{ lat: selectedPharmacy.lat, lng: selectedPharmacy.lng }}
                    onCloseClick={() => setSelectedPharmacy(null)}
                  >
                    {/* Inner content of the popup bubble */}
                    <div className="p-1 min-w-[220px] text-gray-900 font-sans">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 mb-1">Pharmacy</div>
                      <h3 className="font-semibold text-gray-900 text-base leading-tight mb-2">{selectedPharmacy.name}</h3>
                      
                      {/* Dynamic Inventory List (only renders if data exists) */}
                      {selectedPharmacy.inventory && selectedPharmacy.inventory.length > 0 && (
                        <div className="mt-2">
                          <p className="text-[10px] font-semibold text-gray-500 mb-1.5 uppercase tracking-wider border-b border-gray-200 pb-1">Available Inventory</p>
                          <ul className="space-y-1.5 mt-2">
                            {selectedPharmacy.inventory.map((med, i) => (
                              <li key={i} className="flex justify-between items-center text-xs">
                                <span className="text-gray-700 truncate max-w-[140px]" title={med.name}>{med.name}</span>
                                <span className="font-medium text-gray-900">${med.price.toFixed(2)}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {/* Distance reading */}
                      <p className="text-[10px] text-gray-400 mt-3 text-right border-t border-gray-200 pt-1">{selectedPharmacy.distance} away</p>
                    </div>
                  </InfoWindowF>
                )}

              </GoogleMap>
            )}
          </div>
        </div>
      </GlassCard>

      {/* --- APPOINTMENT BOOKING MODAL (Z-Index overlay) --- */}
      {selectedHospital && bookingStatus !== 'idle' && (
        // Dark blurred backdrop
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <GlassCard className="max-w-md w-full overflow-hidden animate-fade-in-up !p-0 border border-border">
            
            {/* Modal Header */}
            <div className="bg-surface border-b border-border p-5 text-center">
              <h3 className="text-lg font-semibold text-text-primary mb-0.5 tracking-tight">Confirm Booking</h3>
              <p className="text-text-secondary text-sm">{selectedHospital.name}</p>
            </div>
            
            <div className="p-6 bg-surface">
              
              {/* Modal State 1: Input Form */}
              {bookingStatus === 'modal_open' && (
                <div className="space-y-5">
                  {/* Summary of what they are booking */}
                  <div className="bg-surface-hover p-4 rounded-xl border border-border shadow-sm">
                    <p className="text-xs text-text-tertiary uppercase font-medium tracking-wider mb-1 flex items-center gap-1.5"><Stethoscope className="w-3.5 h-3.5" /> Specialist</p>
                    <p className="font-medium text-text-primary text-sm">{selectedHospital.specialist}</p>
                    <p className="text-text-secondary text-sm mt-1">Consultation: <span className="font-medium text-text-primary">{selectedHospital.consultation_fee}</span></p>
                  </div>
                  
                  {/* Datetime picker input */}
                  <div>
                    <InputField 
                      label="Schedule Time"
                      type="datetime-local" 
                      value={appointmentTime}
                      onChange={(e) => setAppointmentTime(e.target.value)}
                    />
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-2">
                    {/* Cancel Button */}
                    <button 
                      onClick={() => setBookingStatus('idle')} 
                      className="flex-1 py-2.5 rounded-xl text-text-secondary bg-surface border border-border hover:bg-surface-hover transition-colors text-sm font-medium"
                    >
                      Cancel
                    </button>
                    {/* Submit Button */}
                    <button 
                      onClick={async () => {
                        // Validation check
                        if (!appointmentTime) {
                          alert("Please select a date and time");
                          return;
                        }
                        // Move to loading state
                        setBookingStatus('booking');
                        try {
                          // Execute POST request to create the appointment in the database
                          const token = localStorage.getItem('token');
                          await axios.post('/api/map/book', {
                            hospital_name: selectedHospital.name,
                            lat: selectedHospital.lat,
                            lng: selectedHospital.lng,
                            address: selectedHospital.address,
                            specialist: selectedHospital.specialist,
                            consultation_fee: selectedHospital.consultation_fee,
                            date_time: new Date(appointmentTime).toISOString() // Format for backend
                          }, {
                            headers: { Authorization: `Bearer ${token}` }
                          });
                          // Move to success state
                          setBookingStatus('success');
                        } catch (err) {
                          console.error(err);
                          alert("Failed to book appointment");
                          // Revert back to form on error
                          setBookingStatus('idle');
                        }
                      }} 
                      className="flex-1 py-2.5 rounded-xl text-white bg-black hover:bg-gray-800 transition-colors text-sm font-medium"
                    >
                      Confirm Booking
                    </button>
                  </div>
                </div>
              )}
              
              {/* Modal State 2: Loading Spinner */}
              {bookingStatus === 'booking' && (
                <div className="py-10 flex flex-col items-center justify-center text-center">
                  <div className="w-10 h-10 border-2 border-black border-t-transparent rounded-full animate-spin mb-4"></div>
                  <h4 className="text-base font-medium text-text-primary">Processing...</h4>
                  <p className="text-text-secondary mt-1 text-sm">Securely scheduling your appointment.</p>
                </div>
              )}
              
              {/* Modal State 3: Success Confirmation */}
              {bookingStatus === 'success' && (
                <div className="py-6 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 bg-success/10 text-success rounded-full flex items-center justify-center mb-4 border border-success/20">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-lg font-medium text-text-primary mb-1">Appointment Confirmed</h4>
                  <p className="text-text-secondary mb-6 text-sm">We've sent the clinical details to your email.</p>
                  {/* Close button resets all modal state */}
                  <button 
                    onClick={() => {
                      setBookingStatus('idle');
                      setSelectedHospital(null); // Deselect the map marker too
                    }} 
                    className="w-full py-2.5 rounded-xl text-white bg-black hover:bg-gray-800 transition-colors text-sm font-medium"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}
