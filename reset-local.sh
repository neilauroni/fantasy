#!/bin/bash

# Reset Local Development Database

echo "🔄 Resetting local database..."

# Remove local database file
if [ -f "data/db.json" ]; then
    rm data/db.json
    echo "✅ Removed data/db.json"
else
    echo "ℹ️  No database file found (already clean)"
fi

# Check if dev server is running
if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
    echo ""
    echo "⚠️  Dev server is still running on port 3000"
    echo "   The database will be recreated when you visit the app"
    echo "   Or restart the server with: npm run dev"
else
    echo ""
    echo "💡 Start your dev server with: npm run dev"
    echo "   Then visit http://localhost:3000/api/init-db"
fi

echo ""
echo "✨ Local database reset complete!"
