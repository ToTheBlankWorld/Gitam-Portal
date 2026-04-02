# 🎓 Gitam-Repo - GITAM Student Portal

> A comprehensive student management and learning platform for GITAM students, built with modern web technologies.

## 📋 Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Key Features](#key-features)
- [Rate Limiting](#rate-limiting)
- [Protection List](#protection-list)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Installation Guide](#installation-guide)
- [Configuration](#configuration)
- [Database Setup](#database-setup)
- [Edge Functions](#edge-functions)
- [Contributing](#contributing)
- [License](#license)

---


## 🎯 Overview

**Gitam-Repo** is a modern, full-stack web application designed specifically for GITAM (GITAM Deemed to be University) students. It integrates with GITAM's official systems to provide students with a unified platform for accessing their academic information, attendance, results, timetables, and more.

### Core Features

- **Student Authentication**: Secure Google OAuth2-based authentication
- **Dashboard**: Personalized student dashboard with quick access to important information
- **Attendance Tracking**: Real-time attendance tracking with algorithms to predict grades
- **Academic Results**: View and manage academic results and CGPA/SGPA
- **Timetable Management**: Full course timetable visualization
- **Faculty Information**: Browse faculty profiles and contact information
- **Leaderboard**: Compete with other students on a dynamic leaderboard
- **User Management**: Role-based access control (RBAC) for admin and ownership functions
- **Benefits & Calendar**: University events, benefits information, and academic calendar

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 16 (React 19)
- **Styling**: Tailwind CSS 3.4
- **UI Components**: Radix UI + shadcn/ui
- **Animations**: Framer Motion, GSAP
- **State Management**: Zustand
- **Form Management**: React Hook Form
- **API Client**: Axios
- **Charts**: Recharts

### Backend & Services
- **Runtime**: Node.js
- **Database**: PostgreSQL (via InsForge)
- **BaaS Platform**: InsForge (Backend-as-a-Service)
- **Authentication**: InsForge Auth + Google OAuth2
- **Edge Functions**: InsForge Edge Functions (Deno runtime)
- **Storage**: InsForge Object Storage
- **Web Scraping**: Cheerio, Axios

### DevOps & Infrastructure
- **Hosting**: Vercel (recommended)
- **Database Hosting**: InsForge (PostgreSQL + Auth)
- **Analytics**: Vercel Analytics
- **PWA Support**: Workbox (Service Workers)

### Development Tools
- **Language**: TypeScript
- **Build Tool**: Next.js built-in
- **Code Quality**: ESLint
- **Package Manager**: npm
- **CSS Processing**: PostCSS, Autoprefixer

---

## ✨ Key Features

### 1. **Role-Based Access Control (RBAC)**
   - Three roles: Owner, Admin, User
   - Granular permission system
   - Protected API routes and UI components
   - Owner choice interface for selective G-Repo access

### 2. **Owner Management Portal**
   - Automatic owner detection after Google sign-in
   - Choice page displaying:
     - **Admin Panel** - Full server management capabilities
     - **G-Repo** - Standard student portal access
   - Server on/off toggle for platform maintenance
   - Custom offline message editor
   - Maintenance page with server status
   - Real-time server health checks

### 3. **Server Management & Alert System**
   - Global server on/off toggle for deployment maintenance
   - Custom offline message configuration
   - Automatic maintenance page display when offline
   - Auto-refresh detection on client-side (5-second intervals)
   - **Login Page Alert Banner**: Admin-controlled dynamic alert shown above the sign-in card
     - **3 types**: ✅ Good (green), 🟡 Update (yellow), 🔴 Issue (red)
     - Custom message text configurable from admin panel
     - Toggle on/off with a switch
     - Stored in `server_settings` database table

### 4. **Student Dashboard**
   - Personalized user profile
   - Quick stats and alerts
   - Academic overview
   - Upcoming events and deadlines

### 5. **Attendance Management**
   - Real-time attendance sync from GITAM servers
   - Attendance prediction algorithm
   - Grade impact calculator
   - Historical attendance tracking

### 6. **Academic Information**
   - Results display with CGPA/SGPA
   - Course-wise performance analysis
   - Result history tracking

### 7. **Timetable & Schedule**
   - Full semester timetable display
   - Calendar view integration
   - Class notifications
   - Faculty schedule

### 8. **User & Data Security**
   - Row-level security (RLS) policies in database
   - Encrypted sensitive data storage
   - Secure session management
   - CORS and CSRF protection

### 9. **Rate Limiting & Quota Management**
   - ⏰ **Daily Search Quota**: Regular users limited to 5 searches per day
   - 🔄 **Automatic Reset**: Quotas reset at midnight IST (Indian Standard Time, UTC+5:30)
   - 👑 **Admin/Owner Exemption**: Admins and owners have unlimited search access
   - 📊 **Real-time Counter**: Shows remaining searches and reset time on UI
   - ⚠️ **Smart Blocking**: Blocks searches when limit reached with warning message
   - 🗑️ **Auto-Cleanup**: Old quota records automatically deleted at daily reset
   - 🔐 **Data Security**: RLS policies ensure users can only see their own quotas

### 10. **Search History & Admin Logs**
   - Automatic logging of all registration number searches
   - Admin panel to view search logs grouped by user
   - Export search logs to CSV
   - **Clear All Logs**: Wipe all search history in one click (owner/admin only)
   - 3-day rolling retention with auto-cleanup

### 11. **Registration Protection List**
   - 🛡️ **Protect Registrations**: Owners can protect specific student registrations from being viewed
   - 🔐 **Custom Messages**: Set custom messages shown to non-owners when they try to access protected data
   - 👑 **Owner Bypass**: Owners can always view protected registrations without restriction
   - 📋 **Admin Panel**: Manage protection list from `/admin/protection-list`
   - 🔍 **Search Protection**: Automatic protection checks on all registration number searches
   - 🎯 **Dynamic Management**: Add/remove protections instantly without code changes

### 12. **Progressive Web App (PWA)**
   - Offline support
   - Service workers
   - App-like experience on mobile
   - Installation capability

---

## 📊 Rate Limiting

### Overview
Gitam-Repo implements a daily search quota system to ensure fair resource distribution across users. Regular students can perform 5 searches per day, while administrators and account owners have unlimited access.

### Features
- **Fair Usage**: 5 searches per day per user
- **Indian Timezone**: All quotas reset at midnight IST (UTC+5:30)
- **Admin Bypass**: Owners and admins can search unlimited times
- **Real-time Feedback**: Users see remaining searches and reset time
- **Automatic Cleanup**: Old quota records deleted automatically at daily reset
- **Database Efficiency**: Indexed queries for instant lookups

### How It Works

1. **Search Attempt**: User initiates a student profile search
2. **Rate Check**: System checks if user has searches remaining
3. **Block or Allow**:
   - ✅ If searches < 5: Allow search, log it, increment counter
   - ❌ If searches = 5: Show "Daily limit reached" message with reset time
4. **Automatic Reset**: At midnight IST, quota record is deleted
5. **Next Day**: First search creates new quota record for the day

### API Endpoints

#### Check Remaining Searches
```
GET /api/student/rate-limit
Headers: x-user-email: user@example.com

Response (200 OK):
{
  "allowed": true,
  "remaining_searches": 3,
  "total_limit": 5,
  "searches_today": 2,
  "reset_at": "2024-02-22T00:00:00+05:30",
  "message": "3 searches remaining today"
}
```

#### Get Quota Statistics
```
POST /api/student/rate-limit
Headers: x-user-email: user@example.com

Response (200 OK):
{
  "user_email": "user@example.com",
  "searches_today": 2,
  "remaining": 3,
  "reset_time": "2024-02-22T18:30:00Z",
  "reset_time_ist": "2024-02-22T00:00:00+05:30",
  "is_admin": false
}
```

### User Experience

**Remaining Searches Display**:
```
You have 3 out of 5 searches remaining today.
Resets at: 12:00 AM IST (Feb 22)
```

**When Limit Reached**:
```
⚠️ Daily limit reached (5 searches)
Try again tomorrow at 12:00 AM IST
Next reset: Feb 22, 2024 12:00 AM
```

### Configuration

To modify the daily search limit, edit [src/lib/rate-limit.ts](src/lib/rate-limit.ts):
```typescript
// Line 5 - Change this value
const DAILY_LIMIT = 5; // Change to desired number
```

### Database Schema

See [RATE_LIMIT_DOCUMENTATION.md](RATE_LIMIT_DOCUMENTATION.md) for:
- Complete `daily_search_quotas` table schema
- RLS (Row-Level Security) policies
- Database indexes and performance optimization
- Timezone handling and cleanup functions

---

## �️ Protection List

### Overview
The Protection List system allows owners to protect specific student registrations from being viewed by non-owner users. When a registration is protected, non-owners will see a custom protection message instead of the student's data.

### Features
- **Owner-Only Management**: Only owners can manage the protection list
- **Custom Messages**: Set a custom message displayed when non-owners search a protected registration
- **Owner Bypass**: Owners can always view protected registrations without restriction
- **Easy Management**: Add/remove protections from admin panel (`/admin/protection-list`)
- **Search Integration**: Protection checks happen automatically on all profile searches

### Admin Panel
Access from: **Admin Dashboard → Sidebar → "Protection List"**

**Key Actions:**
- ➕ **Add Protection**: Enter registration number and custom message
- ❌ **Remove Protection**: Click trash icon to instantly remove
- 🔍 **Search**: Filter protected registrations in real-time
- 📊 **View Count**: See total number of protected registrations

### Use Cases

| Scenario | Usage |
|----------|-------|
| VIP/Important Students | Protect high-profile registrations |
| Privacy Protection | Mark registrations as private |
| Test Data | Hide legacy or test records |
| Special Circumstances | Require special permission to view |

### API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/admin/protection-list` | GET | Fetch all protected registrations |
| `/api/admin/protection-list` | POST | Add registration to protection list |
| `/api/admin/protection-list/{id}` | DELETE | Remove registration from protection list |

**Requires**: Owner role

### Database Table

```sql
CREATE TABLE protection_list (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_number VARCHAR(20) UNIQUE NOT NULL,
    protection_message TEXT NOT NULL,
    protected_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### For More Details
See [PROTECTION_LIST_DOCUMENTATION.md](PROTECTION_LIST_DOCUMENTATION.md) for:
- Complete API documentation with examples
- Integration points and implementation details
- Troubleshooting and common use cases
- Database schema and indexing information

---

## �📁 Project Structure

```
.
├── src/
│   ├── app/
│   │   ├── api/                    # API routes
│   │   │   ├── auth/              # Authentication endpoints
│   │   │   ├── admin/             # Admin-only endpoints
│   │   │   ├── faculty-photo/     # Faculty photo endpoint
│   │   │   ├── student/           # Student data endpoints
│   │   │   ├── security/          # Security endpoints
│   │   │   └── v2/                # API v2 endpoints
│   │   ├── dashboard/             # Dashboard routes
│   │   ├── auth/callback/         # OAuth callback
│   │   ├── page.tsx               # Home page
│   │   ├── layout.tsx             # Root layout
│   │   └── globals.css            # Global styles
│   ├── components/
│   │   ├── auth/                  # Authentication components
│   │   ├── dashboard/             # Dashboard components
│   │   ├── ui/                    # shadcn/ui components
│   │   ├── brand/                 # Brand components
│   │   ├── effects/               # Visual effects
│   │   ├── security/              # Security components
│   │   └── providers/             # Context providers
│   ├── hooks/                     # React custom hooks
│   ├── lib/
│   │   ├── roles.ts              # Role management functions
│   │   ├── role-middleware.ts    # Role-based middleware
│   │   ├── admin-utils.ts        # Admin utilities
│   │   ├── session.ts            # Session management
│   │   ├── utils.ts              # General utilities
│   │   ├── gitam/                # GITAM API integration
│   │   ├── attendance/           # Attendance algorithms
│   │   └── insforge/             # InsForge client & utilities
│   ├── types/
│   │   ├── rbac.ts               # RBAC type definitions
│   │   └── database.ts           # Database schema types
│   └── data/
│       └── academic-calendar.json # Calendar data
├── public/
│   ├── manifest.json            # PWA manifest
│   ├── sw.js                    # Service worker
│   └── icons/                   # App icons
├── docs/
│   ├── database_schema.sql      # Full database schema
│   └── GITAM_API_DOCUMENTATION.md
├── scripts/
│   └── test-gitam-api.ts        # API testing scripts
├── next.config.mjs              # Next.js configuration
├── tailwind.config.ts           # Tailwind configuration
├── tsconfig.json                # TypeScript configuration
├── package.json                 # Dependencies
└── README.md                    # This file
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm/yarn
- Git
- An InsForge account (with project created)
- Google OAuth credentials
- Admin/Owner account setup in the users table

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/gitam-repo.git
cd gitam-repo
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Environment Variables

Create a `.env.local` file in the root directory:

```env
# InsForge Backend Configuration
NEXT_PUBLIC_INSFORGE_URL=https://your-project.ap-southeast.insforge.app
NEXT_PUBLIC_INSFORGE_ANON_KEY=your-anon-key
INSFORGE_SERVICE_KEY=your-service-key

# Google OAuth
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret

# Session Management
SESSION_SECRET=your-secret-key (generate with: openssl rand -base64 32)

# GITAM API (if integrating with GITAM systems)
GITAM_API_URL=https://api.gitam.edu
GITAM_API_KEY=your-api-key
```

### 4. Setup Database

The database tables are automatically created in InsForge. Refer to the InsForge documentation for:
- Table schema setup (PostgreSQL)
- Setting up RLS policies
- Creating admin/owner users
- Initializing server settings

### 5. Configure Admin/Owner Users

After database setup, add your account as an owner/admin using InsForge admin console or API:

```typescript
import { createClient } from '@insforge/sdk';

const insforge = createClient({
  baseUrl: process.env.NEXT_PUBLIC_INSFORGE_URL,
  anonKey: process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY
});

const { error } = await insforge.database
  .from('users')
  .update({ role: 'owner' })
  .eq('email', 'your-email@gmail.com');
```

### 6. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 7. Owner Authentication Flow

1. Click **Sign in with Google**
2. Authenticate with your Google account
3. **If you're an owner**, you'll see the **Owner Choice Page**:
   - **Admin Panel** → Access server management dashboard
   - **G-Repo** → Access the student portal as a regular user
4. **Server Status Check**: App automatically verifies server is online before allowing access
5. **If server is offline** → See maintenance page with custom offline message

---

## 📦 Installation Guide

For detailed step-by-step installation instructions, see [INSTALLATION.md](INSTALLATION.md).

Key topics covered:
- Node.js and npm installation
- Repository cloning
- Dependency installation
- Environment configuration
- Database setup and migrations
- Google OAuth configuration
- Edge function deployment
- Development server startup
- Production deployment to Vercel

---

## ⚙️ Configuration

### Next.js Configuration

The project uses Next.js 16 with the following configurations:

- Server Actions with 2MB size limit
- Remote image patterns for GITAM
- PWA support via next-pwa plugin

### Tailwind CSS

Custom Tailwind configuration in `tailwind.config.ts`:
- Extended color palette
- Custom animations
- Plugin configurations (shadcn/ui)

### TypeScript

Strict mode enabled in `tsconfig.json` for better type safety.

---

## 🗄️ Database Setup

### InsForge PostgreSQL Database

The application uses PostgreSQL hosted on InsForge with the following key tables:

#### Core Tables
- **users**: User authentication, profile data, roles (owner/admin/user), ban status
- **server_settings**: Global platform settings (key-value pair storage)
  - `server_enabled`: Boolean toggle for platform on/off state
  - `server_offline_message`: Custom message displayed when server is offline
- **search_history**: User search query history and logging
- **daily_search_quotas**: Rate limiting and search quota tracking
- **courses**: Course metadata
- **results**: Academic results and performance data
- **attendance_records**: Attendance tracking data

#### Database Structure

InsForge provides a managed PostgreSQL database with:
- Automatic backups
- Row-level security (RLS) policies
- Real-time capabilities
- REST API (PostgREST)
- Full-text search support

For detailed schema information, use the InsForge dashboard or SDK.

---

## 🔧 Edge Functions

InsForge Edge Functions (serverless Deno functions) are used for:
- Faculty photo retrieval and processing
- Batch data synchronization
- Results processing and caching
- GITAM API integration

Deployed edge functions:
- `swift-handler` - Fetches academic results from GITAM APIs
- `quick-endpoint` - Fetches SMS history for students
- `gitam-batch` - Batch processes student data in parallel

See [EDGE_FUNCTION_SETUP.md](EDGE_FUNCTION_SETUP.md) for:
- Edge function architecture
- Custom function development
- Deployment instructions

---

## 📚 Available Scripts

```bash
# Development
npm run dev              # Start dev server on port 3000

# Production
npm run build            # Build for production
npm start                # Start production server

# Code Quality
npm run lint             # Run ESLint
```

---

## 🔐 Security Features

### Authentication & Authorization
- Google OAuth2 integration
- NextAuth.js session management
- Role-based access control (RBAC)
- Protected API routes with middleware

### Data Protection
- Row-level security (RLS) on all database tables
- Encrypted storage of sensitive data
- Secure session tokens
- CORS restrictions

### Frontend Security
- Dev tools protection (prevents inspection)
- Content Security Policy (CSP)
- CSRF protection
- XSS prevention

---

## 🌐 Deployment

### Vercel (Recommended)

1. Push code to GitHub
2. Connect repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy automatically on push

```bash
npm run build  # Verify build locally
```

### Manual Deployment

See [INSTALLATION.md](INSTALLATION.md) for Docker and other deployment options.

---

## 📖 Documentation Files

- **[README.md](README.md)** (this file) - Project overview and features
- **[INSTALLATION.md](INSTALLATION.md)** - Detailed installation and setup guide
- **[OWNER_AUTHENTICATION.md](OWNER_AUTHENTICATION.md)** - Owner authentication flow, server management, and related APIs
- **[EDGE_FUNCTION_SETUP.md](EDGE_FUNCTION_SETUP.md)** - Edge function deployment and development guide
- **[DOCUMENTATION.md](DOCUMENTATION.md)** - Comprehensive technical documentation

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Code Standards
- Use TypeScript for type safety
- Follow ESLint configuration
- Write clear commit messages
- Add tests for new features
- Update documentation

---

## 📝 Environment Variables Reference

| Variable | Purpose | Example |
|----------|---------|---------|
| `NEXT_PUBLIC_INSFORGE_URL` | InsForge project URL | `https://xyz.ap-southeast.insforge.app` |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | InsForge anonymous key | `ik_...` |
| `INSFORGE_SERVICE_KEY` | InsForge service key | `ik_...` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | `123.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret | `GOCSPX-...` |
| `SESSION_SECRET` | Session encryption secret | (generate with openssl) |

---

## 🐛 Troubleshooting

### Authentication & Owner Flow Issues

**"I signed in but don't see the owner choice page"**
- Verify your email has `role = 'owner'` in the users table
- Use InsForge dashboard to check user roles
- Run: `SELECT email, role FROM users WHERE email = 'your-email';`
- Update if needed: `UPDATE users SET role = 'owner' WHERE email = 'your-email';`

**"I'm sent to the maintenance page but server is supposed to be on"**
- Check server_settings in database: `SELECT * FROM server_settings;`
- Verify `server_enabled` is set to `'true'` (string, not boolean)
- Ensure `/api/health` endpoint is responding
- Check InsForge backend logs for errors

**"Admin panel not accessible"**
- Verify role is 'admin' or 'owner' in users table
- Check you completed the server status check
- Clear browser cache and localStorage
- Verify your email is authenticated with InsForge

### Common Issues

**Build fails with TypeScript errors**
- Check `.env.local` has all required InsForge variables
- Ensure NEXT_PUBLIC_INSFORGE_URL is correctly set
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`

**Authentication not working**
- Verify Google OAuth credentials in Google Cloud Console
- Check `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set
- Clear browser cookies and try again
- Verify Google OAuth redirect URIs include `http://localhost:3000/auth/callback`
- Check InsForge auth settings in dashboard

**Database errors**
- Ensure all tables are created in InsForge
- Check InsForge database connection in `lib/insforge/client.ts`
- Verify service key is set in `.env.local`
- Check InsForge logs for SQL errors: `GET /api/insforge/logs`

**Server status not updating in admin panel**
- Verify `/api/admin/server-settings` endpoint is working
- Check browser console for network errors
- Ensure you have admin/owner role
- Try manual page refresh
- Check InsForge backend logs

**Maintenance page showing when server should be online**
- Check `/api/health` endpoint directly in browser
- Verify database has server_settings values: `SELECT * FROM server_settings;`
- Check if server_enabled value is exactly `'true'` (case-sensitive)

---

## 📞 Support

For issues and questions:
- Open an issue on GitHub
- Check existing documentation
- Review API logs in Supabase dashboard

---

## 📄 License

This project is licensed under the MIT License - see LICENSE file for details.

---

## 🎓 About GITAM

GITAM (GITAM Deemed to be University) is a premier educational institution located in India. This project helps GITAM students better manage their academic journey with modern tools and technologies.

---

**Last Updated**: February 2, 2026

**Project Version**: 1.0.0

**Maintainer**: Gitam-Repo Development Team
