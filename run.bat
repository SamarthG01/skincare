@echo off
echo Starting Skin Diseases Detection Project...

echo Starting Backend API...
start "Backend API" cmd /k "call backend\venv\Scripts\activate && uvicorn backend.main:app --reload --port 8000"

echo Starting Frontend UI...
start "Frontend UI" cmd /k "cd frontend && npm run dev"

echo Project started! Please check the two new console windows for logs.
