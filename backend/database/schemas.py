# Import BaseModel from pydantic as the base class for all data validation schemas, EmailStr for email validation, and Field to add constraints
from pydantic import BaseModel, EmailStr, Field
# Import Optional for nullable fields and List for arrays from the typing module
from typing import Optional, List
# Import datetime to properly type and validate timestamp fields
from datetime import datetime

# Schema defining the required payload when a new user registers
class UserCreate(BaseModel):
    # Name must be a string between 2 and 100 characters to prevent database overflow and ensure valid names
    name: str = Field(..., min_length=2, max_length=100, description="Full name of the user")
    # Email must strictly conform to the standard email format (user@domain.com)
    email: EmailStr = Field(..., description="Valid email address")
    # Password must be at least 8 characters long to enforce basic security standards
    password: str = Field(..., min_length=8, description="Password with at least 8 characters")

# Schema defining the required payload when an existing user attempts to log in
class UserLogin(BaseModel):
    # Validates that the login email is correctly formatted before querying the database
    email: EmailStr = Field(..., description="Valid email address")
    # Captures the password as a string to be compared against the stored hash
    password: str = Field(..., description="User password")

# Schema for initiating a password reset request
class ForgotPasswordRequest(BaseModel):
    email: EmailStr

# Schema for finalizing a password reset with a token
class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)

# Schema representing a generic response
class GenericResponse(BaseModel):
    message: str

# Schema representing the full profile data returned when a user logs in or requests their profile information
class UserResponse(BaseModel):
    # Primary key integer identifier for the user
    id: int
    # Full name of the user
    name: str
    # Verified email address of the user
    email: EmailStr
    # String representation of the user's role (e.g., 'user', 'doctor', 'admin')
    role: str
    # Boolean flag indicating if the user has been verified as a legitimate doctor by admins
    is_verified_doctor: bool
    # Timestamp recording when the account was created
    created_at: datetime

    # Subclass configuring Pydantic's behavior for this model
    class Config:
        # Instructs Pydantic to read data even if it is not a dict (i.e., read from SQLAlchemy ORM objects)
        from_attributes = True

# Schema defining the standard JWT authentication token payload returned on successful login
class Token(BaseModel):
    # The actual encrypted JWT string used for authorization
    access_token: str
    # Specifies the type of token issued (typically 'bearer')
    token_type: str

# Schema defining the payload for a user sending a message to the AI Chatbot
class ChatMessage(BaseModel):
    # The actual string message, restricted to at least 1 character to prevent empty messages
    message: str = Field(..., min_length=1, description="Message content to send")

# Schema defining the response structure returned by the AI Chatbot
class ChatResponse(BaseModel):
    # The AI-generated text response
    response: str
    # A hardcoded legal/medical disclaimer appended to all bot responses to mitigate liability
    warning: str = "This system provides informational support only and not a medical diagnosis. Please consult a certified dermatologist."

# Base schema containing shared attributes for Hospital and Clinic locations
class HospitalBase(BaseModel):
    # Name of the facility, bounded to reasonable string lengths
    name: str = Field(..., min_length=2, max_length=200)
    # Categorical string defining whether it's a 'hospital', 'clinic', etc.
    type: str = Field(..., min_length=2, max_length=100)
    # Validated geographical latitude (-90 to 90 degrees) for map placement
    lat: float = Field(..., ge=-90.0, le=90.0)
    # Validated geographical longitude (-180 to 180 degrees) for map placement
    lng: float = Field(..., ge=-180.0, le=180.0)
    # Minimum length constraint on the physical address string
    address: str = Field(..., min_length=5)
    # String detailing the primary specialist available
    specialist: str = Field(...)
    # String denoting the typical consultation cost (e.g., '$150')
    consultation_fee: str = Field(...)

# Schema for hospital data returned to the client, inheriting base attributes
class HospitalResponse(HospitalBase):
    # Unique identifier from the database
    id: int
    # Configuration allowing translation directly from SQLAlchemy model instances
    class Config:
        from_attributes = True

