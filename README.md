# 🎓 Gitam-Repo

A self-hosted student portal that puts GITAM's scattered academic services behind one login, one dashboard, and one fast API.

Gitam-Repo sits in front of GITAM's legacy systems — glearn, gstudent, the results portal — and normalises them into a single responsive application. Students sign in with their Gitam email, receive a one-time code instead of juggling portal passwords, and land on a dashboard with their results, attendance, timetable, fees, hostel and disciplinary records. An owner-side admin panel covers user management, search analytics, rate limits, and a site-wide kill switch.

```
   GITAM's reality                     Gitam-Repo
  ─────────────────                  ───────────────
  4 portals, 3 logins        ──>     1 email OTP
  ASP.NET + table soup       ──>     React 19 + Next.js 16
  5-10s per page load        ──>     cached, batched edge calls
  desktop-only portals       ──>     installable PWA
```

---

## ✨ Highlights

| Area | Capabilities |
| :-- | :-- |
| 🔐 **Authentication** | Gitam-only Email OTP, single-use 6-digit codes, 5-minute expiry, 24-hour sessions, brute-force and quota protection |
| 📊 **Student dashboard** | CGPA, latest available SGPA, cumulative credits, backlog count, SGPA trend chart, attendance card |
| 📝 **Academics** | Semester results with sessionals, course structure, credits matrix, attendance breakdown, timetable |
| 👤 **Student data** | Profile, fee history, SMS history, residence/hostel details, security (gate) log, disciplinary records |
| 🛡️ **Admin panel** | User and role management, bans, protection list, search logs and analytics, quota control, alert banner, kill switch |
| 🏗️ **Infrastructure** | InsForge database and services, Supabase Mumbai edge proxy for glearn, Brevo transactional email, server-side authorization on every admin route |
| 📱 **Client** | Responsive UI, dark/light themes, installable PWA, inactivity-safe sessions |

---

## 🔐 Authentication

There are no passwords anywhere in Gitam-Repo. Students prove ownership of a Gitam email address and receive a short-lived session.

### Student flow

```
Gitam email (@gitam.in / @student.gitam.edu)
        ↓  server-side domain validation
6-digit OTP generated
        ↓  sent via Brevo transactional email
OTP verified (single-use, 5 attempts max)
        ↓
Registration number entered
        ↓
24-hour authenticated session
        ↓
Dashboard
```

Only `@gitam.in` and `@student.gitam.edu` addresses can request a code. The domain check runs server-side; the frontend copy is a convenience, not the gate.

### OTP security

