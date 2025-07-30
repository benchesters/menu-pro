#!/bin/bash
echo "🚀 Deploying MenuPro updates..."

# Add all changes
git add .

# Commit with timestamp
git commit -m "Update: $(date '+%Y-%m-%d %H:%M:%S')"

# Push to GitHub
git push origin master

# DEVELOPMENT MODE - Fast reload
echo "🔄 Starting in development mode (fast reload)..."
pm2 stop deegwa 2>/dev/null || true
pm2 start npm --name "deegwa" -- run dev

# PRODUCTION MODE - Full build (commented out)
# npm run build
# pm2 restart deegwa

echo "✅ Deployment complete! Running in DEVELOPMENT mode."
echo "⚡ Changes will auto-reload - no rebuild needed!"