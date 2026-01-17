# Local Database

This directory contains the file-based database for local development.

## db.json

The `db.json` file stores all your local development data:
- Teams
- Players
- Drinks

## Features

✅ **Persists across server restarts** - No more lost data!
✅ **Works just like production** - Same data structure as Postgres
✅ **Easy to reset** - Just delete `db.json` to start fresh
✅ **Human-readable** - JSON format, easy to inspect

## File Structure

```json
{
  "teams": [...],
  "players": [...],
  "drinks": [...],
  "counters": {
    "teamId": 1,
    "playerId": 1,
    "drinkId": 1
  }
}
```

## Reset Database

To start fresh:

```bash
rm data/db.json
# Restart server or visit /api/init-db
```

## Backup Data

To backup your data:

```bash
cp data/db.json data/db-backup.json
```

## Production

On Vercel deployment, the app automatically switches to Vercel Postgres.
This file-based database is only used for local development.
