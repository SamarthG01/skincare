# Import standard FastAPI routing tools and WebSocket capabilities for real-time two-way communication
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
# Import Session from SQLAlchemy for managing the relational database connection
from sqlalchemy.orm import Session
# Import typing for strongly typed arrays and dictionaries
from typing import List, Dict
# Import json for parsing inbound WebSocket text frames
import json
# Import datetime for timestamping messages
from datetime import datetime
# Import ObjectId from bson to handle MongoDB's native _id fields
from bson import ObjectId

# Import the dependency function yielding PostgreSQL database connections
from backend.database.db import get_db
# Import the helper function to fetch the MongoDB collection used for NoSQL chat storage
from backend.database.mongo_db import get_mongo_collection
# Import ORM models to verify users and appointments before allowing chat access
from backend.models.models import User, Appointment

# Initialize a new APIRouter specific to the real-time chat system
router = APIRouter(prefix="/chat", tags=["Chat"])

# Define a class to manage active WebSocket connections in server memory
class ConnectionManager:
    def __init__(self):
        # Dictionary mapping an appointment_id (room) to a list of active WebSocket objects currently connected to it
        self.active_connections: Dict[int, List[WebSocket]] = {}

    # Asynchronous method to handle a new client connecting
    async def connect(self, websocket: WebSocket, appointment_id: int):
        # Accept the HTTP upgrade request, formally establishing the WebSocket tunnel
        await websocket.accept()
        # If this is the first person joining this appointment room, initialize an empty list
        if appointment_id not in self.active_connections:
            self.active_connections[appointment_id] = []
        # Add the specific client's WebSocket object to the room's list
        self.active_connections[appointment_id].append(websocket)

    # Synchronous method to handle a client dropping off
    def disconnect(self, websocket: WebSocket, appointment_id: int):
        # Check if the room exists
        if appointment_id in self.active_connections:
            # Check if the client is still in the room
            if websocket in self.active_connections[appointment_id]:
                # Remove the client from the room
                self.active_connections[appointment_id].remove(websocket)
            # If the room is now empty, delete the room key entirely to prevent memory leaks
            if not self.active_connections[appointment_id]:
                del self.active_connections[appointment_id]

    # Asynchronous method to send a payload to every active client in a specific room
    async def broadcast_to_room(self, message: dict, appointment_id: int):
        # Check if the room exists
        if appointment_id in self.active_connections:
            # Iterate through every connected WebSocket object in that room
            for connection in self.active_connections[appointment_id]:
                try:
                    # Serialize the Python dictionary into a JSON string and push it through the socket
                    await connection.send_text(json.dumps(message))
                except:
                    # Silently ignore errors (e.g., if a client disconnected abruptly but hasn't been removed from the array yet)
                    pass

# Instantiate a single global instance of the ConnectionManager to hold state across all requests
manager = ConnectionManager()

# Define a simple diagnostic GET endpoint to test MongoDB connectivity
@router.get("/debug_mongo")
def debug_mongo():
    # Import the connection string internally to prevent circular dependency issues
    from backend.database.mongo_db import MONGODB_URL
    try:
        # Import the synchronous PyMongo client
        from pymongo import MongoClient
        # Attempt to connect to the cluster with a very short 2-second timeout so the API doesn't hang forever
        client = MongoClient(MONGODB_URL, serverSelectionTimeoutMS=2000)
        # Fetch server metadata, which forces a network round-trip to prove connectivity
        info = client.server_info()
        # Return success
        return {"status": "success", "info": info}
    except Exception as e:
        # Catch and return the specific network error
        return {"status": "error", "message": str(e)}

