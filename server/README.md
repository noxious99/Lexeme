# lexe.me — server

NestJS + Prisma over Postgres (Neon). Everything is served under `/api`, which
is the single prefix the client's Vite dev proxy forwards.

```sh
cp .env.example .env   # fill in DB_URI and JWT_SECRET
npm install            # runs prisma generate
npm run db:deploy      # apply migrations
npm run db:seed        # the shared collection and its words
npm run questions:seed # the quiz question bank
npm run start:dev      # http://localhost:3000
```

## What the pieces do

```
src/
  auth/      email + password, guest accounts, the session cookie
  library/   collections and words, notes and sentences, scoped to the caller
  study/     the memory model, the journey, grading and undo
  quiz/      exam questions: over a day, over every word met, or in a sitting
  compose/   the sentence checker and questions about a word (Gemini, optional)
  health/    GET /api/health/db
  config/    boot-time environment validation
```

## Two ideas the schema rests on

**A sitting lasts 24 hours, not a calendar day.** It is a day of the learner's
journey, so someone who starts at 11pm is not handed a second sitting an hour
later. `StudySession` carries `dayNumber` (which day of *this* journey) as well
as `day` (the date, for labelling only).

**Every grade is kept.** `Review` is a log of each grade with the memory as it
was before. `UserWordProgress` holds the result: stability, difficulty and when
the word is next due. Undo restores the values from the log, so it is exact
rather than a guess at the inverse. The arithmetic is FSRS-5, in
`study/memory.ts`, and the client carries the same code in `client/src/lib/memory.ts`.
Change both together.

Which words to study is decided by the client from the minutes the learner has.
The server only records what was graded.

## Questions belong to the word, not to the learner

The expensive part of a quiz is writing it, so it is written once per word and
shared by everyone who studies that word. Nothing calls a model at answer time:
each option carries its own explanation, written when the question was, so
marking is a set comparison and a lookup.

Two ways to fill the bank:

```sh
npm run questions:todo 24   # next 24 words with no questions, plus their glosses
npm run questions:seed      # validate and load prisma/questions/*.csv
```

`prisma/questions/*.csv` is one row per question, pipe-delimited so sentences
need no quoting:

```
word|kind|stem|options
```

`options` is a `;`-separated list of `text^why`, and `*` marks a correct one.
`C` takes four options with one correct, `E` six with two. The loader applies
the same checks the generated questions face — a correct option must start with
the headword's root, the stem must not contain the word, no duplicate options,
every option needs a `why` — and refuses anything that fails. A bad item is
worse than a missing one, because the learner is then marked wrong for being
right. Loading is idempotent by stem, so a file can be extended and reloaded.

`QuestionWriterService` writes them with Gemini when a word's pool runs short,
subject to the same validation. It is optional: without `GEMINI_API_KEY` the
bank is simply whatever has been seeded.

## Serving a client on another origin

In development the client comes through the Vite proxy, so it shares this
server's origin and the session cookie needs no arrangement. Deployed, the two
are separate origins and three things have to agree — miss one and sign-in
fails silently, with the API simply answering as though nobody is logged in:

- `CLIENT_ORIGIN` lists the client's exact origin. A request carrying cookies
  cannot be answered with a wildcard, so this is an allowlist; `localhost:5173`
  is always on it.
- The client's `VITE_API_URL` points here.

That is the whole configuration. `config/origins.ts` answers both "who may call
this" and "does the session cookie have to survive a cross-site request", and
the second is derived from the first — an `https` origin in `CLIENT_ORIGIN`
means the cookie is issued `SameSite=None; Secure`. `Lax` is never sent on a
cross-site request and `None` is only honoured together with `Secure`, so the
two move as a pair and there is no way to configure one without the other.

There is deliberately no `NODE_ENV` switch for this. Two settings that have to
agree are two settings that can disagree — and on a host like Render, setting
`NODE_ENV=production` also makes npm skip devDependencies, which breaks the
build outright since `nest` and `prisma` live there.

`sessionCookie()` in `auth/auth.constants.ts` is the single definition of the
attributes, and both issuing and clearing read it. A cookie is only removed by
a `Set-Cookie` carrying the same name, path, `sameSite` and `secure`; get one
wrong on the way out and the browser keeps the old cookie, so signing out
appears to work and the next reload signs you back in.

## Migrations

Neon's pooled endpoint (PgBouncer) blocks the advisory locks Prisma Migrate
needs, so `DIRECT_DB_URI` should point at the non-pooled endpoint — the same
URL without the `-pooler` suffix. Runtime uses `DB_URI`; only migrations need
the direct one.

## Checks

```sh
npm run lint     # oxlint over src/ and prisma/
npm test         # vitest, unit tests over the pure logic
npm run build    # nest build
```
