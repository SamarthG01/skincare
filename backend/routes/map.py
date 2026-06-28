# Import routing functionality and dependency injection from FastAPI
from fastapi import APIRouter, Depends
# Import typing hints for endpoint parameters and return types
from typing import List, Optional
# Import Session to execute database transactions safely
from sqlalchemy.orm import Session
# Import the dependency responsible for yielding database connections
from backend.database.db import get_db
# Import authentication dependency to ensure secure access to map features
from backend.routes.chatbot import get_current_user
# Import User model to strongly type the authenticated user object
from backend.models.models import User
# Import math to calculate geographic distances using the Haversine formula
import math
# Import OS to fetch secret API keys from the environment variables
import os
# Import requests to make synchronous HTTP calls to the Google Maps API
import requests
# Import BaseModel to define strict JSON validation schemas for incoming POST data
from pydantic import BaseModel
# Import datetime to properly type and validate appointment scheduling
from datetime import datetime
# Import physical database models needed when a user saves a location
from backend.models.models import Hospital, Appointment

# Initialize an APIRouter specifically for geolocation and mapping endpoints
router = APIRouter(prefix="/map", tags=["map"])

# Pure helper function implementing the Haversine formula to compute point-to-point distance on a sphere
def calculate_distance(lat1, lon1, lat2, lon2):
    # Mean radius of the Earth in kilometers
    R = 6371 
    # Convert latitude difference to radians
    dlat = math.radians(lat2 - lat1)
    # Convert longitude difference to radians
    dlon = math.radians(lon2 - lon1)
    # Haversine core math: square of half the chord length between points
    a = math.sin(dlat/2) * math.sin(dlat/2) + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon/2) * math.sin(dlon/2)
    # Calculate the angular distance in radians
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    # Multiply by Earth's radius to get the actual arc distance in km
    d = R * c
    # Return a formatted string rounded to 1 decimal place (e.g., '5.2km')
    return f"{round(d, 1)}km"

# Define a GET endpoint returning local clinics based on the user's GPS coordinates
@router.get("/nearby-hospitals")
def get_nearby_hospitals(
    # Client's latitude
    lat: float, 
    # Client's longitude
    lng: float, 
    # Optional search query term, defaults to 'dermatology'
    type: Optional[str] = "dermatology", 
    # Auth injection
    current_user: User = Depends(get_current_user), 
    # DB injection
    db: Session = Depends(get_db)
):
    # Fetch the secret Google Maps API key from the environment
    api_key = os.getenv("GOOGLE_MAPS_API_KEY")
    # If the key is missing, safely return an empty array rather than crashing the server
    if not api_key:
        return []
        
    # Define the official Google Places API V1 endpoint URL
    url = "https://places.googleapis.com/v1/places:searchNearby"
    # Construct the required HTTP headers specifically expected by Google
    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        # FieldMask strictly limits the returned JSON payload to save bandwidth and reduce API costs
        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location,places.id,places.nationalPhoneNumber"
    }
    # Construct the JSON request body
    payload = {
      # Filter explicitly for healthcare facilities
      "includedTypes": ["hospital", "medical_clinic"],
      # Cap results to top 10 closest to improve rendering speed
      "maxResultCount": 10,
      # Define the search area
      "locationRestriction": {
        "circle": {
          "center": {
            "latitude": lat,
            "longitude": lng
          },
          # Search radius in meters (10km)
          "radius": 10000.0
        }
      }
    }
    # Execute the synchronous POST request and parse the JSON response
    response = requests.post(url, headers=headers, json=payload).json()
    
    # Initialize an array to hold the formatted results
    results = []
    # Loop through the raw Places array returned by Google, extracting index and data
    for idx, place in enumerate(response.get("places", [])):
        # Extract destination coordinates
        plat = place["location"]["latitude"]
        plng = place["location"]["longitude"]
        
        # Append a mapped dictionary tailored exactly for the frontend's expected data structure
        results.append({
            # Fallback to index string if Google omits the place ID
            "id": place.get("id", str(idx)),
            # Extract name, defaulting to generic "Skin Clinic"
            "name": place.get("displayName", {}).get("text", "Skin Clinic"),
            "lat": plat,
            "lng": plng,
            "type": "clinic",
            # Call the Haversine function to compute the straight-line distance dynamically
            "distance": calculate_distance(lat, lng, plat, plng),
            # Hardcoded demo value since Places API doesn't guarantee doctor specialty
            "specialist": "Dermatologist",
            # Hardcoded demo value
            "consultation_fee": "Varies",
            "address": place.get("formattedAddress", "Address unavailable"),
            "phone_number": place.get("nationalPhoneNumber", "No phone available")
        })
    # Return the mapped results to the frontend map component
    return results

