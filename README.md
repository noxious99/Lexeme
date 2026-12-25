<div align="center">

# lexe.me

**AI-powered GRE vocabulary, one word at a time.**

[![AI-powered](https://img.shields.io/badge/AI--powered-Gemini-8E75F0.svg?logo=googlegemini&logoColor=white)](#ai-that-reads-what-you-write)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-149ECA.svg?logo=react&logoColor=white)](https://react.dev)
[![NestJS](https://img.shields.io/badge/NestJS-12-E0234E.svg?logo=nestjs&logoColor=white)](https://nestjs.com)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748.svg?logo=prisma&logoColor=white)](https://prisma.io)
[![Postgres](https://img.shields.io/badge/Postgres-Neon-336791.svg?logo=postgresql&logoColor=white)](https://neon.tech)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

</div>

lexe.me is a free, open-source, AI-powered app for learning GRE vocabulary. Every word is a
star in one night sky: it shines while you remember it and fades as you forget
it. You say how many minutes you have, and the app picks the words that need
them. It runs in the browser, on a phone or a computer.

<table>
<tr>
<td width="25%" valign="top"><img src="docs/screenshots/now.png" alt="The Now screen: 68 words are fading, with a dial for how many minutes to study"><br><sub><b>Now.</b> Say how long you have, and start.</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/meet.png" alt="A new word shown in a sentence with three possible meanings"><br><sub><b>Meet.</b> Guess a new word from its sentence.</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/recall.png" alt="A word turned over, with four buttons showing when it would come back"><br><sub><b>Recall.</b> Say how well you knew it.</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/use.png" alt="A sentence with a blank and four words to choose from"><br><sub><b>Use.</b> Older words come back in a sentence.</sub></td>
</tr>
<tr>
<td width="25%" valign="top"><img src="docs/screenshots/sky.png" alt="Words as stars, grouped into named constellations around a half-lit moon"><br><sub><b>Sky.</b> Every word, grouped by meaning.</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/entry.png" alt="The entry for obdurate: meaning, example and root split"><br><sub><b>Entry.</b> Meaning, roots, related words.</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/read.png" alt="A passage with known words lit up in colour"><br><sub><b>Read.</b> Your words, lit up in any text.</sub></td>
<td width="25%" valign="top"><img src="docs/screenshots/you.png" alt="Totals of words met and held, the exam date, and past days"><br><sub><b>You.</b> Your progress and past days.</sub></td>
</tr>
</table>

## Contents

- [What it offers](#what-it-offers)
- [AI that reads what you write](#ai-that-reads-what-you-write)
- [How to use it](#how-to-use-it)
- [How it works](#how-it-works)
- [Run it yourself](#run-it-yourself)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Project layout](#project-layout)
- [Design](#design)
- [Development](#development)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

## What it offers

- **431 GRE words**, each with its meaning and an example, and many with
  pronunciation, roots and the story behind them.
- **A plan made for you.** Set the minutes you have, from 2 to 45, and the app
  chooses what to review and what is new. Add your exam date and it works out
  how many new words a day you need.
- **Reviews that arrive on time.** A word comes back when you are about to forget
  it, and the gaps grow as you keep remembering it.
- **A map of what you know.** Words with similar meanings sit together, and
  opposites sit across from each other. Move the slider to see what would fade
  by your exam if you stopped today.
- **Practice in context.** New words are guessed from a sentence, older ones are
  asked for in a sentence, and there are exam-style questions with explanations.
- **Reading help.** Paste an article and your words light up in it. Add any word
  you did not know, along with the sentence you found it in.
- **Listening**, for when your hands are busy.
- **AI feedback on your writing.** Use a word in a sentence and the AI tells you
  whether you used it well, and how to make it stronger.
- **AI answers about any word.** Ask how it differs from a similar word, how to
  remember it, or anything else about using it.
- **Your own sentences and memory hooks**, saved with the word and shown on its
  card.
- **No sign-up needed to start**, and answers are kept on your device until they
  can be saved if the connection drops.

## AI that reads what you write

Recognising a word is easier than using it. These two features work on the
harder part.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/screenshots/ai-check.png" alt="AI feedback on the sentence 'The man at the party was very laconic', with a stronger version"><br><sub><b>Write a sentence.</b> A correct sentence can still prove nothing. The AI says so, and shows a stronger one.</sub></td>
<td width="50%" valign="top"><img src="docs/screenshots/ai-ask.png" alt="An AI answer explaining how laconic differs from reticent"><br><sub><b>Ask about a word.</b> A short, direct answer, right where you are studying.</sub></td>
</tr>
</table>

**Write a sentence.** Tap *Practice this word with AI* on a card, or open any
word, then *Write a sentence*. There is a suggestion at the end of a sitting too. The AI checks three things:

| Check | What it asks |
|---|---|
| Right meaning | Did you use a meaning the word really has? |
| Context earns it | Could a reader work out the word from your sentence? |
| Reads naturally | Would a fluent writer put it this way? |

If something needs work, it rewrites your idea in a stronger form. Keep your
sentence and it appears on the word's card the next time it comes up.

**Ask about a word.** In the same place, tap a suggested question or type your
own: how it differs from a near-synonym, how to remember
it, whether a phrase sounds right.

**Good to know.** The AI is Google's Gemini. The word, its meaning and what you
type are sent to it; your name and email are not. It can be wrong, and the app
says so. It does not decide when a word comes back: only your own grades and
answers do. If it cannot be reached, everything else still works.

## How to use it

1. **Start.** Tap *Start learning* to begin as a guest, or create an account with
   an email. Set your exam date if you have one, or skip it.
2. **Choose your time.** On *Now*, drag the dial to the minutes you have and press
   *Start*. The highlighted mark on the dial is the time that keeps you on pace.
3. **Meet new words.** Read the sentence and guess the meaning. A wrong guess
   costs nothing. The word comes back a few cards later to see if it stayed.
4. **Grade yourself honestly.** Say the meaning in your head, turn the card over,
   then choose:

   | Grade | Swipe | Key | When to use it |
   |---|---|---|---|
   | Lost it | left | ← | You did not remember |
   | Barely | down | ↓ | You got there with effort |
   | Knew it | right | → | You remembered |
   | Instantly | up | ↑ | You did not have to think |

   Each button shows when the word will come back. Changed your mind? Use the
   undo arrow, or press `z`.
5. **Come back tomorrow.** *Now* tells you how many words are fading. Those come
   first, and new ones are added in the time that is left.
6. **Explore.** Open *Sky* to browse and search, *Read* to study from your own
   text, and *You* to see your progress, change your exam date or test yourself
   on a past day.

If you started as a guest, add an email under *You*. A guest account can only be
picked up again in the same browser.

On a computer, `space` turns a card, the number keys pick an answer and `Esc`
leaves.

## How it works

**Memory.** Each word has a stability and a difficulty, updated on every grade by
[FSRS-5](https://github.com/open-spaced-repetition/fsrs4anki/wiki), an open
spaced-repetition algorithm. From those the app estimates the chance that you
remember the word right now. That chance is the brightness of its star, and the
word is due when it falls to 90%.

**A sitting.** Fading words come first, for up to 70% of the time while there are
still new words to meet, and the new ones are spread between them. A word you
miss comes round again before the end.

**Pace.** With an exam date, new words are spread so that you meet the last one a
week before. Without one, you choose how many a day.

**Days.** A day is 24 hours from when you started it, so studying late at night
does not split it in two.

## Run it yourself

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
| `GEMINI_API_KEY` | no | Enables the sentence checker and questions about a word, and lets the quiz bank top itself up. Without it the checker answers 503 and the client falls back to an offline check. |
| `GEMINI_BASE_URL`, `GEMINI_MODEL` | no | Overrides; the defaults are the public endpoint and `gemini-3.5-flash-lite`, falling back to other models when it is busy or out of quota. |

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

When upgrading a deployment older than the night-sky version, run
`npm run db:deploy` first and then deploy both halves together, because the old
client cannot use the new API. The migration only adds to the database, and it
turns existing progress into a starting memory. Anything studied on the old
version after the migration is not carried over, so keep the gap short.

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
client/   Vite + React 19 + TypeScript + Tailwind v4 + Motion
server/   NestJS 12 + Prisma 7 + Postgres
```

```
client/src/
  styles/              the design system and the fonts
  lib/                 the store, the memory model, the planner, the sky
  components/lexeme/   the sky canvas, the dial, the drawer, parts of a word
  screens/             now, sky, read, you, and what opens over them

server/src/
  auth/                email + password, guest accounts, the session cookie
  library/             collections, words, notes and sentences
  study/               the memory model, grading and undo, the 24-hour day
  quiz/                exam questions: choosing, marking, writing
  compose/             the sentence checker and questions about a word
```

Each side has its own README with the details worth knowing before editing it:
[`client/README.md`](client/README.md) and [`server/README.md`](server/README.md).

## Design

The tokens live in [`client/src/styles/moonlit.css`](client/src/styles/moonlit.css).

The ground is a clear night blue in three steps, with two signal colours, moon
and ember, that are never used as decoration. The lowest-contrast text pair
measures 4.7:1.

Words and definitions are set in **Erode** and the interface in **Synonym**, both
by the Indian Type Foundry and loaded from [Fontshare](https://www.fontshare.com).
Their licence does not allow passing the files on, so they are not in this
repository. Phonetics use a small renamed subset of **Charis**, which is under
the [SIL Open Font License](client/public/fonts/OFL.txt).

The sky is one canvas that stays behind every screen. A screen says where it
wants the camera, and the sky moves there. It draws only while something is
moving, and holds still if the system asks for reduced motion.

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

**The easiest place to start is the question bank.** It currently covers
67 of the 431 words. A word without questions is asked for in its own example
sentence instead. Questions live in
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

- [ ] Exam questions for the remaining 364 words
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