# Base schema containing shared attributes for Pharmacies
class PharmacyBase(BaseModel):
    # Name of the pharmacy, bounded to prevent layout breaks
    name: str = Field(..., min_length=2, max_length=200)
    # Geographical latitude boundary constraint
    lat: float = Field(..., ge=-90.0, le=90.0)
    # Geographical longitude boundary constraint
    lng: float = Field(..., ge=-180.0, le=180.0)

# Schema defining a single medicine item available in a pharmacy's inventory
class InventoryItem(BaseModel):
    # Name of the medicine
    name: str = Field(..., min_length=2, max_length=150)
    # Cost of the medicine, strictly validated to ensure it cannot be negative
    price: float = Field(..., ge=0.0)

# Schema for pharmacy data returned to the client, including its linked inventory
class PharmacyResponse(PharmacyBase):
    # Unique identifier of the pharmacy
    id: int
    # Array of inventory items associated with this pharmacy, defaulting to an empty list
    inventory: List[InventoryItem] = []
    # Configuration to serialize from ORM models
    class Config:
        from_attributes = True

# Schema representing the payload sent when booking a new medical appointment
class AppointmentCreate(BaseModel):
    # Optional integer ID linking to the hospital where the appointment takes place
    hospital_id: Optional[int] = None
    # Optional integer ID linking to the specific doctor requested
    doctor_id: Optional[int] = None
    # Explicit datetime for when the appointment is scheduled
    date_time: datetime = Field(..., description="Scheduled date and time for the appointment")

# Standard schema representing an appointment returned to the user
class AppointmentResponse(AppointmentCreate):
    # Unique identifier for the appointment
    id: int
    # Integer ID of the patient who booked the appointment
    user_id: int
    # Current status of the appointment (e.g., 'Pending', 'Confirmed')
    status: str
    # Record of when the appointment request was originally created
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Specialized schema tailored to display appointments efficiently from a patient's perspective
class PatientAppointmentListResponse(BaseModel):
    # The unique appointment ID
    id: int
    # The linked doctor's ID, which can be null if not assigned yet
    doctor_id: Optional[int]
    # Denormalized string of the doctor's name for easier rendering in the frontend UI
    doctor_name: str
    # The scheduled time of the appointment
    date_time: datetime
    # The current status
    status: str
    # Creation timestamp
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Specialized schema tailored to display appointments efficiently from a doctor's perspective
class DoctorAppointmentListResponse(BaseModel):
    # The unique appointment ID
    id: int
    # The integer ID of the patient assigned to this slot
    patient_id: int
    # Denormalized string of the patient's name to avoid separate frontend API calls
    patient_name: str
    # The scheduled time
    date_time: datetime
    # The current state of the appointment
    status: str
    # Timestamp of when it was booked
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the payload used when users log their daily skin habits
class HabitLogCreate(BaseModel):
    # Regex pattern to strictly enforce standard ISO 8601 date formatting (YYYY-MM-DD)
    date_logged: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$", description="Date in YYYY-MM-DD format")
    # Integer acting as boolean (0 or 1) indicating if sunscreen was applied
    sunscreen: int = Field(0, ge=0, le=1, description="1 if used, 0 if not")
    # Integer indicating glasses/liters of water consumed, cannot be negative
    hydration: int = Field(0, ge=0, description="Amount of water in glasses or liters")
    # Integer acting as boolean (0 or 1) tracking treatment adherence
    treatment: int = Field(0, ge=0, le=1, description="1 if treatment taken, 0 if not")

