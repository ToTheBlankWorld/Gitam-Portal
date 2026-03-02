# 🚀 InsForge Manual Data Import (5 Minutes)

Your data is ready! Here's how to import it in the InsForge dashboard:

## Step 1: Open InsForge SQL Editor
1. Go to https://insforge.dev/dashboard
2. Click your **"Kuro"** project
3. Click **Database** → **SQL Editor** (left sidebar)

## Step 2: Import Server Settings (30 seconds)

**Copy this SQL and paste into the SQL Editor:**

```sql
INSERT INTO "public"."server_settings" ("id", "key", "value", "description", "updated_by", "updated_at", "created_at") VALUES 
('64184c1c-8f69-4c0a-b82d-ac4f02c23f97', 'rate_limit_enabled', 'true', 'Enable/disable daily search rate limiting', 'nmanda2@gitam.in', '2026-03-02 09:00:10.222', '2026-02-21 06:55:25.932867'), 
('6a5b0661-5d3e-430d-b3d6-edfd5b1e851d', 'server_enabled', 'true', 'Global server on/off toggle for all users', 'nmanda2@gitam.in', '2026-02-27 07:34:18.172', '2026-02-11 09:19:51.576548'), 
('cae07433-acb4-43c7-9f13-ae23eee5f8c7', 'server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom message displayed when server is offline', 'nmanda2@gitam.in', '2026-02-27 07:34:18.453', '2026-02-11 10:03:54.05551');
```

Click **Run** → You should see ✅ "3 rows inserted"

---

## Step 3: Import Daily Search Quotas (30 seconds)

**Create a NEW query and paste this:**

```sql
INSERT INTO "public"."daily_search_quotas" ("id", "user_email", "searches_today", "reset_at", "last_search_at", "created_at", "updated_at") VALUES 
('fdba077b-4ec1-46c0-b130-412ddba404e5', 'dgolugu2@student.gitam.edu', '2', '2026-03-02 18:30:00', '2026-03-02 09:00:59.717', '2026-03-02 09:00:43.416729', '2026-03-02 09:00:59.717');
```

Click **Run** → You should see ✅ "1 row inserted"

---

## Step 4: Import Search History (1 minute)

1. Open the file: `insforge-search-history-import.sql` from your project folder
2. Copy **ALL** the content (Ctrl+A, Ctrl+C)
3. Create a NEW query in InsForge SQL Editor
4. Paste the content
5. Click **Run** → Wait for ✅ completion (~195+ rows)

---

## Step 5: Import Users (2 minutes)

1. Open the file: `insforge-users-import.sql` from your project folder
2. Copy **ALL** the content (Ctrl+A, Ctrl+C)
3. Create a NEW query in InsForge SQL Editor
4. Paste the content
5. Click **Run** → Wait for ✅ completion (~558+ rows)

---

## ✅ Verify Success

Run this query to check:

```sql
SELECT 'server_settings' as table_name, COUNT(*) as count FROM "public"."server_settings"
UNION ALL
SELECT 'daily_search_quotas', COUNT(*) FROM "public"."daily_search_quotas"
UNION ALL
SELECT 'search_history', COUNT(*) FROM "public"."search_history"
UNION ALL
SELECT 'users', COUNT(*) FROM "public"."users";
```

**Expected results:**
- server_settings: 3
- daily_search_quotas: 1  
- search_history: 195+
- users: 558+

---

## 🎯 That's It!

Once verified:

1. ✅ Update `.env.local` with your InsForge credentials
2. ✅ Run `npm run dev`
3. ✅ Test login → should work!

**Total time: ~5 minutes!**

---

## 📂 Files Ready in Your Project Folder:

- `insforge-data-migration.sql` - Settings + quotas (small, paste directly)
- `insforge-search-history-import.sql` - Search history data (30 KB)
- `insforge-users-import.sql` - User accounts (88 KB)

All prepared and ready to import! 🚀
