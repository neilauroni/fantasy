# Reset Guide for Fantasy Drinking App

This guide shows you how to reset your app's database for a fresh start.

---

## 🔄 Local Development Reset

### Quick Reset (Recommended)

Run the reset script:
```bash
./reset-local.sh
```

This will:
- Delete the local `data/db.json` file
- Give you a fresh database
- Tell you next steps

### Manual Reset

```bash
# Delete the database file
rm data/db.json

# Restart your dev server or visit
# http://localhost:3000/api/init-db
```

---

## 🌐 Production Reset (Vercel)

### Method 1: Using the Admin Reset Endpoint

**Set up the reset secret (one time only):**

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Select your project
3. Go to Settings → Environment Variables
4. Add a new variable:
   - Name: `RESET_SECRET`
   - Value: A secure random string (e.g., `my-super-secret-key-12345`)
   - Environments: Production (and Preview if needed)
5. Click "Save"
6. Redeploy your app: `vercel --prod`

**To reset the database:**

Use curl or visit this URL in your browser:
```bash
curl -X POST "https://your-app.vercel.app/api/admin/reset?secret=YOUR_SECRET_KEY"
```

Or simply visit:
```
https://your-app.vercel.app/api/admin/reset?secret=YOUR_SECRET_KEY
```

**Response:**
```json
{
  "message": "Postgres database reset successfully",
  "mode": "postgres"
}
```

---

### Method 2: Database Dashboard (Postgres)

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Select your project → Storage → Your Postgres Database
3. Click "Query" tab
4. Run these SQL commands:

```sql
-- Clear all data
DELETE FROM drinks;
DELETE FROM players;
DELETE FROM teams;

-- Reset auto-increment IDs to 1
ALTER SEQUENCE drinks_id_seq RESTART WITH 1;
ALTER SEQUENCE players_id_seq RESTART WITH 1;
ALTER SEQUENCE teams_id_seq RESTART WITH 1;
```

---

### Method 3: Delete and Recreate Database

**Complete fresh start:**

1. Vercel Dashboard → Storage → Your Database
2. Settings tab → Delete Database
3. Create Database → Postgres
4. Visit: `https://your-app.vercel.app/api/init-db`

This creates all tables fresh.

---

## 🔐 Security Best Practices

### For the Admin Reset Endpoint:

1. **Always set a strong `RESET_SECRET`** in production
   - Use a random string generator
   - Make it at least 20 characters
   - Don't share it publicly

2. **Keep the secret secure**
   - Never commit it to git
   - Only share with trusted admins
   - Rotate it periodically

3. **Alternative: Remove the endpoint**
   - If you don't need remote reset capability
   - Delete `app/api/admin/reset/route.ts`
   - Use Manual Database method instead

---

## 🆕 Complete Fresh Deployment

If you want to start over with a new Vercel project:

```bash
# 1. Remove Vercel project link
rm -rf .vercel

# 2. Clear local database
rm data/db.json

# 3. Deploy as new project
vercel --prod

# 4. Set up Postgres
# - Create database in Vercel Dashboard
# - Visit /api/init-db

# 5. (Optional) Set RESET_SECRET environment variable
```

---

## 📝 Reset Checklist

### Before Reset:
- [ ] Backup data if needed (export from Vercel Dashboard)
- [ ] Notify users if it's a shared app
- [ ] Confirm you want to delete ALL data

### After Reset:
- [ ] Visit `/api/init-db` to verify tables exist
- [ ] Create test team to verify functionality
- [ ] Clear browser localStorage if experiencing issues:
  - Open browser console (F12)
  - Run: `localStorage.clear()`
  - Refresh page

---

## 🚨 Troubleshooting

### "Database reset failed"
- Check if you have the correct `RESET_SECRET`
- Verify the database exists in Vercel Dashboard
- Check deployment logs: `vercel logs`

### "Tables not found after reset"
- Visit `/api/init-db` to recreate tables
- Check Vercel logs for SQL errors

### "Old data still appearing"
- Clear browser cache and localStorage
- Hard refresh: Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows)
- Check you're hitting the right environment (production vs preview)

---

## 💡 Pro Tips

1. **Test resets in Preview first**
   - Deploy to preview: `vercel`
   - Test reset there before production
   - If it works, reset production

2. **Automate periodic resets** (optional)
   - Use Vercel Cron Jobs
   - Or external services like GitHub Actions
   - Great for demo apps that need daily resets

3. **Backup before major resets**
   - Use Vercel Dashboard to query and download data
   - Or build an export feature in your app

---

## 📞 Need Help?

- Check deployment logs: `vercel logs`
- Vercel docs: [vercel.com/docs](https://vercel.com/docs)
- Open an issue if something's not working

---

**Remember: Resetting deletes ALL data permanently!** ⚠️
