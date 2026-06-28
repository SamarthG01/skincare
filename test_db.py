import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.database.db import SessionLocal
from backend.models.models import Hospital, Pharmacy

db = SessionLocal()
hospitals = db.query(Hospital).all()
pharmacies = db.query(Pharmacy).all()

print("Hospitals count:", len(hospitals))
print("Pharmacies count:", len(pharmacies))

if len(hospitals) > 0:
    print("First hospital:", hospitals[0].__dict__)


conn.close()
