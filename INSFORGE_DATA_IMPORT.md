# 📊 InsForge Data Import Guide

Complete step-by-step instructions to import your Supabase data into InsForge.

---

## 📋 Files Created

Three SQL migration files have been created in your project:

1. **insforge-data-migration.sql** (4 KB)
   - Server settings (3 rows)
   - Daily search quotas (1 row)
   - Verification queries
   
2. **insforge-search-history-import.sql** (30 KB)
   - All search history records (~195+ rows)
   
3. **insforge-users-import.sql** (88 KB)
   - All user accounts (~558+ rows)

---

## 🚀 Step-by-Step Import Process

### **Step 1: Access InsForge Dashboard**

1. Go to [InsForge Dashboard](https://insforge.dev/dashboard)
2. Log in with your account
3. Select your project
4. Click **Database** → **SQL Editor** (or **Query Editor**)

---

### **Step 2: Import Server Settings & Quotas**

1. Open the file: `insforge-data-migration.sql`
2. Copy the entire contents
3. Paste into InsForge SQL Editor
4. Click **Run** or press `Ctrl+Enter`
5. Wait for the ✓ success confirmation
6. You should see: "3 rows inserted" (server_settings)
7. You should see: "1 row inserted" (daily_search_quotas)

**✅ Expected Output:**
```
Server settings created (3 rows)
Daily search quotas created (1 row)
```

---

### **Step 3: Import Search History**

1. Open the file: `insforge-search-history-import.sql`
2. Copy the entire contents
3. Paste into a **new query** in InsForge SQL Editor
4. Click **Run**
5. Wait for completion (may take a few seconds for 195+ rows)
6. Confirm success message

**✅ Expected Output:**
```
Search history records inserted (195+ rows)
```

---

### **Step 4: Import Users**

1. Open the file: `insforge-users-import.sql`
2. Copy the entire contents
3. Paste into a **new query** in InsForge SQL Editor
4. Click **Run**
5. Wait for completion (may take 5-10 seconds for 558+ rows)
6. Confirm success message

**✅ Expected Output:**
```
User records inserted (558+ rows)
```

---

## ✅ Verify All Data Imported Correctly

After all imports complete, run these verification queries in InsForge:

### Verification Query 1: Check Row Counts
```sql
SELECT 
  (SELECT COUNT(*) FROM "public"."server_settings") as server_settings,
  (SELECT COUNT(*) FROM "public"."daily_search_quotas") as daily_quotas,
  (SELECT COUNT(*) FROM "public"."search_history") as search_history,
  (SELECT COUNT(*) FROM "public"."users") as users;
```

**Expected Result:**
| server_settings | daily_quotas | search_history | users |
|-----------------|--------------|----------------|-------|
| 3               | 1            | 195+           | 558+  |

---

### Verification Query 2: Check Sample Data
```sql
-- Check server settings
SELECT * FROM "public"."server_settings" LIMIT 3;

-- Check a user
SELECT email, full_name, role FROM "public"."users" WHERE role = 'admin' LIMIT 1;

-- Check search history
SELECT user_email, searched_reg_no, created_at FROM "public"."search_history" LIMIT 5;

-- Check rate limiting data
SELECT user_email, searches_today, reset_at FROM "public"."daily_search_quotas" LIMIT 1;
```

---

## 🔧 Troubleshooting

### Issue: "Duplicate key value violates unique constraint"
**Solution:** 
- The records might already exist
- Delete existing records first: `DELETE FROM "public"."users";`
- Then run the import again

### Issue: "Foreign key constraint violation"
**Solution:**
- Insert data in this order:
  1. Users first
  2. Then daily_search_quotas
  3. Then search_history
  4. Then server_settings last

### Issue: "Connection timeout"
**Solution:**
- For large datasets (558+ users), try:
  - Splitting the users file into smaller chunks
  - Run one INSERT statement at a time
  - Contact InsForge support if issues persist

### Issue: Special characters not imported correctly
**Solution:**
- Ensure your InsForge SQL Editor is set to UTF-8 encoding
- Check that the SQL file is saved as UTF-8

---

## 📊 Data Summary

| Table | Rows | Size | Status |
|-------|------|------|--------|
| server_settings | 3 | 1 KB | Ready |
| daily_search_quotas | 1 | <1 KB | Ready |
| search_history | 195+ | 30 KB | Ready |
| users | 558+ | 88 KB | Ready |
| **TOTAL** | **757+** | **120 KB** | ✅ All Ready |

---

## 🎯 What's Next

After importing all data:

1. **Set Environment Variables** in `.env.local`:
   ```env
   NEXT_PUBLIC_INSFORGE_URL=your-insforge-url
   NEXT_PUBLIC_INSFORGE_ANON_KEY=your-anon-key
   INSFORGE_SERVICE_KEY=your-service-key
   ```

2. **Configure Google OAuth** in InsForge Dashboard:
   - Go to Authentication → Google Provider
   - Add your Google Client ID and Secret
   - Set redirect URL to: `https://your-domain/auth/callback`

3. **Test the application**:
   ```bash
   npm run dev
   ```

4. **Test data integrity**:
   - Login as admin user (check your admins list)
   - Try searching for a student
   - Check rate limiting is working
   - Verify search history is logged

---

## ✨ You're All Set!

Your data is now in InsForge. Users in your country can now access the website! 🎉

Need help? Check the other migration guides:
- [INSTALLATION.md](INSTALLATION.md) - General setup
- [RATE_LIMITING_DOCUMENTATION.md](RATE_LIMITING_DOCUMENTATION.md) - Rate limiting details
- [SEARCH_HISTORY_QUICKSTART.md](SEARCH_HISTORY_QUICKSTART.md) - Search features
