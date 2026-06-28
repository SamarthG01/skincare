import os
import base64
from openai import OpenAI
from dotenv import load_dotenv

env_path = os.path.join(os.path.dirname(__file__), '.env')
load_dotenv(env_path, override=True)

api_key = os.getenv("NVIDIA_API_KEY")
print(f"Loaded API Key: {api_key[:10]}...{api_key[-5:]}" if api_key else "No API Key found!")

client = OpenAI(
    base_url="https://integrate.api.nvidia.com/v1",
    api_key=api_key,
    timeout=60.0
)

print("Sending request to NVIDIA...")
try:
    completion = client.chat.completions.create(
        model="meta/llama-3.2-90b-vision-instruct",
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Is this an image of human skin? Answer ONLY with yes or no, nothing else."},
                    {"type": "image_url", "image_url": {"url": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="}}
                ]
            }
        ],
        max_tokens=10,
        temperature=0.0
    )
    print("Response Received:")
    print(completion.choices[0].message.content)
except Exception as e:
    import traceback
    traceback.print_exc()
