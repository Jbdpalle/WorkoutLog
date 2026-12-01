# Fitness Dashboard

A simple, editable dashboard for tracking water intake, sleep, and workouts —
built around "The Progressive Full-Body System" (kettlebell + bodyweight +
skipping rope, 3 sessions/week).

- **Dashboard** — today's quick-log for water, sleep, habits, weight, and
  food, editable daily goals, and today's plan straight from your notes'
  weekly rotation (e.g. "Today (Wednesday) — Workout B", or a rest/mobility
  day). Kept deliberately short — the trend charts live on History now.
- **Log a workout** — pick Workout A (Strength), Workout B (Athletic), a
  Minimum Day, or **Kettlebell** (9 exercises — rows, swings, goblet squat,
  deadlift, clean and press, bicep curls, tricep extension, chest pulls,
  halos — defaults to 5 rounds of 5 reps, with a weight field per exercise
  per round since kettlebell weight varies set to set), set the date and
  number of rounds, then log **each round separately** — round 1's actual
  reps don't have to match round 2's, and you can come back and edit either
  one independently at any time. Did the same thing twice? Hit **Same as
  round N** to copy a previous round's entries (reps and weight both) into
  the current one and just adjust what changed, instead of re-entering
  everything. None of the preset exercise lists (including Kettlebell's)
  are fixed once you're logging a round — **add an exercise** you did that
  isn't in the list, or hit **✕** to drop one you skipped that day, per
  round. Works the same whether you're logging solo or as a group.
- **History** — browse every past workout, water, sleep, and weight entry;
  click any workout to see its full round-by-round breakdown, edit any
  round, or delete the whole entry. Each tab now also carries its trend
  chart: Water and Sleep (last 14 days, with your goal line), Weight (last
  30 days, one line per person), and a push-up trend on the Workouts tab.
- **Weight** — log it from the dashboard (kg or lbs, your pick), see a
  trend chart, and a History tab for every entry.
- **People** — add your family (or anyone) from the People page. Weight and
  workouts both track who's who — do a workout solo and it's exactly the
  rep-entry flow above; pick more than one person on a workout and it
  switches to a tick-mark per person per exercise instead (you're all doing
  the same reps, so there's nothing to type), while still keeping each
  person's individual progress charts and history separate.
- **Sprint** — an optional 8-week habit-change challenge, separate from the
  workout program above. A daily 5-habit scorecard lives right on the
  Dashboard (trained, protein every meal, dinner by 7, no unplanned
  takeout, 7+ hrs sleep) with a streak counter and a "never miss twice"
  nudge the day after a partial day. The Sprint page adds a 56-day
  color-coded grid, a weekly check-in (waist measurement, optional weight,
  a "took my photo" tick, and a waist trend chart), and a Playbook tab with
  the meal plan, safe takeout orders, and discipline rules to fall back on.
  Per-person like everything else above.
- **Food** — a card on the Dashboard to log what you ate: pick a meal slot
  (breakfast, morning snack, main meal, afternoon snack, dinner, ~10pm) and
  either choose one of the Playbook's proposed meals (calories auto-filled
  from an estimate — see "Where the food calorie estimates came from" below)
  or type in anything else with your own optional calorie guess. Today's
  total shows on the card. Also a BMI figure next to Weight, once you've
  entered a height for that person on the People page.
- **Journey** — a day-by-day timeline (last 90 days, only days with
  something logged) showing weight, BMI, waist, a photo marker, water, and
  click-to-expand Food and Training detail for each day. Per-person.
- **Settings** — a light/dark/system appearance toggle (saved per-device,
  not shared — each phone/browser can pick its own), plus the water and
  sleep goals and the weight/waist unit, all in one place instead of
  scattered inline edit fields on the Dashboard and Sprint pages.

## Stack & why

- **Next.js 15 (App Router) + TypeScript** — one app, server-rendered pages
  (fast first paint, no client-side data-fetch waterfall) with API routes for
  mutations.
- **Prisma + Postgres** — a real database, not browser storage, so nothing
  is lost if you clear your browser. The same `DATABASE_URL` env var is
  used for local dev and for the deployed app on Vercel (see "Deploying to
  Vercel" below) — one free Neon Postgres database (via Vercel's Storage
  tab) covers both, no separate local database to install.
- **Recharts** — the progress charts.
- **Tailwind CSS** — styling, no component framework overhead.

No heavy client bundle, no polling — pages are ~100KB first load and API
calls are simple single-purpose routes. In local testing, warm page loads
were consistently under 50ms.

## Running it locally

This needs a Postgres database to point at — see "Deploying to Vercel"
below for the fastest free option (a Neon database from Vercel's Storage
tab works equally well for local dev; a local Postgres install works too).

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL with your Postgres connection string
npx prisma migrate dev      # creates the schema in that database
npm run dev                 # http://localhost:3000
```

Open the app, click **Start program today** on the dashboard to set your
Day 1, and start logging.

## Testing what was built

- `npm run build` — production build; verifies types and that every route
  compiles (already run once while building this — passes clean).
- Manual smoke test performed while building this, driven through a real
  browser (Playwright), against a real local Postgres instance: quick-added
  water and sleep from the dashboard, started a 2-round workout, saved each
  round independently, confirmed History and the workout detail page both
  reflected it immediately, then deleted the test entries — all against
  Postgres in production mode (`npm run build && npm run start`).
- There's no automated test suite yet (none was requested) — if you want
  regression coverage as this grows, the natural next step is a handful of
  route-handler tests against a throwaway Postgres database.
- For the People/weight/family-workout update specifically: seeded a local
  Postgres database with workout data shaped like pre-existing production
  data, ran the actual backfill migration against it, and confirmed every
  row survived with the right values. Then, through a real browser:
  confirmed the legacy workout still showed up correctly attributed to the
  seeded "Me" person; added two more people and logged weight for all
  three (dashboard chart and History both reflected it); started a 3-person
  workout, ticked two of three people off on one exercise, saved,
  duplicated that round into round 2 with "Same as round 1" and confirmed
  only the two ticked people carried over, saved round 2, and checked the
  underlying data directly — exactly the two ticked people had
  target-reps recorded, the third had none; separately re-ran a solo
  (single-person) workout to confirm the original plain rep-entry UI and
  its own "Same as round 1" still work unchanged.
- For the Sprint feature: ticked 4 of 5 habits on the dashboard and
  confirmed the score and streak; started a sprint and confirmed the grid's
  Day 1 cell matched that score exactly; seeded a partial (1/5) day for
  "yesterday" via the API and confirmed the "never miss twice" warning
  appeared only once today also dropped below 4/5, and disappeared once
  back at 4+; submitted a weekly check-in (waist + weight + photo tick) and
  confirmed the waist entry persisted correctly via the API and the weight
  portion flowed through to the existing Dashboard weight card and History
  tab, since it reuses that same endpoint rather than duplicating it.
- For Food/Journey/BMI: set a height on the People page and confirmed BMI
  appeared on the Dashboard weight card with the right value and category;
  logged a Playbook preset meal and confirmed the auto-filled calories and
  the "today" total updated; logged a custom food with a manual calorie
  guess and confirmed it added to the same total; opened the Journey page
  and confirmed the day showed the right weight/BMI/calories, and that the
  Food and Training "expand" buttons toggled the right detail rows; all
  against a real local Postgres instance via a real browser, test entries
  deleted afterward.
- For the Kettlebell workout type: started one from the New Workout form
  and confirmed Rounds defaulted to 5; confirmed all 9 exercises appeared
  in every round; entered reps and a weight for each exercise in round 1,
  saved, reloaded the page, and confirmed every value (including the
  weight field, which didn't exist before this) came back exactly as
  entered — against a real local Postgres instance via a real browser,
  test entries deleted afterward.
- Fixed a real mobile bug found while doing a UI/UX pass: the nav bar's
  links didn't wrap or scroll, so on a phone-width screen the whole page
  was forced 178px wider than the viewport, leaving a dead strip on the
  right and squeezing every page's content into a narrower column than it
  needed to be. Confirmed via a real mobile-viewport browser test
  (`document.documentElement.scrollWidth` matched `clientWidth` exactly
  after the fix, versus a 568px/390px mismatch before); the nav now
  scrolls horizontally instead of overflowing the page. Also added a
  "Sprint day → tap to see that day's habits and workout" detail panel
  (previously the grid was hover-only, which doesn't work on a touchscreen
  at all), and gave the Kettlebell workout type a proper "Kettlebell"
  label on its detail page instead of the bare type code.
- Fixed disabled-button contrast: a disabled primary button (Log weight,
  Save check-in, etc.) used to just render its normal bold color at 50%
  opacity, which still reads as "a real button" with legible white text —
  not obviously inactive. Disabled buttons now get an explicit flat,
  low-contrast look (pale background, faint text) instead, so "not ready
  yet" doesn't look like "broken". Verified visually: screenshotted the
  Weight card's Log button in both its disabled (empty input) and enabled
  (value typed) states and confirmed they're now unmistakably different.
- Three more changes from the same UI/UX pass:
  1. **Workout-type picker is now a 2×2 grid** instead of one cramped row —
     on a narrow phone, "A — Strength" / "B — Athletic" used to wrap onto
     uneven two-line buttons; verified via screenshot that every label now
     fits on one line.
  2. **Nav bar now shows a fade at whichever edge has more to scroll to**
     (right edge by default, switches to the left edge once scrolled to
     the end, disappears entirely if nothing's cut off) — otherwise there
     was no hint the nav scrolls at all on a phone. Verified by scrolling
     the nav programmatically and confirming the fade swapped sides.
  3. **Moved the Dashboard's Water/Sleep/Weight/Push-up charts to their
     matching History tabs** (Water chart on the Water tab, etc.), so the
     Dashboard — the page meant for quick daily logging — is noticeably
     shorter on mobile instead of a long scroll past four charts to get to
     the Food card. Verified: Dashboard's mobile page height dropped from
     ~2340px to ~1600px, and each History tab's chart renders with real
     data (confirmed the Weight tab's multi-person line chart and the
     Workouts tab's push-up trend both still plot correctly from the exact
     same underlying data, just relocated).
- For the new Settings page: confirmed clicking Dark actually sets
  `<html class="dark">` and persists to `localStorage`, survives a page
  reload with no flash of the wrong theme (there's a blocking script in
  the page `<head>` that applies the stored/system theme before anything
  paints), and that changing the water goal there immediately shows up on
  the Dashboard's Water card with no inline editor left behind. Also
  confirmed the Sprint check-in form's waist/weight unit labels follow
  whatever's set in Settings now, instead of their own separate (and
  previously non-persistent) toggle.
- For add/remove exercises per round: added a custom exercise ("Farmer
  carries") to a solo Kettlebell round, filled in reps and weight, saved,
  reloaded the page, and confirmed it came back exactly as entered (this
  specifically exercises the part that used to silently drop anything not
  in the fixed template — a saved round's own exercise list, not the
  template, now seeds it on reload). Removed a preset exercise from that
  same round, saved, reloaded, confirmed it stayed gone. Separately did the
  same add/tick/save/reload cycle on a 2-person group workout and
  confirmed the added exercise got a tick button per person and the tick
  persisted. All against a real local Postgres instance via a real
  browser; test workouts deleted afterward.

## Your data / backup

Everything lives in your Postgres database — nothing is stored in the repo
or in the browser, so it survives a fresh `git clone` or a cleared browser.
Back it up anytime with `pg_dump`:

```bash
pg_dump "$DATABASE_URL" > backup.sql
```

Neon (the database provider this README uses via Vercel) may also offer
built-in backups/point-in-time restore on its free tier — I haven't
verified current details, so check its dashboard rather than relying only
on the `pg_dump` above.

## Updating your already-deployed database

If you already have this running on Vercel with real logged data, pulling
this update adds a migration (`prisma/migrations/..._add_people_weight_participants`)
that changes the schema — it's **safe to run and won't lose anything**:
every existing workout and exercise entry gets automatically attributed to
a seeded "Me" person (rename them from the People page afterward, and add
your family alongside). I tested this exact migration against a database
seeded with pre-existing workout data before writing this, and verified
every row survived with the right values. Still, this is your real data,
so the usual advice applies: a `pg_dump` (see above) before running it
costs you a minute and means you can always get back to exactly where you
started.

```bash
git pull
npm install
npx prisma migrate deploy   # against the same DATABASE_URL your deployed app uses
```

Then redeploy on Vercel (push triggers it automatically, or redeploy
manually from the Deployments tab) so the running app picks up the new
code alongside the new schema.

## Deploying to Vercel

Right now this runs locally — great for zero lag, but only reachable on the
machine it's running on. The app already speaks plain Postgres (via
`DATABASE_URL`), which is exactly what Vercel's own Storage tab provisions
(a Neon Postgres database), so there's no adapter code or separate
database CLI needed — just a connection string.

**1. Import the repo:** at [vercel.com/new](https://vercel.com/new), sign
in and import `Jbdpalle/WorkoutLog` from GitHub. It auto-detects Next.js —
don't click Deploy yet.

**2. Add a Postgres database:** in the project (before or right after the
first deploy), open the **Storage** tab → **Create Database** → **Postgres**
(Neon) → follow its prompts to create one and connect it to this project.
Vercel sets `DATABASE_URL` (and a couple of related vars) in the project's
environment variables for you automatically — you shouldn't need to type a
connection string in by hand.

**3. Apply the schema** to that new (empty) database. The simplest way:
copy the `DATABASE_URL` Vercel just created for you (Storage tab → your
database → `.env.local` tab has it) into your local `.env`, then run:

```bash
npx prisma migrate deploy
```

This applies both migrations already in `prisma/migrations/` in order —
straightforward with Postgres, unlike the SQLite/Turso path this README
used to describe.

**4. Deploy:** back in the Vercel project, click **Deploy** (or redeploy if
it already ran before the database existed). Open the resulting
`*.vercel.app` URL on your phone — "Add to Home Screen" for an app-like
icon.

Any future schema changes: run `npx prisma migrate dev` locally against
your dev database, then `npx prisma migrate deploy` against the same
`DATABASE_URL` Vercel uses (or let it run automatically — see the note
below).

**Optional:** to have migrations apply automatically on every deploy
instead of running step 3 by hand each time, you can change this repo's
`package.json` build script to run `prisma migrate deploy` before
`next build`, e.g. `"build": "prisma migrate deploy && next build"`. I
didn't make that change myself since it affects how every future deploy
behaves and seemed worth flagging rather than deciding for you — say the
word and I'll wire it in.

I didn't run steps 1–4 myself — they need your own Vercel account and the
database it would provision, which I don't have access to. Everything up
to "push the code" is done and verified (see below); the rest is a few
minutes of clicking through the Vercel dashboard. If you'd rather I ran the
deploy directly from here, see "Can I deploy this for you?" below.

**What I verified before pushing this:** built and ran the full app against
a real local Postgres database (not SQLite) in production mode, then drove
it through a real browser — quick-logged water and sleep from the
dashboard, started a 2-round workout, saved each round independently,
confirmed History and the workout detail page reflected it immediately,
deleted the test entries. I could not verify against your actual deployed
Neon/Vercel setup, since that needs accounts I don't have — worth a quick
click-through after your first deploy.

### Can I deploy this for you?

I can run the Vercel deploy directly from this session if you give me a
Vercel access token: create one at
[vercel.com/account/tokens](https://vercel.com/account/tokens), then add it
as an environment variable in this session's environment settings (the
cloud environment menu in the session's title bar → Edit) named
`VERCEL_TOKEN`. A new session picks it up — I'd use it non-interactively
with the Vercel CLI to link and deploy this project, and still need you to
create the Postgres database from Vercel's Storage tab first (that part
isn't scriptable from a token alone). Otherwise, the four steps above are
exactly what I'd run.

## Notes on the workout program data (`lib/program.ts`)

Two things worth knowing, transcribed as-is from your notes rather than
guessed:

1. Your notes describe the 70-ish day cycle two different ways: a detailed
   walkthrough with exact rep numbers for Days 1–70 (Phases 1–5 plus two
   deloads), and a separate summary table that instead extends the cycle to
   80 days with different content for Days 61–80. This app follows the
   **detailed walkthrough** (it has concrete numbers), so the cycle here
   repeats every **70 days**. Worth a look if that doesn't match your intent.
2. The second deload (Days 61–70) has no exact rep numbers in your notes —
   just "reduce volume ~30–40%, do rope/mobility/easy bodyweight/light KB
   work." The app shows that guidance instead of inventing numbers; the
   workout form will just show blank/"by feel" targets during that block.
3. The **weekly A/B/rest schedule** (Mon A, Tue rest, Wed B, Thu rest, Fri A,
   Sat mobility, Sun rest — alternating A/B every week) is a separate,
   calendar-based rhythm from the 70-day phase cycle above. "Week 1" is
   always the calendar week (Mon–Sun) you hit **Start program today** in, so
   the alternation is anchored to your actual start date, not just any
   Monday. Verified against your notes' own Week 1 / Week 2 example for two
   full weeks before pushing this.

## Assumptions made for weight tracking & family workouts

Two calls I made without asking first, both easy to change if they're wrong:

1. **Weight unit defaults to kg**, stored internally in kg regardless of
   display unit (a per-install toggle on the dashboard switches the
   display, including the chart, to lbs). If you'd rather it defaulted to
   lbs, that's a one-line change — just say so.
2. **Ticking someone off on a shared workout auto-records them at the
   round's full target reps**, not just a bare "attended" mark — since
   you're all doing the same exercises, this means each person's
   individual progress charts still have a real number to plot, not a
   gap. If someone did fewer reps than the group target on a shared
   workout, logging that workout solo (just them) still gets you the free
   text entry for exact reps.

## Where the Sprint content came from, and calls I made building it

The habit scorecard, meal plan, safe takeout orders, and discipline rules
in the Playbook tab are transcribed from a coaching conversation that
happened in a *different* Claude chat (not this coding session) and
produced a one-off claude.ai Artifact. This app's Sprint feature rebuilds
that same plan as a real, database-backed part of the app instead of a
disconnected Artifact — same content, now shared across your devices and
tied into the weight/history tracking that already existed here.

A few judgment calls, all easy to revisit:

1. **The Playbook is static reference content**, not editable from the UI —
   same approach as the workout program's phase data. If you want the 3
   safe takeout orders or the meal timeline editable in-app, that's a
   reasonable follow-up, just say so.
2. **Streak definition**: consecutive days scoring 4/5 or better, counting
   backward from today if today's already at 4+, or from yesterday if
   today isn't there yet — so a streak doesn't look broken while today is
   still in progress. An unlogged day counts as 0/5 (a miss), same as the
   grid's "missed" color.
3. **Sprint length is fixed at 56 days** (8 weeks) per the original plan,
   starting whenever you hit "Start 8-week sprint today" — one sprint at a
   time per person; starting a new one after finishing (or resetting) just
   means hitting that button again.
4. **Waist defaults to cm** (toggle to inches), same pattern as weight
   defaulting to kg.

## A call I made building Settings

**Theme (light/dark/system) is stored per-device (`localStorage`), not in
the shared `Settings` database row.** Everything else on Settings (water
goal, sleep goal, weight/waist unit) is shared across the whole household,
which makes sense — there's one water goal, not one per person. Theme felt
different: if it lived in the shared row, picking Dark on one phone would
force Dark on everyone else's phone and browser too, which seems like the
wrong default behavior for something this personal/cosmetic. If you'd
rather it be a shared, app-wide setting instead, that's a quick change —
just say so.

## Calls I made building Food, Journey, and BMI

1. **Custom food calories are whatever you type, or nothing.** There's no
   nutrition database or API wired into this app, so I can't look up
   calories for arbitrary food you type in — only the Playbook's own preset
   meals have an estimate attached (and those are estimates for the
   ingredients described, not measured values; see below). For anything
   else, there's an optional manual calorie field you can fill in yourself,
   or leave blank. If you'd rather have real auto-calculated calories for
   any food, that needs a nutrition API (e.g. USDA FoodData Central or
   Edamam) with its own API key — happy to wire one up if you want it, just
   say so.
2. **Where the food calorie estimates came from**: I estimated them myself
   from the ingredients in each Playbook meal (e.g. a 3-egg omelette + 1
   roti ≈ 380 kcal) using standard, widely-known calorie figures for common
   foods. These are reasonable ballpark numbers, not lab-measured values —
   treat them as approximate, the same caveat the Playbook already uses for
   its protein figures.
3. **BMI, not body fat %** — per your call. It's weight(kg) ÷ height(m)²,
   shown with the standard WHO categories (underweight/normal/overweight/
   obese). It only appears once you've entered a height for that person on
   the People page; it's a rough proxy for body composition, not an actual
   body-fat measurement.
4. **Journey shows the last 90 days, only days with something logged** —
   rather than one row per day, which would mostly be empty rows for most
   people. If you want a longer window or a calendar-style view instead,
   that's a reasonable follow-up.
5. **Water on the Journey page is the whole household's total for that
   day**, not per-person — consistent with how Water already works
   everywhere else in the app (it was never split by person, even after
   the multi-person update).

## A bug I found and fixed while building the rounds feature

The Dashboard and History pages were being **statically prerendered at
build time** (a Next.js default when a page has no dynamic APIs) instead of
rendering fresh on every request. In production mode, that meant both pages
would keep showing whatever the database looked like at the moment you ran
`npm run build` — not your actual logged data. I caught this while
smoke-testing the round-saving flow (a saved workout wasn't showing up on
History) and fixed it by adding `export const dynamic = "force-dynamic"` to
`app/page.tsx` and `app/history/page.tsx`, then re-verified both pages
reflect live writes immediately. Worth knowing in case you add other pages
later that read from the database — they need the same line, or Next.js
will silently freeze them at build time.

## Known low-risk dependency note

`npm audit` flags one remaining advisory: Next.js 15.5.26 (the latest
patched release as of this build) still bundles its own internal `postcss`
at a version with disclosed CSS-parsing edge cases. That's a build-tool
dependency inside Next's own toolchain, not something reachable by a user of
this app, and it'll clear on Next's next patch release. Everything else
(including the earlier critical Next.js Image Optimization RCE affecting the
whole 14.x line) is fixed by running on 15.5.26.
