from sqlalchemy import text
from backend.database.db import engine, Base
from backend.models import models

def upgrade_db():
    print("Creating new tables...")
    # This will create any missing tables (like time_slots, prescriptions)
    Base.metadata.create_all(bind=engine)
    
    print("Altering appointments table...")
    # Try to add doctor_id to appointments
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE appointments ADD COLUMN doctor_id INTEGER;"))
            conn.execute(text("ALTER TABLE appointments ADD CONSTRAINT fk_appointments_doctor_id FOREIGN KEY (doctor_id) REFERENCES doctors(id);"))
            conn.commit()
            print("Successfully added doctor_id to appointments.")
        except Exception as e:
            print("Note: doctor_id column might already exist, or another error occurred.")
            print(str(e))
            conn.rollback()
            
if __name__ == "__main__":
    upgrade_db()
