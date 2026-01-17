# Fantasy Drinking

A web app to track and compete with your drinking team using ESPN Fantasy-style leaderboards.

## 🚀 Quick Start

**New here?** See **[START_HERE.md](START_HERE.md)** for a 30-second quick start!

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) - No database setup needed!

---

## Features

- Team creation and management (2-3 players per team)
- Quick-add drink scoring (Beer/Seltzer = 1pt, Wine = 2pts, Shot = 3pts)
- Real-time leaderboard with team rankings
- Expandable team breakdowns showing individual player stats
- Personal drink history tracking
- ESPN Fantasy-inspired dark theme design

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: TailwindCSS with custom ESPN-inspired theme
- **Database**: Vercel Postgres
- **Hosting**: Vercel

## Quick Start

**RECOMMENDED: Deploy to Vercel first, then develop locally if needed.**

See [SETUP.md](SETUP.md) for detailed instructions.

### Quick Deploy to Vercel

1. Push to GitHub and import to Vercel
2. Add Vercel Postgres storage in your project dashboard
3. Deploy (environment variables are added automatically)
4. Visit `/api/init-db` to initialize database tables
5. Start using the app!

### Local Development

1. Install dependencies:
```bash
npm install
```

2. Get database credentials:
   - **Option A**: Deploy to Vercel first, then download `.env.local` from dashboard
   - **Option B**: Run local Postgres with Docker (see [SETUP.md](SETUP.md))

3. Initialize the database:
   - Start dev server: `npm run dev`
   - Visit `http://localhost:3000/api/init-db`

4. Open [http://localhost:3000](http://localhost:3000)

## Database Schema

### Teams Table
- `id`: Serial primary key
- `name`: Team name
- `created_at`: Timestamp

### Players Table
- `id`: Serial primary key
- `name`: Player name
- `team_id`: Foreign key to teams

### Drinks Table
- `id`: Serial primary key
- `player_id`: Foreign key to players
- `drink_type`: Type of drink (beer, wine, shot)
- `points`: Points value (1, 2, or 3)
- `timestamp`: When the drink was logged

## Deployment to Vercel

1. Push your code to a Git repository (GitHub, GitLab, or Bitbucket)

2. Import the project to Vercel:
   - Go to [vercel.com](https://vercel.com)
   - Click "Add New" → "Project"
   - Import your repository

3. Add Vercel Postgres:
   - In your Vercel project dashboard, go to the "Storage" tab
   - Click "Create Database" → "Postgres"
   - Follow the prompts to create your database
   - Environment variables will be automatically added

4. Deploy:
   - Vercel will automatically deploy your app
   - After deployment, visit `https://your-app.vercel.app/api/init-db` to initialize the database

## Usage

1. **Sign Up**: Create your player profile and team (or join an existing team)
2. **Score**: Use the personal scoring screen to log drinks with quick-add buttons
3. **Compete**: View the live leaderboard to see team rankings and player breakdowns
4. **Track**: Monitor your personal stats and drink history

## API Routes

- `GET /api/init-db` - Initialize database tables
- `GET /api/teams` - Get all teams with points
- `POST /api/teams` - Create a new team
- `GET /api/teams/[id]` - Get team details with players
- `GET /api/players` - Get all players with stats
- `GET /api/players/[id]` - Get player details
- `POST /api/drinks` - Log a new drink
- `GET /api/drinks/[playerId]` - Get drink history for a player

## Color Scheme

The app uses an ESPN Fantasy-inspired dark theme:
- Dark background: `#1a1a1a`
- Darker background: `#0f0f0f`
- Gray tones: `#2a2a2a`, `#3a3a3a`
- Accent orange: `#ff6b00`
- Success green: `#00c853`
- Info blue: `#2196f3`

## License

MIT
