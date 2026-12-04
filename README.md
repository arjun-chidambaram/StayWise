# STAYWISE

**Why They Leave. What Makes Them Stay.**

STAYWISE is an AI-powered Customer Retention and Brand-Switching Intelligence Platform for the age of Agentic Commerce. It combines deterministic customer-brand preference modeling, explainable switching-risk indicators, simulated AI shopping-agent evaluations, an interactive Retention Lab what-if simulator, and executive PDF/CSV reporting.

---

## Core Capabilities

- **Refined Executive Workspace**: Responsive Next.js App Router SaaS shell with WCAG 2.2 AA accessibility semantics, keyboard navigation, and consistent loading/empty/error states.
- **Supabase Auth & Multi-Tenant PostgreSQL**: Full sign-up, login, password reset, workspace auto-initialization, and strict Row Level Security (`supabase/migrations/001_initial_schema.sql`).
- **Deterministic Analytical Engine**:
  - Weighted Brand Scores (`0–100`) normalized across Price, Delivery, Availability, Customer Service, and Quality.
  - Individual Customer Preference Matching & Brand Rankings.
  - Transparent Heuristic Switching-Risk Score (`0–34` Low, `35–64` Medium, `65–100` High) that excludes missing fields from the active denominator instead of penalizing them and surfaces data-completeness confidence.
- **AI Shopping-Agent Simulation**: Server-side Gemini (`gemini-4-hydrogen` via `@google/genai`) executive narrative grounded strictly in verified deterministic numbers, with automatic deterministic fallback when `GEMINI_API_KEY` is unavailable.
- **Retention Lab**: Non-destructive what-if sliders (`-30` to `+35` pts) showing before/after risk shifts, #1 agent wins, saved scenarios, renaming, and side-by-side comparison.
- **Executive Reporting & Exports**: Corporate PDF generation (`jsPDF`), CSV export, print stylesheet, and saved report history.
- **Synthetic Demonstration Dataset**: One-click idempotent seeding of 15 synthetic customers and 4 fictional brands (1 baseline own brand + 3 competitors) with clean reset controls.

---

## Local Development Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Required for persistent authentication & database:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Optional server-side integration (the app functions cleanly with deterministic fallbacks if omitted):
- `GEMINI_API_KEY` — Enables Gemini AI executive narratives in `/api/analysis` and `/api/analysis/narrative`.
- `NEXT_PUBLIC_APP_URL` — Base URL (e.g. `http://localhost:3000` locally, or your Vercel URL in production).

> **Note:** Supabase handles authentication, PostgreSQL database storage, and Gmail SMTP email OTP delivery (configured in Supabase Dashboard -> Authentication -> SMTP Settings). If Supabase credentials are not configured yet in `.env.local`, `/login` surfaces a transparent **Local Browser Preview** mode stored in browser `localStorage` so evaluators can still test the analytical engine, Retention Lab, and PDF/CSV exports immediately.

### 3. Configure Supabase Database & Auth

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. In the **Supabase SQL Editor**, run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) (if upgrading an earlier schema, also run [`supabase/migrations/003_fix_table_grants_and_rls.sql`](supabase/migrations/003_fix_table_grants_and_rls.sql)).
3. In **Authentication -> Email Templates**, update BOTH **Confirm signup** (template in [`supabase/templates/confirmation.html`](supabase/templates/confirmation.html)) and **Magic Link** to display `{{ .Token }}` instead of `{{ .ConfirmationURL }}`, and under **Authentication -> Providers -> Email**, ensure **Confirm email** is enabled and **Email OTP Length** is **6** so both signup and sign-in send a 6-digit OTP code.
4. In **Authentication -> URL Configuration**, add:
   - Site URL: `http://localhost:3000` (or your production Vercel URL)
   - Redirect URLs: `http://localhost:3000/auth/callback` and `https://your-domain.vercel.app/auth/callback`

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Automated Checks

```bash
# TypeScript type checking
npm run typecheck

# ESLint
npm run lint

# Unit tests (Analytical Engine, CSV Import/Export, PDF & Report Builder)
npm run test

# Production build
npm run build
```

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in **Vercel**.
3. Add environment variables in **Vercel Project Settings -> Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY` (optional, server-only)
   - `NEXT_PUBLIC_APP_URL` (your `https://...vercel.app` domain)
4. Deploy and update your Supabase **Redirect URLs** to include `https://your-vercel-domain.vercel.app/auth/callback`.

---

## Hackathon Demo Walkthrough (3–5 Minutes)

1. Sign up or sign in (or open Local Browser Preview if running without `.env.local`).
2. On **Dashboard**, click **Load Demonstration Data** to seed 15 synthetic customers and 4 fictional brands.
3. Open **Customers** and click **Elena Rostova** or **Marcus Vance** to inspect individualized preference profiles, switching-risk breakdown, and brand affinity rankings.
4. Open **AI Analysis**, select a customer or the full portfolio, and run **Shopping-Agent Simulation** to view ranked recommendations and grounded narrative.
5. Open **Retention Lab**, increase **Delivery Performance** by `+20` points, observe real-time risk reduction and #1 brand wins, and save the scenario.
6. Open **Reports**, preview the executive report, and click **Download PDF** or **Export CSV**.
