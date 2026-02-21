# 🗄️ Supabase Database Setup Guide

> Complete SQL code and instructions to setup PostgreSQL database on Supabase for Gitam-Repo.

## 📋 Table of Contents

1. [Overview](#overview)
2. [Before You Start](#before-you-start)
3. [SQL Setup Scripts](#sql-setup-scripts)
4. [Database Schema](#database-schema)
5. [Row-Level Security (RLS)](#row-level-security)
6. [Verification](#verification)
7. [Troubleshooting](#troubleshooting)

---

## 📖 Overview

The Gitam-Repo application uses PostgreSQL on Supabase to store:
- User authentication and profile data
- Student information
- Course details and enrollments
- Attendance records
- Academic results
- Role-based access control

All tables are protected with **Row-Level Security (RLS)** policies for data protection.

---

## ⚠️ Before You Start

### Prerequisites
- Supabase account created ([supabase.com](https://supabase.com))
- New project created
- Access to Supabase SQL Editor
- Service Role key for authentication

### Important Notes
- ✅ Execute SQL in the order provided
- ✅ Each section is marked with comments
- ⚠️ Don't modify SQL unless you know what you're doing
- 🔒 Keep Service Role key secret
- 📋 Copy-paste entire sections, don't split commands

---

## 💾 SQL Setup Scripts

### How to Execute

#### Option 1: Supabase Dashboard (Recommended)

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to **SQL Editor** (left sidebar)
4. Click **New Query**
5. Copy entire SQL section below
6. Paste into editor
7. Click **Run** button
8. Wait for completion (you'll see checkmark ✓)

#### Option 2: Supabase CLI

```bash
# Login to Supabase
supabase login

# Link project
supabase link --project-ref YOUR_PROJECT_REF

# Apply migrations
supabase db push
```

#### Option 3: Direct Connection

```bash
# Connect with psql
psql postgresql://postgres:password@host/postgres

# Paste SQL and press Enter
```

---

## 📝 SQL Setup Code

### SECTION 1: Enable Extensions

Copy and paste this section into Supabase SQL Editor and run:

```sql
-- ============================================
-- SECTION 1: ENABLE REQUIRED EXTENSIONS
-- ============================================
-- This enables UUID generation and encryption functions

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Verify extensions are enabled
SELECT extname FROM pg_extension 
WHERE extname IN ('uuid-ossp', 'pgcrypto');
```

**Expected Output**: Should show two rows with extensions enabled.

---

### SECTION 2: Create User Authentication Table

```sql
-- ============================================
-- SECTION 2: CREATE USER LOGINS TABLE
-- ============================================
-- Main table for user authentication and tracking

CREATE TABLE IF NOT EXISTS public.user_logins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    registration_number VARCHAR(20),
    auth_provider VARCHAR(50) DEFAULT 'google',
    full_name VARCHAR(255),
    profile_photo_url TEXT,
    phone VARCHAR(15),
    first_login_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP,
    login_count INTEGER DEFAULT 1,
    oauth_consent_given BOOLEAN DEFAULT FALSE,
    oauth_scopes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    is_banned BOOLEAN DEFAULT FALSE,
    ban_reason TEXT,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'owner')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Add check constraints
    CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_logins_email ON public.user_logins(email);
CREATE INDEX IF NOT EXISTS idx_user_logins_registration ON public.user_logins(registration_number);
CREATE INDEX IF NOT EXISTS idx_user_logins_role ON public.user_logins(role);
CREATE INDEX IF NOT EXISTS idx_user_logins_is_active ON public.user_logins(is_active);
CREATE INDEX IF NOT EXISTS idx_user_logins_created_at ON public.user_logins(created_at);

-- Add comments
COMMENT ON TABLE public.user_logins IS 'Main user authentication and profile table';
COMMENT ON COLUMN public.user_logins.role IS 'User role: user, admin, or owner';
COMMENT ON COLUMN public.user_logins.is_banned IS 'Account ban status';

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'user_logins';
```

**Expected Output**: Should show "user_logins" table exists.

---

### SECTION 3: Create Server Settings Table (NEW)

```sql
-- ============================================
-- SECTION 3: CREATE SERVER SETTINGS TABLE
-- ============================================
-- Global platform settings for owner/admin management
-- Stores key-value pairs for server configuration

CREATE TABLE IF NOT EXISTS public.server_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key VARCHAR(255) UNIQUE NOT NULL,
    value TEXT,
    description TEXT,
    updated_by VARCHAR(255),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_server_settings_key ON public.server_settings(key);
CREATE INDEX IF NOT EXISTS idx_server_settings_updated_at ON public.server_settings(updated_at);

-- Add comments
COMMENT ON TABLE public.server_settings IS 'Global platform settings managed by owners/admins';
COMMENT ON COLUMN public.server_settings.key IS 'Setting key: server_enabled, server_offline_message, etc.';
COMMENT ON COLUMN public.server_settings.value IS 'Setting value (stored as text, can be boolean string or message)';
COMMENT ON COLUMN public.server_settings.description IS 'Description of what this setting controls';
COMMENT ON COLUMN public.server_settings.updated_by IS 'Email of user who made the last change';

-- Initialize with default settings
INSERT INTO public.server_settings (key, value, description, updated_by)
VALUES 
    ('server_enabled', 'true', 'Global server on/off toggle for all users', 'system'),
    ('server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom message displayed when server is offline', 'system')
ON CONFLICT (key) DO NOTHING;

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'server_settings';
```

**Important Details**:
- **key**: Unique identifier for each setting (e.g., 'server_enabled', 'server_offline_message')
- **value**: Text field that stores both booleans ('true'/'false') and messages
- **updated_by**: Tracks who made changes (useful for audit logs)
- **Default Settings**:
  - `server_enabled = 'true'` - Server starts online
  - `server_offline_message` - Always has a default message

**Use Cases**:
- Toggle server on/off from admin panel
- Display custom maintenance messages to users
- Track who made configuration changes
- Extensible for adding more settings in the future

---

### SECTION 4: Create Students Table

```sql
-- ============================================
-- SECTION 4: CREATE STUDENTS TABLE
-- ============================================
-- Extended student information

CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.user_logins(id) ON DELETE CASCADE,
    registration_number VARCHAR(20) UNIQUE NOT NULL,
    batch_year INTEGER,
    branch VARCHAR(100),
    section VARCHAR(10),
    campus VARCHAR(50) DEFAULT 'VSP',
    current_semester INTEGER,
    cgpa DECIMAL(4, 2),
    sgpa DECIMAL(4, 2),
    
    -- GITAM API integration
    gitam_password_encrypted TEXT,
    gitam_session_token TEXT,
    gitam_session_expires_at TIMESTAMP,
    
    -- Preferences
    is_premium BOOLEAN DEFAULT FALSE,
    premium_expires_at TIMESTAMP,
    notification_preferences JSONB DEFAULT '{"email": true, "push": true, "sms": false}',
    
    -- Metadata
    last_sync_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_students_user_id ON public.students(user_id);
CREATE INDEX IF NOT EXISTS idx_students_registration ON public.students(registration_number);
CREATE INDEX IF NOT EXISTS idx_students_branch ON public.students(branch);
CREATE INDEX IF NOT EXISTS idx_students_semester ON public.students(current_semester);

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'students';
```

---

### SECTION 4: Create Courses Table

```sql
-- ============================================
-- SECTION 5: CREATE COURSES TABLE
-- ============================================
-- Course information

CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_code VARCHAR(20) UNIQUE NOT NULL,
    course_name VARCHAR(255) NOT NULL,
    course_type VARCHAR(50),
    credits INTEGER DEFAULT 3,
    semester INTEGER,
    is_lab BOOLEAN DEFAULT FALSE,
    syllabus_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_courses_code ON public.courses(course_code);
CREATE INDEX IF NOT EXISTS idx_courses_semester ON public.courses(semester);

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'courses';
```

---

### SECTION 5: Create Student Courses Table

```sql
-- ============================================
-- SECTION 6: CREATE STUDENT COURSES TABLE
-- ============================================
-- Links students to their enrolled courses

CREATE TABLE IF NOT EXISTS public.student_courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    semester INTEGER NOT NULL,
    academic_year VARCHAR(10),
    faculty_name VARCHAR(255),
    faculty_id VARCHAR(50),
    section VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, course_id, academic_year)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_student_courses_student ON public.student_courses(student_id);
CREATE INDEX IF NOT EXISTS idx_student_courses_course ON public.student_courses(course_id);
CREATE INDEX IF NOT EXISTS idx_student_courses_year ON public.student_courses(academic_year);

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'student_courses';
```

---

### SECTION 6: Create Attendance Table

```sql
-- ============================================
-- SECTION 7: CREATE ATTENDANCE TABLE
-- ============================================
-- Attendance tracking for courses

CREATE TABLE IF NOT EXISTS public.attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    attendance_date DATE NOT NULL,
    is_present BOOLEAN DEFAULT FALSE,
    marked_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, course_id, attendance_date)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_attendance_student ON public.attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_course ON public.attendance(course_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(attendance_date);

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'attendance';
```

---

### SECTION 7: Create Results Table

```sql
-- ============================================
-- SECTION 8: CREATE RESULTS TABLE
-- ============================================
-- Academic results and grades

CREATE TABLE IF NOT EXISTS public.results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    academic_year VARCHAR(10) NOT NULL,
    semester INTEGER NOT NULL,
    
    -- Grades
    internal_marks DECIMAL(5, 2),
    external_marks DECIMAL(5, 2),
    total_marks DECIMAL(5, 2),
    grade VARCHAR(2),
    grade_points DECIMAL(4, 2),
    
    -- Metadata
    result_published_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, course_id, academic_year, semester)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_results_student ON public.results(student_id);
CREATE INDEX IF NOT EXISTS idx_results_course ON public.results(course_id);
CREATE INDEX IF NOT EXISTS idx_results_year ON public.results(academic_year);

-- Verify table creation
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'results';
```

---

### SECTION 8: Create Views

```sql
-- ============================================
-- SECTION 9: CREATE VIEWS
-- ============================================
-- Helpful views for querying data

-- Users with roles view
CREATE OR REPLACE VIEW public.users_with_roles AS
SELECT 
    id,
    email,
    registration_number,
    full_name,
    profile_photo_url,
    role,
    auth_provider,
    login_count,
    first_login_at,
    last_login_at,
    is_active,
    is_banned,
    created_at,
    updated_at
FROM public.user_logins
WHERE is_active = TRUE;

-- Active students view
CREATE OR REPLACE VIEW public.active_students AS
SELECT 
    s.id,
    s.registration_number,
    s.batch_year,
    s.branch,
    s.campus,
    ul.email,
    ul.full_name,
    ul.role
FROM public.students s
JOIN public.user_logins ul ON s.user_id = ul.id
WHERE ul.is_active = TRUE AND ul.is_banned = FALSE;

-- Student results summary view
CREATE OR REPLACE VIEW public.student_results_summary AS
SELECT 
    s.id,
    s.registration_number,
    ul.full_name,
    r.academic_year,
    r.semester,
    AVG(r.grade_points) as avg_gpa,
    COUNT(*) as courses_taken
FROM public.results r
JOIN public.students s ON r.student_id = s.id
JOIN public.user_logins ul ON s.user_id = ul.id
GROUP BY s.id, s.registration_number, ul.full_name, r.academic_year, r.semester;

-- Verify views creation
SELECT viewname FROM pg_views 
WHERE schemaname = 'public' 
AND viewname IN ('users_with_roles', 'active_students', 'student_results_summary');
```

---

### SECTION 9: Enable Row-Level Security (RLS)

```sql
-- ============================================
-- SECTION 10: ENABLE ROW-LEVEL SECURITY
-- ============================================
-- Security policies for data protection

-- Enable RLS on all tables
ALTER TABLE public.user_logins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.server_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own data
CREATE POLICY "Users can read own data"
ON public.user_logins
FOR SELECT
USING (auth.uid() = id);

-- Policy: Admins can read all user data
CREATE POLICY "Admins can read all users"
ON public.user_logins
FOR SELECT
USING (
    (auth.jwt()->>'email' IN (
        SELECT email FROM public.user_logins 
        WHERE role IN ('admin', 'owner')
    ))
);

-- Policy: Students can read their own student record
CREATE POLICY "Students can read own record"
ON public.students
FOR SELECT
USING (user_id = auth.uid());

-- Policy: Students can read all courses
CREATE POLICY "Students can read courses"
ON public.courses
FOR SELECT
USING (TRUE);

-- Policy: Students can read their enrollments
CREATE POLICY "Students can read own enrollments"
ON public.student_courses
FOR SELECT
USING (student_id IN (
    SELECT id FROM public.students WHERE user_id = auth.uid()
));

-- Policy: Students can read their attendance
CREATE POLICY "Students can read own attendance"
ON public.attendance
FOR SELECT
USING (student_id IN (
    SELECT id FROM public.students WHERE user_id = auth.uid()
));

-- Policy: Students can read their results
CREATE POLICY "Students can read own results"
ON public.results
FOR SELECT
USING (student_id IN (
    SELECT id FROM public.students WHERE user_id = auth.uid()
));

-- Policy: Everyone can read server settings (needed for /api/health)
CREATE POLICY "Everyone can read server settings"
ON public.server_settings
FOR SELECT
USING (TRUE);

-- Policy: Only admins can write to server settings (enforced via API)
CREATE POLICY "Only admins and owners can update settings"
ON public.server_settings
FOR UPDATE
USING (
    auth.jwt()->>'email' IN (
        SELECT email FROM public.user_logins 
        WHERE role IN ('admin', 'owner')
    )
)
WITH CHECK (
    auth.jwt()->>'email' IN (
        SELECT email FROM public.user_logins 
        WHERE role IN ('admin', 'owner')
    )
);

-- Verify RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('user_logins', 'students', 'attendance', 'results', 'server_settings');
```

**Expected Output**: All tables should show `rowsecurity = true`

---

### SECTION 10: Assign Initial Roles

```sql
-- ============================================
-- SECTION 11: ASSIGN INITIAL ROLES
-- ============================================
-- Set up owner and admin accounts
-- IMPORTANT: Update email addresses!

-- Replace 'your-email@gitam.in' with your actual email
UPDATE public.user_logins 
SET role = 'owner' 
WHERE email = 'your-email@gitam.in';

-- Optional: Add other admins (replace emails)
-- UPDATE public.user_logins 
-- SET role = 'admin' 
-- WHERE email IN ('admin1@gitam.in', 'admin2@gitam.in');

-- Verify role assignment
SELECT email, role, created_at 
FROM public.user_logins 
ORDER BY created_at DESC;
```

**⚠️ Important**: Replace `your-email@gitam.in` with your actual email address.

---

### SECTION 11: Verification Queries

```sql
-- ============================================
-- SECTION 12: VERIFICATION QUERIES
-- ============================================
-- Run these to verify your setup

-- Check all tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- Check server_settings values
SELECT key, value, updated_by, updated_at 
FROM public.server_settings 
ORDER BY key;

-- Check extensions
SELECT extname FROM pg_extension 
WHERE extname IN ('uuid-ossp', 'pgcrypto');

-- Check indexes
SELECT indexname FROM pg_indexes 
WHERE schemaname = 'public' 
ORDER BY indexname;

-- Check RLS status
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY tablename;

-- Check views
SELECT viewname FROM pg_views 
WHERE schemaname = 'public' 
ORDER BY viewname;

-- Check user roles (if any users exist)
SELECT email, role, is_active, is_banned 
FROM public.user_logins 
ORDER BY created_at DESC;
```

---

## ✅ Verification Checklist

After running all SQL sections, verify:

- [ ] **Extensions enabled**: uuid-ossp, pgcrypto
- [ ] **Tables created**: 7 tables (including server_settings) + 3 views
- [ ] **server_settings values**: Initialized with server_enabled='true' and default offline_message
- [ ] **Indexes created**: ~15 indexes
- [ ] **RLS enabled**: All 7 tables have RLS
- [ ] **Policies created**: 9 policies (including server_settings policies)
- [ ] **Role assigned**: Owner/admin account configured

---

## 🔧 Server Management Configuration

### Understanding server_settings Table

The `server_settings` table stores key-value pairs for global platform configuration:

#### Current Settings

| Key | Default Value | Purpose |
|-----|---|---------|
| `server_enabled` | `'true'` | Controls if platform is accessible to users |
| `server_offline_message` | *"We're conducting..."* | Message shown during maintenance |

### Managing Server Status

#### Toggle Server On/Off

```sql
-- Turn server OFF (maintenance mode)
UPDATE public.server_settings 
SET value = 'false', updated_by = 'admin@email.com', updated_at = CURRENT_TIMESTAMP
WHERE key = 'server_enabled';

-- Turn server ON (resume operations)
UPDATE public.server_settings 
SET value = 'true', updated_by = 'admin@email.com', updated_at = CURRENT_TIMESTAMP
WHERE key = 'server_enabled';
```

#### Change Offline Message

```sql
-- Update custom offline message
UPDATE public.server_settings 
SET value = 'Custom message here', updated_by = 'admin@email.com', updated_at = CURRENT_TIMESTAMP
WHERE key = 'server_offline_message';
```

#### View Current Settings

```sql
SELECT key, value, updated_by, updated_at FROM public.server_settings;
```

### Via Admin API (Recommended)

Instead of direct database updates, use the `/api/admin/server-settings` endpoint:

**Toggle Server Status:**
```bash
curl -X POST http://localhost:3000/api/admin/server-settings \
  -H "Content-Type: application/json" \
  -d '{"server_enabled": "false"}'
```

**Update Offline Message:**
```bash
curl -X POST http://localhost:3000/api/admin/server-settings \
  -H "Content-Type: application/json" \
  -d '{"server_offline_message": "Upgrading database. Back online at 3 PM."}'
```

**Get Current Settings:**
```bash
curl http://localhost:3000/api/health
```

### Extending Configuration

To add more global settings:

```sql
-- Add new setting
INSERT INTO public.server_settings (key, value, description, updated_by)
VALUES ('your_new_setting', 'default_value', 'Description of setting', 'system')
ON CONFLICT (key) DO NOTHING;

-- Update code to use new setting via API
```

---

## ⏰ Rate Limiting Setup

**Important**: The rate limiting module is maintained in a separate migration file for easier updates.

### Step 1: Apply Rate Limiting Migration

After running the main SUPABASE_SETUP.md, execute the rate limiting migration:

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Click SQL Editor → New Query
3. Open file: `supabase/migrations/13_fresh_daily_quotas_table.sql`
4. Copy-paste entire content
5. Click "Run" and verify success

### What Gets Created
- `daily_search_quotas` table (tracks daily search limits)
- `cleanup_expired_quotas()` function (auto-delete expired quotas)
- RLS policies (secure quota access)
- Indexes (fast lookups)

### Verify Installation
```sql
-- Check if table exists
SELECT * FROM daily_search_quotas LIMIT 1;

-- Check if function exists
SELECT * FROM pg_proc WHERE proname = 'cleanup_expired_quotas';

-- Check indexes
SELECT indexname FROM pg_indexes WHERE tablename = 'daily_search_quotas';
```

### Timezone Configuration
The rate limiting system uses **Indian Standard Time (IST, UTC+5:30)**:
- All quotas reset at midnight IST
- Cleanup function uses `AT TIME ZONE 'Asia/Kolkata'`
- JavaScript code uses IST offset for calculations

See [RATE_LIMIT_DOCUMENTATION.md](RATE_LIMIT_DOCUMENTATION.md) for complete documentation.

---

## 🔧 Troubleshooting

### Common Issues

**Error: Extension already exists**
- This is normal, the `IF NOT EXISTS` clause prevents duplicates
- Continue with next section

**RLS policies blocking access**
- Verify you're logged in with correct user
- Check policy conditions in SQL above

**Service Role Key rejected**
- Verify key is correct in `.env.local`
- Check key starts with `eyJ`
- Regenerate from Supabase Settings → API

---

## 📞 Support

For help with database setup:
- Check [INSTALLATION.md](INSTALLATION.md) for general setup
- Review [README.md](README.md) for project overview
- Refer to [Supabase Documentation](https://supabase.com/docs)

---

**Last Updated**: February 2, 2026

**Database Version**: 1.0.0
