# lexe.me — client

Vite + React + TypeScript, Tailwind v4, shadcn/ui. Mobile-first: one column
that stops growing on a wide screen rather than turning into a desktop app.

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
  styles/moonlit.css   the design system, standalone and portable
  index.css            Tailwind + fonts, and the shadcn ↔ Moonlit bridge
  lib/words.ts         types and every query over a list of words
  lib/store.ts         what the app is holding; hydrated from the API
  lib/hue.ts           the ambient-hue class map
  components/ui/       shadcn primitives
  components/lexeme/   the components whose point is the size and hue language
  screens/             auth, home, today, drill, compose, quiz, you
```

## Two things worth knowing before editing

**The ambient hue.** Put `hueClass(hue)` on the outermost element that belongs
to a tier. Everything under it reads `text-hue`, `tint-hue`, `edge-hue`,
`glow-hue`, `lit-hue` and stays hue-agnostic. This is what keeps six pigments
from becoming six copies of every component. Adding a new derived utility means
adding it to `moonlit.css` **and** to the `classGroups` in `lib/utils.ts` —
tailwind-merge has to know it collides with Tailwind's own colour utilities, or
`cn()` keeps both and the emit order decides which wins.

**Queries take the list.** Nothing in `lib/words.ts` closes over data. Pass the
array in, so the same functions serve API words and locally added ones alike.

## State

`lib/store.ts` is a `useSyncExternalStore` snapshot, hydrated from
`GET /api/bootstrap` on load. The store itself holds no durable state: the
server is the record, and a reload re-reads it. That is what lets a journey and
a half-finished sitting survive a refresh, and why grading posts before it
updates the snapshot rather than after.

Two different credentials are involved, which is worth keeping straight:

- the **session** is an httpOnly cookie the browser sends on its own, so no
  token is ever in reach of the page
- a **guest resume token** is kept in `localStorage`, and only so that a guest
  who closes the tab is offered their account back instead of silently
  becoming a new one. Signing out forgets it.
