#& "venv\Scripts\python.exe" 
# unlock_users.py


import sys
import os

# Ensure we can import from backend modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.database.db import SessionLocal
from backend.models.models import User

def unlock_all_users():
    db = SessionLocal()
    try:
        users = db.query(User).filter(User.is_locked == True).all()
        for u in users:
            u.is_locked = False
            u.failed_login_attempts = 0
        db.commit()
        print(f"Successfully unlocked {len(users)} users.")
    except Exception as e:
        print(f"Error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    unlock_all_users()
