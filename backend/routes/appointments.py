# Import core routing, dependency injection, and error handling components from FastAPI
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy to execute database queries within a transaction
from sqlalchemy.orm import Session
# Import List from typing to type-hint arrays of objects in our endpoint responses
from typing import List
# Import the dependency function that yields a database session connection
from backend.database.db import get_db
# Import the necessary ORM models representing the physical database tables
from backend.models.models import User, Appointment, Doctor, UserRoleEnum
# Import the Pydantic schemas used to strictly validate incoming payloads and serialize outgoing data
from backend.database.schemas import AppointmentCreate, AppointmentResponse, PatientAppointmentListResponse, DoctorAppointmentListResponse
# Import the authentication dependency to ensure only logged-in users can access these endpoints
from backend.routes.auth import get_current_user

# Initialize a new APIRouter instance specifically for handling appointment-related requests
router = APIRouter(prefix="/appointments", tags=["appointments"])

# Define a POST endpoint allowing users to book a new medical appointment
@router.post("/", response_model=AppointmentResponse)
def create_appointment(
    # The incoming JSON payload, strictly validated against the AppointmentCreate schema
    appointment_in: AppointmentCreate,
    # Inject the current authenticated user; request fails with 401 if no valid token is provided
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db)
):
    """Book a new appointment."""
    # Instantiate a new Appointment ORM object using the provided data
    new_apt = Appointment(
        # Hardcode the user_id to the currently authenticated user to prevent forging appointments for others
        user_id=current_user.id,
        # Set the target hospital if provided
        hospital_id=appointment_in.hospital_id,
        # Set the target doctor if provided
        doctor_id=appointment_in.doctor_id,
        # Set the requested date and time
        date_time=appointment_in.date_time,
        # Initialize all new appointments to a 'Pending' state requiring doctor approval
        status="Pending"
    )
    # Add the new appointment to the SQLAlchemy session
    db.add(new_apt)
    # Commit the transaction to save it to the database
    db.commit()
    # Refresh the object to retrieve its auto-generated primary key ID
    db.refresh(new_apt)
    # Return the newly created appointment; FastAPI automatically serializes it via AppointmentResponse
    return new_apt

# Define a GET endpoint allowing patients to retrieve their own appointment history
@router.get("/patient", response_model=List[PatientAppointmentListResponse])
def get_patient_appointments(
    # Inject the currently authenticated user
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db)
):
    """Get all appointments for the current patient."""
    # Query the database for all appointments where the user_id matches the authenticated user
    appointments = db.query(Appointment).filter(Appointment.user_id == current_user.id).all()
    # Initialize an empty list to hold the formatted response data
    result = []
    
    # Iterate over every retrieved appointment to enrich the data (e.g., resolving doctor names)
    for apt in appointments:
        # Lookup the specific Doctor profile associated with this appointment
        doc = db.query(Doctor).filter(Doctor.id == apt.doctor_id).first()
        # Initialize a fallback name string in case the doctor profile no longer exists
        doc_name = "Unknown"
        
        # If the doctor profile exists...
        if doc:
            # Lookup the base User account associated with this doctor profile to get their full name
            doc_user = db.query(User).filter(User.id == doc.user_id).first()
            # If the user account exists, extract the name
            if doc_user:
                doc_name = doc_user.name
        
        # Append a constructed dictionary matching the PatientAppointmentListResponse schema structure
        result.append({
            "id": apt.id,
            "doctor_id": apt.doctor_id,
            "doctor_name": doc_name,
            "date_time": apt.date_time,
            "status": apt.status,
            "created_at": apt.created_at
        })
    # Return the enriched list of appointments
    return result

# Define a GET endpoint allowing doctors to view appointments booked with them
@router.get("/doctor", response_model=List[DoctorAppointmentListResponse])
def get_doctor_appointments(
    # Inject the currently authenticated user
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db)
):
    """Get all appointments for the current doctor."""
    # Query the Doctor table to verify the requesting user actually has a doctor profile
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    
    # If no doctor profile exists, explicitly deny access
    if not doctor:
        raise HTTPException(status_code=403, detail="Not registered as a doctor")
        
    # Query the database for all appointments specifically targeting this doctor's ID
    appointments = db.query(Appointment).filter(Appointment.doctor_id == doctor.id).all()
    # Initialize an empty list to hold the formatted response data
    result = []
    
    # Iterate over the appointments to enrich them with the patient's actual name
    for apt in appointments:
        # Lookup the patient's base User account using the appointment's user_id
        patient = db.query(User).filter(User.id == apt.user_id).first()
        
        # Append a constructed dictionary matching the DoctorAppointmentListResponse schema structure
        result.append({
            "id": apt.id,
            "patient_id": apt.user_id,
            # Use a ternary operator to supply the name or fallback to "Unknown" if the patient was deleted
            "patient_name": patient.name if patient else "Unknown",
            "date_time": apt.date_time,
            "status": apt.status,
            "created_at": apt.created_at
        })
    # Return the list of upcoming/past appointments to the doctor
    return result

# Define a PUT endpoint allowing doctors to change the status of an appointment (e.g., accept or reject)
@router.put("/{appointment_id}/status")
def update_appointment_status(
    # Extract the appointment ID from the URL path parameters
    appointment_id: int,
    # Extract the new target status from the query parameters
    status_str: str,
    # Inject the currently authenticated user
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db)
):
    """Update appointment status (Doctor only)."""
    # Verify the requesting user is a registered doctor
    doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    # Explicitly deny access if they are a standard patient or admin
    if not doctor:
        raise HTTPException(status_code=403, detail="Only doctors can update status")
        
    # Query the database for the specific appointment, ensuring it belongs to THIS doctor (security constraint)
    apt = db.query(Appointment).filter(Appointment.id == appointment_id, Appointment.doctor_id == doctor.id).first()
    
    # Return a 404 error if the appointment doesn't exist or isn't assigned to them
    if not apt:
        raise HTTPException(status_code=404, detail="Appointment not found")
        
    # Enforce strict validation on the state machine to prevent arbitrary invalid statuses
    if status_str not in ["Accepted", "Rejected", "Completed", "Cancelled"]:
        raise HTTPException(status_code=400, detail="Invalid status")
        
    # Update the status attribute on the ORM object
    apt.status = status_str
    # Commit the transaction to save the new status to the database
    db.commit()
    
    # Return a success message acknowledging the transition
    return {"message": f"Appointment status updated to {status_str}"}
