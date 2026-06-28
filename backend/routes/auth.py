# Import core FastAPI components for routing, dependency injection, and HTTP error handling
from fastapi import APIRouter, Depends, HTTPException, status
# Import OAuth2PasswordBearer to extract the JWT token from the Authorization header automatically
from fastapi.security import OAuth2PasswordBearer
# Import Session from SQLAlchemy for database transaction management
from sqlalchemy.orm import Session
# Import datetime utilities to handle token expiration calculations
from datetime import timedelta, datetime
# Import Dict and Any from typing for generic JSON response typing where strict schemas aren't required
from typing import Dict, Any
# Import the dependency function that yields database sessions
from backend.database.db import get_db
# Import the necessary ORM models
from backend.models.models import User, Doctor, UserRoleEnum
# Import the Pydantic schemas for request validation and response serialization
from backend.database.schemas import UserCreate, UserLogin, UserResponse, Token, DoctorCreate, DoctorResponse, ForgotPasswordRequest, ResetPasswordRequest, GenericResponse
# Import custom utility functions for hashing and JWT token generation
from backend.utils.auth_utils import get_password_hash, verify_password, create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES, create_reset_token
# Import email utility
from backend.utils.email_utils import send_password_reset_email
# Import the jose library to manually decode and verify JWT tokens
from jose import jwt, JWTError
# Import OS module to access environment variables like secret keys
import os
# Import Regular Expressions module for strict password validation
import re

# Initialize the router instance for authentication-related endpoints, prefixed with /auth
router = APIRouter(prefix="/auth", tags=["auth"])
# Define the OAuth2 scheme, instructing FastAPI where clients should send their credentials to get a token
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

# Define constant for the minimum acceptable password length to enforce security standards
MIN_PASSWORD_LENGTH = 8
# Define a strict regex pattern enforcing at least one lowercase, one uppercase, one number, and one special character
PASSWORD_PATTERN = re.compile(r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]+$")

# Helper function to validate password complexity before accepting a registration or password change
def validate_password_strength(password: str):
    """Validate password meets security requirements."""
    # Check if the length meets the minimum threshold
    if len(password) < MIN_PASSWORD_LENGTH:
        # Raise an HTTP 400 error immediately if the password is too short
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters long"
        )
    # Check if the password matches the strict regex complexity pattern
    if not PASSWORD_PATTERN.match(password):
        # Raise an HTTP 400 error if it lacks required character types
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must contain uppercase, lowercase, number, and special character (@$!%*?&)"
        )

# Core dependency function injected into secure routes to extract and validate the current user from their JWT
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    """Get current authenticated user from JWT token."""
    # Pre-define the exception to throw if any step of validation fails
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        # Retrieve the secret key used to sign tokens from the environment variables
        secret_key = os.getenv("SECRET_KEY", "supersecretkey_change_in_production")
        # Retrieve the hashing algorithm used
        algorithm = os.getenv("ALGORITHM", "HS256")
        # Attempt to decode the JWT token using the secret key; this automatically checks for expiration
        payload = jwt.decode(token, secret_key, algorithms=[algorithm])
        # Extract the 'subject' field from the token payload, which we set to the user's email
        email: str = payload.get("sub")
        # If no email is found in the token, it's invalid or malformed
        if email is None:
            raise credentials_exception
    except JWTError:
        # Catch any errors thrown by the jose library (e.g., signature mismatch, expired token)
        raise credentials_exception
    
    # Query the database to find the user matching the decoded email
    user = db.query(User).filter(User.email == email).first()
    # If the user no longer exists in the database, reject the token
    if user is None:
        raise credentials_exception
    
    # Check if an admin has suspended the user's account
    if user.is_locked:
        # Raise an explicit 403 Forbidden error if locked
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been locked. Please contact support."
        )
    
    # Return the validated User ORM object to the route handler
    return user

