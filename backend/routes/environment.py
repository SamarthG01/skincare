# Import core API routing and error management components from FastAPI
from fastapi import APIRouter, Depends, HTTPException, status
# Import Session from SQLAlchemy for executing transactions
from sqlalchemy.orm import Session
# Import the dependency function that manages database connections
from backend.database.db import get_db
# Import necessary ORM models directly mapping to our database tables
from backend.models.models import User, EnvironmentalAlert
# Import authentication dependency to ensure secure access to environmental telemetry
from backend.routes.auth import get_current_user
# Import the Pydantic schema used to serialize the response correctly
from backend.database.schemas import EnvironmentalAlertResponse
# Import httpx, an asynchronous HTTP client used for fetching 3rd-party API data
import httpx
# Import datetime utilities (currently unused, but imported for future timestamping logic)
from datetime import datetime
# Import typing hints for generic JSON-style return types
from typing import Dict, Any
# Import OS module to securely fetch API keys from the environment variables
import os
# Import load_dotenv to explicitly pull from the .env file during local development
from dotenv import load_dotenv

# Construct absolute path to the .env file located at the project root
env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), '.env')
# Force load the .env variables into the OS environment so httpx calls can use them
load_dotenv(env_path, override=True)

# Initialize a new APIRouter specific to environmental monitoring endpoints
router = APIRouter(prefix="/environment", tags=["environmental_monitoring"])

# Helper function abstracting the retrieval of the Weather API key
def get_weather_api_key():
    # Attempt to fetch the key named WEATHER_API_KEY from the loaded environment
    return os.getenv("WEATHER_API_KEY")

# Asynchronous helper function to query OpenWeatherMap API for temperature and humidity
async def fetch_weather_data(lat: float, lng: float) -> dict:
    """Fetch weather data from external API."""
    try:
        # Load the specific key needed for the external network call
        api_key = get_weather_api_key()
        # Fallback mechanism: if the key is missing or set to a placeholder, return dummy data to prevent app crashes
        if not api_key or api_key == "demo_key":
            # Print a warning to the console for developers
            print("WARNING: Using dummy weather data because API key is missing or is 'demo_key'")
            # Return realistic dummy data so the UI can still render properly
            return {
                "temperature": 25.0, # 25°C
                "humidity": 65,
                "weather": "Clear",
                "city": "Unknown Location"
            }
        
        # Open an asynchronous HTTP client session for high performance
        async with httpx.AsyncClient() as client:
            # Construct the specific URL targeting OpenWeatherMap's 2.5 endpoint using the provided coordinates
            url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lng}&appid={api_key}&units=metric"
            # Execute the GET request and await the response
            response = await client.get(url)
            # Raise an exception immediately if the API returned an error code (e.g., 401 Unauthorized or 429 Too Many Requests)
            response.raise_for_status()
            # Parse the returned JSON text into a Python dictionary
            data = response.json()
            
            # Extract and return only the specific datapoints we need, supplying safe fallbacks via .get()
            return {
                "temperature": data.get("main", {}).get("temp", 25.0),
                "humidity": data.get("main", {}).get("humidity", 65),
                "weather": data.get("weather", [{}])[0].get("main", "Clear"),
                "city": data.get("name", "Unknown Location")
            }
    except Exception as e:
        # If any step of the network call fails, log the error and return None so the parent function knows it failed
        print(f"Error fetching weather data: {e}")
        return None

# Asynchronous helper placeholder function meant to query an Air Quality Index (AQI) API
async def fetch_air_quality(lat: float, lng: float) -> dict:
    """Fetch air quality data from external API."""
    try:
        # This is currently a mocked implementation. A production app would insert an httpx call to an AQI provider here
        return {
            "aqi": 45,
            "pm25": 12.5,
            "pollen": "Low"
        }
    except Exception as e:
        # Safe fallback
        return None

# Asynchronous helper placeholder function meant to query a UV Index API
async def fetch_uv_index(lat: float, lng: float) -> dict:
    """Fetch UV index data from external API."""
    try:
        # This is currently a mocked implementation. A production app would insert an httpx call to OpenUV or similar here
        return {
            "uv_index": 6.5,
            "safe_exposure_time": "15-20 minutes"
        }
    except Exception as e:
        # Safe fallback
        return None

