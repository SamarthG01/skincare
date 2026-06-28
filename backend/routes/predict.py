# Import file handling, form parsing, and routing tools from FastAPI
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException
# Import Session from SQLAlchemy for database interaction
from sqlalchemy.orm import Session
# Import database session dependency
from backend.database.db import get_db
# Import authentication dependency to ensure only logged-in users can scan images
from backend.routes.chatbot import get_current_user
# Import ORM models for logging predictions and tracking users
from backend.models.models import User, Prediction
# Import PyTorch core library for loading and running the ML model
import torch
# Import torchvision transforms to preprocess images before feeding them to the model
import torchvision.transforms as transforms
# Import timm (PyTorch Image Models) which contains the MobileNetV3 architecture we use
import timm
# Import PIL (Pillow) for basic image manipulation and reading byte streams
from PIL import Image
# Import io to handle raw byte streams uploaded via HTTP
import io
# Import uuid to generate universally unique filenames for uploaded images
import uuid
# Import os for path joining and directory creation
import os
# Import neural network components from PyTorch (currently unused directly, but often needed for custom model heads)
import torch.nn as nn
# Import base64 encoding to send images to the NVIDIA API
import base64
# Import OpenAI client to interact with NVIDIA's vision model
from openai import OpenAI

# Initialize the APIRouter for prediction endpoints
router = APIRouter(prefix="/predict", tags=["predict"])

# Define the exact 23-class taxonomy our custom PyTorch model was trained on
# The index of the array corresponds strictly to the output node index of the neural network
DISEASE_CLASSES = [
    'Acne and Rosacea Photos',                                            # 0: acne
    'Bullous Disease Photos',                                             # 1: bullous
    'Cellulitis Impetigo and other Bacterial Infections',                 # 2: cellulitis
    'Atopic Dermatitis Photos',                                           # 3: dermatitis
    'Eczema Photos',                                                      # 4: eczema
    'Exanthems and Drug Eruptions',                                       # 5: exanthems
    'Hair Loss Photos Alopecia and other Hair Diseases',                  # 6: hairloss
    'Herpes HPV and other STDs Photos',                                   # 7: herpes
    'Actinic Keratosis Basal Cell Carcinoma and other Malignant Lesions', # 8: keratosis
    'Light Diseases and Disorders of Pigmentation',                       # 9: light
    'Lupus and other Connective Tissue diseases',                         # 10: lupus
    'Melanoma Skin Cancer Nevi and Moles',                                # 11: melanoma
    'Nail Fungus and other Nail Disease',                                 # 12: nailfungus
    'Poison Ivy Photos and other Contact Dermatitis',                     # 13: poisonivy
    'Psoriasis pictures Lichen Planus and related diseases',              # 14: psoriasis
    'Scabies Lyme Disease and other Infestations and Bites',              # 15: scabies
    'Seborrheic Keratoses and other Benign Tumors',                       # 16: seborrheic
    'Systemic Disease',                                                   # 17: systemic
    'Tinea Ringworm Candidiasis and other Fungal Infections',             # 18: tinea
    'Urticaria Hives',                                                    # 19: urticaria
    'Vascular Tumors',                                                    # 20: vascular
    'Vasculitis Photos',                                                  # 21: vasculitis
    'Warts Molluscum and other Viral Infections'                          # 22: warts
]

# Print startup status so we know when the model is loaded into memory
print("Loading PyTorch MobileNetV2 Model...")
try:
    # Initialize the MobileNetV3 Large architecture using timm, overriding the classification head to match our 23 classes
    model = timm.create_model('mobilenetv3_large_100', pretrained=False, num_classes=len(DISEASE_CLASSES))
    # Calculate the absolute path to the backend directory
    backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    # Construct the path to the actual pre-trained weight file
    model_path = os.path.join(backend_dir, "models", "epoch_25_val_acc_0.6240.pth")
    # Load the weights into CPU memory (GPU mapping would require 'cuda')
    checkpoint = torch.load(model_path, map_location=torch.device('cpu'))
    # Apply the loaded weights to the instantiated model structure
    model.load_state_dict(checkpoint['model_state_dict'])
    # Freeze the model weights (turn off dropout/batchnorm updates) for inference
    model.eval() 
