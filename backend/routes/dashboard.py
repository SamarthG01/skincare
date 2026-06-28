# Import core routing capabilities and error handling protocols from FastAPI
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy to interact with the database context
from sqlalchemy.orm import Session
# Import the database dependency ensuring connections are opened and closed per request
from backend.database.db import get_db
# Import all ORM models necessary to construct a holistic view of the user's activity
from backend.models.models import User, Prediction, ChatHistory, CommunityPost, CommunityComment, ProductAnalysis, EnvironmentalAlert
# Import authentication dependency to ensure we only aggregate data for the logged-in user
from backend.routes.auth import get_current_user
# Import datetime manipulation tools to calculate cutoffs for "recent" data
from datetime import datetime, timedelta
# Import complex typing structures for the dynamic JSON response body
from typing import Dict, Any, List

# Initialize an APIRouter specifically handling all dashboard aggregation requests
router = APIRouter(prefix="/dashboard", tags=["user_dashboard"])

# Define the primary GET endpoint that fetches the master overview data for the frontend UI
@router.get("/overview", response_model=Dict[str, Any])
def get_dashboard_overview(
    # Ensure the user is authenticated and inject their User object
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db)
):
    """
    Get comprehensive user dashboard with all their data aggregated.
    Includes recent predictions, chat sessions, community activities, and environmental alerts.
    """
    
    # Query the Prediction table to get the 5 most recent disease classifications for this user
    recent_predictions = db.query(Prediction).filter(
        Prediction.user_id == current_user.id
    ).order_by(Prediction.timestamp.desc()).limit(5).all()
    
    # Calculate the exact timestamp for 30 days ago to establish a sliding window
    thirty_days_ago = datetime.now() - timedelta(days=30)
    # Query all predictions made within that 30-day window to calculate monthly statistics
    predictions_last_30_days = db.query(Prediction).filter(
        Prediction.user_id == current_user.id,
        Prediction.timestamp >= thirty_days_ago
    ).all()
    
    # Query the 10 most recent interactions the user had with the AI chatbot
    recent_chats = db.query(ChatHistory).filter(
        ChatHistory.user_id == current_user.id
    ).order_by(ChatHistory.timestamp.desc()).limit(10).all()
    
    # Query the 5 most recent forum threads created by the user
    user_posts = db.query(CommunityPost).filter(
        CommunityPost.user_id == current_user.id
    ).order_by(CommunityPost.created_at.desc()).limit(5).all()
    
    # Query the 5 most recent replies made by the user on the forums
    user_comments = db.query(CommunityComment).filter(
        CommunityComment.user_id == current_user.id
    ).order_by(CommunityComment.created_at.desc()).limit(5).all()
    
    # Query the 5 most recent ingredient safety checks requested by the user
    product_analyses = db.query(ProductAnalysis).filter(
        ProductAnalysis.user_id == current_user.id
    ).order_by(ProductAnalysis.created_at.desc()).limit(5).all()
    
    # Query the 5 most recent local environmental risk checks performed by the user
    environmental_alerts = db.query(EnvironmentalAlert).filter(
        EnvironmentalAlert.user_id == current_user.id
    ).order_by(EnvironmentalAlert.created_at.desc()).limit(5).all()
    
    # Execute a lightweight COUNT() query to find the absolute total number of scans they've done
    total_predictions = db.query(Prediction).filter(
        Prediction.user_id == current_user.id
    ).count()
    
    # Fetch all predictions ever made by the user to calculate their lifetime average AI confidence score
    all_predictions = db.query(Prediction).filter(
        Prediction.user_id == current_user.id
    ).all()
    # Safely compute the arithmetic mean of the confidence floats, defaulting to 0 if they have no scans
    avg_confidence = sum(p.confidence for p in all_predictions) / len(all_predictions) if all_predictions else 0
    
    # Initialize an empty dictionary to tally the frequency of each disease detected in the last month
    disease_distribution = {}
    # Iterate through the 30-day prediction window
    for pred in predictions_last_30_days:
        # Increment the counter for the specific disease string, initializing to 0 if not seen yet
        disease_distribution[pred.disease] = disease_distribution.get(pred.disease, 0) + 1
    
    # Construct and return a massive, highly-structured JSON dictionary consolidating all the queried data
    # This prevents the frontend from having to make 10 separate API calls to load the dashboard page
    return {
        # Package the core user identity metrics
        "user": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "role": current_user.role.value,
            "is_verified_doctor": current_user.is_verified_doctor,
            "joined_at": current_user.created_at
        },
        # Package aggregate mathematical statistics used for charting
        "statistics": {
            "total_predictions": total_predictions,
            "predictions_last_30_days": len(predictions_last_30_days),
            "average_confidence": round(avg_confidence, 2),
            "disease_distribution": disease_distribution,
            # Execute inline COUNT() queries for engagement metrics
            "total_chat_sessions": db.query(ChatHistory).filter(ChatHistory.user_id == current_user.id).count(),
            "total_posts": db.query(CommunityPost).filter(CommunityPost.user_id == current_user.id).count(),
            "total_comments": db.query(CommunityComment).filter(CommunityComment.user_id == current_user.id).count(),
            "total_product_analyses": db.query(ProductAnalysis).filter(ProductAnalysis.user_id == current_user.id).count()
        },
        # Package raw arrays of recent activities mapped into frontend-friendly dictionaries
        "recent_activity": {
            # Serialize the 5 recent ML predictions
            "predictions": [
                {
                    "id": p.id,
                    "disease": p.disease,
                    "confidence": p.confidence,
                    "timestamp": p.timestamp,
                    "image_url": p.image_url
                }
                for p in recent_predictions
            ],
            # Serialize the 10 recent chat messages, truncating long strings to save bandwidth
            "chats": [
                {
                    "id": c.id,
                    "message": c.message[:100] + "..." if len(c.message) > 100 else c.message,
                    "timestamp": c.timestamp
                }
                for c in recent_chats
            ],
            # Serialize recent forum posts
            "community_posts": [
                {
                    "id": p.id,
                    "title": p.title,
                    "category": p.category,
                    "likes": p.likes,
                    "created_at": p.created_at
                }
                for p in user_posts
            ],
            # Serialize recent forum comments, truncating content over 100 characters
            "community_comments": [
                {
                    "id": c.id,
                    "post_id": c.post_id,
                    "content": c.content[:100] + "..." if len(c.content) > 100 else c.content,
                    "created_at": c.created_at
                }
                for c in user_comments
            ],
            # Serialize recent ingredient AI analyses
            "product_analyses": [
                {
                    "id": pa.id,
                    "product_name": pa.product_name,
                    "safety_score": pa.safety_score,
                    "risk_level": pa.risk_level,
                    "created_at": pa.created_at
                }
                for pa in product_analyses
            ],
            # Serialize recent environmental telemetry logs
            "environmental_alerts": [
                {
                    "id": ea.id,
                    "location": ea.location,
                    "risk_score": ea.risk_score,
                    "alert_message": ea.alert_message,
                    "created_at": ea.created_at
                }
                for ea in environmental_alerts
            ]
        }
    }

