# Quick Start Guide

## Current Status

The app is ready to deploy! Here's what to do next:

## Option 1: Deploy to Vercel (Easiest - 5 minutes)

1. **Create a GitHub repository** (if you haven't already):
   ```bash
   git init
   git add .
   git commit -m "Initial Fantasy Drinking app"
   ```
   Then create a repo on GitHub and push:
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/fantasy-drinking.git
   git branch -M main
   git push -u origin main
   ```

2. **Deploy to Vercel**:
   - Go to https://vercel.com/new
   - Import your GitHub repository
   - Click "Deploy" (no configuration needed!)

3. **Add Database**:
   - After deployment, go to your project dashboard
   - Click "Storage" tab → "Create Database" → "Postgres"
   - Click "Create" (this auto-configures all environment variables)

4. **Initialize Database**:
   - Visit: `https://your-app-name.vercel.app/api/init-db`
   - You should see: `{"message":"Database initialized successfully"}`

5. **Done!** Visit your app and create your first team!

## Option 2: Local Development with Docker

**Prerequisites**: Docker installed

1. **Start Postgres**:
   ```bash
   docker run --name fantasy-postgres \
     -e POSTGRES_USER=fantasy_user \
     -e POSTGRES_PASSWORD=fantasy_pass \
     -e POSTGRES_DB=fantasy_drinking \
     -p 5432:5432 \
     -d postgres:16
   ```

2. **Configure Environment**:
   Edit `.env.local` and replace with:
   ```
   POSTGRES_URL="postgresql://fantasy_user:fantasy_pass@localhost:5432/fantasy_drinking"
   ```

3. **Install & Run**:
   ```bash
   npm install
   npm run dev
   ```

4. **Initialize Database**:
   - Visit: `http://localhost:3000/api/init-db`
   - Should see: `{"message":"Database initialized successfully"}`

5. **Use the App**:
   - Visit: `http://localhost:3000`

## Troubleshooting

### "missing_connection_string" Error
- You need to configure database credentials
- **Easiest fix**: Deploy to Vercel first (Option 1 above)
- **Local fix**: Follow Option 2 above

### "Cannot find module 'autoprefixer'"
```bash
npm install
```

### Database connection refused (Docker)
```bash
docker ps  # Check if container is running
docker start fantasy-postgres  # Start it if needed
```

## What You Get

- ✅ **Sign-up flow**: Create teams with 2-3 players
- ✅ **Quick scoring**: Tap buttons to log drinks (Beer=1pt, Wine=2pts, Shot=3pts)
- ✅ **Live leaderboard**: ESPN Fantasy-style rankings
- ✅ **Team breakdowns**: Expandable rows showing each player's stats
- ✅ **Drink history**: Track all drinks with timestamps
- ✅ **Real-time updates**: Auto-refreshes every 5 seconds
- ✅ **Dark theme**: ESPN-inspired design
- ✅ **Mobile-first**: Responsive for phones and tablets

## Recommended: Vercel First

The easiest path is:
1. Deploy to Vercel (5 min)
2. Use the live app
3. If you want to develop features later, download the `.env.local` from Vercel dashboard

This avoids local database setup entirely!
