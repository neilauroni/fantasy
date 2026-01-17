# ✅ File-Based Database - Data Persists Now!

I've replaced the in-memory mock database with a **file-based database** that persists data across server restarts.

## What Changed

### Before (In-Memory Mock)
- ❌ Data lost on server restart
- ❌ Lost data when switching branches
- ❌ Had to recreate teams every time

### After (File-Based)
- ✅ **Data persists** across server restarts
- ✅ **Works just like production** Postgres
- ✅ **Human-readable** JSON file
- ✅ **Easy to reset** when needed
- ✅ **No database installation** required

## How It Works

All your data is stored in: **`data/db.json`**

```json
{
  "teams": [
    { "id": 1, "name": "Party Team", "created_at": "..." }
  ],
  "players": [
    { "id": 1, "name": "Neil", "team_id": 1 }
  ],
  "drinks": [
    { "id": 1, "player_id": 1, "drink_type": "beer", "points": 1, "timestamp": "..." }
  ],
  "counters": {
    "teamId": 2,
    "playerId": 2,
    "drinkId": 2
  }
}
```

## Test It Now

1. **Clear localStorage** (fresh start):
   ```javascript
   localStorage.clear()
   ```

2. **Visit the app**: http://localhost:3000

3. **Create a team**:
   - Enter your name
   - Create team with teammates
   - Should see success!

4. **Add drinks**:
   - Go to score page
   - Click drink buttons
   - Points should work!

5. **Restart server**:
   ```bash
   # Press Ctrl+C
   npm run dev
   ```

6. **Data is still there!**
   - Visit dashboard
   - Your team and drinks persist! 🎉

## Viewing Your Data

Open `data/db.json` in your editor to see all your data:

```bash
# View the database file
cat data/db.json

# Pretty print
cat data/db.json | python3 -m json.tool
```

## Resetting Data

When you want to start fresh:

### Option 1: Delete the file
```bash
rm data/db.json
```

The app will recreate it automatically.

### Option 2: Edit manually
Open `data/db.json` and modify the data directly.

## Benefits

### 1. Persistent Data
- ✅ Create teams once, use forever
- ✅ Test scoring over multiple days
- ✅ Share database file with teammates

### 2. Just Like Production
- ✅ Same data structure as Postgres
- ✅ Same IDs and relationships
- ✅ Easy transition to deployment

### 3. Easy Debugging
- ✅ Inspect data anytime
- ✅ Modify data manually if needed
- ✅ Backup/restore easily

### 4. No localStorage Sync Issues
- ✅ Database is source of truth
- ✅ localStorage used for convenience only
- ✅ Can clear localStorage without losing data

## File Location

```
fantasy/
├── data/
│   ├── db.json          ← Your database
│   └── README.md        ← Database docs
├── lib/
│   ├── file-db.ts       ← File database implementation
│   ├── mock-db.ts       ← Old in-memory (not used)
│   └── db.ts            ← Postgres (for production)
```

## Automatic Switching

The app automatically uses the right database:

**Local Development**:
```
No POSTGRES_URL → File database (data/db.json)
```

**Production (Vercel)**:
```
POSTGRES_URL set → Real Postgres database
```

Same code, different storage!

## Server Logs

Now when you start the server, you'll see:

```
📁 Using FILE DATABASE (data/db.json) for local development
💾 Data persists across server restarts
💡 To use real Postgres, set POSTGRES_URL in .env.local
```

## Sharing Data

Want to share your test data with someone?

```bash
# Send them your database file
cp data/db.json /path/to/share/

# They copy it to their data folder
cp ~/Downloads/db.json data/
```

## Deployment

When you deploy to Vercel:
- ✅ Automatically uses Vercel Postgres
- ✅ File database not used in production
- ✅ `data/` folder ignored (see .gitignore)

## Quick Commands

```bash
# View database
cat data/db.json

# Reset database
rm data/db.json

# Backup database
cp data/db.json data/db-backup-$(date +%Y%m%d).json

# Restore backup
cp data/db-backup-20260116.json data/db.json
```

## Troubleshooting

### Database file not found
- It will be created automatically on first use
- Visit `/api/init-db` to initialize

### Data seems wrong
- Check `data/db.json` contents
- Delete and restart to reset

### Want in-memory again
- Not recommended, but you can restore `mock-db.ts` changes

## Next Steps

1. **Test it!** Create teams and add drinks
2. **Restart server** - data persists
3. **Deploy to Vercel** - switches to Postgres automatically

---

**Your data now persists! No more lost teams after restart.** 🎉
