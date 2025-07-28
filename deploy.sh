#!/bin/bash
cd /var/www/deegwa-app

echo "Killing processes on port 3000..."
kill -9 $(netstat -tlnp | grep :3000 | awk '{print $7}' | cut -d'/' -f1) 2>/dev/null || true

echo "Resetting git..."
git reset --hard HEAD

echo "Pulling latest changes..."
git pull origin master

echo "Building app..."
npm run build

echo "Starting app..."
PORT=3002 npm start
