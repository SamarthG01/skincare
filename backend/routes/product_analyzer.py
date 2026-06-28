# Import FastAPI routing protocols and exception handlers
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy for executing transactions
from sqlalchemy.orm import Session
# Import the dependency function yielding database connections
from backend.database.db import get_db
# Import the ORM models necessary for authenticating the user and storing their analysis logs
from backend.models.models import User, ProductAnalysis
# Import the authentication dependency to protect these routes
from backend.routes.auth import get_current_user
# Import strict Pydantic schemas for data validation (inbound and outbound)
from backend.database.schemas import ProductAnalysisCreate, ProductAnalysisResponse, SafeProductResponse, RiskyProductResponse
# Import BaseModel to define custom inline schemas
from pydantic import BaseModel
# Import the OpenAI client to interface with NVIDIA's NIM endpoints
from openai import OpenAI
# Import os to fetch environmental variables (API keys)
import os
# Import json to parse the AI's string output into structured dictionaries
import json
# Import List for type-hinting arrays in endpoints
from typing import List

# Initialize an APIRouter dedicated specifically to product ingredient safety analysis
router = APIRouter(prefix="/products", tags=["product_safety_analyzer"])

# Define the expected JSON payload when a user requests a new product scan
class ProductSafetyRequest(BaseModel):
    # Name of the cosmetic product
    product_name: str
    # The raw string of ingredients copied from the label
    ingredients: str  
    # Optional context about the user's skin to tailor the AI's advice (defaults to normal)
    skin_type: str = "normal"  

# Core business logic function that communicates with the LLM
def analyze_product_safety(ingredients_text: str, skin_type: str = "normal") -> dict:
    """Analyze product safety using AI."""
    # Retrieve the NVIDIA API key from the environment
    api_key = os.getenv("NVIDIA_API_KEY")
    # Abort cleanly with a 500 Internal Server Error if the key isn't configured
    if not api_key or api_key == "your_nvidia_api_key_here":
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="NVIDIA API Key is not configured"
        )
    
    # Instantiate the OpenAI-compatible client pointed at NVIDIA's infrastructure
    client = OpenAI(
        base_url="https://integrate.api.nvidia.com/v1",
        api_key=api_key
    )
    
    # Construct a highly constrained system prompt instructing the LLM exactly how to structure its output
    system_prompt = f"""
    You are an expert cosmetic chemist and dermatologist AI specializing in product safety analysis.
    
    Analyze the provided skincare/cosmetic product ingredients for a user with {skin_type} skin.
    
    You MUST return ONLY a valid JSON object with exactly these keys:
    {{
        "safety_score": A number from 0-100 (100 being safest),
        "risk_level": One of "Safe", "Low Risk", "Medium Risk", "High Risk",
        "suitable_for_skin_types": List of skin types this product is suitable for,
        "potentially_harmful_ingredients": List of concerning ingredients if any,
        "side_effects": List of potential side effects (can be empty list if none),
        "recommendations": Brief recommendation for use
    }}
    
    Do not include markdown formatting or conversational text. Return only the JSON object.
    """
    
    try:
        # Execute the blocking network call to the Llama 3.1 70B Instruct model
        completion = client.chat.completions.create(
            model="meta/llama-3.1-70b-instruct",
            messages=[
                {"role": "system", "content": system_prompt},
                # Pass the user's raw ingredient string
                {"role": "user", "content": f"Product ingredients: {ingredients_text}"}
            ],
            # Extremely low temperature to ensure the AI follows the JSON format strictly without hallucinating
            temperature=0.1,
            # Cap the output length to prevent runaway generation and save costs
            max_tokens=1024
        )
        
        # Extract the AI's generated string
        raw_response = completion.choices[0].message.content.strip()
        
        # Sanitization: Strip markdown code blocks if the AI disobeyed the negative constraint
        if raw_response.startswith("```json"):
            raw_response = raw_response[7:]
        if raw_response.startswith("```"):
            raw_response = raw_response[3:]
        if raw_response.endswith("```"):
            raw_response = raw_response[:-3]
        
        # Strip trailing/leading whitespace
        raw_response = raw_response.strip()
        # Parse the sanitized string into a Python dictionary
        parsed_response = json.loads(raw_response)
        
        # Return the structured data
        return parsed_response
        
    except json.JSONDecodeError:
        # If the AI completely mangled the JSON format, raise an explicit 500 error
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="AI returned invalid formatting. Please try again."
        )
    except Exception as e:
        # Catch generic network/API errors
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error during analysis: {str(e)}"
        )

