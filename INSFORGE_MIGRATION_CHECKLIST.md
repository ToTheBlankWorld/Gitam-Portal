# 🚀 Quick InsForge Migration Checklist

Complete this checklist to finish migrating from Supabase to InsForge.

## ✅ Code Migration (COMPLETED)

- [x] Install @insforge/sdk
- [x] Create InsForge client wrappers
- [x] Migrate all backend services (roles, admin-utils, rate-limit, search-history)
- [x] Migrate authentication system
- [x] Migrate all API routes
- [x] Migrate component files
- [x] Update package.json (remove Supabase deps)

**Status**: ✅ All code migrated to InsForge!

---

## ⚠️ Critical: Environment Setup (BLOCKING)

### Do This FIRST Before Testing

**[ ] 1. Create InsForge Project**
- [ ] Go to https://insforge.dev/dashboard
- [ ] Create a new project
- [ ] Copy your credentials:
  - [ ] Project URL → `NEXT_PUBLIC_INSFORGE_URL`
  - [ ] Anon Key → `NEXT_PUBLIC_INSFORGE_ANON_KEY`
  - [ ] Service Key → `INSFORGE_SERVICE_KEY`

**[ ] 2. Update `.env.local`**
```env
NEXT_PUBLIC_INSFORGE_URL=YOUR_URL_HERE
NEXT_PUBLIC_INSFORGE_ANON_KEY=YOUR_ANON_KEY_HERE
INSFORGE_SERVICE_KEY=YOUR_SERVICE_KEY_HERE

# Keep other existing env variables
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
NEXTAUTH_SECRET=...
```

**[ ] 3. Create Database Tables in InsForge**
- [ ] Run migrations to create tables:
  - [ ] `users` table
  - [ ] `user_logins` table
  - [ ] `server_settings` table
  - [ ] `search_history` table
  - [ ] `daily_search_quotas` table

*Use the SQL from [SUPABASE_SETUP.md](SUPABASE_SETUP.md) - the schema is the same*

---

## 📊 Data Import (BLOCKING)

### Import Your Supabase Data into InsForge

**[ ] 4. Run Data Migration Script**

Follow the step-by-step guide: [INSFORGE_DATA_IMPORT.md](INSFORGE_DATA_IMPORT.md)

Import these files in order:
1. **insforge-data-migration.sql** (server settings + quotas)
2. **insforge-search-history-import.sql** (search history data)
3. **insforge-users-import.sql** (user accounts)

Verify all data imported:
```sql
SELECT COUNT(*) FROM "public"."users"; -- Should be 558+
SELECT COUNT(*) FROM "public"."search_history"; -- Should be 195+
SELECT COUNT(*) FROM "public"."server_settings"; -- Should be 3
SELECT COUNT(*) FROM "public"."daily_search_quotas"; -- Should be 1
```

---

## 🔐 Authentication Setup

### Configure Google OAuth in InsForge

**[ ] 5. Setup Google OAuth**
- [ ] Go to InsForge Dashboard → Authentication → Providers
- [ ] Enable Google OAuth
- [ ] Add Google Cloud credentials:
  - [ ] Client ID
  - [ ] Client Secret
- [ ] Set Redirect URL: `https://your-domain/auth/callback`

**[ ] 6. Test Login Flow**
- [ ] Run `npm run dev`
- [ ] Try logging in with Google
- [ ] Check if session is created
- [ ] Verify `insforge.auth.getCurrentSession()` works

---

## 🧪 Testing

### Verify Everything Works

**[ ] 7. Test Core Features**
- [ ] Login with Google ✓
- [ ] View student profile ✓
- [ ] Search for students ✓
- [ ] Check rate limiting (5 searches/day) ✓
- [ ] View search history ✓
- [ ] Check admin panel ✓
  - [ ] View all users
  - [ ] Manage roles
  - [ ] Control server status
  - [ ] Configure rate limiting

**[ ] 8. Test in Different Countries**
- [ ] Ask a user from your country to test
- [ ] Confirm they can login
- [ ] Confirm they can use the app

---

## 🧹 Cleanup

### Remove Old Supabase Files

**[ ] 9. Delete Legacy Supabase Code** (AFTER testing)
- [ ] Delete `src/lib/supabase/client.ts`
- [ ] Delete `src/lib/supabase/server.ts`

**[ ] 10. Update Documentation**
- [ ] Update README.md with InsForge instead of Supabase
- [ ] Update INSTALLATION.md with InsForge setup
- [ ] Update environment variables documentation

---

## 📝 Detailed Guides

For step-by-step instructions, see:
- **Data Import**: [INSFORGE_DATA_IMPORT.md](INSFORGE_DATA_IMPORT.md)
- **Installation**: [INSTALLATION.md](INSTALLATION.md)
- **Rate Limiting**: [RATE_LIMITING_DOCUMENTATION.md](RATE_LIMITING_DOCUMENTATION.md)
- **Search Features**: [SEARCH_HISTORY_QUICKSTART.md](SEARCH_HISTORY_QUICKSTART.md)

---

## 🎯 Testing Checklist

Before telling users to migrate:

```bash
# 1. Start dev server
npm run dev

# 2. Login test
# Go to http://localhost:3000
# Try: Google login → should redirect to InsForge OAuth → callback to /dashboard

# 3. Search test
# In dashboard, search for a student registration number
# Should return results from search_history table

# 4. Rate limit test
# Make 5 searches
# 6th search should be blocked with "Daily limit reached"

# 5. Admin test
# Login as admin user
# Go to /admin
# Should see user management panel
# Should see server settings toggles
```

---

## 🚨 If Something Breaks

**Login not working?**
- Check `.env.local` has correct InsForge credentials
- Verify Google OAuth is configured in InsForge dashboard
- Check browser console for errors in dev tools

**Database queries failing?**
- Verify all tables exist in InsForge SQL Editor
- Check that data was imported successfully
- Run verification queries from INSFORGE_DATA_IMPORT.md

**Rate limiting not working?**
- Check `daily_search_quotas` table has at least 1 row
- Verify `checkDailySearchLimit()` function in `src/lib/rate-limit.ts`
- Check InsForge database connection in `src/lib/insforge/server.ts`

**Search history not logging?**
- Verify `search_history` table exists and is empty (or has data)
- Check `logSearchHistoryServer()` function in `src/lib/search-history-server.ts`
- Check database permissions/RLS policies

---

## 💡 Progress Summary

| Phase | Status | Date |
|-------|--------|------|
| Code Migration | ✅ COMPLETE | March 2, 2026 |
| Environment Setup | ⏳ IN PROGRESS | Start here! |
| Data Import | ⏳ PENDING | After env setup |
| Google OAuth | ⏳ PENDING | After env setup |
| Testing | ⏳ PENDING | Last step |
| **LAUNCH** | 🎯 **TARGET** | **This week!** |

---

## 🎉 You're Almost There!

**Next Action**: Update `.env.local` with your InsForge credentials and begin data import.

All users in your country will be able to access the website once these steps are complete! 🚀