# Schema representing a logged habit returned to the client
class HabitLogResponse(HabitLogCreate):
    # Primary key ID of the habit log entry
    id: int
    # ID of the user who owns this habit log
    user_id: int
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Base schema containing attributes for diseases stored in the medical advisory database
class DiseaseBase(BaseModel):
    # Standard string constraints for the disease name
    name: str = Field(..., min_length=2, max_length=150)
    # Long-form text describing the disease, requiring at least 10 characters
    description: str = Field(..., min_length=10)
    # Known symptoms associated with the disease
    symptoms: str = Field(..., min_length=5)
    # Known root causes
    causes: str = Field(..., min_length=5)
    # Demographics or behaviors that increase likelihood
    risk_factors: str = Field(..., min_length=5)
    # Recommended preventative measures
    prevention: str = Field(..., min_length=5)
    # Standard medical treatment approaches
    treatment: str = Field(..., min_length=5)

# Schema utilized when creating a new disease entry (inherits base attributes exactly)
class DiseaseCreate(DiseaseBase):
    # No extra fields needed on creation beyond base fields
    pass

# Schema representing a disease returned from the database
class DiseaseResponse(DiseaseBase):
    # Unique database ID
    id: int
    # When the disease record was originally added
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the required payload when a user creates a new forum thread
class CommunityPostCreate(BaseModel):
    # Thread title with strict min/max boundaries
    title: str = Field(..., min_length=1, max_length=200)
    # Body content of the thread, requiring at least 10 characters for substance
    content: str = Field(..., min_length=1)
    # Category tag used to filter/sort posts (e.g., 'Treatment Experiences')
    category: str = Field(..., min_length=1, max_length=100)

# Schema representing a community post returned to the UI
class CommunityPostResponse(CommunityPostCreate):
    # Unique post identifier
    id: int
    # ID of the user who authored the post
    user_id: int
    # Name of the author
    author_name: str
    # Total aggregated integer count of likes/upvotes
    likes: int
    # Boolean flag indicating if the specific requesting user has liked this post (useful for UI state)
    liked_by_user: bool = False
    # Timestamp of creation
    created_at: datetime
    # Timestamp of the last edit
    updated_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the required payload when a user comments on an existing post
class CommunityCommentCreate(BaseModel):
    # Body of the comment, minimum 2 characters to prevent empty spam
    content: str = Field(..., min_length=2)

# Schema representing a comment returned to the UI
class CommunityCommentResponse(CommunityCommentCreate):
    # Unique identifier of the comment
    id: int
    # ID of the parent post this comment belongs to
    post_id: int
    # ID of the user who authored it
    user_id: int
    # Flag highlighting if the author is a verified doctor (adds authority visually in UI)
    is_verified_doctor_response: bool
    # Aggregated likes count
    likes: int
    # Creation timestamp
    created_at: datetime
    # Last edit timestamp
    updated_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the payload used to ask the AI to analyze a skincare product's safety
class ProductAnalysisCreate(BaseModel):
    # Name of the product being checked
    product_name: str = Field(..., min_length=2, max_length=200)
    # The ingredients list, provided as a raw string (potentially stringified JSON)
    ingredients: str = Field(..., min_length=5)

