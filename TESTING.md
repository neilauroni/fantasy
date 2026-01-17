# Testing Guide

## Complete Flow Test

Follow these steps to test the full app functionality:

### 1. Clear Your Browser Data

**Important**: Since the app uses mock database (resets on server restart) and localStorage (persists in browser), you need to sync them.

**Clear localStorage**:
- Open browser console (F12)
- Go to Application tab → Local Storage
- Clear all items
- Or run: `localStorage.clear()`

**Or use incognito/private window** for a fresh start.

### 2. Create a Team

1. Visit http://localhost:3000
2. You'll be redirected to `/signup`
3. Enter your name (e.g., "Alex")
4. Click "Continue"
5. Enter team name (e.g., "Party Team")
6. Add 1-2 teammates
7. Click "Create Team"

You should be redirected to the dashboard showing your new team with 0 points.

### 3. Add Drinks

From the dashboard, click "Add Drinks" or visit http://localhost:3000/score

**If buttons work**:
- Click Beer/Wine/Shot buttons
- Points should update immediately
- Drink appears in history below

**If buttons are disabled (grayed out)**:
- You'll see a yellow warning box
- "Player Not Found" message
- This means localStorage has an old name

**Fix**: Click "Create Team" in the warning, or clear localStorage and start over.

### 4. View Leaderboard

Visit http://localhost:3000/dashboard

You should see:
- Your team ranked
- Total points displayed
- Click team row to expand
- See individual player breakdowns

## Common Issues & Fixes

### Issue: "Add Drink" Buttons Disabled

**Cause**: Player name in localStorage doesn't match any player in database.

**Why this happens**:
- You created a team before
- Server restarted (mock DB cleared)
- But localStorage still has old name

**Fix**:
```javascript
// In browser console (F12)
localStorage.clear()
```

Then create a new team.

### Issue: "Player Not Found" Warning

**Cause**: Same as above - localStorage has a name that doesn't exist in the database.

**Fix**: Click "Create Team" button in the yellow warning box.

### Issue: Drinks Not Appearing

**Check**:
1. Open browser console (F12) - any errors?
2. Check Network tab - is API call successful?
3. Are buttons disabled (grayed out)?

**Debug**:
```javascript
// In browser console
localStorage.getItem('playerName') // What name is saved?
```

Visit `/api/players` - does your name appear in the list?

### Issue: Data Disappeared After Restart

**This is normal!** Mock database uses in-memory storage:
- ✅ Perfect for development
- ✅ Fresh start each server restart
- ❌ Data not persistent

To keep data: Deploy to Vercel with Postgres (see [DEPLOY.md](DEPLOY.md))

## Testing Each Feature

### Test Sign Up Flow
1. Visit http://localhost:3000/signup
2. Test validation:
   - Try continuing without name (button disabled ✓)
   - Try creating team without teammates (button disabled ✓)
   - Add valid data - team should be created

### Test Personal Scoring
1. Go to http://localhost:3000/score
2. Check player info shows correctly
3. Click each drink type:
   - Beer → +1 point
   - Wine → +2 points
   - Shot → +3 points
4. Verify drink appears in history
5. Verify points update in stats box

### Test Dashboard
1. Go to http://localhost:3000/dashboard
2. Create multiple teams (use incognito for different users)
3. Teams should rank by points
4. Click team row to expand/collapse
5. See individual player stats
6. Auto-refreshes every 5 seconds

## API Endpoint Testing

### Check Database Mode
```bash
curl http://localhost:3000/api/init-db
```

Should return:
```json
{
  "message": "Mock database initialized (in-memory storage)",
  "mode": "mock"
}
```

### List All Teams
```bash
curl http://localhost:3000/api/teams
```

### List All Players
```bash
curl http://localhost:3000/api/players
```

### Create a Team
```bash
curl -X POST http://localhost:3000/api/teams \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Team","players":["Alice","Bob"]}'
```

### Add a Drink
```bash
curl -X POST http://localhost:3000/api/drinks \
  -H "Content-Type: application/json" \
  -d '{"player_id":1,"drink_type":"beer"}'
```

## Quick Reset

**To start fresh**:

1. **Clear browser data**:
   ```javascript
   // In browser console
   localStorage.clear()
   ```

2. **Restart server** (clears mock DB):
   ```bash
   # In terminal: Ctrl+C
   npm run dev
   ```

3. **Visit app**: http://localhost:3000

Now you have a completely fresh start!

## Troubleshooting Workflow

If something isn't working:

1. **Check browser console** (F12 → Console tab)
   - Any errors?
   - What do they say?

2. **Check Network tab** (F12 → Network tab)
   - Click the failing action
   - Look at API requests
   - Are they returning 200 (success) or errors?

3. **Check terminal/server logs**
   - Look for error messages
   - API request logs

4. **Try fresh start**:
   ```javascript
   localStorage.clear() // In browser
   ```
   ```bash
   # Ctrl+C then
   npm run dev
   ```

## Expected Behavior

### Working Correctly

✅ Home redirects to signup
✅ Can create team with 2-3 players
✅ Dashboard shows team with 0 points
✅ Score page shows player name and stats
✅ Drink buttons are clickable (not grayed out)
✅ Clicking drink adds points immediately
✅ Drink appears in history
✅ Dashboard updates with new points
✅ Can expand teams to see player breakdowns

### Known Limitations (Mock DB)

⚠️ Data lost on server restart
⚠️ Need to clear localStorage after restart
⚠️ No data persistence
⚠️ Single-session testing

**Solution**: Deploy to Vercel for real database (see [DEPLOY.md](DEPLOY.md))

## Next Steps

Once everything works locally:
1. Customize as needed
2. Test thoroughly
3. Follow [DEPLOY.md](DEPLOY.md) to deploy to Vercel
4. Get real Postgres database
5. Share with friends!

---

**Most Common Fix**: `localStorage.clear()` in browser console + restart server
