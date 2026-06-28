# Import API routing and dependency injection tools from FastAPI
from fastapi import APIRouter, Depends, HTTPException
# Import Session from SQLAlchemy for executing transactions against the database
from sqlalchemy.orm import Session
# Import the dependency function that yields database connections
from backend.database.db import get_db
# Import the authentication dependency to strictly identify the user making the request
from backend.routes.chatbot import get_current_user
# Import the ORM models mapping to the physical database tables
from backend.models.models import User, HabitLog
# Import Pydantic schemas for request validation and response formatting
from backend.database.schemas import HabitLogCreate, HabitLogResponse
# Import List from the typing module to annotate array return types
from typing import List

# Initialize an APIRouter dedicated specifically to habit tracking endpoints
router = APIRouter(prefix="/habits", tags=["habits"])

# Define a GET endpoint returning an array of the user's previously logged habits
@router.get("/", response_model=List[HabitLogResponse])
def get_habits(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Fetch the habit history for the authenticated user."""
    # Query the database for all HabitLogs belonging exactly to the requesting user's ID
    # Order the results in descending order by date so the newest logs appear first in the UI
    habits = db.query(HabitLog).filter(HabitLog.user_id == current_user.id).order_by(HabitLog.date_logged.desc()).all()
    # Return the raw SQLAlchemy objects; Pydantic will automatically serialize them into the List[HabitLogResponse] format
    return habits

# Define a POST endpoint allowing users to log or update their habits for a specific day
@router.post("/", response_model=HabitLogResponse)
def log_habit(habit_data: HabitLogCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Log a new habit or update an existing log for the specific date."""
    
    # Query the database to check if a habit log for this exact user and exact date already exists
    # This prevents duplicate entries for the same day (an upsert mechanism)
    existing = db.query(HabitLog).filter(
        HabitLog.user_id == current_user.id,
        HabitLog.date_logged == habit_data.date_logged
    ).first()
    
    # If a record already exists for today...
    if existing:
        # Update the existing record's sunscreen value with the new payload
        existing.sunscreen = habit_data.sunscreen
        # Update the existing record's hydration value
        existing.hydration = habit_data.hydration
        # Update the existing record's treatment adherence value
        existing.treatment = habit_data.treatment
        
        # Commit the transaction to save these modifications to the database
        db.commit()
        # Refresh the object from the database to ensure we return the latest state
        db.refresh(existing)
        # Return the updated record
        return existing
        
    # If no record exists for this date...
    else:
        # Instantiate a brand new HabitLog ORM object
        new_log = HabitLog(
            # Hardcode the user_id to the authenticated user for security
            user_id=current_user.id,
            # Assign the requested date
            date_logged=habit_data.date_logged,
            # Assign the submitted habit values
            sunscreen=habit_data.sunscreen,
            hydration=habit_data.hydration,
            treatment=habit_data.treatment
        )
        # Add the new object to the database session queue
        db.add(new_log)
        # Commit the transaction to officially insert the row into the table
        db.commit()
        # Refresh the object to fetch its auto-incremented primary key ID from the database
        db.refresh(new_log)
        # Return the newly created record
        return new_log