| Property | Implementation |
| :-- | :-- |
| Generation | `crypto.randomInt` (CSPRNG) — never `Math.random()` |
| Storage | HMAC-SHA256 hash only; the plaintext exists solely inside the email |
| Lifetime | 5 minutes, enforced server-side |
| Reuse | Single-use; consumption is a conditional atomic update, so replays fail |
| Brute force | Max 5 verification attempts, then the challenge is invalidated |
| Email budget | 60s per-email cooldown · 5/hour and 10/day per email · 15/hour and 40/day per IP · 200/day global ceiling (Brevo's free tier delivers 300/day) |
| Enumeration | Generic responses everywhere; no endpoint reveals whether an account exists |
| Logging | Codes, API keys and secrets are never logged or returned |

### Session model

Sessions use an AES-256-CBC encrypted, `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production) validated server-side on every request.

| Concept | Lifetime |
| :-- | :-- |
| **OTP code** | ~5 minutes |
| **Authenticated session** | 24 hours, absolute |

The 24-hour lifetime is **absolute, not sliding**: a session minted at 10:00 expires at 10:00 the next day regardless of activity. Idle time never signs a student out — there is no inactivity auto-logout — while the manual logout button and every server-side check remain authoritative. When the window ends, the dashboard redirects to the login page with a "Your session has expired" notice and the student starts a fresh OTP login.

Two layers protect the flow: an identity cookie minted at OTP verification, and the dashboard session created at the registration-number step. The registration step requires the verified identity and takes its email from it — a client cannot mint a session for someone else's account.

---

## 📧 Email Delivery

OTP emails are sent through [Brevo](https://www.brevo.com) Transactional Email (`POST https://api.brevo.com/v3/smtp/email`, API key in the `api-key` header). The integration is server-side only: the utility is imported exclusively by API routes, and the key never reaches a client bundle, a log line, or an API response.

Emails carry a branded HTML layout (six digit tiles, expiry line, anti-phishing footer) plus a plain-text fallback, and a static "select the code above to copy it" hint — email clients block JavaScript, so nothing in the email pretends to be interactive.

Configuration (all server-side, never `NEXT_PUBLIC_*`):

```env
BREVO_API_KEY=xkeysib-...     # Brevo dashboard > SMTP & API
BREVO_SENDER_EMAIL=           # a sender verified in the same Brevo account
BREVO_SENDER_NAME=Gitam-Repo  # optional display name
```

---

## 🏗️ Architecture

```
                        ┌─────────────────────────────┐
  Browser (PWA)  ──────▶│  Next.js 16 App Router      │
                        │  React 19 · Route Handlers  │
                        └───────┬───────────┬─────────┘
                                │           │
              InsForge SDK ─────┘           └───── Supabase edge call
              (Postgres, auth          apikey + short-lived HMAC
               storage, functions)           pass-token
                                │           │
                    ┌───────────▼───┐   ┌───▼────────────────────┐
                    │ InsForge      │   │ glearn-proxy (Mumbai)  │
                    │ PostgreSQL    │   │ Supabase edge function │
                    │ users, OTP,   │   │ sole gateway to glearn │
                    │ quotas, logs… │   └───┬────────────────────┘
                    └───────────────┘       │
                                    ┌───────▼────────┐
              Brevo API  ◀──────────┤  GITAM glearn  │
              (OTP emails)          └────────────────┘
```

- **Next.js route handlers** own every decision: session validation, role checks, rate limits, OTP issuance. The browser never talks to GITAM directly, and upstream hosts never appear in client network traffic.
- **InsForge** is the application database (Postgres via `@insforge/sdk`). Service-role operations run server-side only.
- **glearn-proxy** (Supabase, pinned to `ap-south-1`) is the *only* path to glearn. The Next server mints a short-lived HMAC pass-token per request; without the proxy configured, the client fails closed rather than touching glearn directly. Repeat responses are cached for 10 minutes and concurrent identical calls are coalesced.
- **Brevo** handles all outbound email.

---

## 🧰 Tech Stack

| Layer | Tools |
| :-- | :-- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 3.4, Framer Motion, Radix UI, Recharts |
| Backend | Next.js Route Handlers, `@insforge/sdk` (service + anon clients), Supabase edge function (Deno) |
| Data | InsForge PostgreSQL (7 application tables) |
| Email | Brevo Transactional Email (REST) |
| Auth surfaces | Email OTP + encrypted cookie sessions (no passwords, no OAuth) |
| Hosting | Vercel (app) · InsForge (database/functions) · Supabase (glearn proxy) |

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- An [InsForge](https://insforge.dev) project (database + service key)
- A Supabase project hosting the `glearn-proxy` edge function (Mumbai region)
- A Brevo account with a verified sender

### Setup

```bash
git clone https://github.com/ToTheBlankWorld/Gitam-LoL.git
cd Gitam-LoL
npm install
```

Create `.env.local` from [.env.example](.env.example) and fill in every value — see [Environment Variables](#environment-variables).

Apply the schema to InsForge (SQL editor or CLI):

```bash
cat migrations/20260805045719_migrate-from-old-project.sql      # core tables
cat migrations/20260926220000_email-otp-challenges.sql          # OTP challenges
```

### Environment Variables

```env
# ── InsForge ───────────────────────────────────────────
NEXT_PUBLIC_INSFORGE_URL=https://<project>.<region>.insforge.app
NEXT_PUBLIC_INSFORGE_ANON_KEY=ik_...
INSFORGE_SERVICE_KEY=ik_...

# ── Supabase (GLearn proxy, Mumbai) ────────────────────
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
GLEARN_PROXY_URL=https://<project>.supabase.co/functions/v1/glearn-proxy
GLEARN_PROXY_HMAC_SECRET=...

# ── Brevo (login OTP email) ────────────────────────────
BREVO_API_KEY=xkeysib-...
BREVO_SENDER_EMAIL=            # verified sender
BREVO_SENDER_NAME=Gitam-Repo

# ── Sessions ───────────────────────────────────────────
SESSION_SECRET=                # openssl rand -base64 32
```

| Variable | Scope | Purpose |
| :-- | :--: | :-- |
| `NEXT_PUBLIC_INSFORGE_URL` | 🌐 public | InsForge project base URL |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | 🌐 public | Browser-scoped InsForge key |
| `INSFORGE_SERVICE_KEY` | 🔒 server | Bypasses RLS — **never** expose |
| `GLEARN_PROXY_URL` | 🔒 server | Supabase edge function fronting glearn |
| `GLEARN_PROXY_HMAC_SECRET` | 🔒 server | HMAC pass-token secret shared with the proxy |
| `BREVO_API_KEY` | 🔒 server | Transactional email — **never** expose |
| `BREVO_SENDER_EMAIL` / `BREVO_SENDER_NAME` | 🔒 server | Verified sender identity |
| `SESSION_SECRET` | 🔒 server | Cookie encryption + OTP hashing key |

> [!WARNING]
> `INSFORGE_SERVICE_KEY` bypasses row-level security, `GLEARN_PROXY_HMAC_SECRET` mints glearn access tokens, and `BREVO_API_KEY` spends your email quota. Keep all three out of `NEXT_PUBLIC_*` variables, client components, and git.

### Run

```bash
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
```

### Promote yourself to owner

```sql
UPDATE public.users SET role = 'owner' WHERE email = 'you@gitam.in';
```

Sign in with that email → verify the OTP → the owner choice page offers **Admin Panel** and **G-Student**.

---

## 🗄️ Database

| Table | Purpose |
| :-- | :-- |
| `users` | Accounts, roles (`owner` > `admin` > `user`), ban state, login stats |
| `email_otp_challenges` | One row per issued OTP (hash only, expiry, attempts, request metadata) |
| `protection_list` | Registrations hidden behind an owner-written message |
| `search_history` | Every student lookup, with IST timestamps |
| `daily_search_quotas` | Per-student daily search counters (5/day, IST-midnight reset) |
| `server_settings` | Kill switch, offline message, rate-limit toggle, alert banner |
| `devtools_bans` | Short-lived device/IP bans from the DevTools guard |

Migrations live in [`migrations/`](migrations/). A schema reference for the core tables is in [docs/database_schema.sql](docs/database_schema.sql).

---

## 🔌 API Surface

| Group | Routes |
| :-- | :-- |
| 🔐 Auth | `POST /api/auth/request-otp` · `POST /api/auth/verify-otp` · `POST /api/auth/callback` · `GET /api/auth/session` · `POST /api/auth/check-user` · `POST /api/auth/logout` |
| 🎓 Student (v1) | `/api/student/*` — profile (with search + protection checks), attendance, results, courses, timetable, fees, events, notices, scholarship, photo, permissions |
| ⚡ Student (v2, glearn-backed) | `/api/v2/student/*` — dashboard, profile, results, credits, attendance, timetable, fees, sms-history, disciplinary, residence, security-details |
| 👑 Admin | `/api/admin/*` — users, update-user-role, protection-list, rate-limit, search-quotas, search-analytics, search-history-by-user, server-settings, alert-settings, check-access |
| 🩺 System | `GET /api/health` (public kill-switch status) · `POST /api/security/devtools` · `GET /api/faculty/lookup` · `GET /api/glearn-test` (proxy diagnostics) |

Every `/api/admin/*` route resolves the caller from the **encrypted session cookie**, re-reads the role from the database, and enforces the `owner > admin > user` hierarchy. Client-supplied emails and roles are never trusted.

---

## 🛡️ Security Model

| Layer | Control |
| :-- | :-- |
| Identity | Email OTP to verified Gitam domains — hashed, single-use, attempt-capped |
| Email budget | Per-email, per-IP and global rate limits computed from the challenges table itself |
| Sessions | Encrypted `HttpOnly` cookies, 24-hour absolute lifetime, server-side expiry on every request |
| Admin API | Session-derived identity + fresh DB role check on every route; no client-trusted headers |
| Admin UI | Server-side redirect gate plus the in-app role check |
| Authorization | `owner > admin > user` enforced server-side; students can never reach admin mutations |
| Ban enforcement | Banned accounts receive no session or identity cookies, server-side |
| Privacy | Protection list blocks non-owner lookups of a registration; contact fields stay blurred for non-admins |
| Logout | Clears every auth cookie and sends `Clear-Site-Data` |
| Client hardening | Desktop-only DevTools detection with a 10-minute device/IP ban (`NEXT_PUBLIC_DEVTOOLS_GUARD=off` to disable locally) |

---

## 🧪 Scripts & Testing

Automated checks are dependency-free `tsx` scripts (no test framework required):

```bash
npx tsx scripts/sgpa-fallback-test.ts      # SGPA fallback selection rules
npx tsx scripts/otp-flow-test.ts           # OTP challenge lifecycle vs the live DB (self-cleaning)
npx tsx scripts/otp-email-render-test.ts   # rendered OTP email: no JS, static copy hint, branding intact
npx tsx scripts/glearn-bench.ts            # glearn-proxy benchmark / endpoint checks
```

`otp-flow-test.ts` runs against the configured InsForge project, uses clearly-marked test rows (`zz-otp-selftest@`, TEST-NET IPs) and deletes everything it creates.

---

## 📁 Project Structure

```
src/
├── 📂 app/
│   ├── 📂 admin/              owner panel pages (users, logs, settings…)
│   ├── 📂 api/
│   │   ├── 📂 admin/          role-checked admin endpoints
│   │   ├── 📂 auth/           request-otp · verify-otp · callback · session · logout
│   │   ├── 📂 student/        v1 student endpoints
│   │   ├── 📂 v2/student/     glearn-backed endpoints
│   │   └── 📂 health, security, faculty, glearn-test
│   ├── 📂 dashboard/          student pages (results, attendance, profile, fees…)
│   ├── 📂 choice-page/        owner entry point
│   └── 📂 protected-registration, rate-limit, server-off
├── 📂 components/             auth, dashboard cards, admin layout, UI kit
├── 📂 hooks/                  alert-settings · search-history · toast · server-status
├── 📂 lib/
│   ├── 📂 auth/               email validation, OTP primitives, rate limits
│   ├── 📂 email/              Brevo transactional client
│   ├── 📂 gitam/              glearn client, GAPI client, HMAC token minting
│   ├── 📂 insforge/           SDK client factories
│   ├── role-middleware.ts     session-based admin authorization
│   └── session.ts             cookie encryption + session validation
└── 📂 types/
migrations/                    SQL migrations (InsForge)
supabase/functions/glearn-proxy/
scripts/                       self-test + benchmark scripts
docs/                          API notes, schema references
```

---

## 🚀 Deployment

1. `npm run build` locally — catch type errors before Vercel does.
2. Push to GitHub and import the repo in Vercel.
3. Add **all** environment variables in Project → Settings → Environment Variables, including the three server-side `BREVO_*` values. Never prefix them with `NEXT_PUBLIC_`.
4. Deploy the `glearn-proxy` edge function to Supabase (Mumbai) and set `GLEARN_PROXY_URL` + `GLEARN_PROXY_HMAC_SECRET` on both sides.
5. Apply `migrations/*.sql` to InsForge before the first login.

---

## 🐛 Troubleshooting

<details>
<summary>❓ <b>"Email delivery is not configured" when requesting an OTP</b></summary>

One of `BREVO_API_KEY` / `BREVO_SENDER_EMAIL` is missing, or the sender is not verified in that Brevo account. Set them server-side and restart the dev server. The request-otp route fails closed with a 503 — it never fakes a send.

</details>

<details>
<summary>❓ <b>"Your session has expired" right after logging in</b></summary>

The dashboard rejected the session cookie server-side. If this happens immediately on a fresh login, check that `SESSION_SECRET` is identical across every server instance — a mismatch makes cookies undecryptable.

</details>

<details>
<summary>❓ <b>Suddenly signed out with a countdown on localhost</b></summary>

You opened DevTools — the guard bans the device/IP for 10 minutes by design. Wait it out, or set `NEXT_PUBLIC_DEVTOOLS_GUARD=off` in `.env.local` while developing.

</details>

<details>
<summary>❓ <b>glearn data missing while other pages work</b></summary>

The glearn proxy returns 502 when GITAM's upstream redirects it to a login page (upstream auth trouble) or when `GLEARN_PROXY_URL` / `GLEARN_PROXY_HMAC_SECRET` are unset. The app degrades instead of failing; check the server log for `[glearn]` lines and the proxy deployment region (`ap-south-1`).

</details>

<details>
<summary>❓ <b>Admin APIs return 401 with a valid-looking header</b></summary>

Admin authorization derives from the session cookie only — `x-user-email` headers are ignored by design. Sign in through the OTP flow so the cookie exists.

</details>

---

## 📚 Documentation Index

| 📄 File | 📖 Covers |
| :-- | :-- |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [RATE_LIMITING_DOCUMENTATION.md](RATE_LIMITING_DOCUMENTATION.md) | Search quota internals |
| [SEARCH_HISTORY_DOCUMENTATION.md](SEARCH_HISTORY_DOCUMENTATION.md) | Logging and analytics design |
| [PROTECTION_LIST_DOCUMENTATION.md](PROTECTION_LIST_DOCUMENTATION.md) | Protection list reference |
| [docs/GITAM_API_DOCUMENTATION.md](docs/GITAM_API_DOCUMENTATION.md) | Reverse-engineered GITAM endpoints |
| [docs/database_schema.sql](docs/database_schema.sql) | Core schema reference |
| [AGENTS.md](AGENTS.md) | Contributor/agent conventions |

> Older reference documents (INSTALLATION.md, DOCUMENTATION.md) predate the Email-OTP migration and describe the retired Google sign-in flow where relevant. This README is the source of truth.

---

## 🤝 Contributing

```bash
git checkout -b feat/your-thing
# implement, then:
npx tsc --noEmit && npm run build
git commit -m "feat: your thing"
```

Keep changes focused, never commit secrets (`.env.local`, `.insforge/project.json`, Supabase keys), and run the self-test scripts when touching auth or data code.

---

## 📄 License

MIT — see [LICENSE](LICENSE).

---

### 🎓 Built for GITAM students, by GITAM students.