# Variant of get_current_user that doesn't strictly require a token (returns None instead of throwing an error)
def get_current_user_optional(token: str = Depends(OAuth2PasswordBearer(tokenUrl="auth/login", auto_error=False)), db: Session = Depends(get_db)):
    """Get current authenticated user from JWT token, but return None if unauthenticated."""
    # If no token was provided in the header, safely return None
    if not token:
        return None
    try:
        # Load secret keys
        secret_key = os.getenv("SECRET_KEY", "supersecretkey_change_in_production")
        algorithm = os.getenv("ALGORITHM", "HS256")
        # Attempt to decode
        payload = jwt.decode(token, secret_key, algorithms=[algorithm])
        email: str = payload.get("sub")
        if email is None:
            return None
        # Return the user if found
        return db.query(User).filter(User.email == email).first()
    except JWTError:
        # Fail silently if the token is invalid (e.g., expired)
        return None

# Route handler for registering a new base user account
@router.post("/register", response_model=UserResponse)
def register(user: UserCreate, db: Session = Depends(get_db)):
    """Register a new user with validation."""
    # Run the password through the complexity checker
    validate_password_strength(user.password)
    
    # Query to see if the requested email is already tied to an account
    db_user = db.query(User).filter(User.email == user.email).first()
    # If it is, reject the registration to prevent duplicates
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Cryptographically hash the plaintext password before storing it
    hashed_password = get_password_hash(user.password)
    # Instantiate the new User ORM object with default settings (USER role, unlocked)
    new_user = User(
        name=user.name,
        email=user.email,
        password_hash=hashed_password,
        role=UserRoleEnum.USER,
        failed_login_attempts=0,
        is_locked=False
    )
    # Add to session
    db.add(new_user)
    # Commit transaction to database
    db.commit()
    # Refresh to grab the newly auto-generated primary key ID
    db.refresh(new_user)
    # Return the user object (Pydantic will strip the password hash based on UserResponse schema)
    return new_user

# Route handler for authenticating a user and issuing a JWT token
@router.post("/login", response_model=Token)
def login(user: UserLogin, db: Session = Depends(get_db)):
    """Login user with account lockout protection."""
    # Lookup the user by the provided email
    db_user = db.query(User).filter(User.email == user.email).first()
    
    # Check if the account has been suspended due to too many failed logins or admin action
    if db_user and db_user.is_locked:
        # Reject login outright
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account locked due to multiple failed login attempts. Please contact support."
        )
    
    # Verify the provided plaintext password against the stored bcrypt hash
    if not db_user or not verify_password(user.password, db_user.password_hash):
        # If verification fails, but the user actually exists, track the failed attempt
        if db_user:
            # Increment the failure counter
            db_user.failed_login_attempts += 1
            
            # Check if this failure crosses the threshold (5 attempts)
            if db_user.failed_login_attempts >= 5:
                # Lock the account automatically to prevent brute-force attacks
                db_user.is_locked = True
                db.commit()
                # Inform the user they are now locked out
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Account locked due to multiple failed login attempts"
                )
            # Save the incremented counter
            db.commit()
        
        # Generic error message to prevent email enumeration attacks
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )
    
    # If login succeeds and there were previous failed attempts, reset the counter
    if db_user.failed_login_attempts > 0:
        db_user.failed_login_attempts = 0
        db.commit()
    
    # Calculate the exact timestamp when the new JWT token should expire
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    # Generate the signed JWT token containing essential user claims (email, id, role)
    access_token = create_access_token(
        data={"sub": db_user.email, "id": db_user.id, "role": db_user.role.value},
        expires_delta=access_token_expires
    )
    # Return the token payload matching OAuth2 specifications
    return {"access_token": access_token, "token_type": "bearer"}