# Define a GET endpoint dedicated strictly to fetching paginated history of ML predictions
@router.get("/predictions", response_model=List[Dict[str, Any]])
def get_predictions_history(
    # Auth injection
    current_user: User = Depends(get_current_user),
    # DB injection
    db: Session = Depends(get_db),
    # Optional offset for pagination (defaults to 0)
    skip: int = 0,
    # Optional limit for pagination (defaults to 20)
    limit: int = 20,
    # Optional time window filter (defaults to 30 days)
    days: int = 30
):
    """Get user's prediction history with filters."""
    # Calculate the timestamp boundary based on the requested days parameter
    cutoff_date = datetime.now() - timedelta(days=days)
    
    # Query the predictions table applying the user filter, date filter, sorting, offset, and limit
    predictions = db.query(Prediction).filter(
        Prediction.user_id == current_user.id,
        Prediction.timestamp >= cutoff_date
    ).order_by(Prediction.timestamp.desc()).offset(skip).limit(limit).all()
    
    # Use list comprehension to serialize the ORM objects into pure dictionaries
    return [
        {
            "id": p.id,
            "disease": p.disease,
            "confidence": p.confidence,
            "timestamp": p.timestamp,
            "image_url": p.image_url
        }
        for p in predictions
    ]

# Define a GET endpoint dedicated to fetching analytical statistics about the user's ML predictions
@router.get("/predictions/stats", response_model=Dict[str, Any])
def get_prediction_statistics(
    # Auth injection
    current_user: User = Depends(get_current_user),
    # DB injection
    db: Session = Depends(get_db),
    # Time window filter
    days: int = 30
):
    """Get prediction statistics for the user."""
    # Compute the start of the timeframe
    cutoff_date = datetime.now() - timedelta(days=days)
    
    # Retrieve all predictions made by this user within the timeframe
    predictions = db.query(Prediction).filter(
        Prediction.user_id == current_user.id,
        Prediction.timestamp >= cutoff_date
    ).all()
    
    # If the user hasn't made any predictions, return a clean default dictionary to avoid ZeroDivisionError
    if not predictions:
        return {
            "total": 0,
            "average_confidence": 0,
            "most_common_disease": None,
            "predictions_by_date": {}
        }
    
    # Tally counter for how many times each disease was detected
    disease_count = {}
    # Running total of confidence scores to calculate mean
    confidence_sum = 0
    # Tally counter tracking volume of scans per calendar day
    predictions_by_date = {}
    
    # Loop through the fetched predictions
    for pred in predictions:
        # Increment the specific disease counter
        disease_count[pred.disease] = disease_count.get(pred.disease, 0) + 1
        # Add to the running confidence total
        confidence_sum += pred.confidence
        
        # Extract just the YYYY-MM-DD string from the full timestamp to group by day
        date_str = pred.timestamp.strftime("%Y-%m-%d")
        # Increment the counter for that specific day
        predictions_by_date[date_str] = predictions_by_date.get(date_str, 0) + 1
    
    # Determine the most frequently detected disease by finding the key with the max value in the dictionary
    most_common = max(disease_count, key=disease_count.get) if disease_count else None
    
    # Return the finalized statistics object
    return {
        "total": len(predictions),
        "average_confidence": round(confidence_sum / len(predictions), 2),
        "most_common_disease": most_common,
        "disease_distribution": disease_count,
        "predictions_by_date": predictions_by_date
    }
