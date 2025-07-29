#!/bin/bash
echo "🚀 Deploying MenuPro updates..."

# Add all changes
git add .

# Commit with timestamp
git commit -m "Update: $(date '+%Y-%m-%d %H:%M:%S')"

# Push to GitHub
git push origin master

# Rebuild and restart
npm run build
pm2 restart deegwa

echo "✅ Deployment complete!"
