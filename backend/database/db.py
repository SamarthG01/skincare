# Import the os module to interact with the underlying operating system and environment variables
import os
# Import create_engine from sqlalchemy to establish a connection pool and dialect with the database
from sqlalchemy import create_engine
# Import sessionmaker and declarative_base from sqlalchemy.orm to manage database transactions and map Python classes to DB tables
from sqlalchemy.orm import sessionmaker, declarative_base
# Import load_dotenv to load environment variables from a .env file into the system's os.environ dictionary
from dotenv import load_dotenv

# Construct the absolute path to the .env file located one directory up (in the 'backend' root folder)
env_path = os.path.join(os.path.dirname(__file__), '..', '.env')
# Execute the load_dotenv function to read the variables from the .env file, overriding any existing variables if they clash
load_dotenv(env_path, override=True)

# Retrieve the DATABASE_URL string from the environment variables which contains the connection credentials
DATABASE_URL = os.getenv("DATABASE_URL")
# Check if the database URL specifies the legacy 'postgresql://' scheme, which is deprecated in newer SQLAlchemy versions
if DATABASE_URL and DATABASE_URL.startswith("postgresql://"):
    # Replace 'postgresql://' with the modern 'postgresql+psycopg://' driver prefix for psycopg3 compatibility
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

# Initialize the SQLAlchemy engine, passing the connection string; this acts as the core interface to the database
engine = create_engine(DATABASE_URL)
# Create a configured "SessionLocal" class; autocommit=False and autoflush=False ensure we explicitly manage our transactions
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Instantiate the declarative Base class; all ORM models will inherit from this so SQLAlchemy knows they represent tables
Base = declarative_base()

# Define a dependency generator function to yield database sessions for our API routes
def get_db():
    # Instantiate a new database session from the SessionLocal factory
    db = SessionLocal()
    try:
        # Yield the active session to the FastAPI route handler so it can execute queries
        yield db
    finally:
        # Guarantee that the session is closed when the request concludes, preventing database connection exhaustion
        db.close()
