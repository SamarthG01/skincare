# Import Session from SQLAlchemy ORM to interact with the database using an open transaction context
from sqlalchemy.orm import Session
# Import text from SQLAlchemy to execute raw SQL queries when ORM abstractions are insufficient or for migrations
from sqlalchemy import text
# Import all required models to ensure tables can be populated with mock seed data
from backend.models.models import Hospital, Pharmacy, Medicine, Inventory, User, Doctor, UserRoleEnum

# Define a list of mock hospital dictionaries to pre-populate the database for testing and demonstration purposes
MOCK_HOSPITALS = [
    {
        "name": "City Skin Clinic",
        "type": "hospital",
        "lat": 40.7128,
        "lng": -74.0060,
        "address": "123 Main St, New York, NY",
        "specialist": "Dr. Sarah Johnson",
        "consultation_fee": "$150"
    },
    {
        "name": "Advanced Dermatology Center",
        "type": "clinic",
        "lat": 40.7180,
        "lng": -74.0100,
        "address": "456 Broadway, New York, NY",
        "specialist": "Dr. Michael Chen",
        "consultation_fee": "$200"
    }
]

# Define a list of mock pharmacy dictionaries containing names and geographical coordinates for map integration testing
MOCK_PHARMACIES = [
    {"name": "Walgreens Pharmacy", "lat": 40.7140, "lng": -74.0080},
    {"name": "CVS Pharmacy", "lat": 40.7110, "lng": -74.0040},
    {"name": "Local Care Rx", "lat": 40.7155, "lng": -74.0020}
]

# Define an array of standard dermatological medicines to seed into the master medicines table
MOCK_MEDICINES = [
    "Hydrocortisone Cream 1%",
    "Salicylic Acid 2%",
    "Benzoyl Peroxide 5%",
    "CeraVe Moisturizing Cream"
]

# Define the main seeder function that accepts a database session and handles data insertion and schema hot-fixes
def seed_database(db: Session):
    # Print a status message to the console indicating the start of the migration and seeding process
    print("Running migrations & checking new tables...")
    try:
        # Execute a raw SQL statement to ensure the doctor_id column exists in the appointments table (acts as a manual migration)
        db.execute(text("ALTER TABLE appointments ADD COLUMN doctor_id INTEGER;"))
        # Commit the transaction so the schema change persists
        db.commit()
        # Log success if the column was successfully added
        print("Successfully added doctor_id column to appointments.")
    except Exception as e:
        # If an error occurs (e.g., column already exists), rollback the transaction to prevent database locking
        db.rollback()
        # Log the exception message only if it's not the expected DuplicateColumn error
        error_msg = str(e)
        if "DuplicateColumn" not in error_msg and "already exists" not in error_msg:
            print("Migration note: ", e)

    # Fix appointments that might be broken by validating the schema structure
    try:
        # Run a simple SELECT query to verify that the appointments table and doctor_id column are readable and accessible
        db.execute(text("SELECT id, doctor_id FROM appointments LIMIT 1;"))
    except Exception as e:
        # If the query fails, rollback to clear the error state and prevent cascading transaction failures
        db.rollback()
        # Log a critical warning that the schema modification likely failed and the application may be unstable
        print("CRITICAL: appointments table still broken!", e)

    # Begin the process of seeding a demonstration verified doctor account
    try:
        # Query the database to check if the demo doctor user already exists by email
        doc_user = db.query(User).filter_by(email='dr.demo@example.com').first()
        # If the demo user does not exist, proceed to create it
        if not doc_user:
            # Log the creation action to the console
            print("Seeding Demo Doctor...")
            # Instantiate a new User ORM object with doctor-specific roles and verification flags
            doc_user = User(
                name='Demo Doctor',
                email='dr.demo@example.com',
                password_hash='fakehash', # Note: Using a raw string for demo purposes, normally this would be a bcrypt hash
                role=UserRoleEnum.DOCTOR,
                is_verified_doctor=True
            )
            # Add the new user instance to the session queue
            db.add(doc_user)
            # Commit the session to insert the user into the database
            db.commit()
            # Refresh the user object from the DB to fetch auto-generated fields like ID
            db.refresh(doc_user)
            
        # Query the database to check if the specific Doctor profile exists for this user ID
        doc_profile = db.query(Doctor).filter_by(user_id=doc_user.id).first()
        # If the doctor profile does not exist, proceed to create it
        if not doc_profile:
            # Instantiate a new Doctor ORM object linking it to the newly created User via user_id
            doc_profile = Doctor(
                user_id=doc_user.id,
                specialization='Dermatologist',
                license_number='MD-DEMO-123',
                experience_years=10,
                availability='Mon-Fri, 9AM-5PM',
                is_verified=True
            )
            # Add the new doctor profile instance to the session queue
            db.add(doc_profile)
            # Commit the session to insert the profile into the database
            db.commit()
            # Log that the demo doctor was fully provisioned
            print("Demo verified doctor created successfully.")
    except Exception as e:
        # If any part of the doctor seeding fails, rollback the entire transaction to prevent partial inserts
        db.rollback()
        # Log the specific error that caused the seeding to fail
        print("Error seeding demo doctor:", e)

    # Check if the Hospital table is completely empty before attempting to seed it
    if db.query(Hospital).first() is None:
        # Log the action of seeding hospitals
        print("Seeding Hospitals...")
        # Iterate over the predefined list of mock hospital dictionaries
        for h_data in MOCK_HOSPITALS:
            # Unpack the dictionary directly into the Hospital ORM model constructor and add to the session
            db.add(Hospital(**h_data))
        # Commit the transaction to save all hospitals to the database at once
        db.commit()

    # Check if the Pharmacy table is completely empty before attempting to seed it and its dependencies
    if db.query(Pharmacy).first() is None:
        # Log the action of seeding pharmacies and medicines
        print("Seeding Pharmacies and Medicines...")
        
        # Initialize an empty list to keep track of the created Medicine ORM objects for linking later
        med_objs = []
        # Iterate over the predefined list of medicine names
        for m_name in MOCK_MEDICINES:
            # Instantiate a new Medicine ORM object
            med = Medicine(name=m_name)
            # Add the medicine to the session queue
            db.add(med)
            # Append the medicine object to our tracking list
            med_objs.append(med)
        # Commit the transaction to save all medicines to the database and generate their IDs
        db.commit()
        
        # Import the random module specifically to generate simulated pricing for pharmacy inventories
        import random
        # Iterate over the predefined list of mock pharmacy dictionaries
        for p_data in MOCK_PHARMACIES:
            # Unpack the dictionary directly into the Pharmacy ORM model constructor
            pharm = Pharmacy(**p_data)
            # Add the pharmacy to the session queue
            db.add(pharm)
            # Commit the transaction to save the pharmacy and retrieve its auto-generated ID
            db.commit()
            
            # Iterate over the tracked list of generated medicine objects
            for med in med_objs:
                # Generate a random float price between 5.0 and 35.0, rounded to 2 decimal places
                price = round(random.uniform(5.0, 35.0), 2)
                # Instantiate a new Inventory ORM object linking the specific pharmacy to the specific medicine with the random price
                inv = Inventory(pharmacy_id=pharm.id, medicine_id=med.id, price=price)
                # Add the inventory mapping to the session queue
                db.add(inv)
        # Commit the transaction to save all inventory mappings to the database
        db.commit()
        # Log the successful completion of the entire database seeding process
        print("Database seeding complete!")