except Exception as e:
    # If loading fails (e.g., file missing), print the error
    print(f"Failed to load model: {e}")
    # Initialize an empty, untrained model so the server doesn't completely crash, though predictions will be random noise
    model = timm.create_model('mobilenetv3_large_100', pretrained=False, num_classes=len(DISEASE_CLASSES))
    # Freeze the empty model
    model.eval()

# Define the exact image preprocessing pipeline the model was trained on
transform = transforms.Compose([
    # Force the image to 224x224 pixels (MobileNet standard)
    transforms.Resize((224, 224)),
    # Convert the PIL image to a PyTorch tensor and scale pixel values to [0.0, 1.0]
    transforms.ToTensor(),
    # Normalize the color channels using standard ImageNet mean and standard deviation
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

# Define the primary POST endpoint that receives the image upload
@router.post("/")
async def predict_disease(
    # Accept the raw binary file from the multipart/form-data request
    file: UploadFile = File(...), 
    # Accept optional form fields detailing symptoms
    itchy: str = Form(None),
    painful: str = Form(None),
    duration: str = Form(None),
    # Inject database session
    db: Session = Depends(get_db), 
    # Ensure the user is authenticated
    current_user: User = Depends(get_current_user)
):
    # Reject non-image files immediately to save processing power
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    try:
        # Read the entire file into server RAM
        contents = await file.read()
        
        # Open the byte stream as a PIL Image and force it into RGB format (removes alpha channels)
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        
        # PRE-VALIDATION WITH NVIDIA VISION API
        # We use a large vision model to act as a gatekeeper, preventing users from uploading pictures of cars or dogs
        try:
            # Create a copy of the image specifically for the API
            api_image = image.copy()
            # Downscale it to max 512x512 to prevent giant base64 strings from causing HTTP timeouts
            api_image.thumbnail((512, 512))
            # Create an empty byte buffer
            buffered = io.BytesIO()
            # Save the downscaled image to the buffer as a compressed JPEG
            api_image.save(buffered, format="JPEG")
            # Convert the byte buffer into a base64 encoded string format suitable for JSON payloads
            base64_image = base64.b64encode(buffered.getvalue()).decode('utf-8')
            
            # Fetch the API key, falling back to a general key if a specific vision one isn't set
            api_key = os.getenv("NVIDIA_VISION_API_KEY") or os.getenv("NVIDIA_API_KEY")
            # Initialize the OpenAI-compatible client pointed at NVIDIA NIM
            client = OpenAI(
                base_url="https://integrate.api.nvidia.com/v1",
                api_key=api_key,
                # Increase timeout because large vision models sometimes take longer to spin up (cold start)
                timeout=60.0 
            )
            
            # Request validation from Llama 3.2 11B Vision
            completion = client.chat.completions.create(
                model="meta/llama-3.2-11b-vision-instruct",
                messages=[
                    {
                        "role": "user",
                        "content": [
                            # Strict prompt instructing the model to act as a binary classifier
                            {"type": "text", "text": "Is this an image of human skin? Answer ONLY with 'yes' or 'no', nothing else."},
                            # Pass the base64 encoded image
                            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{base64_image}"}}
                        ]
                    }
                ],
                # Limit tokens to force a short answer
                max_tokens=10,
                # Zero temperature for deterministic binary output
                temperature=0.0
            )
            
            # Extract the AI's response, strip whitespace, and convert to lowercase
            validation_response = completion.choices[0].message.content.strip().lower()
            # If the AI says 'no', abort the request entirely
            if validation_response.startswith("no"):
                raise HTTPException(status_code=400, detail="This image does not appear to be of human skin. Please upload a clear photo of the affected area.")
                
        # If we manually raised an HTTPException (like the one above), pass it up the chain without modification
        except HTTPException:
            raise
        # Catch network timeouts, API quota errors, or badly formatted base64 errors
        except Exception as e:
            print(f"NVIDIA API Validation Error: {e}")
            raise HTTPException(status_code=500, detail=f"NVIDIA Vision API Error: {str(e)}. Please check your API key.")
        
        # Ensure the uploads directory exists on the local filesystem
        os.makedirs("uploads", exist_ok=True)
        # Generate a totally unique filename using UUID to prevent naming collisions
        image_filename = f"uploads/{uuid.uuid4()}.jpg"
        # Save the original resolution image to the disk for historical reference
        image.save(image_filename)
        
        # REAL AI INFERENCE
        # Pass the full-res image through the preprocessing pipeline and add a batch dimension (shape: [1, 3, 224, 224])
        input_tensor = transform(image).unsqueeze(0) 
        
        # Temporarily disable PyTorch gradient tracking to save memory and speed up inference
        with torch.no_grad():
            # Pass the tensor through our custom MobileNetV3 model
            output = model(input_tensor)
            # Apply softmax to the raw logits to convert them into probabilities (0.0 to 1.0)
            probabilities = torch.nn.functional.softmax(output[0], dim=0)
            
            # Find the highest probability score and its corresponding index in the array
            confidence_score, predicted_idx = torch.max(probabilities, 0)
            
            # Map the index back to the human-readable string using our taxonomy list
            predicted_class = DISEASE_CLASSES[predicted_idx.item()]
            # Round the confidence score to 2 decimal places for cleaner UI display
            confidence_score = round(confidence_score.item(), 2)
        
        # Generate a dynamic urgency warning based on whether the AI detected potential cancer
        advice = "Consult a certified dermatologist immediately." if predicted_class in ["Actinic Keratosis Basal Cell Carcinoma and other Malignant Lesions", "Melanoma Skin Cancer Nevi and Moles"] else "Monitor the area and consult a dermatologist for confirmation."
        
        # Generate a generic mock action plan (in a real app, this would be tied to the specific disease or generated by an LLM)
        action_plan = {
            "skincare": [
                "Keep the affected area clean and dry.",
                "Avoid harsh chemical soaps or exfoliants."
            ],
            "diet": [
                "Stay hydrated by drinking at least 8 glasses of water.",
                "Increase intake of antioxidants (berries, leafy greens)."
            ]
        }
        
        # Dynamically append to the action plan based on the symptoms provided in the form
        if itchy == "Yes":
            action_plan["skincare"].append("Apply a cool compress to relieve itching.")
            action_plan["skincare"].append("Use an over-the-counter anti-itch cream like Hydrocortisone.")
        if painful == "Yes":
            action_plan["skincare"].append("Avoid tight clothing that rubs against the area.")
            
        # Hardcode a severe override if the AI detects cancer to prevent dangerous self-treatment
        if predicted_class in ["Actinic Keratosis Basal Cell Carcinoma and other Malignant Lesions", "Melanoma Skin Cancer Nevi and Moles"]:
            action_plan["skincare"] = ["URGENT: Do not apply any creams or treatments. Keep covered and seek immediate medical attention."]
            action_plan["diet"] = ["No specific dietary restrictions, focus on seeking medical care."]
        
        # Instantiate an ORM object to record the prediction in the database
        prediction_record = Prediction(
            user_id=current_user.id,
            image_url=image_filename,
            disease=predicted_class,
            confidence=confidence_score
        )
        # Add to session
        db.add(prediction_record)
        # Commit to database
        db.commit()
        
        # Return the aggregated results to the frontend
        return {
            "disease": predicted_class,
            "confidence": confidence_score,
            "advice": advice,
            "action_plan": action_plan,
            "warning": "This system provides informational support only and not a medical diagnosis. Please consult a certified dermatologist."
        }
        
    except Exception as e:
        # Catch any other unforeseen errors (e.g., file saving failed due to permissions)
        raise HTTPException(status_code=500, detail=str(e))

# Define a GET endpoint allowing users to view their past ML predictions
@router.get("/history")
async def get_prediction_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        # Query the predictions table filtering by the user and ordering newest first
        predictions = db.query(Prediction).filter(Prediction.user_id == current_user.id).order_by(Prediction.timestamp.desc()).all()
        return predictions
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
