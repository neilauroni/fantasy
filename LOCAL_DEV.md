# Local Development Setup

## You're All Set! 🎉

Your Fantasy Drinking app is configured to run locally **without** needing Docker or Postgres installed.

## How It Works

The app automatically uses **mock database mode** when `POSTGRES_URL` is not set:
- ✅ No Docker required
- ✅ No Postgres installation needed
- ✅ Data stored in memory (resets on server restart)
- ✅ Perfect for testing and development

## Start Developing

1. **Run the development server:**
   ```bash
   npm run dev
   ```

2. **Open the app:**
   Visit [http://localhost:3000](http://localhost:3000)

3. **You'll see:**
   - Sign up flow to create your first team
   - Personal scoring screen to add drinks
   - Live leaderboard with ESPN Fantasy styling

## What You Can Do Now

### Test the Full Flow

1. **Create a Team:**
   - Go to [http://localhost:3000](http://localhost:3000)
   - Enter your name
   - Create a team with 2-3 players

2. **Add Drinks:**
   - Click "Add Drinks" or visit `/score`
   - Tap the quick-add buttons (Beer, Wine, Shot)
   - Watch your points increase

3. **View Leaderboard:**
   - Visit `/dashboard`
   - See team rankings
   - Expand teams to see player breakdowns
   - Watch real-time updates (every 5 seconds)

### Database Mode Indicator

Check which database mode you're using:
- Visit [http://localhost:3000/api/init-db](http://localhost:3000/api/init-db)
- You should see: `"mode": "mock"`

This confirms you're using the mock database (in-memory storage).

## Important Notes

### Data Persistence
- **Mock mode**: Data is lost when you restart the server
- **This is perfect for development** - fresh start every time
- When you deploy to Vercel, it will automatically use real Postgres

### Making Changes

1. Edit any file in the project
2. Next.js auto-reloads (hot reload)
3. Changes appear instantly in browser

### Common Development Tasks

```bash
# Start dev server
npm run dev

# Build for production (test)
npm run build

# Run production build locally
npm run start

# Stop the dev server
# Press Ctrl+C in terminal
```

## File Structure

```
app/
├── api/              # API routes (automatically work with mock DB)
├── dashboard/        # Main leaderboard view
├── score/           # Personal drink tracking
└── signup/          # Team creation flow

lib/
├── db.ts            # Real Postgres database logic
├── mock-db.ts       # Mock in-memory database
└── db-config.ts     # Auto-switches between mock/real DB
```

## Deployment (Later)

When you're happy with local testing:

1. See [DEPLOY.md](DEPLOY.md) for full deployment guide
2. Push to GitHub
3. Deploy to Vercel
4. Add Postgres storage
5. Your app automatically switches from mock → real database

## Troubleshooting

### Port 3000 already in use
```bash
# Kill the process using port 3000
lsof -ti:3000 | xargs kill -9

# Or use a different port
npm run dev -- -p 3001
```

### Module not found errors
```bash
npm install
```

### Need fresh data
Just restart the server - mock database clears automatically.

## Next Steps

1. Test the app locally with mock database
2. Make any customizations you want
3. When ready, follow [DEPLOY.md](DEPLOY.md) to deploy to Vercel
4. Vercel will handle the real database automatically

## Questions?

- Check [README.md](README.md) for feature overview
- See [SETUP.md](SETUP.md) for alternative setup options
- See [DEPLOY.md](DEPLOY.md) for deployment instructions
