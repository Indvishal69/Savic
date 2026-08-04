# TempMail Pro — Production-Grade Temporary Email Service

A fully functional, production-ready disposable email service built with Next.js 15+, TypeScript, and real email infrastructure. Every email received is a **real email** from real providers (Gmail, Outlook, Yahoo, etc.).

## Features

### Core
- ⚡ **Instant email generation** with multiple real domains
- 📨 **Real-time inbox** with 3.5s polling via SWR
- 📎 **Full attachment support** up to 25MB
- 🔄 **Auto-delete** after 45 minutes with visual countdown
- 📱 **Fully responsive** mobile-first design
- ⌨️ **Keyboard shortcuts** for power users
- 🌙 **Dark-only premium UI** with glassmorphism

### Security
- 🔒 **Mailgun webhook signature verification** (HMAC-SHA256)
- 🛡️ **DOMPurify HTML sanitization** (no XSS)
- 🚫 **Rate limiting** via Upstash Redis (12 req/min)
- 🔐 **Input validation** with Zod everywhere
- 🗑️ **Blocked disposable sender domains**

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16+ (App Router, React 19) |
| Language | TypeScript 5.5+ (strict mode) |
| Styling | Tailwind CSS v4 + shadcn/ui + Framer Motion |
| Database | PostgreSQL via Neon Serverless + Prisma ORM |
| Cache | Upstash Redis (rate limiting, caching) |
| Email | Mailgun (inbound webhooks + mailparser) |
| Auth | NextAuth.js v5 (prepared for future) |
| Validation | Zod |
| Deployment | Vercel |

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/savic.git
cd savic
npm install
```

### 2. Set Up Environment Variables

```bash
cp .env.example .env.local
```

Fill in all values in `.env.local` (see [Environment Variables](#environment-variables) below).

### 3. Set Up Database (Neon)

1. Create a free account at [neon.tech](https://neon.tech)
2. Create a new project
3. Copy the connection string to `DATABASE_URL` and `DIRECT_URL` in `.env.local`

```bash
# Push the schema to your database
npx prisma db push

# Seed initial domain data
npx prisma db seed
```

### 4. Set Up Redis (Upstash)

1. Create a free account at [console.upstash.com](https://console.upstash.com)
2. Create a Redis database
3. Copy REST URL and token to `.env.local`

### 5. Set Up Mailgun

1. Sign up at [mailgun.com](https://mailgun.com)
2. Add your custom domains (e.g., `tempmailpro.com`)
3. Add MX records pointing to `mxa.mailgun.org` (priority 10) and `mxb.mailgun.org` (priority 10)
4. Add SPF record: `v=spf1 include:mailgun.org ~all`
5. Enable DKIM and DMARC in Mailgun dashboard
6. Create an inbound route:
   ```
   Match Recipient: .*@tempmailpro.com
   Action: Forward to https://YOUR-DOMAIN.vercel.app/api/webhook/mailgun
   ```
7. Copy API key and signing key to `.env.local`

### 6. Run Development Server

```bash
npm run dev
```

Visit `http://localhost:3000` 🎉

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | Neon PostgreSQL connection string |
| `DIRECT_URL` | ✅ | Neon direct connection (for migrations) |
| `UPSTASH_REDIS_REST_URL` | ✅ | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | ✅ | Upstash Redis REST token |
| `MAILGUN_API_KEY` | ✅ | Mailgun API key |
| `MAILGUN_SIGNING_KEY` | ✅ | Mailgun webhook signing key |
| `MAILGUN_DOMAIN` | ✅ | Your Mailgun domain |
| `NEXTAUTH_SECRET` | ✅ | Random 32+ char string |
| `CRON_SECRET` | ✅ | Random 16+ char string (protects cleanup) |
| `NEXT_PUBLIC_APP_URL` | ✅ | Your deployed app URL |
| `EMAIL_EXPIRY_MINUTES` | ❌ | Default: 45 |
| `NEXT_PUBLIC_POLL_INTERVAL` | ❌ | Default: 3500 (ms) |
| `RATE_LIMIT_MAX` | ❌ | Default: 12 (per minute) |

## Deployment to Vercel

### 1. Push to GitHub

```bash
git add .
git commit -m "feat: complete temp mail service"
git push origin main
```

