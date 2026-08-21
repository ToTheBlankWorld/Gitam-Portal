<div align="center">

<img src="public/gitamrepo_1.svg" alt="GitamRepo" width="120" />

# 🎓 GitamRepo

### **The unofficial, unfairly fast GITAM student portal.**

*Attendance • Results • Timetable • Fees • Faculty • SMS — one login, one dashboard, zero pain.*

<br/>

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

[![InsForge](https://img.shields.io/badge/InsForge-BaaS-6366F1?style=for-the-badge&logo=postgresql&logoColor=white)](https://insforge.dev)
[![Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)
[![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](public/manifest.json)
[![License](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](#-license)

<br/>

**[⚡ Quick Start](#-quick-start) · [🧩 Features](#-feature-matrix) · [🏗️ Architecture](#️-architecture) · [🔌 API](#-api-surface) · [🗄️ Database](#️-database) · [🛡️ Security](#️-security-stack)**

</div>

---

## 🎯 What is this?

**GitamRepo** is a full-stack Next.js app that sits in front of GITAM's scattered legacy systems — `login.gitam.edu`, `gstudent.gitam.edu`, `glearn.gitam.edu`, `doeresults.gitam.edu` — scrapes/proxies them, normalises the mess, and serves it as one fast, modern, installable dashboard.

```
   GITAM's reality                    GitamRepo
  ─────────────────                  ───────────
  4 portals, 3 logins        ──>      1 Google sign-in
  ASP.NET + table soup       ──>      React 19 + Framer Motion
  5–10s per request          ──>      ~400ms batched edge call
  no mobile story            ──>      installable PWA
```

> [!NOTE]
> Not affiliated with GITAM Deemed to be University. Built by students, for students.

---

## ✨ Feature Matrix

<table>
<tr><th align="left">🧑‍🎓 Student</th><th align="left">👑 Owner / Admin</th></tr>
<tr valign="top"><td>

- 📊 **Dashboard** — live stats, today's classes, alerts
- 📅 **Attendance** — sync + bunk/grade prediction engine
- 🏆 **Results** — SGPA/CGPA, sessionals, credits, calculator
- 🗓️ **Timetable** — full semester grid
- 💰 **Fees** — dues, receipts, bucketed history
- 👨‍🏫 **Faculty Lookup** — profiles, photos, CSV export
- 💬 **SMS History** — semester-wise college SMS archive
- 🎁 **Benefits** — student dev-tool perks hub
- 🔎 **Search + History** — reg-no lookup with own log
- 📱 **PWA** — install, offline shell, service worker

</td><td>

- 🔐 **RBAC** — `owner` > `admin` > `user` hierarchy
- 🚦 **Server Kill-Switch** — global on/off + custom offline copy
- 📢 **Login Alert Banner** — ✅ good / 🟡 update / 🔴 issue
- 📈 **Search Analytics** — IST day / week / month aggregates
- 🧾 **Search Logs** — per-user grouping, CSV export, purge
- 🛡️ **Protection List** — hide specific reg-nos from non-owners
- ⏰ **Rate Limit Control** — live quota tuning + overrides
- 👥 **User Management** — roles, bans, login analytics
- 🚫 **DevTools Ban** — auto-ban inspectors by device + IP
- ⚙️ **Server Settings** — key/value runtime config

</td></tr>
</table>

---

## 🧪 The Interesting Bits

<details>
<summary><b>🚦 Rate Limiting — 5 searches/day, midnight IST reset</b></summary>

<br/>

Regular users get **5 profile searches per day**. Admins and owners are exempt. Everything is bucketed in **IST (UTC+5:30)** — a search at 02:00 IST belongs to the IST day, not the previous UTC day.

```mermaid
flowchart LR
    A[Search] --> B{Admin or Owner?}
    B -- yes --> P[Unlimited]
    B -- no --> C{searches_today &lt; 5?}
    C -- yes --> D[Allow + increment]
    C -- no --> E[Blocked until 00:00 IST]
    D --> F[(daily_search_quotas)]
    E --> F
```

**Tune it** in [`src/lib/rate-limit.ts:16`](src/lib/rate-limit.ts):

```ts
const DAILY_LIMIT = 5; // <- the whole knob
```

**Endpoints**

| Method | Route | Returns |
| :-- | :-- | :-- |
| `GET` | `/api/student/rate-limit` | `remaining_searches`, `reset_at`, `message` |
| `POST` | `/api/student/rate-limit` | full quota stats + `is_admin` |

```jsonc
// GET /api/student/rate-limit   ->  200 OK
{
  "allowed": true,
  "remaining_searches": 3,
  "total_limit": 5,
  "searches_today": 2,
  "reset_at": "2026-08-22T00:00:00+05:30",
  "message": "3 searches remaining today"
}
```

📖 Deep dive → [RATE_LIMITING_DOCUMENTATION.md](RATE_LIMITING_DOCUMENTATION.md) · [RATE_LIMITING_SETUP.md](RATE_LIMITING_SETUP.md)

</details>

<details>
<summary><b>🛡️ Protection List — make a registration number invisible</b></summary>

<br/>

Owners can mark any reg-no as protected. Non-owners searching it get a **custom message** instead of data. Owners always bypass. Fully DB-driven — no redeploy to protect someone.

Manage at **`/admin/protection-list`**.

| Method | Route | Role |
| :-- | :-- | :-- |
| `GET` | `/api/admin/protection-list` | owner |
| `POST` | `/api/admin/protection-list` | owner |
| `DELETE` | `/api/admin/protection-list/{id}` | owner |

```sql
CREATE TABLE public.protection_list (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number varchar UNIQUE NOT NULL,
  protection_message  text NOT NULL,
  created_at          timestamptz DEFAULT CURRENT_TIMESTAMP
);
```

📖 Deep dive → [PROTECTION_LIST_DOCUMENTATION.md](PROTECTION_LIST_DOCUMENTATION.md) · [PROTECTION_LIST_IMPLEMENTATION.md](PROTECTION_LIST_IMPLEMENTATION.md)

</details>

<details>
<summary><b>🚫 DevTools Ban — inspect the app, lose the app for 10 minutes</b></summary>

<br/>

The client detector ([`src/components/security/devtools-protection.tsx`](src/components/security/devtools-protection.tsx)) reports an open inspector. The server writes a ban row keyed on **both** identifiers:

- 🖥️ **`device_id`** — browser fingerprint ([`src/lib/device-id.ts`](src/lib/device-id.ts))
- 🌐 **`ip_address`** — the connecting IP

A lookup matches on **either**, so switching campus wifi → mobile data keeps the device banned, and a fresh browser on the same connection stays banned by IP.

> [!IMPORTANT]
> The window is **10 minutes on purpose** — fingerprints collide (a lab of identical laptops) and carrier NAT hides thousands of phones behind one IP. Short bans keep the blast radius of a false match small.

Bans used to live in an in-process `Map`: invisible across Vercel lambdas and wiped on every deploy. Now they are rows in `devtools_bans` with `expires_at` indexes.

</details>

<details>
<summary><b>📈 Search Analytics — IST-aligned aggregates</b></summary>

<br/>

[`/api/admin/search-analytics`](src/app/api/admin/search-analytics/route.ts) buckets `search_history` on calendar boundaries in IST:

| Bucket | Boundary |
| :-- | :-- |
| 📆 **Day** | IST midnight → midnight |
| 🗓️ **Week** | Monday → Sunday |
| 📅 **Month** | calendar month |

Plus a day-wise report of **which reg-nos were looked up and by whom**, rendered with Recharts on `/admin/search-analytics`. CSV export included.

📖 Deep dive → [SEARCH_HISTORY_DOCUMENTATION.md](SEARCH_HISTORY_DOCUMENTATION.md) · [SEARCH_HISTORY_QUICKSTART.md](SEARCH_HISTORY_QUICKSTART.md)

</details>

<details>
<summary><b>👑 Owner Flow — the choice page</b></summary>

<br/>

```mermaid
flowchart TD
    A[Sign in with Google] --> B[InsForge Auth]
    B --> C{role?}
    C -- owner --> D[/choice-page/]
    D --> E[Admin Panel]
    D --> F[G-Repo student portal]
    C -- admin --> E
    C -- user --> G{server_enabled?}
    G -- true --> H[/dashboard/]
    G -- false --> I[/server-off/]
```

📖 Deep dive → [OWNER_AUTHENTICATION.md](OWNER_AUTHENTICATION.md)

</details>

---

## 🛠️ Tech Stack

<table>
<tr><td><b>🎨 Frontend</b></td><td>

`Next.js 16` App Router · `React 19` · `TypeScript 5.7` · `Tailwind 3.4`<br/>
`Radix UI` + `shadcn/ui` · `Framer Motion` + `GSAP` + `motion`<br/>
`Zustand` state · `React Hook Form` + `Zod` · `Recharts`<br/>
`Geist Sans/Mono` (self-hosted) + `Space Grotesk` (wordmark only)

</td></tr>
<tr><td><b>⚙️ Backend</b></td><td>

`InsForge` BaaS · `PostgreSQL` + RLS · `InsForge Auth` + Google OAuth2<br/>
`Deno` edge functions · Object Storage · Next.js Route Handlers<br/>
`Cheerio` + `Axios` scraping · `tough-cookie` session jars

</td></tr>
<tr><td><b>🚀 Infra</b></td><td>

`Vercel` hosting · `Vercel Analytics` · Service Worker PWA<br/>
`ESLint 9` · `PostCSS` + `Autoprefixer` · `tsx` scripts

</td></tr>
</table>

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client["Browser / PWA"]
        UI["Next.js 16 App Router<br/>React 19 + Tailwind"]
    end

    subgraph Vercel["Vercel"]
        API["Route Handlers<br/>/api and /api/v2"]
        LIB["lib/gitam · lib/insforge<br/>rate-limit · roles · session"]
    end

    subgraph InsForge["InsForge"]
        DB[("PostgreSQL + RLS")]
        AUTH["Auth + Google OAuth2"]
        EDGE["Deno Edge Functions<br/>gitam-proxy · gitam-batch<br/>swift-handler · quick-endpoint"]
    end

    subgraph GITAM["GITAM Legacy"]
        G1["login.gitam.edu"]
        G2["gstudent.gitam.edu"]
        G3["glearn.gitam.edu"]
        G4["doeresults.gitam.edu"]
    end

    UI --> API --> LIB
    LIB --> DB
    UI --> AUTH --> DB
    LIB --> EDGE --> G1 & G2 & G3 & G4
```

**Why the edge proxy?** Every upstream GITAM URL lives in [`insforge/functions/gitam-proxy.ts`](insforge/functions/gitam-proxy.ts) behind an **allow-list** — without it, the function is an open proxy anyone who finds the URL can aim at any host. The proxy stays deliberately thin: it relays raw upstream JSON, while all shaping (grade merging, semester grouping, fee bucketing) stays in [`src/lib/gitam/glearn.ts`](src/lib/gitam/glearn.ts) so those ~700 lines are not maintained in two runtimes.

---

## 📁 Project Structure

```
gitam-repo/
├── 📂 src/
│   ├── 📂 app/
│   │   ├── 📂 api/
│   │   │   ├── 🔐 auth/       login · logout · callback · check-user
│   │   │   ├── 👑 admin/      users · roles · analytics · protection · settings
│   │   │   ├── 🎓 student/    profile · attendance · results · fees · timetable …
│   │   │   ├── ⚡ v2/student/ glearn-backed fast endpoints (dashboard · credits · sms)
│   │   │   ├── 👨‍🏫 faculty/    lookup + photo proxy
│   │   │   ├── 🛡️ security/   devtools ban check
│   │   │   └── ❤️ health/     server status probe
│   │   ├── 📊 dashboard/      12 student pages
│   │   ├── ⚙️ admin/          7 control panels
│   │   ├── 🚪 choice-page/    owner fork: admin vs student
│   │   ├── 🛠️ server-off/     maintenance screen
│   │   ├── 🚦 rate-limit/     quota-exceeded screen
│   │   └── 🚫 protected-registration/
│   ├── 📂 components/
│   │   ├── ui/         shadcn primitives     │  dashboard/  cards + page kit
│   │   ├── admin/      charts + layout       │  brand/      logo + wordmark
│   │   ├── effects/    cursor · particles    │  security/   devtools guard
│   │   └── auth/       login form            │  providers/  theme · status
│   ├── 📂 lib/
│   │   ├── gitam/      api · gapi · glearn · mobile-api
│   │   ├── insforge/   client · server · index
│   │   ├── attendance/ algorithm.ts   <- bunk / grade prediction
│   │   ├── rate-limit.ts · roles.ts · role-middleware.ts
│   │   ├── devtools-ban.ts · device-id.ts · session.ts
│   │   └── search-history.ts · server-status.ts · admin-utils.ts
│   ├── 📂 hooks/       alert-settings · inactivity-logout · search-history · toast
│   └── 📂 types/       rbac.ts · search-history.ts
├── 📂 insforge/functions/gitam-proxy.ts
├── 📂 migrations/      *.sql
├── 📂 docs/            schema + GITAM API reference
└── 📂 public/          manifest · sw.js · icons
```

---

## ⚡ Quick Start

### 📋 Prerequisites

| | Requirement |
| :--: | :-- |
| 🟢 | **Node.js 18+** and npm |
| 🐙 | **Git** |
| 🟣 | An **InsForge** project ([insforge.dev](https://insforge.dev)) |
| 🔵 | **Google OAuth** credentials (Google Cloud Console) |
| 👑 | An owner row in the `users` table |

### 🚀 Get running

```bash
git clone https://github.com/ToTheBlankWorld/Gitam-LoL.git
cd Gitam-LoL
npm install
# create .env.local (see below), then:
npm run dev
```

→ **[http://localhost:3000](http://localhost:3000)** 🎉

### 🔑 Environment Variables

```env
# ── InsForge ───────────────────────────────────────────
NEXT_PUBLIC_INSFORGE_URL=https://<project>.<region>.insforge.app
NEXT_PUBLIC_INSFORGE_ANON_KEY=ik_...
INSFORGE_SERVICE_KEY=ik_...

# ── Google OAuth ───────────────────────────────────────
NEXT_PUBLIC_GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-...

# ── Sessions ───────────────────────────────────────────
SESSION_SECRET=   # openssl rand -base64 32
```

| Variable | Scope | Purpose |
| :-- | :--: | :-- |
| `NEXT_PUBLIC_INSFORGE_URL` | 🌐 public | InsForge project base URL |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | 🌐 public | RLS-scoped browser key |
| `INSFORGE_SERVICE_KEY` | 🔒 server | Bypasses RLS — **never** expose |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | 🌐 public | OAuth client id |
| `GOOGLE_CLIENT_SECRET` | 🔒 server | OAuth secret |
| `SESSION_SECRET` | 🔒 server | Session cookie encryption |

> [!WARNING]
> `INSFORGE_SERVICE_KEY` bypasses every row-level security policy. Keep it out of `NEXT_PUBLIC_*`, out of client components, and out of git.

### 🗄️ Apply the schema

```bash
# via InsForge CLI
insforge migrate

# or paste into the InsForge SQL editor
cat migrations/20260805045719_migrate-from-old-project.sql
```

### 👑 Promote yourself to owner

```sql
UPDATE public.users SET role = 'owner' WHERE email = 'you@gmail.com';
```

Sign in with Google → the **owner choice page** appears → pick **Admin Panel** or **G-Repo**.

---

## 🔌 API Surface

<details>
<summary><b>🔐 Auth</b></summary>

| Method | Route |
| :-- | :-- |
| `POST` | `/api/auth/login` |
| `POST` | `/api/auth/logout` |
| `GET` | `/api/auth/callback` |
| `GET` | `/api/auth/check-user` |

</details>

<details>
<summary><b>🎓 Student (v1)</b></summary>

`/api/student/…` → `profile` · `attendance` · `results` · `courses` · `timetable` · `fees` · `events` · `notices` · `scholarship` · `photo` · `permissions` · `rate-limit` · `search-history`

</details>

<details>
<summary><b>⚡ Student (v2 — glearn-backed, faster)</b></summary>

`/api/v2/student/…` → `dashboard` · `profile` · `attendance` · `results` · `credits` · `timetable` · `fees` · `sms-history`

`v2/dashboard` fans out profile + fees (glearn) and timetable + attendance (legacy batch function) in parallel, and **degrades instead of failing** when the legacy function is down.

</details>

<details>
<summary><b>👑 Admin</b></summary>

| Route | Purpose |
| :-- | :-- |
| `/api/admin/users` | list users, login counts, ban state |
| `/api/admin/update-user-role` | promote / demote |
| `/api/admin/check-access` | role gate probe |
| `/api/admin/search-analytics` | IST day/week/month aggregates |
| `/api/admin/search-history` | raw log |
| `/api/admin/search-history-by-user` | grouped log |
| `/api/admin/search-quotas` | live quota table |
| `/api/admin/rate-limit` | quota control |
| `/api/admin/protection-list[/{id}]` | protected reg-nos |
| `/api/admin/server-settings` | kill-switch + offline copy |
| `/api/admin/alert-settings` | login banner config |

</details>

<details>
<summary><b>🧩 Misc</b></summary>

| Route | Purpose |
| :-- | :-- |
| `/api/health` | server-enabled probe (client polls every 5s) |
| `/api/faculty/lookup` | staff search |
| `/api/faculty-photo` | staff photo proxy |
| `/api/security/devtools` | report + check devtools bans |

</details>

---

## 🗄️ Database

PostgreSQL on InsForge, **RLS on every table**.

| 📋 Table | What it holds |
| :-- | :-- |
| `users` | email · role · `login_count` · `first/last_login` · `is_banned` |
| `server_settings` | `server_enabled` · `server_offline_message` · alert banner (key/value) |
| `search_history` | every reg-no lookup, 3-day rolling retention |
| `daily_search_quotas` | `searches_today` · `reset_at` · `last_search_at` |
| `protection_list` | protected reg-nos + custom message |
| `devtools_bans` | `device_id` · `ip_address` · `reason` · `expires_at` |

<details>
<summary>📐 <b>Indexes worth knowing</b></summary>

```sql
idx_users_email               (email)
idx_users_role                (role)
idx_daily_search_quotas_email (user_email)
idx_devtools_bans_device      (device_id, expires_at)
idx_devtools_bans_ip          (ip_address, expires_at)
idx_devtools_bans_expires     (expires_at)
```

Ban lookups are a composite hit on `(identifier, expires_at)` — no scan, no stale-row filtering in app code.

</details>

Full DDL → [`migrations/`](migrations/) · [`docs/database_schema.sql`](docs/database_schema.sql)

---

## 🛡️ Security Stack

| Layer | Control |
| :--: | :-- |
| 🔑 | Google OAuth2 via InsForge Auth — no passwords stored |
| 🎭 | RBAC: `owner` > `admin` > `user`, enforced in [`role-middleware.ts`](src/lib/role-middleware.ts) |
| 🧱 | Row-Level Security on every table |
| 🍪 | Encrypted session cookies (`SESSION_SECRET`) |
| ⏱️ | **15-minute inactivity auto-logout** ([`use-inactivity-logout.ts`](src/hooks/use-inactivity-logout.ts)) |
| 🚦 | Per-user daily search quota |
| 🛡️ | Protection List for sensitive registrations |
| 🚫 | DevTools ban (device + IP, 10 min) |
| 🔒 | Edge-proxy host allow-list — no open proxy |
| 🧯 | Global kill-switch → instant maintenance mode |

---

## 📜 Scripts

| Command | Does |
| :-- | :-- |
| `npm run dev` | 🔥 dev server on `:3000` |
| `npm run build` | 📦 production build |
| `npm start` | 🚀 serve the build |
| `npm run lint` | 🧹 ESLint |

---

## 🚀 Deploy

<details open>
<summary><b>▲ Vercel (recommended)</b></summary>

<br/>

1. `npm run build` locally — catch type errors first
2. Push to GitHub
3. Import the repo in Vercel
4. Paste all 6 env vars into **Project → Settings → Environment Variables**
5. Add `https://<your-domain>/auth/callback` to Google OAuth **and** InsForge `allowed_redirect_urls`
6. Ship 🎉

</details>

<details>
<summary><b>🐳 Self-host / Docker</b></summary>

See [INSTALLATION.md](INSTALLATION.md) for Docker and manual Node deployment.

</details>

---

## 🐛 Troubleshooting

<details>
<summary>❓ <b>"I signed in but the owner choice page never shows"</b></summary>

```sql
SELECT email, role FROM public.users WHERE email = 'you@gmail.com';
UPDATE public.users SET role = 'owner' WHERE email = 'you@gmail.com';
```

Then clear `localStorage` and sign in again.

</details>

<details>
<summary>❓ <b>"Stuck on the maintenance page"</b></summary>

```sql
SELECT * FROM public.server_settings;
```

`server_enabled` must be the **string** `'true'`, case-sensitive. Then hit `/api/health` directly — it should report enabled.

</details>

<details>
<summary>❓ <b>"I'm banned and I only opened DevTools once"</b></summary>

Bans last **10 minutes** and match on device fingerprint **or** IP — a shared network can catch you. Wait it out, or as owner delete the row:

```sql
DELETE FROM public.devtools_bans WHERE ip_address = '<ip>' OR device_id = '<id>';
```

</details>

<details>
<summary>❓ <b>"Build fails with TypeScript errors"</b></summary>

```bash
rm -rf node_modules .next tsconfig.tsbuildinfo
npm install
npm run build
```

Also confirm every `NEXT_PUBLIC_*` var exists — missing ones fail at build, not runtime.

</details>

<details>
<summary>❓ <b>"OAuth redirect_uri_mismatch"</b></summary>

The callback must be registered in **both** places:

- Google Cloud Console → Authorized redirect URIs
- `insforge.toml` → `[auth] allowed_redirect_urls`

Local value: `http://localhost:3000/auth/callback`

</details>

<details>
<summary>❓ <b>"Database errors / empty responses"</b></summary>

Check `INSFORGE_SERVICE_KEY` is set server-side, the migration actually ran, and RLS policies exist for the table you are hitting. InsForge dashboard logs show the failing SQL.

</details>

---

## 📚 Docs Index

| 📄 File | 📖 Covers |
| :-- | :-- |
| [DOCUMENTATION.md](DOCUMENTATION.md) | Full technical reference |
| [INSTALLATION.md](INSTALLATION.md) | Step-by-step setup and deployment |
| [OWNER_AUTHENTICATION.md](OWNER_AUTHENTICATION.md) | Owner flow, server management, APIs |
| [RATE_LIMITING_DOCUMENTATION.md](RATE_LIMITING_DOCUMENTATION.md) | Quota internals |
| [RATE_LIMITING_SETUP.md](RATE_LIMITING_SETUP.md) | Quota setup guide |
| [PROTECTION_LIST_DOCUMENTATION.md](PROTECTION_LIST_DOCUMENTATION.md) | Protection API reference |
| [PROTECTION_LIST_IMPLEMENTATION.md](PROTECTION_LIST_IMPLEMENTATION.md) | Implementation notes |
| [SEARCH_HISTORY_DOCUMENTATION.md](SEARCH_HISTORY_DOCUMENTATION.md) | Logging and analytics |
| [SEARCH_HISTORY_QUICKSTART.md](SEARCH_HISTORY_QUICKSTART.md) | 5-minute version |
| [OPTIMIZATION_NOTES.md](OPTIMIZATION_NOTES.md) | Performance work log |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [AGENTS.md](AGENTS.md) | AI agent / contributor conventions |
| [docs/GITAM_API_DOCUMENTATION.md](docs/GITAM_API_DOCUMENTATION.md) | Reverse-engineered GITAM endpoints |

---

## 🤝 Contributing

```bash
git checkout -b feat/your-thing
# code
npm run lint && npm run build
git commit -m "feat: your thing"
git push origin feat/your-thing
```

**House rules** — TypeScript everywhere, no `any` escapes · pass ESLint · conventional commit prefixes (`feat:` `fix:` `docs:` `refactor:`) · comments explain **why**, not what · update `CHANGELOG.md` for user-facing changes · never commit secrets.

---

## 📄 License

MIT — see [LICENSE](LICENSE).

---

<div align="center">

### 🎓 Built for GITAM students, by GITAM students.

**Version 1.0.0** · Last updated **August 2026**

*If this saved you from `gstudent.gitam.edu` even once, drop a ⭐*

</div>
