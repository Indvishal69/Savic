# TempMail Pro — Zero-Config Temporary Email Service

A fully functional, production-ready disposable email service. **No external APIs, no signups, no credit cards.** Just clone, install, and run.

## What Makes This Different

- **Zero external dependencies** — No Mailgun, no Upstash, no Neon, no Redis
- **Built-in SMTP server** — Receives real emails directly on your server
- **SQLite database** — Zero-config, file-based, no cloud database needed
- **In-memory rate limiting** — No Redis needed
- **Works offline** — Everything runs locally

## Features

### Core
- ⚡ **Instant email generation** with 8 built-in domains
- 📨 **Real-time inbox** with SWR polling (3.5s)
- 📎 **Full attachment support** up to 25MB
- 🔄 **Auto-delete** after 45 minutes with visual countdown
- 📱 **Fully responsive** dark-only glassmorphism UI
- ⌨️ **Keyboard shortcuts** (R, C, D, A, Esc, J, K, /)
- 🗑️ **Search, filter, .eml download**

### How Email Receiving Works
Instead of relying on Mailgun webhooks, this service runs its own SMTP server:
1. You configure your domain's MX records to point to your server
2. The SMTP server receives emails directly on port 25 (or 2525 for dev)
3. Emails are parsed and stored in SQLite
4. The web UI polls for new emails every 3.5 seconds

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16+ (App Router, React 19) |
| Language | TypeScript 5.5+ |
| Styling | Tailwind CSS v4 + shadcn/ui + Framer Motion |
| Database | SQLite (better-sqlite3) — zero config |
| Email | Built-in SMTP server (smtp-server) |
| Rate Limiting | In-memory sliding window |
| Validation | Zod |
| Deployment | Vercel (web) + any VPS (SMTP) |

## Quick Start

```bash
# 1. Clone
git clone https://github.com/YOUR_USERNAME/savic.git
cd savic

# 2. Install
npm install

# 3. (Optional) Configure
cp .env.example .env.local
# Edit .env.local if needed — defaults work out of the box!

# 4. Run both servers
npm run dev:all
```

This starts:
- **Next.js web app** at `http://localhost:3000`
- **SMTP server** at `localhost:2525`

## Testing Email Receiving

### Option 1: Use telnet (quick test)
```bash
telnet localhost 2525
# Then type:
HELO test.com
MAIL FROM:<test@gmail.com>
RCPT TO:<randomuser@tempmailpro.com>
DATA
Subject: Test Email
From: test@gmail.com

This is a test email body.
.
QUIT
```

### Option 2: Use swaks (recommended)
```bash
# Install swaks
brew install swaks    # macOS
apt install swaks     # Ubuntu

# Send test email
swaks --to randomuser@tempmailpro.com --server localhost:2525 --port 2525
```

### Option 3: Configure a real email client
Set up Thunderbird/Outlook to send to `localhost:2525` as SMTP server.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | App URL |
| `SMTP_PORT` | `2525` | SMTP server port |
| `SMTP_HOST` | `0.0.0.0` | SMTP bind address |
| `NEXT_PUBLIC_POLL_INTERVAL` | `3500` | Email check interval (ms) |
| `EMAIL_EXPIRY_MINUTES` | `45` | Auto-delete after |
| `RATE_LIMIT_MAX` | `12` | Requests per minute |
| `CRON_SECRET` | `tempmail-cron-secret` | Cleanup auth |

## Deployment

### Web App → Vercel
1. Push to GitHub
2. Import in Vercel
3. Add env vars (only `NEXT_PUBLIC_APP_URL` is required)
4. Deploy!

### SMTP Server → Any VPS
The SMTP server needs to run on a machine with:
- **Port 25 open** (not blocked by ISP/hosting)
- **Static IP address**
- **rDNS (PTR record)** — for deliverability

```bash
# On your VPS
git clone https://github.com/YOUR_USERNAME/savic.git
cd savic
npm install
SMTP_PORT=25 npm run start:smtp
```

### DNS Configuration for Your Domains

```
Type | Name | Value                  | Priority
-----|------|------------------------|----------
MX   | @    | mail.your-server.com   | 10
TXT  | @    | v=spf1 a mx ~all      | -
A    | mail | YOUR_SERVER_IP         | -
```

Replace `mail.your-server.com` with your VPS hostname.

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `R` | Refresh inbox |
| `C` | Copy email address |
| `D` | Delete selected email |
| `A` | Delete all emails |
| `Esc` | Close email viewer |
| `J` | Next email |
| `K` | Previous email |
| `/` | Focus search |

## Project Structure

```
src/
├── app/
│   ├── api/                    # API routes (all SQLite-based)
│   │   ├── _utils/             # Shared helpers
│   │   ├── cleanup/            # Cron cleanup
│   │   ├── domain/             # Domain listing
│   │   ├── email/[id]/         # Email CRUD + attachments
│   │   ├── inbox/              # Inbox management
│   │   └── stats/              # Statistics
│   ├── globals.css             # Dark glassmorphism styles
│   ├── layout.tsx              # Root layout
│   └── page.tsx                # Main inbox page
├── components/
│   ├── email/                  # EmailGenerator, EmailList, EmailViewer
│   ├── layout/                 # Header
│   └── ui/                     # shadcn/ui components
├── lib/
│   ├── db.ts                   # SQLite database layer
│   ├── rate-limiter.ts         # In-memory rate limiter
│   ├── email-parser.ts         # MIME parsing
│   ├── sanitizer.ts            # HTML sanitization
│   ├── redis.ts                # In-memory cache
│   └── ...
└── scripts/
    └── smtp-server.ts          # Standalone SMTP server
```

## Architecture

```
┌──────────────┐     ┌──────────────┐
│   Browser    │────▶│  Next.js App │────▶ SQLite
│  (React UI)  │◀────│  (API + SSR) │◀──── (data/tempmail.db)
└──────────────┘     └──────────────┘
                            ▲
┌──────────────┐            │
│ Email Sender │────────────┘
│ (Gmail, etc) │    SMTP (port 25/2525)
└──────────────┘
       │
┌──────────────┐
│  SMTP Server │────▶ SQLite
│  (smtp-server)│     (stores emails)
└──────────────┘
```

## License

MIT