# Define a GET endpoint returning the historical chat log for a specific appointment
@router.get("/{appointment_id}/history")
def get_chat_history(appointment_id: int, db: Session = Depends(get_db)):
    """Fetch chat history for an appointment from MongoDB."""
    # First, verify against PostgreSQL that this appointment ID actually exists
    appointment = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appointment:
        # If a malicious user passes a fake ID, reject them
        raise HTTPException(status_code=404, detail="Appointment not found")

    # Fetch the specific MongoDB collection holding chat documents
    collection = get_mongo_collection("appointment_chats")
    if collection is None:
        # If Mongo is down, fail gracefully by returning an empty chat log rather than crashing the UI
        return [] 

    # Query MongoDB for all documents matching this appointment ID, sorting chronologically by timestamp (1 = ascending)
    cursor = collection.find({"appointment_id": appointment_id}).sort("timestamp", 1)
    
    # Initialize an array to hold the mapped results
    messages = []
    # Iterate through the Mongo cursor
    for doc in cursor:
        # Map the raw BSON document into a clean JSON-serializable dictionary
        messages.append({
            # Cast the native ObjectId to a standard string
            "id": str(doc["_id"]),
            "appointment_id": doc["appointment_id"],
            "sender_id": doc["sender_id"],
            # Provide a fallback name if one wasn't recorded
            "sender_name": doc.get("sender_name", "Unknown"),
            "message": doc["message"],
            "timestamp": doc["timestamp"]
        })
    # Return the historical array
    return messages

# Define the core WebSocket endpoint that handles the live bidirectional chat
@router.websocket("/ws/{appointment_id}")
async def websocket_endpoint(websocket: WebSocket, appointment_id: int):
    # Formally connect the client and add them to the room in memory
    await manager.connect(websocket, appointment_id)
    try:
        # Enter an infinite event loop holding the connection open
        while True:
            # Await an incoming text frame from this specific client
            data = await websocket.receive_text()
            # Parse the incoming JSON string into a dictionary
            message_data = json.loads(data)
            
            # Extract the "action" verb, defaulting to "send" if missing
            action = message_data.get("action", "send")
            # Grab the MongoDB collection reference
            collection = get_mongo_collection("appointment_chats")
            
            # Handle the specific case where a user clicked 'Delete Message'
            if action == "delete":
                # Extract the ID of the message to delete
                message_id = message_data.get("message_id")
                if collection is not None and message_id:
                    try:
                        # Attempt to physically delete the document from MongoDB using its _id
                        collection.delete_one({"_id": ObjectId(message_id)})
                    except:
                        # Ignore errors like invalid ObjectId strings
                        pass
                
                # Regardless of DB success, broadcast a "delete" event to all clients in the room
                # This tells the React frontend to instantly remove the message bubble from the UI
                await manager.broadcast_to_room({
                    "action": "delete",
                    "message_id": message_id
                }, appointment_id)
                # Skip the rest of the loop and wait for the next message
                continue
            
            # Normal message sending block (action == "send")
            # Extract payload data
            sender_id = message_data.get("sender_id")
            sender_name = message_data.get("sender_name", "Unknown")
            text = message_data.get("message", "")
            
            # Construct the document to be inserted into MongoDB
            doc = {
                "appointment_id": appointment_id,
                "sender_id": sender_id,
                "sender_name": sender_name,
                "message": text,
                # Timestamp using ISO 8601 UTC for universal frontend parsing
                "timestamp": datetime.utcnow().isoformat()
            }
            
            # Save the document to MongoDB for permanent storage
            if collection is not None:
                # Execute the insert
                result = collection.insert_one(doc)
                # Map the newly generated ObjectId back into the dictionary as a standard string "id"
                doc["id"] = str(result.inserted_id)
                # Remove the raw BSON _id because FastAPI/JSON cannot serialize it natively
                del doc["_id"] 
            else:
                # Fallback: if Mongo is down, generate a fake ID so the frontend key= props don't break during the live session
                doc["id"] = "temp-" + datetime.utcnow().isoformat()
            
            # Explicitly mark this payload as a "send" action
            doc["action"] = "send"
            # Broadcast the complete document to everyone in the room, including the sender (acts as delivery confirmation)
            await manager.broadcast_to_room(doc, appointment_id)
            
    # Catch the specific exception raised when a client closes their browser tab or navigates away
    except WebSocketDisconnect:
        # Remove them from the memory manager
        manager.disconnect(websocket, appointment_id)
    # Catch any other unforeseen errors (e.g., malformed JSON parsing errors)
    except Exception as e:
        # Ensure they are removed from memory even if they crashed
        manager.disconnect(websocket, appointment_id)
        # Log the error to the console
        print(f"WebSocket error: {e}")
