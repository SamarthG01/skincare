# Import core routing capabilities and HTTP status code definitions from FastAPI
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy for managing database transactions
from sqlalchemy.orm import Session
# Import the dependency function that manages database connections
from backend.database.db import get_db
# Import all ORM models necessary for the admin dashboard (which touches nearly every table)
from backend.models.models import (
    User, CommunityPost, CommunityComment, Disease, 
    Prediction, Doctor, UserRoleEnum, PostLike
)
# Import schemas for data validation
from backend.database.schemas import UserResponse
# Import authentication dependency to identify the requesting user
from backend.routes.auth import get_current_user
# Import typing for complex JSON structures returned by these endpoints
from typing import List, Dict, Any
# Import datetime for timestamping verification actions
from datetime import datetime

# Initialize a new APIRouter specific to the admin portal
router = APIRouter(prefix="/admin", tags=["administration_portal"])

# Core security dependency: verifies the authenticated user possesses the ADMIN role
def check_admin(current_user: User = Depends(get_current_user)):
    """Dependency to check if user is admin."""
    # Strict enum check against the user's role field
    if current_user.role != UserRoleEnum.ADMIN:
        # Immediately terminate the request if they are a standard user or doctor
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can access this endpoint"
        )
    # Return the verified admin user
    return current_user

# Define a GET endpoint returning a paginated list of all registered users
@router.get("/users", response_model=Dict[str, Any])
def get_all_users(
    # Inject the admin security check
    admin: User = Depends(check_admin),
    # Inject database session
    db: Session = Depends(get_db),
    # Pagination offset
    skip: int = 0,
    # Pagination limit
    limit: int = 50,
    # Optional query parameter to filter by role (e.g., ?role=doctor)
    role: str = None
):
    """Get all users with optional role filter."""
    # Build the base query targeting the User table
    query = db.query(User)
    
    # If the client provided a role filter, apply it
    if role:
        try:
            # Safely cast the string to the Enum class
            role_enum = UserRoleEnum[role.upper()]
            # Apply the filter to the SQL query
            query = query.filter(User.role == role_enum)
        except KeyError:
            # If they provided an invalid role string, return a 400 Bad Request
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid role"
            )
    
    # Execute a lightweight COUNT() to get the total number of records matching the filter
    total = query.count()
    # Execute the actual data fetch, applying pagination limits
    users = query.offset(skip).limit(limit).all()
    
    # Package the metadata and the actual mapped user data into a dictionary
    return {
        "total": total,
        "items": [
        {
            # Serialize the ORM objects manually to ensure sensitive fields (like hashed passwords) never leak
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "role": u.role.value,
            "is_verified_doctor": u.is_verified_doctor,
            "is_locked": u.is_locked,
            "created_at": u.created_at
        }
        for u in users
        ]
    }

