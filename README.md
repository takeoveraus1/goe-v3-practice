# GOE Platform – Version 3 Practice

A simpler take on GOE player development, built as its own app. It's separate from the main GOE platform: its own website, logins and database.

An athlete logs in and sees, on one page:

- **Archetype**: primary and optional secondary, as labels only. Nothing is weighted or scored against them.
- **Current context**: off-season, pre-season, in season, lead-up to trials, finals, coming back from injury and so on. More than one can apply, plus a note.
- **Training block**: start and finish dates, which week of the block it is, and **review points**. A mid-block and an end-of-block review are suggested, and up to 4 can be set. Blocks run one after another, and every past, current and upcoming block is listed.
- **What I'm working on**: up to **4 open-ended categories** per block, with no fixed list, each with its week-by-week trend.
- **Weekly check-in**: one per block week. Each category is **trending up / staying the same / trending down**, with an optional note, and the coach can reply on each check-in.
- **Goals**: two at most, the **most pressing** one and the **longer-term** one, each with an optional target date and **step-by-step action steps** that tick off from the plan.
- **Road map**: dated milestones such as trials or the season start, on one timeline with block dates, review points and goal dates.

Players also plan their **week** (the first screen after logging in):

- **This week**: Monday to Sunday. Each session has a day, start and end time, a type (**workout / training / game**), an optional name, and the focus areas it works on. Sessions can repeat weekly, and an empty week can be filled by copying last week.
- **Logging a session**: did it happen, **hours on each focus area** (taken from the current training block, not a fixed list), how it went, how they felt, confidence, and a free-text note. Hours add up per focus area for the week and for the block.
- **Reminders**: if a session isn't logged **an hour after it ends**, the player gets a reminder by **email and text**, in their own time zone. Players can't turn reminders off or choose how they get them: it's one app-wide setting (`REMINDER_POLICY` in `src/config/schedule.ts`), which can also switch everyone to one end-of-day summary. Players give a mobile number when they sign up; anyone without one is asked for it on their week. See "Session reminders" below for switching sending on.

**End-of-block report**: for any current or finished block, on screen and as a **PDF download** (player and their coach only). Three parts: (1) each focus area's weekly trend, overall direction and hours worked; (2) goals and action-step progress, including steps ticked off during the block; (3) reflections: weekly check-in journals, coach feedback, session notes, and how feeling and confidence went. Linked from the Training Block card, past blocks, and the hours table on This week. No AI is involved, so it costs nothing to run.