# Detailed schema returning the full AI safety analysis of a product
class ProductAnalysisResponse(ProductAnalysisCreate):
    # Unique record ID
    id: int
    # User who requested the analysis
    user_id: int
    # Computed AI float score (e.g., 0-100) indicating general safety
    safety_score: float
    # Categorical string (e.g., 'High Risk', 'Safe')
    risk_level: str
    # String detailing possible side effects of the ingredients
    side_effects: str
    # String mapping to skin types (oily, dry, etc.) for which the product is safe
    skin_type_suitability: str
    # Timestamp of the analysis request
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Stripped down schema specifically optimized for displaying a list of 'Safe' products
class SafeProductResponse(BaseModel):
    # Unique ID
    id: int
    # Product name
    product_name: str
    # Safety score float value
    safety_score: float
    # Creation timestamp
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Stripped down schema specifically optimized for displaying a list of 'Risky' products
class RiskyProductResponse(BaseModel):
    # Unique ID
    id: int
    # Product name
    product_name: str
    # Safety score float value
    safety_score: float
    # Explicit string declaring why it's categorized as risky
    risk_level: str
    # Creation timestamp
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema returning localized environmental metrics (UV, Pollen, AQI) to the user
class EnvironmentalAlertResponse(BaseModel):
    # Record ID
    id: int
    # Linked user ID for personalized tracking
    user_id: int
    # Descriptive string of the geographic location monitored
    location: str
    # Measured ambient temperature float
    temperature: float
    # Measured relative humidity float
    humidity: float
    # Current UV Index value affecting skin health
    uv_index: float
    # Current Air Quality Index value affecting skin health
    air_quality_index: float
    # Categorical classification of pollen density (e.g., 'High', 'Low')
    pollen_level: str
    # Computed aggregate float score determining overall environmental danger to skin
    risk_score: float
    # Formatted sentence giving explicit advice based on the metrics
    alert_message: str
    # When the alert was logged
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the payload when a registered user applies to be a verified Doctor
class DoctorCreate(BaseModel):
    # Core medical domain the doctor practices within
    specialization: str = Field(..., min_length=2, max_length=150)
    # Valid string containing the doctor's official board/state license number for verification
    license_number: str = Field(..., min_length=5, max_length=100)
    # Integer ensuring years of experience is physically possible (0-80)
    experience_years: int = Field(..., ge=0, le=80)
    # Unstructured string describing when they accept patients
    availability: str = Field(..., min_length=2)

# Schema returning doctor verification/registration data
class DoctorResponse(DoctorCreate):
    # Doctor table primary key
    id: int
    # The associated base user account ID
    user_id: int
    # Boolean flag controlled by admins to approve the profile
    is_verified: bool
    # Nullable timestamp recording the exact moment an admin approved the profile
    verification_date: Optional[datetime]
    # Timestamp of the initial application
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Public-facing schema used to display doctor profiles without exposing sensitive system data
class DoctorProfileResponse(BaseModel):
    # Unique doctor ID
    id: int
    # Linked base user ID
    user_id: int
    # The doctor's full legal name pulled from their base user account
    name: str
    # The doctor's professional contact email pulled from their base user account
    email: EmailStr
    # Professional specialization
    specialization: str
    # Integer denoting years in practice
    experience_years: int
    # Formatted availability string
    availability: str
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the payload a doctor uses to open up a block of time for appointments
class TimeSlotCreate(BaseModel):
    # Name of the day (e.g., 'Monday'), validated by length
    day_of_week: str = Field(..., min_length=3, max_length=10)
    # Strictly enforced regex pattern ensuring time is formatted as HH:MM
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    # Strictly enforced regex pattern ensuring time is formatted as HH:MM
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    # Boolean defaulting to True indicating patients can book this slot
    is_available: bool = True

# Schema representing an available time block returned to patients browsing doctors
class TimeSlotResponse(TimeSlotCreate):
    # Unique ID of the time slot record
    id: int
    # ID of the doctor who owns the slot
    doctor_id: int
    # Enable ORM serialization
    class Config:
        from_attributes = True

# Schema defining the payload when a doctor writes a prescription for an appointment
class PrescriptionCreate(BaseModel):
    # Link to the specific completed appointment (ID must be greater than 0)
    appointment_id: int = Field(..., gt=0)
    # String mapping to a JSON object detailing the medicines and dosages
    medicines: str = Field(..., min_length=2)
    # Free-form textual instructions or doctor's notes for the patient
    notes: str = Field(..., min_length=1)

# Schema representing the finalized prescription returned to the system or patient
class PrescriptionResponse(PrescriptionCreate):
    # Unique prescription document ID
    id: int
    # ID of the prescribing doctor
    doctor_id: int
    # ID of the receiving patient
    patient_id: int
    # Timestamp of when the prescription was issued
    created_at: datetime
    # Enable ORM serialization
    class Config:
        from_attributes = True
