# 🔧 FIX: Create Tables First!

The error you're seeing means **the tables don't exist yet**. 

## ✅ Solution: Run This FIRST

### Step 1: Clear the current query
Delete the INSERT query in your SQL Editor

### Step 2: Copy & Paste the CREATE TABLE script
1. Open the file: `insforge-create-tables.sql` from your project folder
2. Copy ALL the content (Ctrl+A, Ctrl+C)
3. Paste it into InsForge SQL Editor
4. Click **Run**

You should see:
```
✅ CREATE TABLE (all tables created)
```

### Step 3: Now Import the Data

Once tables are created, follow these steps in order:

#### 3a. Server Settings
```sql
INSERT INTO "public"."server_settings" ("id", "key", "value", "description", "updated_by", "updated_at", "created_at") VALUES 
('64184c1c-8f69-4c0a-b82d-ac4f02c23f97', 'rate_limit_enabled', 'true', 'Enable/disable daily search rate limiting', 'nmanda2@gitam.in', '2026-03-02 09:00:10.222', '2026-02-21 06:55:25.932867'), 
('6a5b0661-5d3e-430d-b3d6-edfd5b1e851d', 'server_enabled', 'true', 'Global server on/off toggle for all users', 'nmanda2@gitam.in', '2026-02-27 07:34:18.172', '2026-02-11 09:19:51.576548'), 
('cae07433-acb4-43c7-9f13-ae23eee5f8c7', 'server_offline_message', 'We''re conducting scheduled maintenance. Please check back shortly.', 'Custom message displayed when server is offline', 'nmanda2@gitam.in', '2026-02-27 07:34:18.453', '2026-02-11 10:03:54.05551');
```
✅ Should show: "3 rows inserted"

#### 3b. Daily Search Quotas
```sql
INSERT INTO "public"."daily_search_quotas" ("id", "user_email", "searches_today", "reset_at", "last_search_at", "created_at", "updated_at") VALUES 
('fdba077b-4ec1-46c0-b130-412ddba404e5', 'dgolugu2@student.gitam.edu', '2', '2026-03-02 18:30:00', '2026-03-02 09:00:59.717', '2026-03-02 09:00:43.416729', '2026-03-02 09:00:59.717');
```
✅ Should show: "1 row inserted"

#### 3c. Search History
Copy from `insforge-search-history-import.sql` and paste
✅ Should show: "195+ rows inserted"

#### 3d. Users
Copy from `insforge-users-import.sql` and paste
✅ Should show: "558+ rows inserted"

---

## 🎯 Complete Order:
1. ✅ Run `insforge-create-tables.sql` (CREATE TABLES)
2. ✅ Run server settings INSERT
3. ✅ Run daily quotas INSERT
4. ✅ Run search history INSERT
5. ✅ Run users INSERT

---

## ✨ After All Imports Complete

Run this verification query:
```sql
SELECT 
  (SELECT COUNT(*) FROM "public"."server_settings") as server_settings,
  (SELECT COUNT(*) FROM "public"."daily_search_quotas") as daily_quotas,
  (SELECT COUNT(*) FROM "public"."search_history") as search_history,
  (SELECT COUNT(*) FROM "public"."users") as users;
```

Expected output:
```
server_settings: 3
daily_quotas: 1
search_history: 195+
users: 558+
```

Done! 🎉
