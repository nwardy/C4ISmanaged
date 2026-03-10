#!/bin/bash

# Simple local development server for Jira Clone frontend
# Usage: ./dev-server.sh [port]

PORT=${1:-3000}

echo "🚀 Starting Jira Clone development server..."
echo "📂 Serving from: frontend/"
echo "🌐 URL: http://localhost:$PORT/pages/index.html"
echo ""
echo "⚠️  Note: You'll need to configure frontend/config.json with your AWS credentials"
echo "   or deploy the backend first and point to the deployed API."
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

cd frontend

# Check if Python 3 is available
if command -v python3 &> /dev/null; then
    python3 -m http.server $PORT
elif command -v python &> /dev/null; then
    python -m SimpleHTTPServer $PORT
else
    echo "❌ Error: Python is not installed"
    echo "Please install Python or use another method to serve the files"
    exit 1
fi
