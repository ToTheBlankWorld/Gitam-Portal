# Supabase User Login Tracking Setup

## What Changed

You now have a persistent database table in Supabase that tracks user login information. This enables:

1. **First-time vs Returning Users**: The system recognizes returning users and doesn't ask for Google consent again
2. **Login History**: Track login counts and last login timestamps
3. **User Management**: Centralized user data in Supabase

## Database Table

### `user_logins` Table

Stores user authentication and login tracking information:

```sql
- id (UUID) - Primary key
- email (VARCHAR) - User's @gitam.in email
- registration_number (VARCHAR) - GITAM registration number
- auth_provider (VARCHAR) - Authentication provider (google)
- first_login_at (TIMESTAMP) - When user first logged in
- last_login_at (TIMESTAMP) - Last login time
- login_count (INTEGER) - Total number of logins
- oauth_consent_given (BOOLEAN) - OAuth consent status
- oauth_scopes (TEXT) - OAuth scopes granted
- full_name (VARCHAR) - User's full name
- profile_photo_url (TEXT) - Profile photo URL
- is_active (BOOLEAN) - Account active status
- created_at (TIMESTAMP) - Record creation time
- updated_at (TIMESTAMP) - Last update time
```

## How It Works

### First Login Flow:
1. User clicks "Sign in with Google"
2. Form checks if user exists in `user_logins` table
3. If NOT found → `prompt: "consent"` (shows Google consent screen)
4. User completes authentication
5. System creates new record in `user_logins` table

### Subsequent Logins:
1. User clicks "Sign in with Google"
2. Form checks if user exists in `user_logins` table
3. If FOUND → `prompt: "none"` (skips consent, auto-signs in)
4. System updates login_count and last_login_at
5. User goes straight to registration number entry

## Setup Instructions

### Option 1: Using Supabase CLI (Recommended)

```bash
# Install Supabase CLI if you haven't already
npm install -g supabase

# Navigate to project directory
cd "d:\Gitam Leaker\Gitam Repo Website"

# Link to your Supabase project (if not already linked)
supabase link --project-ref YOUR_PROJECT_REF

# Push migrations to Supabase
supabase db push
```

### Option 2: Manual SQL Execution

1. Go to your Supabase Dashboard
2. Navigate to **SQL Editor**
3. Create a new query
4. Copy the contents of `supabase/migrations/01_create_user_logins_table.sql`
5. Paste and execute

### Option 3: Using Docker

```bash
# Start Supabase locally (if using local Supabase)
supabase start

# Push migrations
supabase db push
```

## Environment Variables Required

Make sure you have these in your `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

The `SUPABASE_SERVICE_ROLE_KEY` is needed for the auth callback to write to the `user_logins` table.

## How to Get Service Role Key

1. Go to Supabase Dashboard
2. Project Settings → API
3. Find "Service Role" key (with restricted access)
4. Copy and add to `.env.local`

⚠️ **IMPORTANT**: Keep this key secret! Never commit to version control.

## Verifying the Setup

### Check if table was created:

```bash
supabase db list
```

### Test first login:
1. Open the app
2. Click "Sign in with Google"
3. You should see the Google consent prompt
4. Complete authentication and registration
5. Check Supabase dashboard under `user_logins` table - new record should appear

### Test returning user:
1. Log out
2. Click "Sign in with Google" again
3. **No consent prompt** should appear - it should go straight through
4. Check `user_logins` table - `last_login_at` and `login_count` should be updated

## Files Modified

- `src/app/api/auth/callback/route.ts` - Updated to save/update user in Supabase
- `src/components/auth/login-form.tsx` - Updated to check Supabase before OAuth
- `supabase/migrations/01_create_user_logins_table.sql` - New migration file

## Troubleshooting

### Migration fails?
- Make sure you have the correct Supabase credentials
- Check that `SUPABASE_SERVICE_ROLE_KEY` is set
- Try manual SQL execution via Supabase dashboard

### Users still seeing consent prompt?
- Clear browser localStorage/cookies
- Check that table was created successfully
- Verify Supabase connection in API logs

### Users not being saved?
- Check API logs for errors
- Verify `SUPABASE_SERVICE_ROLE_KEY` is correct
- Check Row Level Security (RLS) policies on the table

## Auto-Logout Feature

This works alongside the auto-logout feature:
- After 1 minute of inactivity, user is automatically logged out
- On next login, the system checks Supabase to see if it's a returning user
- No consent prompt for returning users ✨