# Define a GET endpoint returning local pharmacies based on the user's GPS coordinates
@router.get("/nearby-medicines")
def get_nearby_medicines(
    lat: float, 
    lng: float, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    # Fetch the API key
    api_key = os.getenv("GOOGLE_MAPS_API_KEY")
    if not api_key:
        return []
        
    url = "https://places.googleapis.com/v1/places:searchNearby"
    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": api_key,
        # We don't need phone numbers for pharmacies here, saving bandwidth
        "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location,places.id"
    }
    payload = {
      # Specifically target pharmacies rather than clinics
      "includedTypes": ["pharmacy"],
      "maxResultCount": 10,
      "locationRestriction": {
        "circle": {
          "center": {
            "latitude": lat,
            "longitude": lng
          },
          "radius": 10000.0
        }
      }
    }
    # Execute request
    response = requests.post(url, headers=headers, json=payload).json()
    
    # Initialize array
    results = []
    # Map the raw data into frontend-friendly objects
    for idx, place in enumerate(response.get("places", [])):
        plat = place["location"]["latitude"]
        plng = place["location"]["longitude"]
        
        results.append({
            "id": place.get("id", str(idx)),
            "name": place.get("displayName", {}).get("text", "Pharmacy"),
            "lat": plat,
            "lng": plng,
            "distance": calculate_distance(lat, lng, plat, plng),
            # Placeholder array since real-time inventory would require scraping specific pharmacy networks (CVS, Walgreens, etc.)
            "inventory": []
        })
    return results

# Define a strict schema for users attempting to book an appointment directly from the map UI
class BookAppointmentRequest(BaseModel):
    # Full name of the facility
    hospital_name: str
    # GPS coordinates for database indexing
    lat: float
    lng: float
    # Physical address string
    address: str
    # Type of doctor requested
    specialist: str
    # Expected fee
    consultation_fee: str
    # Requested time block
    date_time: datetime

# Define a POST endpoint that saves a map location to the database and schedules an appointment at it
@router.post("/book")
def book_appointment(
    request: BookAppointmentRequest, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    # First, check if this specific hospital already exists in our local database by checking name and coordinates
    hospital = db.query(Hospital).filter(
        Hospital.name == request.hospital_name,
        Hospital.lat == request.lat,
        Hospital.lng == request.lng
    ).first()
    
    # If this hospital has never been booked before, it doesn't exist in our DB yet
    if not hospital:
        # Instantiate a new Hospital ORM object caching the Google Maps data locally
        hospital = Hospital(
            name=request.hospital_name,
            type="clinic",
            lat=request.lat,
            lng=request.lng,
            address=request.address,
            specialist=request.specialist,
            consultation_fee=request.consultation_fee
        )
        # Add to session
        db.add(hospital)
        # Commit to save to the database permanently
        db.commit()
        # Refresh to acquire its new primary key ID
        db.refresh(hospital)
    
    # Now that the hospital definitively exists in our DB, create the actual Appointment link
    appointment = Appointment(
        user_id=current_user.id,
        hospital_id=hospital.id,
        date_time=request.date_time,
        # Auto-confirm appointments booked via the map interface (assumes integration with the clinic's scheduling API in production)
        status="Confirmed"
    )
    # Add to session
    db.add(appointment)
    # Commit
    db.commit()
    # Refresh to get appointment ID
    db.refresh(appointment)
    
    # Return success acknowledgement
    return {"message": "Appointment booked successfully", "appointment_id": appointment.id}
