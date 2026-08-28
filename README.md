<div align="center">

# lexe.me

**GRE vocabulary, one word at a time.**

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-149ECA.svg?logo=react&logoColor=white)](https://react.dev)
[![NestJS](https://img.shields.io/badge/NestJS-12-E0234E.svg?logo=nestjs&logoColor=white)](https://nestjs.com)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748.svg?logo=prisma&logoColor=white)](https://prisma.io)
[![Postgres](https://img.shields.io/badge/Postgres-Neon-336791.svg?logo=postgresql&logoColor=white)](https://neon.tech)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

</div>

A word is worth knowing when you can use it. lexe.me shows where each word comes
from — the root split under braces, the story behind it, the family it belongs
to — then asks you to write a sentence with it, and checks that sentence for the
three ways a freshly learned word actually goes wrong.

---

## Contents

- [Why another vocabulary app](#why-another-vocabulary-app)
- [Features](#features)
- [The model](#the-model)
- [Screens](#screens)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Project layout](#project-layout)
- [Moonlit, the design system](#moonlit-the-design-system)
- [Development](#development)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

## Why another vocabulary app

Most of them are a deck of cards with a definition on the back. That teaches you
to recognise a word, which is not the same as knowing one — and recognition is
exactly what a GRE question is built to defeat.

lexe.me is built around three convictions:

- **A definition is the least interesting thing about a word.** Where it came
  from and what it is related to is what makes it stick, so every entry carries
  its root split, its origin and its family.
- **You do not know a word until you have used it.** Writing a sentence is part
  of the loop, not an optional extra, and it is checked for sense, register and
  idiom rather than just spelling.
- **A day is a day of *your* journey.** A sitting runs for 24 hours from when
  you opened it, so starting at 11pm does not cost you a day.

## Features

- **Collections you commit to** — GRE Essentials to begin with, plus a list of
  your own that grows as you add words.
- **A daily sitting** that survives a reload, a closed tab and a lapsed night.
  Come back mid-queue and it is where you left it.
- **Etymology-first cards** — root split, origin story, word family and
  pronunciation, not just a gloss.
- **Sentence composition**, checked for the three failure modes of a new word:
  wrong sense, wrong register, broken idiom.
- **GRE-style quizzes** over a sitting's words — text completion and sentence
  equivalence, with an explanation for *every* option, including the ones you
  did not pick.
- **Revisit and retake** any past sitting, with different questions the second
  time.
- **Guest accounts** — start in one tap, claim an email later without losing a
  thing.
- **Mobile-first**, and a design system that carries meaning in colour and size
  rather than decorating with it.

## The model

A **collection** is a list you commit to: GRE Essentials, or your own reading, or
whatever gets added next. Starting one is two decisions — which list, and how
many words a day — and both are made on Home. Everything after that is
downstream of them.

Inside a collection, a **tier** is the importance band the list assigns. Tier
carries hue, so colour means *how much does this word matter*. **Mastery**
carries size and weight, so size means *how much of your attention does it want
tonight*. They are deliberately different channels, which is what lets the wall
on Today show both at once.

A **sitting** is one day of a journey. It lasts 24 hours from the moment it
opens, and its queue is frozen when it does — so grading a word to mastered
cannot quietly reindex the words you had not reached yet.

## Screens

| | |
|---|---|
| **Home** | The shelf. One card per collection, with what is inside it and how long it would take at the rate you pick. |
| **Today** | The day's allowance, and the wall of words you are carrying. |
| **Drill** | The queue, one card at a time: entry, etymology, then a grade. |
| **Quiz** | GRE-style questions over a sitting's words, revisitable and retakeable. |
| **You** | Your standing and your library, and where words get added. |

## Getting started

### Prerequisites

- **Node.js 22+** (developed on 24)
- **A Postgres database.** [Neon](https://neon.tech) has a free tier and is what
  this is built against; any Postgres 14+ works.

### Install

```sh
git clone https://github.com/noxious99/Lexeme.git
cd Lexeme
```

**Server**

```sh
cd server
cp .env.example .env        # fill in DB_URI and JWT_SECRET
npm install
npm run db:deploy           # apply migrations
npm run db:seed             # GRE Essentials, 431 words
npm run questions:seed      # the quiz question bank
npm run start:dev           # :3000
```

**Client**

```sh
cd client
npm install
npm run dev                 # :5173, proxies /api to the server
```

Both are needed. Accounts, collections, the journey and every sitting live on
the server, so the client is a view onto it rather than a copy of it — which is
what lets you close the tab mid-sitting and find it where you left it.

Generate a session secret with:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Configuration

Server environment, all in `server/.env` — see `.env.example`.

| Variable | Required | What it does |
|---|---|---|
| `DB_URI` | **yes** | Postgres connection string. The pooled Neon endpoint is fine. |
| `JWT_SECRET` | **yes** | Signs the session cookie. |
| `CLIENT_ORIGIN` | when deployed | Origin(s) the deployed client is served from, comma-separated — e.g. `https://lexeme.vercel.app`. The session is a cookie, and a credentialed request cannot be answered with a wildcard, so any origin not listed here is blocked by the browser. `localhost:5173` is always allowed. Naming an `https` origin also switches the session cookie to `SameSite=None; Secure`. |
| `DIRECT_DB_URI` | for migrations | Non-pooled endpoint (drop the `-pooler` suffix). Neon's pooler blocks the advisory locks Prisma Migrate needs. |
| `PORT` | no | Defaults to `3000`; your host usually sets it. |
| `SEED_USER_*` | no | The account `npm run db:seed` creates. |
| `GEMINI_API_KEY` | no | Enables the sentence checker and lets the quiz bank top itself up. Without it the checker answers 503 and the client falls back to an offline check. |
| `GEMINI_BASE_URL`, `GEMINI_MODEL` | no | Overrides; defaults are the public endpoint and `gemini-3.5-flash`. |

The app fails at boot rather than on first request if a required variable is
missing — a missing secret should stop the process, not surface as a 500 the
first time somebody tries to log in.

The client takes one variable, in `client/.env`:

| Variable | Required | What it does |
|---|---|---|
| `VITE_API_URL` | in production | Absolute origin of the API, no trailing slash. Empty locally, where Vite proxies `/api` to the server and a relative path is correct. |

`client/.env.production` already points at the deployed API, so `npm run build`
produces a deployable bundle with no further setup. A `VITE_API_URL` set in your
hosting platform overrides it.

## Deployment

The two halves deploy separately: the API anywhere that runs Node, the client as
static files anywhere at all.

The live API is at **`https://lexeme-rolz.onrender.com`** ([health
check](https://lexeme-rolz.onrender.com/api/health/db)).

### The API (Render, or anything that runs Node)

| Setting | Value |
|---|---|
| Root directory | `server` |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm run start:prod` |
| Environment | `DB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` |

`--include=dev` is not optional. The build needs `nest`, `prisma` and `tsc`,
all of which are devDependencies — so if anything causes npm to skip dev
dependencies, `nest build` fails with **exit status 127**, "command not found".
Setting `NODE_ENV=production` in the host's environment does exactly that, which
is why it is not in the table above and is not needed: the cookie works out its
own attributes from `CLIENT_ORIGIN`.

Run the migrations once against the database, from your own machine or a shell
on the host:

```sh
npm run db:deploy && npm run db:seed && npm run questions:seed
```

### The client (Vercel, or any static host)

| Setting | Value |
|---|---|
| Root directory | `client` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment | none — `.env.production` already points at the API |

### Making the two find each other

Each side needs the other's URL, and nothing else:

```
Vercel  https://your-project.vercel.app   ──calls──▶   Render  https://your-api.onrender.com
   ▲                                                      │
   └──────────── named in CLIENT_ORIGIN ──────────────────┘
```

- On the API, `CLIENT_ORIGIN` is the client's origin: scheme and domain, no
  path, no trailing slash.
- In the client, `VITE_API_URL` is the API's origin. Already committed in
  `client/.env.production`; change it there if your API moves.

Both ends must be HTTPS. A `Secure` cookie is not stored over plain HTTP, so a
client served over HTTP can never hold a session — and the failure looks like
being quietly signed out rather than like an error.

Vercel gives each deployment its own preview URL, which changes every push.
Those are separate origins, so only the domain you list will work; preview
deployments will behave as though nobody is signed in.

## Project layout

```
client/   Vite + React 19 + TypeScript + Tailwind v4 + shadcn/ui
server/   NestJS 12 + Prisma 7 + Postgres
```

```
client/src/
  styles/moonlit.css   the design system, standalone and portable
  lib/                 the store, and every query over a list of words
  components/lexeme/   the components whose point is size and hue
  screens/             auth, home, today, drill, compose, quiz, you

server/src/
  auth/                email + password, guest accounts, the session cookie
  library/             collections and words, scoped to the caller
  study/               the journey, the 24-hour sitting, grading
  quiz/                building a quiz over a sitting, and marking it
  compose/             the sentence checker
```

Each side has its own README with the details worth knowing before editing it:
[`client/README.md`](client/README.md) and [`server/README.md`](server/README.md).

## Moonlit, the design system

The theme lives in [`client/src/styles/moonlit.css`](client/src/styles/moonlit.css)
and is standalone — two import lines drop it into any Tailwind v4 project.

A deep blue-black ground carries six luminous pigments, one per tier, all inside
an 8-point CIE L\* band so no single hue jumps off a full page. Every hue clears
WCAG AA against canvas, surface, raised and its own tint fill.

Depth comes from glow rather than shadow, which is why `--bloom` is a token and
not an effect applied by hand. An ambient `--hue` is set for a subtree with
`hue-woad`, `hue-madder` and so on; everything inside reads `text-hue`,
`tint-hue`, `edge-hue` or `lit-hue` and never needs to know which tier it landed
in. That is what keeps six pigments from becoming six copies of every component.

## Development

| | Client | Server |
|---|---|---|
| run | `npm run dev` | `npm run start:dev` |
| build | `npm run build` | `npm run build` |
| lint | `npm run lint` | `npm run lint` |
| test | — | `npm test` |

Server-only:

| | |
|---|---|
| `npm run db:migrate` | create a migration (needs `DIRECT_DB_URI`) |
| `npm run db:deploy` | apply migrations |
| `npm run db:studio` | browse the database |
| `npm run questions:todo 24` | list the next 24 words with no quiz questions |
| `npm run questions:seed` | validate and load `prisma/questions/*.csv` |

## Contributing

Issues and pull requests are welcome.

**The easiest place to start is the question bank.** The quiz currently covers
the first 72 words — three days of a journey — out of 431. Questions live in
`server/prisma/questions/*.csv`, one row per question, pipe-delimited so
sentences need no quoting:

```
word|kind|stem|options
```

`options` is a `;`-separated list of `text^why`, and `*` marks a correct one.
`C` is text completion: four options, one correct. `E` is sentence equivalence:
six options, two correct, and the two must produce sentences that *mean the same
thing* rather than merely fitting the blank.

```
mitigate|C|Planting mangrove did not stop the surge, but it did ___ the damage inland.|*mitigate^It means to make less severe, which the sentence separates from stopping.;militate^It means to weigh against, and it takes "against" rather than an object.;exacerbate^It means to worsen, the opposite of what the mangrove achieved.;vindicate^It means to clear of blame, which has no bearing on flood damage.
```

Then:

```sh
npm run questions:todo 24   # which words still need questions
npm run questions:seed      # validate and load
```

The loader refuses anything malformed — a correct option must start with the
headword's root, the stem must not give the word away, no duplicate options,
every option needs a `why`. A bad item is worse than a missing one, because the
learner is then marked wrong for being right.

Two things worth knowing when writing them:

- **The blank must be earned.** If two options could both stand in it, that is a
  coin toss, not a question.
- **The distractors must teach.** A near-synonym or a known confusable —
  `ingenuous`/`ingenious`, `enervate`/`energise` — is what makes an item bite. An
  option nobody would pick teaches nothing.

For code, please keep `npm run lint`, `npm test` and `npm run build` green on
both sides, and match the surrounding style rather than introducing a new one.

## Roadmap

- [ ] Quiz questions for the remaining 358 words
- [ ] Spaced repetition across sittings, not just within one
- [ ] User-created collections
- [ ] Cache pronunciation audio rather than relying on a third-party host
- [ ] Progress export

## License

[Apache License 2.0](LICENSE) — you may use, modify and distribute this,
including commercially, provided you keep the notices and state your changes.
It also grants you a patent licence from every contributor.

The GRE Essentials word list is a widely circulated public compilation; the
etymologies, definitions and quiz questions in this repository are original work
and fall under the same licence.

> GRE is a registered trademark of the Educational Testing Service, which
> neither sponsors nor endorses this project.
