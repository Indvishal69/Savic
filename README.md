# TempMail Pro — Temporary Email Service

A production-grade disposable email service with a beautiful dark glassmorphism UI.

## Quick Start (Vercel)

### 1. Fork & Import to Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import this GitHub repository
3. Vercel will auto-detect Next.js

### 2. Set Up Vercel Postgres (Free)

1. In your Vercel project dashboard, go to **Storage** tab
2. Click **Create Database** → Select **Postgres** → Choose region → **Create**
3. Vercel automatically connects it (sets `POSTGRES_URL` env vars)
4. That's it! The app auto-creates tables on first request.

### 3. Add Environment Variables

In Vercel → Settings → Environment Variables, add:

```
NEXT_PUBLIC_APP_URL = https://your-project.vercel.app
CRON_SECRET = any-random-secret-string
```

### 4. Deploy

Click **Deploy** — the app builds and runs!

## Features

- ⚡ Instant temp email generation with 8 domains
- 📨 Real-time inbox (SWR polling every 3.5s)
- 📎 Attachments up to 25MB
- 🔄 Auto-delete after 45 min with countdown timer
- 🎨 Dark glassmorphism UI (shadcn/ui + Framer Motion)
- ⌨️ Keyboard shortcuts (R, C, D, A, Esc, J, K, /)
- 🔍 Search & filter emails
- 📥 Download .eml files
- 🛡️ Rate limiting, input validation, XSS prevention

## Tech Stack

- **Next.js 16** (App Router, React 19)
- **TypeScript** (strict mode)
- **Tailwind CSS v4** + shadcn/ui + Framer Motion
- **Vercel Postgres** (free tier)
- **Zod** validation
- **mailparser** for MIME parsing
- **DOMPurify** for HTML sanitization

## How Email Receiving Works

This is a two-part system:

### Part 1: Web App (Vercel)
The Next.js app handles the UI, inbox management, and API.

### Part 2: SMTP Server (VPS)
To actually **receive** real emails, you need an SMTP server on a VPS:

```bash
# On your VPS ($5/month from DigitalOcean, Hetzner, etc.)
git clone your-repo
cd your-repo
npm install
npm run start:smtp
```

Then configure DNS:
```
MX   @   mail.your-server.com   priority: 10
A    mail  YOUR_VPS_IP
```

**Without an SMTP server, the app works for testing with simulated emails.**

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/domain` | List domains |
| POST | `/api/inbox` | Create inbox |
| GET | `/api/inbox?inboxId=x` | Get inbox |
| POST | `/api/inbox/extend` | Extend +30 min |
| GET | `/api/email?inboxId=x` | List emails |
| GET | `/api/email/[id]` | Email detail |
| DELETE | `/api/email/[id]` | Delete email |
| DELETE | `/api/email?inboxId=x` | Delete all |
| GET | `/api/cleanup` | Cron cleanup |
| GET | `/api/stats` | Statistics |

## Local Development

```bash
npm install
npm run dev
# Open http://localhost:3000
```

For local Postgres, use [Neon](https://neon.tech) (free) or install PostgreSQL locally.

## License

MIT
