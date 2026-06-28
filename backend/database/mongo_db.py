import os
from pymongo import MongoClient
from dotenv import load_dotenv

env_path = os.path.join(os.path.dirname(__file__), '..', '.env')
load_dotenv(env_path)

MONGODB_URL = os.getenv("MONGODB_URL")

try:
    client = MongoClient(MONGODB_URL, serverSelectionTimeoutMS=3000)
    # Force a connection attempt to fail fast if unreachable
    client.server_info()
    # The database name will be 'skindisease'
    db = client.skindisease
    chat_messages_collection = db.chat_messages
    print("Successfully connected to MongoDB.")
except Exception as e:
    print(f"Error connecting to MongoDB: {e}")
    client = None
    db = None
    chat_messages_collection = None
def get_mongo_collection(collection_name="chat_messages"):
    if db is not None:
        return db[collection_name]
    return None