### 2. Import in Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repository
3. Add all environment variables from `.env.local`
4. Deploy!

### 3. Configure Vercel Cron

Vercel automatically picks up the `crons` config in `vercel.json`:
```json
{
  "crons": [{ "path": "/api/cleanup", "schedule": "*/5 * * * *" }]
}
```

Make sure `CRON_SECRET` is set in Vercel environment variables.

### 4. Configure DNS for Your Domains

For each domain you want to use (e.g., `tempmailpro.com`):

```
Type  | Name | Value                    | Priority | TTL
------|------|--------------------------|----------|----
MX    | @    | mxa.mailgun.org          | 10       | 3600
MX    | @    | mxb.mailgun.org          | 10       | 3600
TXT   | @    | v=spf1 include:mailgun.org ~all | - | 3600
TXT   | @    | (DKIM key from Mailgun)  | -        | 3600
TXT   | _dmarc | v=DMARC1; p=none; rua=mailto:dmarc@yourdomain.com | - | 3600
CNAME | email | mailgun.org             | -        | 3600
```

### 5. Set Up Mailgun Routes

In Mailgun Dashboard → Receiving → Routes:

```
Priority: 0
Filter:  Match Recipient: ".*@tempmailpro.com|.*@inboxly.io|.*@trashmail.dev"
Action:  forward("https://YOUR-DOMAIN.vercel.app/api/webhook/mailgun")
```

## Database Schema

```
Domain    → stores available email domains
Inbox     → temporary email addresses
Email     → received emails with full parsed data
Attachment → email attachments (stored as base64)
Blacklist → blocked sender domains
RateLimitLog → rate limit audit trail
Statistic → daily aggregated stats
```

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/domain` | List active domains |
| `POST` | `/api/inbox` | Create new inbox |
| `GET` | `/api/inbox?inboxId=xxx` | Get inbox details |
| `POST` | `/api/inbox/extend` | Extend inbox expiry |
| `GET` | `/api/email?inboxId=xxx` | List emails |
| `GET` | `/api/email/[id]` | Get email detail |
| `DELETE` | `/api/email/[id]` | Delete single email |
| `DELETE` | `/api/email?inboxId=xxx` | Delete all emails |
| `POST` | `/api/webhook/mailgun` | Mailgun inbound webhook |
| `GET` | `/api/cleanup` | Cron: cleanup expired data |
| `GET` | `/api/stats` | Service statistics |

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
│   ├── api/                    # API routes
│   │   ├── _utils/             # Shared API helpers
│   │   ├── cleanup/            # Cron cleanup endpoint
│   │   ├── domain/             # Domain listing
│   │   ├── email/[id]/         # Email CRUD
│   │   ├── inbox/              # Inbox management
│   │   ├── stats/              # Service statistics
│   │   └── webhook/mailgun/    # Mailgun webhook handler
│   ├── globals.css             # Global styles
│   ├── layout.tsx              # Root layout
│   ├── middleware.ts            # Security middleware
│   └── page.tsx                # Main inbox page
├── components/
│   ├── email/                  # Email-specific components
│   ├── layout/                 # Header, Footer
│   └── ui/                     # shadcn/ui components
├── constants/                  # App constants
├── hooks/                      # React hooks
├── lib/                        # Core utilities
│   ├── auth.ts                 # NextAuth config
│   ├── cron.ts                 # Cleanup logic
│   ├── email-parser.ts         # MIME parsing
│   ├── env.ts                  # Env validation
│   ├── mailgun.ts              # Mailgun client
│   ├── prisma.ts               # DB client
│   ├── rate-limiter.ts         # Rate limiting
│   ├── redis.ts                # Redis client
│   ├── sanitizer.ts            # HTML sanitizer
│   ├── utils.ts                # General utils
│   └── validations.ts          # Zod schemas
└── types/                      # TypeScript types
```

## Scaling Tips

1. **Database**: Neon scales automatically; consider connection pooling for 10k+ users
2. **Redis**: Upstash handles rate limiting at any scale
3. **Webhooks**: Mailgun retries failed webhooks automatically
4. **Cleanup**: Vercel Cron runs every 5 minutes; increase frequency for larger volumes
5. **Attachments**: For production, migrate to Supabase Storage or Vercel Blob
6. **Monitoring**: Add Sentry or Vercel Analytics for error tracking

## License

MIT
