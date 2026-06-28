# Import core API routing components and error definitions from FastAPI
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy for managing database transactions
from sqlalchemy.orm import Session
# Import the dependency function that manages database connections
from backend.database.db import get_db
# Import the ORM models necessary for the advisory encyclopedia
from backend.models.models import User, Disease, Prediction
# Import Dict and Any from typing for flexible JSON response typing
from typing import Dict, Any
# Import authentication dependency to secure the endpoints
from backend.routes.auth import get_current_user
# Import strict Pydantic schemas for data validation (inbound and outbound)
from backend.database.schemas import DiseaseResponse, DiseaseCreate
# Import datetime (unused directly but available for timestamp management)
from datetime import datetime

# Initialize a new APIRouter specific to the treatment advisory system
router = APIRouter(prefix="/treatment", tags=["treatment_advisory"])

# Define a GET endpoint to fetch encyclopedic data for a specific disease by name
@router.get("/disease/{disease_name}", response_model=DiseaseResponse)
def get_disease_advisory(disease_name: str, db: Session = Depends(get_db)):
    """
    Get treatment advisory information for a specific disease.
    Includes symptoms, causes, prevention, and treatment recommendations.
    """
    # Query the database using a case-insensitive ILIKE search with wildcards to find the closest match
    disease = db.query(Disease).filter(Disease.name.ilike(f"%{disease_name}%")).first()
    # If no matching record exists in the database, return a 404 error
    if not disease:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Disease information for '{disease_name}' not found"
        )
    # Return the disease ORM object; Pydantic will serialize it based on DiseaseResponse
    return disease

# Define a GET endpoint returning a paginated list of all diseases in the encyclopedia
@router.get("/disease", response_model=Dict[str, Any])
def get_all_diseases(db: Session = Depends(get_db), skip: int = 0, limit: int = 100):
    """Get all available disease information."""
    # Build the base query targeting the Disease table
    query = db.query(Disease)
    # Execute a lightweight COUNT() to get the total number of records for pagination logic on the frontend
    total = query.count()
    # Fetch the actual records, applying the offset and limit constraints
    diseases = query.offset(skip).limit(limit).all()
    
    # Return a structured dictionary wrapping both the metadata and the data payload
    return {
        "total": total,
        "items": diseases
    }

# Define a GET endpoint that bundles a past AI prediction with its corresponding medical advisory text
@router.get("/prediction/{prediction_id}", response_model=Dict[str, Any])
def get_prediction_with_advisory(
    # The specific prediction ID requested from the URL
    prediction_id: int,
    # Auth injection ensuring only logged in users can access this
    current_user: User = Depends(get_current_user),
    # Database injection
    db: Session = Depends(get_db)
):
    """
    Get a specific prediction along with its treatment advisory.
    Only the user who made the prediction can access it.
    """
    # Fetch the specific prediction record from the database
    prediction = db.query(Prediction).filter(Prediction.id == prediction_id).first()
    # Return 404 if it doesn't exist
    if not prediction:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prediction not found"
        )
    
    # Security check: Ensure the requesting user actually owns this prediction log
    if prediction.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have access to this prediction"
        )
    
    # Once the prediction is secured, query the encyclopedia for the disease the AI detected
    disease = db.query(Disease).filter(Disease.name.ilike(f"%{prediction.disease}%")).first()
    
    # Return a composite dictionary containing both the original prediction metrics and the corresponding medical advice
    return {
        # The raw ML prediction data
        "prediction": {
            "id": prediction.id,
            "disease": prediction.disease,
            "confidence": prediction.confidence,
            "timestamp": prediction.timestamp,
            "image_url": prediction.image_url
        },
        # The medical advisory text, supplying safe fallbacks if the encyclopedia is missing data for this disease
        "advisory": {
            "disease_name": disease.name if disease else prediction.disease,
            "description": disease.description if disease else "Disease information not available",
            "symptoms": disease.symptoms if disease else None,
            "causes": disease.causes if disease else None,
            "risk_factors": disease.risk_factors if disease else None,
            "prevention": disease.prevention if disease else None,
            "treatment": disease.treatment if disease else None,
        },
        # Hardcoded legal disclaimer warning users not to treat this as absolute medical truth
        "disclaimer": "This system provides informational support only and not a medical diagnosis. Please consult a certified dermatologist."
    }

# Define an administrative POST endpoint to manually add new diseases to the encyclopedia
@router.post("/admin/disease", response_model=DiseaseResponse, status_code=201)
def create_disease(
    # The incoming data validated against the DiseaseCreate schema
    disease: DiseaseCreate,
    # Auth injection
    current_user: User = Depends(get_current_user),
    # DB injection
    db: Session = Depends(get_db)
):
    """Create a new disease entry (Admin only)."""
    # Strict role check: Immediately deny access if the user is not an admin
    if current_user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can create disease entries"
        )
    
    # Check if a disease with this exact name already exists in the database
    existing_disease = db.query(Disease).filter(Disease.name == disease.name).first()
    if existing_disease:
        # Prevent duplicate entries
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Disease already exists"
        )
    
    # Unpack the Pydantic model dictionary directly into the SQLAlchemy ORM constructor
    db_disease = Disease(**disease.dict())
    # Add the new row to the session
    db.add(db_disease)
    # Commit the transaction
    db.commit()
    # Refresh to acquire the newly generated ID
    db.refresh(db_disease)
    # Return the newly created object
    return db_disease

# Define an administrative PUT endpoint to update existing encyclopedia entries
@router.put("/admin/disease/{disease_id}", response_model=DiseaseResponse)
def update_disease(
    # Target ID from URL
    disease_id: int,
    # Incoming payload
    disease: DiseaseCreate,
    # Auth injection
    current_user: User = Depends(get_current_user),
    # DB injection
    db: Session = Depends(get_db)
):
    """Update disease information (Admin only)."""
    # Strict role check
    if current_user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can update disease entries"
        )
    
    # Fetch the target record
    db_disease = db.query(Disease).filter(Disease.id == disease_id).first()
    # Throw 404 if missing
    if not db_disease:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Disease not found"
        )
    
    # Loop over all key-value pairs in the submitted payload and apply them to the ORM object dynamically
    for key, value in disease.dict().items():
        setattr(db_disease, key, value)
    
    # Commit the modifications to the database
    db.commit()
    # Refresh the object
    db.refresh(db_disease)
    # Return the updated object
    return db_disease

# Define an administrative DELETE endpoint to remove encyclopedia entries
@router.delete("/admin/disease/{disease_id}", status_code=204)
def delete_disease(
    # Target ID
    disease_id: int,
    # Auth
    current_user: User = Depends(get_current_user),
    # DB
    db: Session = Depends(get_db)
):
    """Delete disease information (Admin only)."""
    # Strict role check
    if current_user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can delete disease entries"
        )
    
    # Fetch target
    db_disease = db.query(Disease).filter(Disease.id == disease_id).first()
    # Throw 404 if missing
    if not db_disease:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Disease not found"
        )
    
    # Flag the object for deletion
    db.delete(db_disease)
    # Commit the transaction to permanently remove the row from the database
    db.commit()
