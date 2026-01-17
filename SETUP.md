# Setup Guide

## Quick Start - Two Options

### Option 1: Deploy to Vercel First (Recommended)

This is the easiest way to get started since Vercel will handle the database for you.

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin your-github-repo-url
   git push -u origin main
   ```

2. **Deploy to Vercel:**
   - Go to [vercel.com](https://vercel.com)
   - Click "Add New" → "Project"
   - Import your GitHub repository
   - Click "Deploy"

3. **Add Postgres Database:**
   - In your Vercel project dashboard, go to the "Storage" tab
   - Click "Create Database" → "Postgres"
   - Click "Create" (this automatically adds environment variables)

4. **Initialize the Database:**
   - Visit `https://your-app.vercel.app/api/init-db`
   - You should see: `{"message":"Database initialized successfully"}`

5. **Use the App:**
   - Visit `https://your-app.vercel.app`
   - Create your team and start tracking drinks!

6. **Optional - Run Locally with Production DB:**
   - In Vercel dashboard, go to Settings → Environment Variables
   - Download the `.env.local` file
   - Place it in your project root
   - Run `npm run dev`

### Option 2: Local Development with Docker Postgres

If you want to develop locally first, you'll need a local Postgres instance.

1. **Install and Run Postgres with Docker:**
   ```bash
   docker run --name fantasy-postgres \
     -e POSTGRES_USER=fantasy_user \
     -e POSTGRES_PASSWORD=fantasy_pass \
     -e POSTGRES_DB=fantasy_drinking \
     -p 5432:5432 \
     -d postgres:16
   ```

2. **Update `.env.local`:**
   ```bash
   POSTGRES_URL="postgresql://fantasy_user:fantasy_pass@localhost:5432/fantasy_drinking"
   POSTGRES_PRISMA_URL="postgresql://fantasy_user:fantasy_pass@localhost:5432/fantasy_drinking"
   POSTGRES_URL_NO_SSL="postgresql://fantasy_user:fantasy_pass@localhost:5432/fantasy_drinking"
   POSTGRES_URL_NON_POOLING="postgresql://fantasy_user:fantasy_pass@localhost:5432/fantasy_drinking"
   POSTGRES_USER="fantasy_user"
   POSTGRES_HOST="localhost"
   POSTGRES_PASSWORD="fantasy_pass"
   POSTGRES_DATABASE="fantasy_drinking"
   ```

3. **Install Dependencies:**
   ```bash
   npm install
   ```

4. **Start the Development Server:**
   ```bash
   npm run dev
   ```

5. **Initialize the Database:**
   - Visit `http://localhost:3000/api/init-db`
   - You should see: `{"message":"Database initialized successfully"}`

6. **Use the App:**
   - Visit `http://localhost:3000`
   - Create your team and start tracking drinks!

## Troubleshooting

### Error: "missing_connection_string"
- Make sure you have a `.env.local` file with valid `POSTGRES_URL`
- If using Vercel, download the environment variables from the dashboard
- If using local Postgres, make sure Docker is running and the connection string is correct

### Error: "Cannot find module 'autoprefixer'"
- Run `npm install` to install all dependencies

### Database Already Initialized
- If you see table already exists errors, that's fine - the database is already set up
- You can safely ignore these errors or drop the tables and re-run `/api/init-db`

### Connection Refused
- If using Docker, make sure the container is running: `docker ps`
- Start it if needed: `docker start fantasy-postgres`

## Project Structure

```
app/
├── api/              # API routes
├── dashboard/        # Leaderboard view
├── score/           # Personal scoring
└── signup/          # Onboarding flow

lib/
└── db.ts            # Database utilities
```

## Environment Variables

All Postgres environment variables are automatically set by Vercel when you add the Postgres storage. The most important one is:

- `POSTGRES_URL` - Main connection string for the database

## Next Steps

After setup:
1. Create your first team at `/signup`
2. Add drinks at `/score`
3. View the leaderboard at `/dashboard`
4. Share the app URL with teammates to join!
