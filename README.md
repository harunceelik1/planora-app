<div align="center">
  <img src="public/images/logo.png" alt="Planora" width="72" />

  <h1>Planora</h1>

  <p><strong>Agile project management with an AI teammate that breaks tasks down for you.</strong></p>

  <p>
    <a href="https://YOUR-DEPLOYMENT.vercel.app">Live demo</a> ·
    <a href="#features">Features</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#getting-started">Run locally</a>
  </p>

  <p>
    <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" />
    <img alt="React" src="https://img.shields.io/badge/React-19-149eca?logo=react" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" />
    <img alt="Prisma" src="https://img.shields.io/badge/Prisma-PostgreSQL-2d3748?logo=prisma" />
    <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss&logoColor=white" />
  </p>
</div>

<!-- Add screenshots to docs/screenshots/ and they will show up here. -->
<p align="center">
  <img src="docs/screenshots/board.png" alt="Sprint board with drag and drop" width="49%" />
  <img src="docs/screenshots/ai-breakdown.gif" alt="AI breaking a task into subtasks" width="49%" />
</p>

## What it is

Planora is a Scrum/Kanban workspace for small teams: plan a backlog, run sprints, move work across a board and follow it on a timeline. Its standout feature is **AI task breakdown**. Type a task such as *"Add password reset"*, and Google Gemini splits it into concrete, story-pointed subtasks across Frontend, Backend, Database, Testing and so on, adding them straight into your backlog or sprint.

## Features

**Planning & tracking**
- Backlog with inline task creation, filters and labels
- Sprints: create, start with dates and a goal, complete, move tasks between sprints by drag and drop
- Kanban board with drag and drop between `To Do / In Progress / Done`
- Timeline (Gantt-style) view of sprints and tasks
- Project summary: task stats, active sprint progress, overdue and upcoming tasks, recent activity, team
- Archive of completed work

**Collaboration**
- Role-based access: `OWNER`, `ADMIN` and `MEMBER`, enforced on the server for every action
- Invite teammates by search or by a 7-day invite link (only a hash of the link is stored; links can be revoked), transfer ownership
- Task comments and a full activity history (who changed what, from → to)
- In-app notifications and daily due-date reminder emails (in 3 days / tomorrow / today / overdue), sent in each user's own language via Vercel Cron
- Favorite projects

**AI task breakdown**
- Gemini 2.5 Flash returns structured JSON subtasks, prompted to only include the layers the task actually needs
- Per-user and per-IP rate limiting (Upstash Redis, with an in-memory fallback)
- 10-minute response cache, exponential backoff on rate-limit errors, and a template fallback so the feature never hard-fails
- Subtasks are inserted in a single transaction to keep issue numbers sequential

**Accounts & platform**
- Email + password with 6-digit email verification (Resend), or Google sign-in
- Brute-force protection on login, verification codes, resend and password change
- Password change signs the user out on every other device (session versioning on top of JWT sessions)
- English and Turkish UI (`next-intl`), light and dark themes
- Profile editing and project image uploads (UploadThing)

## Tech stack

| Layer | Tools |
|---|---|
| Framework | Next.js 16 (App Router, Route Handlers, Server Actions), React 19, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui on Radix, lucide icons, `@hello-pangea/dnd` and `dnd-kit` |
| Data | PostgreSQL with Prisma ORM, SWR on the client |
| Auth | NextAuth (credentials + Google), bcrypt |
| Validation | Zod |
| Services | Google Gemini, Resend, UploadThing, Upstash Redis |
| Testing | Vitest |
| Hosting | Vercel (including Vercel Cron for reminders) |

## Architecture

```
src/
├─ app/
│  ├─ [locale]/            # localized pages (tr / en)
│  │  ├─ (auth)/           # sign-in, sign-up, email verification
│  │  └─ main/             # the app: projects, project detail tabs, profile, settings
│  └─ api/                 # route handlers: projects, members, issues, AI, notifications, cron
├─ actions/                # server actions: issues, sprints, favorites
├─ features/components/    # feature UI: backlog, board, timeline, summary, members…
├─ components/ui/          # shadcn/ui primitives
├─ lib/                    # auth, prisma client, access control, rate limiter, mail, validation
├─ hooks/                  # client hooks for mutations
└─ i18n/  messages/        # translations
```

**Access control.** Every server action and API route resolves the user from the session (never from the request body) and checks project membership through a shared helper in [`src/lib/project-access.ts`](src/lib/project-access.ts). Role rules then decide what that member may do: for example only owners and admins can assign tasks or invite others. User records leaving the server are limited to `id`, `name` and `image`.

**Data model.** `User`, `Project`, `ProjectMember` (with role), `Sprint`, `Issue` (status, priority, story points, labels, due date), `Comment`, `IssueActivity` and `Notification`. See [`prisma/schema.prisma`](prisma/schema.prisma).

## Getting started

**Requirements:** Node.js 20+ and a PostgreSQL database.

```bash
git clone https://github.com/harunceelik1/planora-app.git
cd planora-app
npm install

cp .env.example .env.local      # then fill in the values
npx prisma migrate deploy       # create the tables
npm run dev                     # http://localhost:3000
```

Only `DATABASE_URL`, `AUTH_SECRET` and `NEXTAUTH_URL` are required to run it. Without `GOOGLE_GEMINI_KEY` the AI breakdown uses a built-in template, and without Upstash the rate limiter runs in memory. All variables are documented in [`.env.example`](.env.example).

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Generate the Prisma client and build for production |
| `npm test` | Run the test suite |
| `npm run lint` | Lint the project |

### Deploying

1. Set the environment variables from [`.env.example`](.env.example) in your hosting provider. `CRON_SECRET` is required for the daily reminder job defined in [`vercel.json`](vercel.json).
2. Apply database migrations against the production database:
   ```bash
   npx prisma migrate deploy
   ```
3. Deploy. `npm run build` generates the Prisma client and builds the app.

## Tests

The suite in [`tests/`](tests) covers the authorization rules: non-members cannot read a project or read, comment on, create or delete its tasks; members cannot invite others; invite links expire, can be revoked and are stored only as hashes; verification codes and password changes cannot be brute-forced; profile updates cannot touch email or password; reminders and emails are generated in the recipient's language with user input HTML-escaped; Turkish and English translation files stay in sync; and protected endpoints reject anonymous requests. The database and session are mocked, so no setup is needed:

```bash
npm test
```

## Roadmap

- Real-time updates on the board
- End-to-end tests for the main flows

## Author

**Harun Çelik**: [GitHub](https://github.com/harunceelik1) · [LinkedIn](https://www.linkedin.com/in/YOUR-PROFILE)
