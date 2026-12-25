# lexe.me — client

Vite + React + TypeScript, Tailwind v4, Motion. Built for one thumb first, with
a wide layout and full keyboard control from 900px.

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc -b && vite build
npm run lint     # oxlint
```

## Where the API is

`lib/api.ts` holds the base URL and the fetch wrapper. Locally it is empty:
Vite proxies `/api` to the server on :3000, so a relative path is correct and
the session cookie stays same-origin. A deployed build reads `VITE_API_URL`
(see `.env.production`) and every request becomes cross-site.

Call the API through `api()` rather than `fetch()`. It sets
`credentials: 'include'`, which is what makes the browser attach the session
cookie — and forgetting it does not fail loudly. The request succeeds, arrives
without a cookie, and the API answers as though nobody is signed in.

## Where things are

```
src/
  App.tsx              which screen is up, and where the sky should look
  styles/moonlit.css   tokens and component classes
  lib/store.ts         what the app is holding; the API calls; the outbox
  lib/memory.ts        FSRS-5, the same as server/src/study/memory.ts
  lib/plan.ts          what to do with the minutes somebody has
  lib/constellations.ts  which words belong together, and what faces what
  lib/sky-layout.ts    where every star goes
  lib/sky.ts           the canvas: camera, gestures, drawing
  lib/reading.ts       finding words in a pasted text
  components/lexeme/   sky canvas, nav, drawer, time dial, parts of a word
  screens/             now, sky-screen, read, you, flow, listen, quiz, entry,
                       compose, setup, auth
```

## Things worth knowing before editing

**The memory model exists twice.** The client works out a grade's effect at once
and the server works it out again and owns the result. Change
`lib/memory.ts` and `server/src/study/memory.ts` together.

**The sky is not React.** `Sky` in `lib/sky.ts` is a plain class that owns the
canvas. React hands it words and a view, and it asks for frames only while
something is moving. If you change something it draws, make sure it wakes up.

**Every shared word needs a constellation.** Add new ones to
`lib/constellations.ts`. A word that is not there is treated as one the learner
added, and placed around the moon.

**Queries take the list.** Nothing in `lib/words.ts` or `lib/plan.ts` closes over
data, so pass the array in.

## State

`lib/store.ts` is a `useSyncExternalStore` snapshot, filled from
`GET /api/bootstrap`. The server is the record.

Grading is the exception to asking first. A grade is applied on screen at once,
put in an outbox in `localStorage`, and sent in order. Each entry is kept under
the account that gave it, so it survives a reload, a lost connection or a lapsed
session, and is never credited to somebody else.

Two different credentials are involved, which is worth keeping straight:

- the **session** is an httpOnly cookie the browser sends on its own, so no
  token is ever in reach of the page
- a **guest resume token** is kept in `localStorage`, and only so that a guest
  who closes the tab is offered their account back instead of silently
  becoming a new one. Signing out forgets it.
