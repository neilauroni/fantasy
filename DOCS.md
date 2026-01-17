# Documentation Index

Quick reference for all documentation files in this project.

## Getting Started

| File | Purpose | When to Use |
|------|---------|-------------|
| **[SUCCESS.md](SUCCESS.md)** | Setup completion confirmation | Read first - confirms everything works |
| **[START_HERE.md](START_HERE.md)** | 30-second quick start | Your first time running the app |
| **[LOCAL_DEV.md](LOCAL_DEV.md)** | Local development guide | Understanding local development |
| **[DEPLOY.md](DEPLOY.md)** | Deployment walkthrough | When ready to deploy to Vercel |

## Reference Documentation

| File | Purpose |
|------|---------|
| **[README.md](README.md)** | Complete feature documentation |
| **[SETUP.md](SETUP.md)** | Alternative setup options |
| **[QUICKSTART.md](QUICKSTART.md)** | Quick deployment reference |
| **[DOCS.md](DOCS.md)** | This file - documentation index |

## Configuration Files

| File | Purpose |
|------|---------|
| **[.env.local](.env.local)** | Environment variables (mock DB by default) |
| **[.env.example](.env.example)** | Example environment variables |
| **[package.json](package.json)** | Dependencies and scripts |
| **[tsconfig.json](tsconfig.json)** | TypeScript configuration |
| **[tailwind.config.ts](tailwind.config.ts)** | TailwindCSS theme (ESPN colors) |
| **[next.config.ts](next.config.ts)** | Next.js configuration |
| **[vercel.json](vercel.json)** | Vercel deployment settings |

## Source Code

| Directory | Contains |
|-----------|----------|
| **[app/](app/)** | Next.js pages and API routes |
| **[app/api/](app/api/)** | API endpoints (teams, players, drinks) |
| **[lib/](lib/)** | Database logic and utilities |

## Recommended Reading Order

### First Time Setup
1. [SUCCESS.md](SUCCESS.md) - Confirms your setup is working
2. [START_HERE.md](START_HERE.md) - Quick orientation
3. [LOCAL_DEV.md](LOCAL_DEV.md) - Understand local development

### When Ready to Deploy
4. [DEPLOY.md](DEPLOY.md) - Step-by-step deployment
5. [README.md](README.md) - Full feature reference

### Additional Resources
- [SETUP.md](SETUP.md) - If you need alternative setups
- [QUICKSTART.md](QUICKSTART.md) - Quick deployment reference

## Quick Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Run production build
npm start

# Stop server
# Press Ctrl+C
```

## Key URLs (Local Development)

- **Main app**: http://localhost:3000
- **Sign up**: http://localhost:3000/signup
- **Dashboard**: http://localhost:3000/dashboard
- **Scoring**: http://localhost:3000/score
- **DB status**: http://localhost:3000/api/init-db

## Support

- Check documentation files for detailed guides
- See [README.md](README.md) for complete API reference
- Review [LOCAL_DEV.md](LOCAL_DEV.md) for troubleshooting

## Current Status

✅ Local development ready (mock database)
⏳ Production deployment (follow [DEPLOY.md](DEPLOY.md))

---

**Start here:** [SUCCESS.md](SUCCESS.md) → [START_HERE.md](START_HERE.md) → [LOCAL_DEV.md](LOCAL_DEV.md)
