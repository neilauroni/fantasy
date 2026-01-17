# Vercel Deployment Guide for Fantasy Drinking

## Prerequisites

1. **Vercel Account**: Sign up at [vercel.com](https://vercel.com)
2. **GitHub Account**: (Optional but recommended) for easier deployments
3. **Vercel CLI**: Install with `npm i -g vercel`

---

## Deployment Options

### Option 1: Deploy via Vercel CLI (Fastest)

1. **Install Vercel CLI** (if not already installed):
   ```bash
   npm i -g vercel
   ```

2. **Login to Vercel**:
   ```bash
   vercel login
   ```

3. **Deploy from your project directory**:
   ```bash
   vercel
   ```

   Follow the prompts:
   - Set up and deploy? **Y**
   - Which scope? Select your account
   - Link to existing project? **N**
   - What's your project's name? **fantasy-drinking** (or whatever you prefer)
   - In which directory is your code located? **./**
   - Want to modify settings? **N**

4. **Set up Production Database**:
   ```bash
   vercel
   ```
   Then when prompted, choose **Production**

---

### Option 2: Deploy via GitHub (Recommended for continuous deployment)

1. **Create a GitHub repository**:
   - Go to [github.com/new](https://github.com/new)
   - Name: `fantasy-drinking`
   - Click "Create repository"

2. **Push your code to GitHub**:
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/fantasy-drinking.git
   git branch -M main
   git push -u origin main
   ```

3. **Import to Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new)
   - Click "Import Git Repository"
   - Select your `fantasy-drinking` repository
   - Click "Import"
   - Framework Preset: **Next.js** (auto-detected)
   - Click "Deploy"

---

## Setting Up Vercel Postgres

Your app is configured to automatically use Vercel Postgres in production. Here's how to set it up:

### 1. Create Postgres Database

1. Go to your project in Vercel Dashboard
2. Click on **"Storage"** tab
3. Click **"Create Database"**
4. Select **"Postgres"**
5. Choose a region (closest to your users)
6. Click **"Create"**

### 2. Connect Database to Project

Vercel automatically adds the `POSTGRES_URL` environment variable to your project. Your app will detect this and switch from file-based to Postgres automatically!

### 3. Initialize Database Tables

After deployment, visit:
```
https://your-app-name.vercel.app/api/init-db
```

This will create all necessary tables:
- `teams`
- `players`
- `drinks`

You should see: `{"message":"Database initialized successfully"}`

---

## Environment Variables

Your app doesn't require any manual environment variables! The database connection is handled automatically:

- **Local Development**: Uses `data/db.json` file (no POSTGRES_URL)
- **Production**: Uses Vercel Postgres (POSTGRES_URL is auto-set by Vercel)

---

## Verify Deployment

1. **Check your deployment URL**: `https://your-app-name.vercel.app`
2. **Initialize the database**: Visit `/api/init-db`
3. **Create a team**: Go to signup page and create your first team
4. **Test features**:
   - Add drinks
   - View leaderboard
   - Manage teams
   - Delete drinks/teams

---

## Continuous Deployment

With GitHub integration:
- Push to `main` branch → Automatic production deployment
- Create PR → Automatic preview deployment
- Vercel will build and deploy on every push!

---

## Useful Commands

```bash
# Deploy to preview
vercel

# Deploy to production
vercel --prod

# View deployment logs
vercel logs

# Open project in browser
vercel open

# Check deployment status
vercel ls
```

---

## Troubleshooting

### Database Connection Issues

If you see database errors:
1. Verify Postgres is created in Vercel Dashboard → Storage
2. Make sure you visited `/api/init-db` to initialize tables
3. Check Environment Variables in Vercel Dashboard

### Build Errors

If build fails:
1. Check build logs in Vercel Dashboard
2. Make sure all dependencies are in `package.json`
3. Try building locally: `npm run build`

### App Not Loading

1. Check browser console for errors
2. Check Vercel deployment logs
3. Verify all API routes are working

---

## Custom Domain (Optional)

1. Go to Vercel Dashboard → Your Project → Settings → Domains
2. Add your custom domain
3. Follow DNS configuration instructions
4. Wait for SSL certificate to provision (~1 minute)

---

## Database Management

**View your data:**
- Vercel Dashboard → Storage → Your Postgres DB → "Data"
- Or use any Postgres client with the connection string

**Connection String:**
- Found in: Vercel Dashboard → Storage → Your Postgres DB → ".env.local" tab
- Never share this publicly!

---

## Post-Deployment Checklist

- [ ] App loads at Vercel URL
- [ ] Database initialized (`/api/init-db` returns success)
- [ ] Can create teams
- [ ] Can add drinks
- [ ] Leaderboard updates in real-time
- [ ] Can login as existing player
- [ ] Can delete drinks
- [ ] Can delete teams
- [ ] Can manage teams (add/move players)

---

## Need Help?

- Vercel Docs: [vercel.com/docs](https://vercel.com/docs)
- Vercel Support: [vercel.com/support](https://vercel.com/support)
- Next.js Docs: [nextjs.org/docs](https://nextjs.org/docs)

---

## What's Next?

After deployment, you can:
1. Share the URL with friends
2. Set up a custom domain
3. Monitor usage in Vercel Analytics
4. Set up monitoring/alerts
5. Add more features!

**Your app is production-ready!** 🎉