# Pure function containing the core business logic algorithm that calculates the danger to human skin based on environmental inputs
def calculate_risk_score(temperature: float, humidity: float, uv_index: float, aqi: float) -> float:
    """
    Calculate environmental risk score for skin health.
    Returns a score between 0-100.
    """
    # Initialize the base score to zero (perfectly safe)
    score = 0
    
    # Calculate penalty for extreme temperatures (optimal: 18-24°C)
    if temperature < 0 or temperature > 35:
        # Severe penalty for freezing or extreme heat
        score += 30
    elif temperature < 10 or temperature > 30:
        # Moderate penalty for cold or very hot weather
        score += 20
    elif temperature < 15 or temperature > 25:
        # Minor penalty for slightly uncomfortable weather
        score += 10
    
    # Calculate penalty for humidity extremes (optimal: 40-60%)
    if humidity < 20 or humidity > 80:
        # Severe penalty: very dry air causes cracking; very humid air causes acne/sweat rashes
        score += 25
    elif humidity < 30 or humidity > 70:
        # Moderate penalty for mildly dry or humid air
        score += 15
    
    # Calculate penalty for UV Index (major driver of skin damage and cancer risk)
    if uv_index > 11:
        # Extreme danger threshold
        score += 35
    elif uv_index > 8:
        # Very high danger threshold
        score += 25
    elif uv_index > 6:
        # High danger threshold
        score += 15
    elif uv_index > 3:
        # Moderate danger threshold
        score += 10
    
    # Calculate penalty for Air Quality (pollutants clog pores and trigger eczema)
    if aqi > 200:
        # Very unhealthy AQI
        score += 30
    elif aqi > 150:
        # Unhealthy AQI
        score += 20
    elif aqi > 100:
        # Unhealthy for sensitive groups
        score += 15
    elif aqi > 50:
        # Moderate AQI
        score += 5
    
    # Ensure the final cumulative score never exceeds the theoretical maximum of 100
    return min(score, 100)

# Pure function that translates raw environmental metrics into actionable, human-readable advice strings
def generate_alert_message(temperature: float, humidity: float, uv_index: float, aqi: float) -> str:
    """Generate a human-readable alert message."""
    # Initialize an empty list to collect individual alert sentences
    alerts = []
    
    # If UV is dangerously high, prepend a specific warning about sunscreen
    if uv_index > 8:
        alerts.append("⚠️ High UV Index - Use SPF 50+ sunscreen and limit sun exposure")
    
    # Add warnings specific to temperature extremes
    if temperature > 30:
        alerts.append("🌡️ High temperature - Stay hydrated and keep skin moisturized")
    elif temperature < 10:
        alerts.append("❄️ Cold weather - Use moisturizer to prevent dry skin")
    
    # Add warnings specific to humidity extremes
    if humidity > 75:
        alerts.append("💧 High humidity - Use non-comedogenic products to prevent acne")
    elif humidity < 30:
        alerts.append("🏜️ Low humidity - Increase water intake and use hydrating products")
    
    # Add warnings specific to smog/pollution
    if aqi > 150:
        alerts.append("😷 Poor air quality - Cleanse face regularly to remove pollutants")
    
    # If the list has items, join them into a single string separated by pipes; otherwise, return a default "All clear" message
    return " | ".join(alerts) if alerts else "✅ Environmental conditions are favorable for skin health"

# Define the primary GET endpoint that orchestrates data fetching, computation, and database storage
@router.get("/alerts/current", response_model=EnvironmentalAlertResponse)
async def get_current_alerts(
    # The client must provide a human readable string of their location (e.g., "New York")
    location: str,
    # The client must provide exact GPS latitude
    lat: float,
    # The client must provide exact GPS longitude
    lng: float,
    # Inject the authenticated user making the request
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db)
):
    """Get current environmental alerts for user's location."""
    
    # Execute the three external API fetches concurrently (or sequentially via await)
    weather = await fetch_weather_data(lat, lng)
    air_quality = await fetch_air_quality(lat, lng)
    uv_data = await fetch_uv_index(lat, lng)
    
    # If any of the required data streams failed to resolve, abort the entire request
    if not weather or not air_quality or not uv_data:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to fetch environmental data. Please try again."
        )
        
    # Check if the weather API successfully resolved a real city name based on the coordinates
    real_city = weather.get("city")
    # If the frontend blindly passed "Current Location", overwrite it with the actual city name resolved by the API
    if real_city and real_city != "Unknown Location" and location == "Current Location":
        location = real_city
    
    # Extract the necessary values from the API responses, supplying fallback defaults just in case
    temperature = weather.get("temperature", 25)
    humidity = weather.get("humidity", 60)
    uv_index = uv_data.get("uv_index", 5)
    aqi = air_quality.get("aqi", 50)
    pollen = air_quality.get("pollen", "Low")
    
    # Pass the compiled metrics into the risk scoring algorithm
    risk_score = calculate_risk_score(temperature, humidity, uv_index, aqi)
    # Pass the compiled metrics into the message generation algorithm
    alert_message = generate_alert_message(temperature, humidity, uv_index, aqi)
    
    # Instantiate a new EnvironmentalAlert ORM object to persist this data in the user's history log
    db_alert = EnvironmentalAlert(
        user_id=current_user.id,
        location=location,
        temperature=temperature,
        humidity=humidity,
        uv_index=uv_index,
        air_quality_index=aqi,
        pollen_level=pollen,
        risk_score=risk_score,
        alert_message=alert_message
    )
    
    # Add to session
    db.add(db_alert)
    # Commit transaction to database
    db.commit()
    # Refresh to grab generated ID
    db.refresh(db_alert)
    
    # Return the newly created database object directly to the client
    return db_alert

