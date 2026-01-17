# START HERE 👋

Welcome to your Fantasy Drinking app! This guide will get you started in 30 seconds.

## Quick Start (Local Development)

Your app is **already configured** to run locally without needing Docker or Postgres!

```bash
npm run dev
```

Then visit: **[http://localhost:3000](http://localhost:3000)**

That's it! The app uses in-memory storage for local development.

## What Just Happened?

✅ App started in **mock database mode**
✅ No database setup needed
✅ Ready to test all features
✅ Data resets on server restart (perfect for development)

## Test It Out

1. **Create a team** - Add your name and 2-3 teammates
2. **Add drinks** - Use the quick-add buttons (Beer/Wine/Shot)
3. **View leaderboard** - See team rankings and player stats

## Current Status

- ✅ **Local Development**: Ready (using mock database)
- ⏳ **Production Deploy**: Not yet (see below)

## When You're Ready to Deploy

Follow these guides in order:

1. **[LOCAL_DEV.md](LOCAL_DEV.md)** - Understanding local development (you're here!)
2. **[DEPLOY.md](DEPLOY.md)** - Deploy to Vercel with real database
3. **[README.md](README.md)** - Full feature documentation

## Your App Features

- ESPN Fantasy-inspired dark theme
- Team creation (2-3 players per team)
- Quick drink scoring (Beer=1pt, Wine=2pts, Shot=3pts)
- Live leaderboard with expandable team breakdowns
- Personal stats and drink history
- Real-time updates every 5 seconds
- Mobile-responsive design

## Tech Stack

- **Framework**: Next.js 15 + TypeScript
- **Styling**: TailwindCSS (ESPN theme)
- **Database**: Mock (local) → Vercel Postgres (production)
- **Hosting**: Vercel (when deployed)

## File Structure

```
fantasy/
├── START_HERE.md        ← You are here!
├── LOCAL_DEV.md         ← Local development guide
├── DEPLOY.md            ← Deployment to Vercel
├── README.md            ← Full documentation
├── app/                 ← Next.js pages & API routes
├── lib/                 ← Database logic
└── package.json         ← Dependencies
```

## Next Steps

### Option A: Keep Testing Locally
- Make changes to the code
- Test features with mock database
- Perfect for development and customization

### Option B: Deploy to Production
- Follow [DEPLOY.md](DEPLOY.md)
- Push to GitHub
- Deploy to Vercel
- Add real Postgres database

## Database Modes

Your app intelligently switches between two modes:

| Mode | When | Storage | Data Persistence |
|------|------|---------|------------------|
| **Mock** | Local dev (default) | In-memory | Lost on restart |
| **Postgres** | Production (Vercel) | Real database | Permanent |

You don't need to do anything - it switches automatically based on environment variables!

## Troubleshooting

**Server won't start?**
```bash
npm install
npm run dev
```

**Port 3000 in use?**
```bash
npm run dev -- -p 3001
```

**Want to check database mode?**
Visit: [http://localhost:3000/api/init-db](http://localhost:3000/api/init-db)

## Questions?

All documentation is in this folder:
- **LOCAL_DEV.md** - Local development details
- **DEPLOY.md** - Deployment walkthrough
- **README.md** - Complete feature list
- **SETUP.md** - Alternative setup options

## Ready to Deploy?

When you're happy with local testing:

1. Push code to GitHub
2. Import to Vercel
3. Add Postgres storage
4. Your app goes live with real database!

See **[DEPLOY.md](DEPLOY.md)** for step-by-step instructions.

---

**Need help?** Check the other documentation files or open an issue!

**Happy coding!** 🍺🍷🥃
