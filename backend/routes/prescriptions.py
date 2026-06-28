# Import FastAPI routing capabilities and HTTP error definitions
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy for managing database transactions
from sqlalchemy.orm import Session
# Import List from typing to specify an array return type
from typing import List
# Import the get_db dependency that yields an active database session for each request
from backend.database.db import get_db
# Import necessary ORM models representing the physical database tables
from backend.models.models import User, Prescription, Doctor, Appointment
# Import Pydantic schemas for strict validation and serialization of data payloads
from backend.database.schemas import PrescriptionCreate, PrescriptionResponse
# Import the authentication dependency to ensure routes are protected
from backend.routes.auth import get_current_user

# Initialize a new APIRouter specific to managing medical prescriptions
router = APIRouter(prefix="/prescriptions", tags=["prescriptions"])

# Define a POST endpoint allowing doctors to issue new prescriptions tied to an appointment
@router.post("/", response_model=PrescriptionResponse)
def create_prescription(
    # The incoming JSON body validated against the PrescriptionCreate schema
    prescription_in: PrescriptionCreate,
    # Dependency injecting the authenticated user
    current_user: User = Depends(get_current_user),
    # Dependency injecting the database connection
    db: Session = Depends(get_db)
):
    """Create a new prescription (Doctor only)."""
    # Lookup the specific Doctor profile tied to the authenticated user's ID
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    # Explicitly deny access if the requesting user is a standard patient or admin
    if not doctor:
        raise HTTPException(status_code=403, detail="Only doctors can issue prescriptions")
        
    # Query the database to retrieve the specific appointment this prescription is meant for
    apt = db.query(Appointment).filter(Appointment.id == prescription_in.appointment_id).first()
    # Ensure the appointment actually exists AND that it belongs to the doctor making the request
    if not apt or apt.doctor_id != doctor.id:
        raise HTTPException(status_code=404, detail="Appointment not found or not belonging to doctor")
        
    # Query the database to check if a prescription has already been issued for this specific appointment
    existing = db.query(Prescription).filter(Prescription.appointment_id == apt.id).first()
    # If one already exists, throw an error to prevent duplicate overlapping prescriptions
    if existing:
        raise HTTPException(status_code=400, detail="Prescription already exists for this appointment")
        
    # Instantiate a new Prescription ORM object
    new_rx = Prescription(
        # Link to the specific appointment
        appointment_id=apt.id,
        # Link to the issuing doctor
        doctor_id=doctor.id,
        # Link directly to the receiving patient (pulled from the appointment record)
        patient_id=apt.user_id,
        # The JSON-formatted string of prescribed medicines
        medicines=prescription_in.medicines,
        # Free-form textual instructions from the doctor
        notes=prescription_in.notes
    )
    # Add the new prescription to the session
    db.add(new_rx)
    # Commit the transaction to save it to the database
    db.commit()
    # Refresh the object to retrieve its newly generated primary key
    db.refresh(new_rx)
    # Return the newly created prescription object
    return new_rx

# Define a GET endpoint allowing patients to fetch their complete prescription history
@router.get("/patient", response_model=List[PrescriptionResponse])
def get_patient_prescriptions(
    # Dependency injecting the authenticated user
    current_user: User = Depends(get_current_user),
    # Dependency injecting the database connection
    db: Session = Depends(get_db)
):
    """Get all prescriptions for the current patient."""
    # Query the database for all prescriptions directly linked to the requesting user's ID
    prescriptions = db.query(Prescription).filter(Prescription.patient_id == current_user.id).all()
    # Return the list of raw SQLAlchemy objects; Pydantic handles the conversion to JSON
    return prescriptions

# Define a dynamic GET endpoint for fetching the details of one specific prescription
@router.get("/{prescription_id}", response_model=PrescriptionResponse)
def get_prescription(
    # Extract the prescription ID from the URL parameters
    prescription_id: int,
    # Dependency injecting the authenticated user
    current_user: User = Depends(get_current_user),
    # Dependency injecting the database connection
    db: Session = Depends(get_db)
):
    """Get a specific prescription."""
    # Lookup the specific prescription by its primary key
    rx = db.query(Prescription).filter(Prescription.id == prescription_id).first()
    # If it doesn't exist, return a 404
    if not rx:
        raise HTTPException(status_code=404, detail="Prescription not found")
        
    # Security block: Verify the requesting user is authorized to view this sensitive document
    # Retrieve the requesting user's doctor profile, if it exists
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    # Calculate a boolean determining if the requesting user is the doctor who originally issued it
    is_doc_owner = doctor and rx.doctor_id == doctor.id
    
    # If the user is neither the receiving patient, NOR the issuing doctor, NOR a system admin...
    if rx.patient_id != current_user.id and not is_doc_owner and current_user.role.value != "admin":
        # Deny access to prevent unauthorized viewing of medical records
        raise HTTPException(status_code=403, detail="Not authorized to view this prescription")
        
    # Return the authorized prescription object
    return rx
