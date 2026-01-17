#!/bin/bash

# Fantasy Drinking - Quick Deploy Script

echo "🚀 Fantasy Drinking - Vercel Deployment"
echo "========================================"
echo ""

# Check if vercel is installed
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLI not found. Installing..."
    npm i -g vercel
fi

echo "📦 Building project..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ Build failed! Please fix errors and try again."
    exit 1
fi

echo "✅ Build successful!"
echo ""

# Ask deployment type
echo "Which environment do you want to deploy to?"
echo "1) Preview (testing)"
echo "2) Production"
read -p "Enter choice (1 or 2): " choice

case $choice in
    1)
        echo "🔨 Deploying to preview..."
        vercel
        ;;
    2)
        echo "🚀 Deploying to production..."
        vercel --prod
        ;;
    *)
        echo "❌ Invalid choice. Exiting."
        exit 1
        ;;
esac

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Deployment successful!"
    echo ""
    echo "📋 Next steps:"
    echo "1. Visit your deployment URL"
    echo "2. Go to /api/init-db to initialize the database"
    echo "3. Create your first team!"
    echo ""
    echo "💡 To set up Vercel Postgres:"
    echo "   - Go to Vercel Dashboard → Storage → Create Database → Postgres"
    echo "   - The POSTGRES_URL will be automatically added to your environment"
    echo "   - Visit /api/init-db to create tables"
else
    echo "❌ Deployment failed. Check the error messages above."
    exit 1
fi
