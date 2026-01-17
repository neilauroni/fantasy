# Deployment Guide

This guide shows how to deploy your Fantasy Drinking app to Vercel after testing locally.

## Current Setup

Your app is configured to work in two modes:
- **Mock Database** (local development) - Uses in-memory storage, no Postgres needed
- **Postgres** (production) - Uses Vercel Postgres when deployed

## Step 1: Test Locally (Already Done!)

The app is ready to run locally with mock database:

```bash
npm run dev
```

Visit `http://localhost:3000` and the app will automatically use in-memory storage.

## Step 2: Initialize Git Repository

```bash
git init
git add .
git commit -m "Initial commit - Fantasy Drinking app"
```

## Step 3: Push to GitHub

1. Create a new repository on GitHub (don't initialize with README)
2. Connect and push:

```bash
git remote add origin https://github.com/YOUR_USERNAME/fantasy-drinking.git
git branch -M main
git push -u origin main
```

## Step 4: Deploy to Vercel

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click "Add New" → "Project"
3. Import your GitHub repository
4. Vercel will auto-detect Next.js - no configuration needed
5. Click "Deploy"

Your app will deploy, but it will still use mock database in production (which resets on restart).

## Step 5: Add Vercel Postgres

1. In your Vercel project dashboard, click "Storage" tab
2. Click "Create Database"
3. Select "Postgres"
4. Click "Create"
5. Vercel automatically adds all required environment variables

## Step 6: Initialize Production Database

After adding Postgres:

1. Wait for deployment to complete (should auto-deploy after adding storage)
2. Visit: `https://your-app-name.vercel.app/api/init-db`
3. You should see:
   ```json
   {
     "message": "Database initialized successfully",
     "mode": "postgres"
   }
   ```

If you see `"mode": "mock"`, redeploy the app (sometimes environment variables need a redeploy).

## Step 7: Done!

Your app is now live with persistent Postgres storage!
- Visit `https://your-app-name.vercel.app`
- Create teams and start tracking drinks
- Share the URL with friends

## Developing After Deployment

### Option A: Continue with Mock DB Locally
Just keep using `npm run dev` - your local changes won't affect production data.

### Option B: Use Production DB Locally
1. In Vercel dashboard, go to Settings → Environment Variables
2. Click the three dots → "Download Development .env"
3. Save as `.env.local` in your project root
4. Run `npm run dev`

Now your local app connects to the production database.

## Troubleshooting

### App still shows "mode: mock" in production
- Ensure Postgres storage is added in Vercel dashboard
- Redeploy the app: `Settings → Deployments → Redeploy`

### Database connection errors
- Verify environment variables are set in Vercel
- Check Postgres is active in Storage tab

### Local changes not appearing in production
- Commit changes: `git add . && git commit -m "Update"`
- Push to GitHub: `git push`
- Vercel auto-deploys from GitHub

## Switching Between Modes

The app automatically detects which mode to use:
- **No POSTGRES_URL** = Mock database (in-memory)
- **POSTGRES_URL set** = Real Postgres database

This means:
- Local dev uses mock by default (fast, no setup)
- Production uses Postgres (persistent, reliable)
- Easy to switch by setting/unsetting POSTGRES_URL

## Next Steps

After deploying:
- Customize team colors in [tailwind.config.ts](tailwind.config.ts)
- Add more drink types in API routes
- Customize scoring rules
- Add player avatars or profile pictures
- Create weekly/monthly leaderboards