**Plans (service tiers)**: set in `src/config/tiers.ts` (names, prices, what's included, and which app features each plan opens). Players choose a plan when they sign up (`/register?plan=self_directed` preselects one); after that the coach changes it from the player's page. Every page, action, the PDF download and the reminder job check the plan on the server, and players see a "not part of your plan" screen for anything else. Coaches always see everything for their players.

| Plan | Price (AUD incl. GST) | Opens in the app |
|---|---|---|
| Free profile | Free | Dashboard (profile, archetype, roadmap, goals, training blocks), My plan |
| Tier 1 · Self-directed | $9.99 / week | + This week (schedule), reminders, weekly check-ins, end-of-block report |
| Tier 2 · GOE Directed | $79.99 / week | Same app features as Self-directed; the extra is time with a consultant (fortnightly calls, pathway guidance) |

Payments aren't connected yet, so choosing a plan doesn't charge anyone.

**Weeks line up**: training blocks run Monday to Sunday in whole weeks (pick the first week and a length; 4 weeks by default), the same as the weekly planner. Each focus area can have an **hours target** for the block; the week view and the end-of-block report show hours against it ("45 min of 3 h"), next to which way the area trended. Action steps can have **due dates**; late ones show as overdue, and finished ones fold away. In the week-by-week grid, a week that's over without a check-in shows as **missed** (orange cross), not "still to come".

**Fast-forward (testing only)**: on the Account page, "+1 day / +1 week / +4 weeks" makes the app think it's later – in that browser only – so you can run a whole block in a few days and see the end-of-block report. A bar across the top shows it's on, with "Back to today". "Reset demo players" re-makes Jordan, Mia and Tom around the current date. Both only exist while `DEMO_MODE` is on, so they disappear when real players arrive.

Coaches share an invite code. Athletes enter it when they sign up, or later on their plan page. The coach then sees every athlete's block, context and latest trends, the review points coming up, and the check-ins waiting for feedback. Coaches can edit any part of an athlete's plan except the check-ins.

## Keep it private (access code)

The whole app sits behind an **access code**. Anyone who opens the address sees a "Private app" page first and can't reach anything else, not even the login page, without the code. Each browser that enters the right code is remembered for 30 days. The app is also hidden from search engines.

- **On Vercel the app stays locked until you set the code:** open the project → **Settings → Environment Variables**, add `ACCESS_CODE` with the code you want, save, then **Deployments → ⋯ → Redeploy**.
- **To share it,** send the address and the code to the people you want, such as your boss. They then log in (or use a demo login while demo mode is on).
- **To lock everyone out again,** change `ACCESS_CODE` and redeploy. Everyone has to enter the new code.
- **Locally,** the gate is off unless `ACCESS_CODE` is set in `.env`.

## Try it locally

Requires Node.js 20.9 or later.

```bash
npm install
cp .env.example .env          # then set SESSION_SECRET (openssl rand -base64 32)
npm run db:setup              # create the database and load demo data
npm run dev                   # http://localhost:3000
```

Demo logins (password `password123`). One-click buttons for these are on the login page while demo mode is on.

| Email | Who |
|---|---|
| `coach@goe.test` | Coach Sam Taylor (invite code `GOEDEMO`) |
| `jordan@goe.test` | Pre-season block, week 3 check-in open, next block lined up, full road map |
| `mia@goe.test` | Coming back from an ankle injury; week 3 checked in, waiting for feedback |
| `tom@goe.test` | New, nothing set up yet |

`npm run db:seed` wipes the local database and reloads the demo. Dates are relative to today, so the demo always looks current.

## Put it online (Vercel + Turso, free tiers)

1. **Import the repo:** in [Vercel](https://vercel.com), choose **Add New → Project**, import this repository and click **Deploy**. No settings are needed. Until step 2 is done the site shows an "Almost there" page.
2. **Connect a database:** in the new project, open **Storage → Create Database → Turso** (free plan) and connect it to the project for all environments.
3. **Redeploy** from **Deployments → ⋯ → Redeploy**. Your app is now live at the address under **Domains**, for example `goe-v3-practice.vercel.app`. Share that address; Vercel's longer per-deployment links need a Vercel login.

What happens on each deploy:

- Every build runs `src/db/deploy.ts` before `next build`. It updates the database tables and, while demo mode is on and nobody has signed up yet, loads the demo accounts. It never wipes or overwrites existing data.
- **Demo mode is on by default**, which puts one-click demo logins on the login page. Set the environment variable `DEMO_MODE=false` in Vercel (and remove the demo accounts) before real athletes use it.
- Logins are signed with `SESSION_SECRET` if it's set, otherwise with a key derived from the database token. Setting `SESSION_SECRET` later signs everyone out once.
- Pushing to the main branch redeploys automatically.
- **Set-up order:** a new plan is filled in one part at a time (Identity, then Player Development, then Pathways, then Action Steps). To let one consultant's players fill theirs in in any order, add `SETUP_ANY_ORDER_COACHES` in Vercel → Settings → Environment Variables, set to that consultant's login email (several can be separated by commas), then redeploy.

## Session reminders (email and text)

The reminder job is built and tested, but **nothing is sent until you switch sending on**. Until then the app works as normal and the Reminders page says sending isn't on yet. Demo accounts (`…@goe.test`) are never emailed or texted.

**Free test mode.** Both services have one that only reaches you, so you can try it on the live site without anyone else getting messages. Resend can send from `onboarding@resend.dev` to the email you signed up with. A Twilio trial only texts numbers you've verified. To trigger a check without a scheduler, open `https://<your-app>/api/cron/reminders?key=<CRON_SECRET>` in a browser.

**Email**: set these in Vercel → Settings → Environment Variables, then redeploy:

| Variable | What it is |
|---|---|
| `RESEND_API_KEY` | API key from [Resend](https://resend.com), the email service. |
| `EMAIL_FROM` | Who the email is from, e.g. `GOE <reminders@your-domain.com>`. The domain has to be verified in Resend. |
| `EMAIL_REPLY_TO` | Optional. Where replies go. |

**Text messages**: set these, then redeploy:

| Variable | What it is |
|---|---|
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | From the [Twilio](https://www.twilio.com) console. |
| `TWILIO_FROM` | Who the text is from: a Twilio mobile number (`+61…`), or a sender name such as `GOE` (players can't reply to a name). Or set `TWILIO_MESSAGING_SERVICE_SID` instead. |

Texts go to the mobile number on each player's account. They're billed per 160-character segment; a typical reminder (message plus the link to log it) is 2 segments.

**Both**:

| Variable | What it is |
|---|---|
| `CRON_SECRET` | Any long random string. It locks the reminder job so only your scheduler can run it. |
| `APP_URL` | Optional. The app's address for links. Defaults to the Vercel production address. |

Then something has to call the reminder job **every minute**, so reminders arrive right at the one-hour mark:

```
GET https://<your-app>/api/cron/reminders
Authorization: Bearer <CRON_SECRET>
```

A free scheduler such as cron-job.org works (it can send the header). On Vercel's Pro plan, a Vercel Cron Job can do it instead. Each reminder is only ever sent once, however often the job runs. Without a scheduler, nothing is sent.

## Project layout

```
src/
  app/                 pages: login, register, athlete/…, coach/…, actions/ (all writes; each checks access)
  components/          UI: v3/ (plan, check-ins, forms, shell), schedule/ (week, session and log forms), auth, ui primitives, brand logo
  config/              v3.ts (archetypes, contexts, trends, limits), app name, demo accounts
  db/                  Drizzle schema, migrations runner, deploy step, demo data
  lib/                 auth (passwords, signed session cookie, access checks), dates, v3/ (block weeks, road map, queries),
                       schedule/ (week view, clock), reminders/ (what's due, wording, the job), notify/ (email channel)
  proxy.ts             keeps signed-out visitors on the login page and athletes/coaches in their own areas
drizzle/               SQL migrations
tests/e2e/             Playwright end-to-end tests
```

Stack: Next.js 16, React 19, TypeScript, Tailwind CSS 4, Drizzle ORM on SQLite/libSQL (Turso when hosted), Zod, jose for sessions, and Node's scrypt for passwords.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright). Run `npm run build` first; uses a separate `data/e2e.db` |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset the local database to the demo (refuses on hosted or production databases) |

## Not in this version yet

Password reset and email verification, email invites, rate limiting on login, more than one coach per athlete, push notifications (reminders are email and text, built so push can be added as another channel), and the end-of-block report.
