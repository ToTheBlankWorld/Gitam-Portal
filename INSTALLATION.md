# 📥 Gitam-Repo Installation & Setup Guide

> Complete step-by-step guide to install and configure Gitam-Repo for development or production.

## 📋 Table of Contents

1. [Prerequisites](#prerequisites)
2. [System Setup](#system-setup)
3. [Project Setup](#project-setup)
4. [Environment Configuration](#environment-configuration)
5. [Database Setup](#database-setup)
6. [Google OAuth Setup](#google-oauth-setup)
7. [Development Server](#development-server)
8. [Production Deployment](#production-deployment)
9. [Troubleshooting](#troubleshooting)

---

## ✅ Prerequisites

### Required Software
- **Node.js** 18.0.0 or higher
- **npm** 9.0.0 or higher (comes with Node.js)
- **Git** 2.30 or higher
- **Git LFS** (optional, for large files)

### External Services (Free Accounts)
- **Supabase** - PostgreSQL database and auth
- **Google Cloud** - OAuth credentials
- **GitHub** - Repository hosting
- **Vercel** (optional) - Deployment

### Operating System
- Windows 10/11
- macOS 10.15+
- Linux (Ubuntu 20.04+)

---

## 🖥️ System Setup

### Step 1: Install Node.js

#### Windows
1. Visit [nodejs.org](https://nodejs.org)
2. Download LTS version (18+)
3. Run the installer and follow prompts
4. Accept default settings
5. Verify installation:

```bash
node --version
npm --version
```

#### macOS
```bash
# Using Homebrew (recommended)
brew install node

# Or download from nodejs.org
```

#### Linux (Ubuntu/Debian)
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### Step 2: Install Git

#### Windows
1. Download from [git-scm.com](https://git-scm.com)
2. Run installer with default settings
3. Verify: `git --version`

#### macOS
```bash
brew install git
```

#### Linux
```bash
sudo apt-get install git
```

### Step 3: Create a GitHub Account (if needed)

1. Go to [github.com](https://github.com)
2. Sign up for a free account
3. Configure Git:

```bash
git config --global user.name "Your Name"
git config --global user.email "your-email@example.com"
```

---

## 📂 Project Setup

### Step 1: Clone the Repository

```bash
# Choose a directory for your project
cd ~  # or your preferred location

# Clone the repository
git clone https://github.com/your-username/Gitam-repo

# Navigate into project directory
cd Gitam-repo
```

**Note**: Replace `your-username` with the actual GitHub repository URL.

### Step 2: Verify Project Structure

```bash
# Check if you're in the right directory
ls -la

# You should see:
# - package.json
# - next.config.mjs
# - tsconfig.json
# - src/ folder
# - supabase/ folder
```

### Step 3: Install Dependencies

```bash
# Install all npm packages (this may take 2-5 minutes)
npm install

# Verify installation completed successfully
npm list next react tailwindcss
```

**Expected Output:**
```
gitam-repo@1.0.0 /path/to/gitam-repo
├── next@16.0.10
├── react@19.0.0
└── tailwindcss@3.4.17
```

### Step 4: Install Supabase CLI (Optional but Recommended)

```bash
# Install globally
npm install -g supabase

# Verify installation
supabase --version
```

---

## 🔑 Environment Configuration

### Step 1: Create Environment File

```bash
# In project root directory
touch .env.local

# Verify file was created
ls -la .env.local
```

### Step 2: Get Supabase Credentials

1. Go to [supabase.com](https://supabase.com)
2. Sign in or create account
3. Create new project:
   - Click "New Project"
   - Enter project name (e.g., "gitam-repo")
   - Create a strong database password
   - Select region (closest to you)
   - Click "Create new project" (wait 2-3 minutes)

4. Get credentials:
   - Go to Settings → API
   - Copy these values:
     - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
     - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `service_role` secret → `SUPABASE_SERVICE_ROLE_KEY` (⚠️ Keep this secret!)

### Step 3: Get Google OAuth Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create new project:
   - Click "Select a Project"
   - Click "NEW PROJECT"
   - Enter project name (e.g., "GitamRepo")
   - Click "Create"

3. Enable Google+ API:
   - Search for "Google+ API"
   - Click "Enable"

4. Create OAuth consent screen:
   - Go to APIs & Services → OAuth consent screen
   - Select "External"
   - Fill in required fields:
     - App name: "Gitam-Repo"
     - User support email: your-email@gmail.com
     - Developer contact: your-email@gmail.com
   - Click "Create"

5. Create OAuth 2.0 credentials:
   - Go to APIs & Services → Credentials
   - Click "Create Credentials" → "OAuth client ID"
   - Select "Web application"
   - Add authorized redirect URIs:
     - `http://localhost:3000/api/auth/callback/google`
     - `https://your-deployment-url.com/api/auth/callback/google` (for production)
   - Click "Create"
   - Copy `Client ID` and `Client Secret`

### Step 4: Generate NextAuth Secret

```bash
# Windows (PowerShell)
[Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes((New-Guid).ToString())) | Out-Host

# macOS/Linux
openssl rand -base64 32
```

Copy the output - this is your `NEXTAUTH_SECRET`

### Step 5: Fill .env.local File

Open `.env.local` in your editor and add:

```env
# ============================================
# SUPABASE CONFIGURATION
# ============================================
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...

# ============================================
# GOOGLE OAUTH
# ============================================
GOOGLE_CLIENT_ID=123456789-abcdefghij.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-abcdefghij1234567890

# ============================================
# NEXTAUTH CONFIGURATION
# ============================================
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-from-openssl-command

# ============================================
# GITAM API (Optional - for GITAM integration)
# ============================================
# GITAM_API_URL=https://api.gitam.edu
# GITAM_API_KEY=your-api-key
```

**Security Note**: Never commit `.env.local` to git. It's already in `.gitignore`.

---

## 🗄️ Database Setup

### Option 1: Using Supabase CLI (Recommended)

```bash
# 1. Link project to Supabase
supabase link --project-ref YOUR_PROJECT_REF

# Find YOUR_PROJECT_REF in Supabase dashboard:
# Settings → General → Reference ID

# 2. Push migrations to your Supabase database
supabase db push

# 3. Generate TypeScript types from database schema
npm run db:generate

# 4. Verify setup
supabase status
```

### Option 2: Manual SQL Execution

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to SQL Editor → New Query
4. **Important**: Copy and execute the migrations in this order:
   - From [SUPABASE_SETUP.md](SUPABASE_SETUP.md) - Main database schema
   - From [supabase/migrations/13_fresh_daily_quotas_table.sql](supabase/migrations/13_fresh_daily_quotas_table.sql) - Rate Limiting system
5. Execute each section in order
6. Wait for each to complete before running the next

### Setup Checklist
- [ ] `user_logins` table created
- [ ] `courses` table created
- [ ] `search_history` table created
- [ ] `server_settings` table created
- [ ] **`daily_search_quotas` table created** (Rate Limiting)
- [ ] RLS policies enabled
- [ ] cleanup_expired_quotas function exists

### Option 3: Docker (For Local Development)

```bash
# Start local Supabase
supabase start

# This runs PostgreSQL locally
# Access at: postgresql://postgres:postgres@localhost:54322/postgres

# Push migrations
supabase db push

# Stop when done
supabase stop
```

### Verify Database Setup

```bash
# Check if tables were created
npm run db:generate

# You should see new file:
# src/types/database.ts

# Verify tables in Supabase:
# 1. Go to Supabase Dashboard
# 2. Click "Table Editor"
# 3. You should see: user_logins, courses, student_courses, etc.
```

---

## 🔐 Google OAuth Detailed Setup

### Step 1: Configure OAuth Consent Screen

1. In Google Cloud Console
2. Go to APIs & Services → OAuth consent screen
3. Choose "External" user type
4. Fill in the form:
   - **App name**: GitamRepo
   - **User support email**: your-email@gmail.com
   - **Authorized domains**: Add if deploying (e.g., yoursite.com)

5. Scopes (add these):
   - `email`
   - `profile`
   - `openid`

6. Test users (add your email):
   - Click "Add users"
   - Add your test email addresses

### Step 2: Create OAuth 2.0 Credentials

1. Go to APIs & Services → Credentials
2. Click "Create Credentials" → "OAuth client ID"
3. Select "Web application"
4. Set authorized URIs:

```
Authorized JavaScript origins:
- http://localhost:3000
- http://localhost:3001
- https://yourdomain.com

Authorized redirect URIs:
- http://localhost:3000/api/auth/callback/google
- https://yourdomain.com/api/auth/callback/google
```

5. Copy Client ID and Secret to `.env.local`

### Step 3: Test OAuth Locally

```bash
# Start dev server
npm run dev

# Go to http://localhost:3000
# Click "Sign in with Google"
# You should see Google login screen
```

---

## 💻 Development Server

### Start Development Server

```bash
# From project root directory
npm run dev

# Server starts on http://localhost:3000
# File changes auto-reload (hot reload)
# Press Ctrl+C to stop
```

### Verify Everything Works

1. Open browser: http://localhost:3000
2. You should see the Gitam-Repo home page
3. Click "Sign in with Google"
4. Complete the Google sign-in flow
5. You should be redirected to dashboard

### Access Dashboard

After sign-in, you can access:
- **Dashboard**: http://localhost:3000/dashboard
- **Attendance**: http://localhost:3000/dashboard/attendance
- **Results**: http://localhost:3000/dashboard/results
- **Timetable**: http://localhost:3000/dashboard/timetable

---

## 🚀 Production Deployment

### Deploy to Vercel (Recommended)

#### Prerequisites
- GitHub account with repository
- Vercel account (free at [vercel.com](https://vercel.com))

#### Steps

1. **Push code to GitHub**
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

2. **Connect to Vercel**
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your GitHub repository
   - Select the repository

3. **Configure Environment Variables**
   - Click "Environment Variables"
   - Add all variables from `.env.local`:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `GOOGLE_CLIENT_ID`
     - `GOOGLE_CLIENT_SECRET`
     - `NEXTAUTH_URL` (set to your vercel domain)
     - `NEXTAUTH_SECRET`

4. **Deploy**
   - Click "Deploy"
   - Wait for build to complete
   - Visit your deployed site

5. **Update Google OAuth**
   - Go to Google Cloud Console
   - Add your Vercel URL to authorized URIs:
     ```
     https://your-app.vercel.app/api/auth/callback/google
     ```

### Other Deployment Options

#### Docker
```bash
# Build Docker image
docker build -t gitam-repo .

# Run container
docker run -p 3000:3000 --env-file .env.local gitam-repo
```

#### Docker Compose
```bash
docker-compose up
```

#### Self-hosted (VPS/Dedicated Server)
```bash
# Build
npm run build

# Start production server
npm start

# Or use PM2 for process management
npm install -g pm2
pm2 start "npm start" --name gitam-repo
```

---

## 🧪 Testing the Installation

### Test All Components

```bash
# 1. Test build
npm run build

# 2. Test TypeScript
npx tsc --noEmit

# 3. Test linting
npm run lint

# 4. Start dev server
npm run dev
```

### Checklist

- [ ] Node.js installed (`node --version` shows 18+)
- [ ] Git configured
- [ ] Repository cloned
- [ ] Dependencies installed (`npm install` successful)
- [ ] `.env.local` created with all variables
- [ ] Supabase account created and project setup
- [ ] Database migrations applied
- [ ] Google OAuth credentials obtained
- [ ] Dev server starts (`npm run dev`)
- [ ] Can sign in with Google
- [ ] Dashboard loads after sign-in

---

## 🔧 Troubleshooting

### Build Issues

**Error: "Cannot find module"**
```bash
# Clear and reinstall
rm -rf node_modules package-lock.json
npm install
```

**TypeScript errors**
```bash
# Regenerate database types
npm run db:generate

# Check configuration
npx tsc --noEmit
```

### Database Issues

**Migration fails**
```bash
# Check Supabase connection
supabase status

# View migration status
supabase migration list

# Try pushing again
supabase db push
```

**Tables not found**
- Verify in Supabase Dashboard → Table Editor
- Run migrations manually via SQL Editor
- Check `.env.local` has correct credentials

### Authentication Issues

**Google sign-in fails**
1. Check Google OAuth credentials in `.env.local`
2. Verify `http://localhost:3000/api/auth/callback/google` is in Google Cloud Console
3. Clear browser cookies
4. Check browser console for errors
5. Try in incognito mode

**Session not persisting**
- Verify `NEXTAUTH_SECRET` is set
- Check browser allows cookies
- Check Supabase is accessible

### Performance Issues

**Slow build**
```bash
# Use --turbopack (experimental)
npm run dev -- --turbopack
```

**Slow queries**
- Check database indexes
- Review Supabase metrics
- Optimize queries in `lib/gitam/api.ts`

---

## 📚 Additional Resources

### Official Documentation
- [Next.js Docs](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
- [Tailwind CSS Docs](https://tailwindcss.com/docs)
- [TypeScript Docs](https://www.typescriptlang.org/docs)

### Learning Paths
1. **Frontend Development**: React and Next.js fundamentals
2. **Database**: PostgreSQL and SQL basics
3. **Authentication**: OAuth 2.0 concepts
4. **Deployment**: Vercel and cloud infrastructure

---

## 📞 Getting Help

### Debug Mode
```bash
# Run with debug output
DEBUG=* npm run dev
```

### Check Logs
- Browser console: F12 → Console tab
- Server logs: Terminal where `npm run dev` runs
- Supabase logs: Dashboard → Logs

### Common Resources
- GitHub Issues
- Stack Overflow (tag: next.js, supabase, tailwindcss)
- Discord communities
- Official documentation

---

## ✨ Next Steps

After successful installation:

1. **Configure User Roles** - See [README.md](README.md) for RBAC
2. **Setup Edge Functions** - See [EDGE_FUNCTION_SETUP.md](EDGE_FUNCTION_SETUP.md)
3. **Customize Dashboard** - Modify components in `src/components/`
4. **Add Features** - Create new routes in `src/app/`
5. **Deploy to Production** - Follow production deployment guide above

---

**Last Updated**: February 2, 2026

**Installation Version**: 1.0.0

For additional help, refer to [README.md](README.md) or check the [Troubleshooting](#troubleshooting) section.
