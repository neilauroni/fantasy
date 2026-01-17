# Troubleshooting Guide

Common issues and solutions for Fantasy Drinking app.

## Issue: Page Stuck on "Loading..."

**Problem**: Browser shows "Loading..." and never redirects.

**Solution**: This was fixed! The app now uses server-side redirects.

**If you still see this**:
1. Hard refresh: `Cmd+Shift+R` (Mac) or `Ctrl+Shift+R` (Windows)
2. Clear browser cache
3. Restart dev server: `Ctrl+C` then `npm run dev`

## Issue: Port 3000 Already in Use

**Problem**: `Error: listen EADDRINUSE: address already in use :::3000`

**Solution**:
```bash
# Kill the process using port 3000
lsof -ti:3000 | xargs kill -9

# Or use a different port
npm run dev -- -p 3001
```

## Issue: Module Not Found Errors

**Problem**: `Error: Cannot find module 'autoprefixer'` or similar

**Solution**:
```bash
# Clean install
rm -rf node_modules package-lock.json
npm install
```

## Issue: Database Connection Error

**Problem**: API returns database connection errors

**Check Database Mode**:
Visit http://localhost:3000/api/init-db

**Should see**:
```json
{
  "message": "Mock database initialized (in-memory storage)",
  "mode": "mock"
}
```

**If you see "mode: postgres"** but get connection errors:
1. You have `POSTGRES_URL` set in `.env.local`
2. Either provide valid Postgres credentials
3. Or comment out `POSTGRES_URL` to use mock database

## Issue: Changes Not Appearing

**Problem**: Code changes don't show up in browser

**Solutions**:
1. Check terminal for compilation errors
2. Hard refresh browser: `Cmd+Shift+R` (Mac) or `Ctrl+Shift+R` (Windows)
3. Restart dev server: `Ctrl+C` then `npm run dev`
4. Clear Next.js cache: `rm -rf .next` then `npm run dev`

## Issue: Build Errors

**Problem**: `npm run build` fails

**Common causes**:
1. TypeScript errors - check terminal output
2. Missing dependencies - run `npm install`
3. Syntax errors - check the file mentioned in error

**Solution**:
```bash
# Clean build
rm -rf .next
npm run build
```

## Issue: Styles Not Loading

**Problem**: Page appears unstyled (no dark theme, wrong colors)

**Solution**:
1. Check that `globals.css` is imported in `layout.tsx`
2. Verify Tailwind config exists
3. Clear cache and rebuild:
```bash
rm -rf .next
npm run dev
```

## Issue: Data Disappears After Restart

**Problem**: Teams and drinks are lost when server restarts

**This is normal in mock database mode!**

Mock database uses in-memory storage:
- ✅ Perfect for development
- ✅ Fresh start each time
- ❌ Data not persistent

**To persist data**:
Deploy to Vercel with Postgres (see [DEPLOY.md](DEPLOY.md))

## Issue: API Returns 404

**Problem**: API endpoints return 404 errors

**Check**:
1. Server is running: `npm run dev`
2. Correct URL: http://localhost:3000/api/teams
3. Check terminal for API route compilation

**Solution**:
```bash
# Restart server
Ctrl+C
npm run dev
```

## Issue: TypeScript Errors

**Problem**: Red squiggly lines in editor

**Usually safe to ignore in development**

**To fix**:
```bash
# Type check
npm run build

# If legitimate errors, fix them in the code
```

## Issue: React Hydration Errors

**Problem**: Console shows hydration mismatch warnings

**Common with localStorage** (used in this app for player names)

**Safe to ignore** - doesn't affect functionality

**To reduce warnings**:
- Clear browser localStorage
- Hard refresh page

## Issue: Can't Access from Other Devices

**Problem**: Want to test on phone but can't connect

**Solution**:
1. Check terminal for Network URL (e.g., `http://10.0.0.128:3000`)
2. Use that URL on other devices on same WiFi
3. Make sure firewall allows port 3000

## Issue: Vercel Deployment Fails

**Problem**: Deploy to Vercel fails or shows errors

**Solutions**:
1. Check build works locally: `npm run build`
2. Ensure all files are committed to Git
3. Check Vercel build logs for specific error
4. Verify environment variables are set (after adding Postgres)

See [DEPLOY.md](DEPLOY.md) for detailed deployment guide.

## Issue: Production Uses Mock DB

**Problem**: Deployed app shows `"mode": "mock"` at `/api/init-db`

**Solution**:
1. Verify Postgres is added in Vercel dashboard (Storage tab)
2. Check environment variables are set (Settings → Environment Variables)
3. Redeploy: `Deployments → Redeploy`
4. Visit `/api/init-db` again - should show `"mode": "postgres"`

## Getting More Help

1. Check server logs in terminal
2. Check browser console (F12 → Console tab)
3. Review documentation:
   - [README.md](README.md) - Full documentation
   - [LOCAL_DEV.md](LOCAL_DEV.md) - Local development
   - [DEPLOY.md](DEPLOY.md) - Deployment guide

## Common Commands

```bash
# Start dev server
npm run dev

# Stop server
Ctrl+C (in terminal)

# Clean install
rm -rf node_modules package-lock.json
npm install

# Clear Next.js cache
rm -rf .next

# Build for production
npm run build

# Check for updates
npm outdated
```

## Still Having Issues?

1. Check terminal output for errors
2. Check browser console (F12)
3. Try the clean install process above
4. Review the specific error message
5. Check if issue is documented here

---

Most issues are solved by:
1. Restarting the dev server
2. Hard refreshing the browser
3. Clearing the cache (`rm -rf .next`)
