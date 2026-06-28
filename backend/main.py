# Import FastAPI, the core framework used to build our high-performance REST APIs
from fastapi import FastAPI
# Import CORSMiddleware to allow our React frontend to communicate with this backend securely
from fastapi.middleware.cors import CORSMiddleware
# Import database configuration, including the engine to connect, Base for ORM mapping, and SessionLocal for querying
from backend.database.db import engine, Base, SessionLocal
# Import the ORM models so SQLAlchemy knows about them and can create corresponding tables
from backend.models import models
# Import all API router modules which encapsulate different endpoint functionalities
from backend.routes import (
    auth, chatbot, map, predict, habits, ingredients,
    treatment_advisory, community, environment, 
    dashboard, admin, product_analyzer, doctors, appointments, prescriptions, chat
)
# Import the database seeder function to automatically populate initial data (like diseases, doctors) on startup
from backend.database.seeder import seed_database

# Tell SQLAlchemy to create all database tables based on our imported ORM models if they don't already exist
Base.metadata.create_all(bind=engine)

# Initialize the main FastAPI application instance and give it a title for the auto-generated Swagger documentation
app = FastAPI(title="Skin Disease Detection API")

# Define a startup event listener that will execute functions before the server begins accepting requests
@app.on_event("startup")
def on_startup():
    # Open a new database session explicitly for the startup seeding process
    db = SessionLocal()
    try:
        # Run the seeder function to populate essential missing data into the database
        seed_database(db)
    finally:
        # Guarantee that the database session is closed to prevent connection leaks
        db.close()

# Add the CORS (Cross-Origin Resource Sharing) middleware to the FastAPI app stack
app.add_middleware(
    CORSMiddleware,
    # Define explicitly which frontend domains are allowed to make requests to this backend
    allow_origins=[
        "http://localhost:5173", # Standard local Vite dev server port
        "http://localhost:5174", # Alternate Vite dev server port
        "http://127.0.0.1:5173", # IPv4 local Vite port
        "http://127.0.0.1:5174", # Alternate IPv4 Vite port
        "*"                      # Wildcard allowing all origins (Useful for testing but should be restricted in production)
    ],
    # Allow cookies and authentication credentials to be sent across origins
    allow_credentials=True,
    # Allow all HTTP methods (GET, POST, PUT, DELETE, etc.)
    allow_methods=["*"],
    # Allow all HTTP headers to pass through CORS
    allow_headers=["*"],
    # Cache the preflight response for 24 hours to reduce latency for repeated CORS checks
    max_age=86400,
)

# Register the authentication routes (login, register, forgot-password) with the main application
app.include_router(auth.router)
# Register the AI chatbot interaction routes
app.include_router(chatbot.router)
# Register the hospital and clinic mapping routes
app.include_router(map.router)
# Register the image-based ML prediction routes
app.include_router(predict.router)
# Register the user habit tracking and logging routes
app.include_router(habits.router)
# Register the ingredient analysis routes
app.include_router(ingredients.router)
# Register the disease lookup and treatment recommendation routes
app.include_router(treatment_advisory.router)
# Register the community forum (posts, comments, likes) routes
app.include_router(community.router)
# Register the environmental alerts (UV index, AQI) routes
app.include_router(environment.router)
# Register the centralized user dashboard metrics routes
app.include_router(dashboard.router)
# Register the administrative system control routes
app.include_router(admin.router)
# Register the cosmetic product safety analysis routes
app.include_router(product_analyzer.router)
# Register the verified doctor profile and slot management routes
app.include_router(doctors.router)
# Register the patient-doctor appointment booking routes
app.include_router(appointments.router)
# Register the digital medical prescription management routes
app.include_router(prescriptions.router)
# Register the real-time WebSocket chat routes for doctor-patient consultation
app.include_router(chat.router)

# Define the root ("/") endpoint using a GET request
@app.get("/")
def read_root():
    # Return a simple welcome JSON object to confirm the API is online and responding
    return {"message": "Welcome to Skin Disease Detection API"}
