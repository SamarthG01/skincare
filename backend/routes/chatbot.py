# Import core FastAPI components for routing and dependency injection
from fastapi import APIRouter, Depends, HTTPException
# Import Session for SQLAlchemy interactions
from sqlalchemy.orm import Session
# Import the database dependency
from backend.database.db import get_db
# Import Pydantic schemas for data validation
from backend.database.schemas import ChatMessage, ChatResponse
# Import ORM models for user verification and context gathering
from backend.models.models import User, Prediction
# Import the MongoDB collection specifically dedicated to logging AI chatbot interactions
from backend.database.mongo_db import chat_messages_collection
# Import datetime for timestamping chat logs
import datetime
# Import OpenAI client to connect to NVIDIA's language models
from openai import OpenAI
# Import os to retrieve environment variables like secret keys
import os
# Import security protocol for token extraction
from fastapi.security import OAuth2PasswordBearer
# Import jwt for decoding authentication tokens manually
from jose import jwt, JWTError

# Initialize a new APIRouter specific to the AI chatbot endpoints
router = APIRouter(prefix="/chatbot", tags=["chatbot"])

# Define the OAuth2 scheme, pointing Swagger UI to the login endpoint for token generation
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

# Define a local dependency to verify the JWT token since the chatbot operates independently from some core auth flows
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    # Standardize the HTTP 401 error to be thrown if verification fails anywhere in the chain
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        # Decode the JWT token using the server's secret key and the HS256 algorithm
        payload = jwt.decode(token, os.getenv("SECRET_KEY", "supersecretkey_change_in_production"), algorithms=[os.getenv("ALGORITHM", "HS256")])
        # Extract the 'subject' (email) from the token payload
        email: str = payload.get("sub")
        # If the email is missing, the token is invalid or malformed
        if email is None:
            raise credentials_exception
    except JWTError:
        # If the token is expired or tampered with, the decode function throws a JWTError
        raise credentials_exception
    
    # Query the database to ensure the user still actually exists (they might have been deleted since the token was issued)
    user = db.query(User).filter(User.email == email).first()
    # Throw 401 if the user is gone
    if user is None:
        raise credentials_exception
    # Return the validated ORM object
    return user

# Define a POST endpoint that accepts a user message and returns an AI generated response
@router.post("/", response_model=ChatResponse)
def chat_with_bot(
    # Validate the incoming JSON payload against the ChatMessage schema
    message: ChatMessage, 
    # Inject database session
    db: Session = Depends(get_db), 
    # Inject auth verification
    current_user: User = Depends(get_current_user)
):
    # Fetch the NVIDIA API key from the environment
    api_key = os.getenv("NVIDIA_API_KEY")
    # Abort with a 500 error if the key is missing or is the default template value
    if not api_key or api_key == "your_nvidia_api_key_here":
        raise HTTPException(status_code=500, detail="NVIDIA API Key is not configured in .env")
    
    # Initialize the OpenAI-compatible client pointed to NVIDIA's inference servers
    client = OpenAI(
        base_url="https://integrate.api.nvidia.com/v1",
        api_key=api_key
    )
    
    # Define the baseline system prompt constraining the LLM's behavior and persona
    system_prompt = "You are a medical assistant chatbot specializing in skin diseases. The user asks a question or describes symptoms. Provide information about symptoms, causes, and general home care tips. Do not provide a formal medical diagnosis, and remind the user to consult a dermatologist."
    
    # Context Awareness Block: Automatically fetch the user's 3 most recent AI skin scans
    recent_predictions = db.query(Prediction).filter(Prediction.user_id == current_user.id).order_by(Prediction.timestamp.desc()).limit(3).all()
    # If they have scanned something recently...
    if recent_predictions:
        # Append a dynamic prefix to the prompt alerting the LLM to the user's history
        prediction_context = "The user has recently been diagnosed by our AI system with the following potential skin conditions (latest first):\n"
        # Loop through the recent predictions
        for pred in recent_predictions:
            # Format the disease string and calculate the percentage confidence score
            prediction_context += f"- {pred.disease} (Confidence: {pred.confidence * 100:.1f}%)\n"
        
        # Inject the dynamic context block into the system prompt so the LLM can provide tailored advice
        system_prompt += f"\n\nContext:\n{prediction_context}\nPlease use this context to provide more relevant information, but still advise them to see a doctor for confirmation."
    
    try:
        # Execute the blocking network call to the Llama 3.1 70B Instruct model via NVIDIA
        completion = client.chat.completions.create(
            model="meta/llama-3.1-70b-instruct",
            messages=[
                # Pass the constrained system prompt
                {"role": "system", "content": system_prompt},
                # Pass the user's actual typed message
                {"role": "user", "content": message.message}
            ],
            # Low temperature to reduce hallucination of fake medical advice
            temperature=0.2,
            # Hard limit token count to prevent runaway costs and long response delays
            max_tokens=500
        )
        # Extract the LLM's generated string response
        bot_response = completion.choices[0].message.content
    except Exception as e:
        # Catch network timeouts or quota errors and pass them safely to the client
        raise HTTPException(status_code=500, detail=str(e))
        
    # If the MongoDB connection is alive, log this entire interaction
    if chat_messages_collection is not None:
        # Construct the NoSQL document
        chat_doc = {
            "user_id": current_user.id,
            "message": message.message,
            "response": bot_response,
            # Stamp with UTC time for universal consistency
            "timestamp": datetime.datetime.now(datetime.timezone.utc)
        }
        # Insert the document into the collection
        chat_messages_collection.insert_one(chat_doc)
    
    # Return the AI's string response wrapped in the Pydantic response schema
    return ChatResponse(response=bot_response)
