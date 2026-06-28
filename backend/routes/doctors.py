# Import core components for routing requests and managing HTTP errors
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session to execute database transactions safely
from sqlalchemy.orm import Session
# Import List from typing to specify that an endpoint returns an array of models
from typing import List
# Import the dependency that yields an open database connection for the request lifecycle
from backend.database.db import get_db
# Import the underlying ORM models representing the physical tables
from backend.models.models import User, Doctor, TimeSlot
# Import Pydantic schemas to validate data flowing in and serialize data flowing out
from backend.database.schemas import DoctorResponse, TimeSlotResponse, TimeSlotCreate, DoctorProfileResponse
# Import the dependency to extract the currently authenticated user from the JWT token
from backend.routes.auth import get_current_user
# Import the json module in case manual serialization/deserialization is needed (though often handled by Pydantic)
import json

# Initialize an APIRouter specifically dedicated to doctor profiles and scheduling endpoints
router = APIRouter(prefix="/doctors", tags=["doctors"])

# Define a public GET endpoint that returns a list of all fully verified doctors to standard users
@router.get("/", response_model=List[DoctorProfileResponse])
def get_verified_doctors(db: Session = Depends(get_db)):
    """Get a list of all verified doctors."""
    # Query the Doctor table to fetch only profiles where an admin has set is_verified to True
    doctors = db.query(Doctor).filter(Doctor.is_verified == True).all()
    # Initialize an empty list to hold the formatted doctor profiles
    result = []
    
    # Iterate through the returned doctor ORM objects
    for d in doctors:
        # Query the base User table to retrieve the doctor's real name and email using their linked user_id
        user = db.query(User).filter(User.id == d.user_id).first()
        # If the base user account still exists...
        if user:
            # Construct a dictionary matching the DoctorProfileResponse schema
            result.append({
                "id": d.id,
                "user_id": d.user_id,
                "name": user.name,
                "email": user.email,
                "specialization": d.specialization,
                "experience_years": d.experience_years,
                "availability": d.availability
            })
    # Return the aggregated list of verified doctors to populate the frontend directory
    return result

# Define a public GET endpoint to retrieve detailed information for a specific doctor
@router.get("/{doctor_id}", response_model=DoctorProfileResponse)
def get_doctor_profile(doctor_id: int, db: Session = Depends(get_db)):
    """Get a specific doctor's profile."""
    # Query for the specific doctor ID, enforcing that they must be verified to be visible
    d = db.query(Doctor).filter(Doctor.id == doctor_id, Doctor.is_verified == True).first()
    # If no verified doctor matches the ID, return a 404 Not Found error
    if not d:
        raise HTTPException(status_code=404, detail="Doctor not found")
    
    # Query the base User table to get the doctor's name and contact email
    user = db.query(User).filter(User.id == d.user_id).first()
    
    # Return a structured dictionary matching the DoctorProfileResponse Pydantic schema
    return {
        "id": d.id,
        "user_id": d.user_id,
        "name": user.name,
        "email": user.email,
        "specialization": d.specialization,
        "experience_years": d.experience_years,
        "availability": d.availability
    }

# Define a public GET endpoint allowing patients to see when a specific doctor is available
@router.get("/{doctor_id}/slots", response_model=List[TimeSlotResponse])
def get_doctor_slots(doctor_id: int, db: Session = Depends(get_db)):
    """Get available time slots for a doctor."""
    # Query the TimeSlot table for all entries tied to this specific doctor's ID
    slots = db.query(TimeSlot).filter(TimeSlot.doctor_id == doctor_id).all()
    # Return the list of slots directly; FastAPI + Pydantic automatically serializes them
    return slots

# Define a secure POST endpoint allowing a verified doctor to publish new available time blocks
@router.post("/slots", response_model=TimeSlotResponse)
def create_time_slot(
    # The incoming data strictly validated against the TimeSlotCreate schema
    slot_in: TimeSlotCreate,
    # Inject the current authenticated user making the request
    current_user: User = Depends(get_current_user),
    # Inject the active database session
    db: Session = Depends(get_db)
):
    """Create a new time slot (for doctors only)."""
    # Lookup the doctor profile associated with the currently authenticated user
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    
    # Security check: If they don't have a doctor profile, OR if their profile hasn't been approved by an admin yet
    if not doctor or not doctor.is_verified:
        # Explicitly deny access with a 403 Forbidden error
        raise HTTPException(status_code=403, detail="Only verified doctors can create time slots")
    
    # Instantiate a new TimeSlot ORM object using the provided data
    new_slot = TimeSlot(
        # Hardcode the doctor_id to the requesting user's doctor profile to prevent forging slots for others
        doctor_id=doctor.id,
        # Apply the day of the week
        day_of_week=slot_in.day_of_week,
        # Apply the starting time (e.g., '09:00')
        start_time=slot_in.start_time,
        # Apply the ending time (e.g., '09:30')
        end_time=slot_in.end_time,
        # Set the availability flag based on the incoming request (defaults to True)
        is_available=slot_in.is_available
    )
    # Add the newly created slot to the transaction session
    db.add(new_slot)
    # Commit the transaction to save it persistently to the database
    db.commit()
    # Refresh the object to retrieve its auto-generated primary key ID from the database
    db.refresh(new_slot)
    
    # Return the created slot to confirm success
    return new_slot
