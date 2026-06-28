from backend.database.db import SessionLocal
from backend.models.models import User, Doctor, UserRoleEnum

def seed():
    db = SessionLocal()
    try:
        # Check if a dummy doctor user already exists
        doc_user = db.query(User).filter_by(email='dr.demo@example.com').first()
        if not doc_user:
            doc_user = User(
                name='Demo Doctor',
                email='dr.demo@example.com',
                password_hash='fakehash',
                role=UserRoleEnum.DOCTOR,
                is_verified_doctor=True
            )
            db.add(doc_user)
            db.commit()
            db.refresh(doc_user)
            
        # Check if doctor profile exists
        doc_profile = db.query(Doctor).filter_by(user_id=doc_user.id).first()
        if not doc_profile:
            doc_profile = Doctor(
                user_id=doc_user.id,
                specialization='Dermatologist',
                license_number='MD-DEMO-123',
                experience_years=10,
                availability='Mon-Fri, 9AM-5PM',
                is_verified=True
            )
            db.add(doc_profile)
            db.commit()
        print('Demo verified doctor created successfully!')
    except Exception as e:
        print('Error:', e)
    finally:
        db.close()

if __name__ == '__main__':
    seed()