# Define a GET endpoint allowing the user to retrieve their historical environmental checks
@router.get("/alerts/history", response_model=list[EnvironmentalAlertResponse])
def get_alerts_history(
    # Inject the authenticated user
    current_user: User = Depends(get_current_user),
    # Inject an active database session
    db: Session = Depends(get_db),
    # Optional pagination parameter specifying how many records to skip
    skip: int = 0,
    # Optional pagination parameter specifying the maximum number of records to return
    limit: int = 30
):
    """Get user's environmental alert history."""
    # Query the EnvironmentalAlert table, filtering strictly by the requesting user
    # Order by creation date descending (newest first), and apply offset/limit pagination
    alerts = db.query(EnvironmentalAlert).filter(
        EnvironmentalAlert.user_id == current_user.id
    ).order_by(EnvironmentalAlert.created_at.desc()).offset(skip).limit(limit).all()
    
    # Return the array of records
    return alerts

# Define a GET endpoint providing actionable skincare routines rather than just raw alerts
@router.get("/recommendations", response_model=Dict[str, Any])
async def get_skincare_recommendations(
    # GPS Latitude
    lat: float,
    # GPS Longitude
    lng: float,
    # Authenticated user
    current_user: User = Depends(get_current_user),
    # Database session
    db: Session = Depends(get_db)
):
    """Get personalized skincare recommendations based on environmental conditions."""
    
    # Re-fetch the current environmental conditions from external APIs
    weather = await fetch_weather_data(lat, lng)
    air_quality = await fetch_air_quality(lat, lng)
    uv_data = await fetch_uv_index(lat, lng)
    
    # Abort if data is missing
    if not weather or not air_quality or not uv_data:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to fetch environmental data. Please try again."
        )
    
    # Extract metrics
    temperature = weather.get("temperature", 25)
    humidity = weather.get("humidity", 60)
    uv_index = uv_data.get("uv_index", 5)
    aqi = air_quality.get("aqi", 50)
    
    # Construct a structured dictionary of specific regimen advice based on conditional thresholds
    recommendations = {
        # Recommend stronger SPF if UV index is high
        "uv_protection": "Apply SPF 50+ sunscreen" if uv_index > 6 else "Apply SPF 30+ sunscreen",
        # Recommend more water if the air is exceptionally dry
        "hydration": "Drink 2-3 liters of water daily" if humidity < 40 else "Normal hydration recommended",
        # Recommend heavier creams in cold or dry conditions, light lotions otherwise
        "moisturizer": "Use rich, hydrating moisturizer" if temperature < 15 or humidity < 40 else "Use lightweight moisturizer",
        # Recommend deep cleansing if pollution is high
        "cleansing": "Double cleanse to remove pollutants" if aqi > 100 else "Normal cleansing routine",
        # Construct an array of supplemental tips using list comprehension later to remove Nones
        "additional_tips": [
            "Wear hat and sunglasses if UV index is high",
            "Stay indoors during peak sun hours (10 AM - 4 PM)" if uv_index > 8 else None,
            "Use facial mist to maintain hydration" if humidity < 30 else None,
            "Avoid going out during high pollution" if aqi > 150 else None,
        ]
    }
    
    # Clean the additional_tips array by stripping out all the 'None' entries that failed their conditional checks above
    recommendations["additional_tips"] = [tip for tip in recommendations["additional_tips"] if tip]
    
    # Return the clean, structured recommendation object directly
    return recommendations