# Route handler for initiating a password reset workflow
@router.post("/forgot-password", response_model=GenericResponse)
def forgot_password(request: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Request password reset and send email with secure token."""
    # Lookup the user by email
    db_user = db.query(User).filter(User.email == request.email).first()
    
    # We still return a success message even if the user doesn't exist, to prevent email enumeration attacks
    if db_user:
        # Create a short-lived reset token
        reset_token = create_reset_token(db_user.email)
        # Construct the frontend reset link
        # Hardcoding localhost for testing, could be moved to an environment variable later
        frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
        reset_link = f"{frontend_url}/reset-password?token={reset_token}"
        
        try:
            # Dispatch the email with the user's name for a personalized greeting
            send_password_reset_email(db_user.email, reset_link, db_user.name)
        except Exception as e:
            raise HTTPException(status_code=400, detail=str(e))
        
    return {"message": "If that email exists, a password reset link has been sent."}

# Route handler for finalizing a password reset
@router.post("/reset-password", response_model=GenericResponse)
def reset_password(request: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Verify token and update the user's password."""
    try:
        secret_key = os.getenv("SECRET_KEY", "supersecretkey_change_in_production")
        algorithm = os.getenv("ALGORITHM", "HS256")
        # Attempt to decode the token
        payload = jwt.decode(request.token, secret_key, algorithms=[algorithm])
        
        # Verify it's actually a reset token and not an access token
        if payload.get("type") != "reset":
            raise HTTPException(status_code=400, detail="Invalid token type")
            
        email: str = payload.get("sub")
        if not email:
            raise HTTPException(status_code=400, detail="Invalid token payload")
            
    except JWTError:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
        
    # Lookup the user
    db_user = db.query(User).filter(User.email == email).first()
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Validate password complexity
    validate_password_strength(request.new_password)
    
    # Update the password
    db_user.password_hash = get_password_hash(request.new_password)
    # Unlock the account if it was locked due to forgot password request
    db_user.is_locked = False
    db_user.failed_login_attempts = 0
    db.commit()
    
    return {"message": "Password has been successfully reset. You can now log in."}

# Route handler allowing an authenticated user to change their password securely
@router.post("/change-password")
def change_password(
    old_password: str,
    new_password: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Change user password."""
    # First, verify they actually know their current password (prevents session hijacking abuse)
    if not verify_password(old_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Current password is incorrect"
        )
    
    # Validate the new password meets strict complexity requirements
    validate_password_strength(new_password)
    
    # Hash the new password and update the user record
    current_user.password_hash = get_password_hash(new_password)
    db.commit()
    
    # Return success acknowledgment
    return {"message": "Password changed successfully"}

# Route handler allowing a user to fetch their own profile data using their token
@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user information."""
    # Simply return the user object injected by the get_current_user dependency
    return current_user

# Route handler allowing an existing user to apply for verified doctor status
@router.post("/doctor-register", response_model=Dict[str, Any], status_code=201)
def register_as_doctor(
    doctor_info: DoctorCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Register user as a doctor (requires verification by admin)."""
    # Prevent system administrators from creating doctor profiles on their admin accounts
    if current_user.role == UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Admins cannot register as doctors"
        )
    
    # Check if this user has already submitted a doctor application
    existing_doctor = db.query(Doctor).filter(Doctor.user_id == current_user.id).first()
    if existing_doctor:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Already registered as doctor"
        )
    
    # Check if the provided medical license number is already in use by another account
    license_exists = db.query(Doctor).filter(Doctor.license_number == doctor_info.license_number).first()
    if license_exists:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="License number already registered"
        )
    
    # Create the extended Doctor profile linking it to the current user
    db_doctor = Doctor(
        user_id=current_user.id,
        specialization=doctor_info.specialization,
        license_number=doctor_info.license_number,
        experience_years=doctor_info.experience_years,
        availability=doctor_info.availability,
        is_verified=False # Must be manually flipped to True by an Admin later
    )
    db.add(db_doctor)
    
    # Immediately upgrade their role enum to DOCTOR, giving them access to doctor portals (though unverified)
    current_user.role = UserRoleEnum.DOCTOR
    
    # Commit changes
    db.commit()
    
    # Acknowledge submission
    return {
        "message": "Doctor registration submitted successfully. Waiting for admin verification.",
        "doctor_id": db_doctor.id
    }

# Admin route handler to manually unlock an account that was locked due to brute-force attempts
@router.get("/unlock/{user_id}")
def unlock_user_account(
    user_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Admin endpoint to unlock a user account."""
    # Strict authorization check to ensure only Admins can execute this
    if current_user.role != UserRoleEnum.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can unlock accounts"
        )
    
    # Find the target user by ID
    user_to_unlock = db.query(User).filter(User.id == user_id).first()
    if not user_to_unlock:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Flip the lock flag back to False to restore access
    user_to_unlock.is_locked = False
    # Reset the failure counter so they aren't instantly locked again on their next typo
    user_to_unlock.failed_login_attempts = 0
    # Commit changes
    db.commit()
    
    # Acknowledge success
    return {"message": f"User {user_to_unlock.email} has been unlocked"}