# Define the POST endpoint that triggers the analysis and saves the result to the database
@router.post("/analyze", response_model=ProductAnalysisResponse, status_code=201)
def analyze_product(
    # Validate incoming JSON
    request: ProductSafetyRequest,
    # Inject auth
    current_user: User = Depends(get_current_user),
    # Inject DB
    db: Session = Depends(get_db)
):
    """
    Analyze a product's safety based on its ingredients.
    Returns a safety score and risk assessment.
    """
    # Reject empty product names
    if not request.product_name or len(request.product_name.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Product name cannot be empty"
        )
    
    # Reject empty ingredient lists
    if not request.ingredients or len(request.ingredients.strip()) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ingredients cannot be empty"
        )
    
    # Execute the core AI analysis function
    analysis = analyze_product_safety(request.ingredients, request.skin_type)
    
    # Map the AI's output into a new ProductAnalysis ORM object
    db_analysis = ProductAnalysis(
        user_id=current_user.id,
        product_name=request.product_name,
        ingredients=request.ingredients,
        # Default to 50 if the AI omitted the key
        safety_score=analysis.get("safety_score", 50),
        # Default to Medium Risk
        risk_level=analysis.get("risk_level", "Medium Risk"),
        # Serialize arrays into JSON strings since SQLite/Postgres text columns don't natively support arrays
        side_effects=json.dumps(analysis.get("side_effects", [])),
        skin_type_suitability=json.dumps(analysis.get("suitable_for_skin_types", []))
    )
    
    # Add to session
    db.add(db_analysis)
    # Commit to DB
    db.commit()
    # Refresh to fetch ID
    db.refresh(db_analysis)
    
    # Manually serialize the ORM object into the Pydantic response schema
    result = ProductAnalysisResponse.from_orm(db_analysis)
    # Ensure the arrays remain as strings in the specific format required by the frontend
    result.side_effects = json.dumps(analysis.get("side_effects", []))
    result.skin_type_suitability = json.dumps(analysis.get("suitable_for_skin_types", []))
    
    return result

# Define a GET endpoint allowing users to pull up a specific past analysis
@router.get("/analysis/{analysis_id}", response_model=ProductAnalysisResponse)
def get_product_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific product analysis result."""
    # Query by ID
    analysis = db.query(ProductAnalysis).filter(ProductAnalysis.id == analysis_id).first()
    
    # 404 if not found
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis not found"
        )
    
    # Security check: Ensure the requesting user actually owns this analysis record (unless they're an admin)
    if analysis.user_id != current_user.id and current_user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You don't have access to this analysis"
        )
    
    return analysis

# Define a GET endpoint returning a paginated history of all scans by this user
@router.get("/history", response_model=List[ProductAnalysisResponse])
def get_product_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 20
):
    """Get user's product analysis history."""
    # Query the DB filtering by user, ordering by newest first, and applying pagination limits
    analyses = db.query(ProductAnalysis).filter(
        ProductAnalysis.user_id == current_user.id
    ).order_by(ProductAnalysis.created_at.desc()).offset(skip).limit(limit).all()
    
    return analyses

# Define a specialized GET endpoint returning ONLY products the AI deemed 'Safe'
@router.get("/safe-products", response_model=List[SafeProductResponse])
def get_safe_products(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all products marked as 'Safe' by the user."""
    # Query filtering by both user ID and the specific 'Safe' string in the risk_level column
    analyses = db.query(ProductAnalysis).filter(
        ProductAnalysis.user_id == current_user.id,
        ProductAnalysis.risk_level == "Safe"
    ).order_by(ProductAnalysis.created_at.desc()).all()
    
    # Use list comprehension to strip out heavy data (like ingredient lists) and return lightweight objects
    return [
        {
            "id": a.id,
            "product_name": a.product_name,
            "safety_score": a.safety_score,
            "created_at": a.created_at
        }
        for a in analyses
    ]

# Define a specialized GET endpoint returning ONLY products the AI deemed dangerous
@router.get("/risky-products", response_model=List[RiskyProductResponse])
def get_risky_products(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all products marked as High Risk or Medium Risk."""
    # Query using the .in_ operator to check against multiple dangerous classifications
    analyses = db.query(ProductAnalysis).filter(
        ProductAnalysis.user_id == current_user.id,
        ProductAnalysis.risk_level.in_(["High Risk", "Medium Risk"])
    ).order_by(ProductAnalysis.created_at.desc()).all()
    
    # Return lightweight objects including the specific risk level string for UI highlighting
    return [
        {
            "id": a.id,
            "product_name": a.product_name,
            "safety_score": a.safety_score,
            "risk_level": a.risk_level,
            "created_at": a.created_at
        }
        for a in analyses
    ]