# Define a GET endpoint returning aggregate statistics for the admin dashboard overview
@router.get("/users/count", response_model=Dict[str, int])
def get_user_statistics(
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Get user statistics."""
    # Execute multiple fast COUNT() queries against the database
    total_users = db.query(User).count()
    regular_users = db.query(User).filter(User.role == UserRoleEnum.USER).count()
    doctors = db.query(User).filter(User.role == UserRoleEnum.DOCTOR).count()
    admins = db.query(User).filter(User.role == UserRoleEnum.ADMIN).count()
    verified_doctors = db.query(User).filter(User.is_verified_doctor == True).count()
    locked_accounts = db.query(User).filter(User.is_locked == True).count()
    
    # Return the metrics as a flat dictionary
    return {
        "total_users": total_users,
        "regular_users": regular_users,
        "doctors": doctors,
        "admins": admins,
        "verified_doctors": verified_doctors,
        "locked_accounts": locked_accounts
    }

# Define a PUT endpoint allowing admins to freeze an account
@router.put("/users/{user_id}/suspend")
def suspend_user(
    user_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Suspend a user account."""
    # Look up the target user
    user = db.query(User).filter(User.id == user_id).first()
    # 404 if not found
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Set their locked flag to True (auth.py will now block their logins)
    user.is_locked = True
    # Commit the change
    db.commit()
    
    # Return success acknowledgement
    return {"message": f"User {user.email} has been suspended"}

# Define a PUT endpoint allowing admins to unfreeze an account
@router.put("/users/{user_id}/activate")
def activate_user(
    user_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Activate a suspended user account."""
    # Look up the target user
    user = db.query(User).filter(User.id == user_id).first()
    # 404 if not found
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Set locked flag to False
    user.is_locked = False
    # Reset their brute-force login attempt counter to 0 just in case that's why they were locked
    user.failed_login_attempts = 0
    # Commit
    db.commit()
    
    # Return success acknowledgement
    return {"message": f"User {user.email} has been activated"}

# Define a DELETE endpoint to remove a user (implemented as a soft-delete)
@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Delete a user account (soft delete by locking)."""
    # Look up user
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Prevent admins from accidentally or maliciously locking out other admins
    if user.role == UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cannot delete admin accounts"
        )
    
    # We perform a soft-delete (locking) rather than a hard DB delete to preserve their foreign-key relationships (posts, predictions)
    user.is_locked = True
    # Commit
    db.commit()
    
    return {"message": f"User {user.email} has been deleted"}

# --- Doctor Verification Endpoints ---

# Define a GET endpoint retrieving unverified doctors
@router.get("/doctors/pending", response_model=Dict[str, Any])
def get_pending_doctor_registrations(
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 50
):
    """Get pending doctor registration requests."""
    # Query the Doctor table explicitly for records where is_verified is False
    query = db.query(Doctor).filter(Doctor.is_verified == False)
    total = query.count()
    pending_doctors = query.offset(skip).limit(limit).all()
    
    # Return mapped records
    return {
        "total": total,
        "items": [
        {
            # Serialize the data, including sub-queries to fetch the associated User's name and email
            "id": d.id,
            "user_id": d.user_id,
            "user_name": db.query(User).filter(User.id == d.user_id).first().name,
            "user_email": db.query(User).filter(User.id == d.user_id).first().email,
            "specialization": d.specialization,
            "license_number": d.license_number,
            "experience_years": d.experience_years,
            "created_at": d.created_at
        }
        for d in pending_doctors
        ]
    }

# Define a POST endpoint allowing admins to officially verify a doctor's credentials
@router.post("/doctors/{doctor_id}/verify")
def verify_doctor(
    doctor_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Verify a doctor account."""
    # Fetch the specific doctor record
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor record not found"
        )
    
    # Fetch the parent User record associated with this doctor profile
    user = db.query(User).filter(User.id == doctor.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Update the Doctor table to mark as verified
    doctor.is_verified = True
    # Stamp the verification date
    doctor.verification_date = datetime.now()
    # Update the parent User table so the core authentication system knows they are fully verified
    user.is_verified_doctor = True
    
    # Commit changes to both tables simultaneously
    db.commit()
    
    return {"message": f"Doctor {user.email} has been verified"}

# Define a POST endpoint allowing admins to reject fraudulent doctor applications
@router.post("/doctors/{doctor_id}/reject")
def reject_doctor(
    doctor_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Reject a doctor registration."""
    # Fetch doctor record
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor record not found"
        )
    
    # Since they are fraudulent, permanently delete their Doctor profile from the database (hard delete)
    # Note: This does not delete their base User account, they just revert to being a standard patient
    db.delete(doctor)
    # Commit
    db.commit()
    
    return {"message": "Doctor registration has been rejected"}

# --- Community Moderation Endpoints ---

# Define a GET endpoint returning all forum posts for manual review
@router.get("/community/posts", response_model=Dict[str, Any])
def get_all_posts_for_moderation(
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 50
):
    """Get all community posts for moderation."""
    # Fetch all posts
    query = db.query(CommunityPost)
    total = query.count()
    posts = query.offset(skip).limit(limit).all()
    
    return {
        "total": total,
        "items": [
        {
            "id": p.id,
            "user_id": p.user_id,
            "title": p.title,
            # Truncate post content to 100 characters to save bandwidth on the dashboard
            "content": p.content[:100] + "..." if len(p.content) > 100 else p.content,
            "category": p.category,
            "likes": p.likes,
            "created_at": p.created_at
        }
        for p in posts
        ]
    }

# Define a DELETE endpoint allowing admins to remove inappropriate forum posts
@router.delete("/community/posts/{post_id}")
def delete_post_moderation(
    post_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Delete a community post (moderation)."""
    # Fetch target post
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found"
        )
    
    # Due to SQL foreign-key constraints, we must manually delete all comments attached to this post first
    db.query(CommunityComment).filter(CommunityComment.post_id == post_id).delete()
    # We must also manually delete all likes attached to this post
    db.query(PostLike).filter(PostLike.post_id == post_id).delete()
    
    # Now that orphaned dependencies are cleared, delete the actual post
    db.delete(post)
    # Commit transaction
    db.commit()
    
    return {"message": "Post has been removed"}

# Define a DELETE endpoint allowing admins to remove inappropriate comments
@router.delete("/community/comments/{comment_id}")
def delete_comment_moderation(
    comment_id: int,
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Delete a community comment (moderation)."""
    # Fetch target comment
    comment = db.query(CommunityComment).filter(CommunityComment.id == comment_id).first()
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found"
        )
    
    # Delete the comment
    db.delete(comment)
    # Commit
    db.commit()
    
    return {"message": "Comment has been removed"}

# --- System Analytics Endpoints ---

# Define a GET endpoint aggregating high-level system usage metrics
@router.get("/analytics", response_model=Dict[str, Any])
def get_system_analytics(
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Get system-wide analytics and usage statistics."""
    
    # Run rapid COUNT() queries across core tables
    total_predictions = db.query(Prediction).count()
    total_posts = db.query(CommunityPost).count()
    total_comments = db.query(CommunityComment).count()
    
    # Calculate the most common diseases detected by the ML model globally
    disease_counts = {}
    # Fetch all historical predictions
    predictions = db.query(Prediction).all()
    # Tally them up in a dictionary
    for pred in predictions:
        disease_counts[pred.disease] = disease_counts.get(pred.disease, 0) + 1
    
    # Sort the dictionary by value descending, and slice the top 5
    most_common_diseases = sorted(disease_counts.items(), key=lambda x: x[1], reverse=True)[:5]
    
    # Return the complex analytics structure
    return {
        "total_users": db.query(User).count(),
        "total_predictions": total_predictions,
        "total_community_posts": total_posts,
        "total_community_comments": total_comments,
        # Map the sorted tuples back into a dictionary format suitable for JSON
        "most_common_diseases": [
            {"disease": disease, "count": count} 
            for disease, count in most_common_diseases
        ],
        "user_statistics": {
            "total": db.query(User).count(),
            "regular_users": db.query(User).filter(User.role == UserRoleEnum.USER).count(),
            "doctors": db.query(User).filter(User.role == UserRoleEnum.DOCTOR).count(),
            "verified_doctors": db.query(User).filter(User.is_verified_doctor == True).count(),
        },
        "engagement": {
            # Calculate averages, using max(count, 1) to prevent ZeroDivisionError if the database is totally empty
            "average_predictions_per_user": round(total_predictions / max(db.query(User).count(), 1), 2),
            "average_posts_per_user": round(total_posts / max(db.query(User).count(), 1), 2),
        }
    }

# Define a GET endpoint checking the operational status of backend services
@router.get("/system-health", response_model=Dict[str, Any])
def get_system_health(
    admin: User = Depends(check_admin),
    db: Session = Depends(get_db)
):
    """Get system health and service status."""
    
    try:
        # Perform a raw SQL "ping" against the database to ensure the connection pool is still alive
        db.execute("SELECT 1")
        # If it succeeds, mark as healthy
        db_status = "healthy"
    except Exception as e:
        # If it fails, capture the exception for the dashboard
        db_status = f"unhealthy: {str(e)}"
    
    # Return the health matrix
    return {
        "status": "operational",
        "database": db_status,
        "timestamp": datetime.now(),
        # Hardcoded microservices statuses (in a real microservices architecture, these would ping actual sub-services)
        "services": {
            "authentication": "operational",
            "predictions": "operational",
            "chatbot": "operational",
            "community": "operational",
            "environment": "operational"
        }
    }
