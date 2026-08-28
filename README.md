# lexe.me

GRE vocabulary, one word at a time.

A word is worth knowing when you can use it. lexe.me shows where each word
comes from — the root split under braces, the story behind it, the family it
belongs to — and then asks you to write a sentence with it, which is checked
for the three ways a freshly learned word actually goes wrong.

## The model

A **collection** is a list you commit to: the GRE 424, or your own reading, or
whatever gets added next. Starting one is two decisions — which list, and how
many words a day — and both are made on Home. Everything after that is
downstream of them.

Inside a collection, a **tier** is the importance band the list assigns. Tier
carries hue, so colour means *how much does this word matter*. **Mastery**
carries size and weight, so size means *how much of your attention does it want
tonight*. They are deliberately different channels, which is what lets the wall
on Today show both at once.

## Screens

| | |
|---|---|
| **Home** | The shelf. One card per collection, with what is inside it and how long it would take at the rate you pick. |
| **Today** | The day's allowance, and the wall of words you are carrying. |
| **Drill** | The queue, one card at a time: entry, etymology, then a grade. |
| **Quiz** | GRE-style questions over a sitting's words, revisitable and retakeable. |
| **You** | Your standing and your library, and where words get added. |

## Layout

```
client/   Vite + React + Tailwind v4 + shadcn/ui
server/   NestJS + Prisma + Postgres
```

The client is mobile-first: a single column that stops growing on a wide screen
rather than becoming a different app.

### Moonlit

The theme lives in `client/src/styles/moonlit.css` and is standalone — two
import lines drop it into any Tailwind v4 project. A deep blue-black ground
carries six luminous pigments, one per tier, all inside an 8-point CIE L\* band
so no single hue jumps off a full page. Every hue clears WCAG AA against
canvas, surface, raised and its own tint fill.

Depth comes from glow rather than shadow, which is why `--bloom` is a token and
not an effect applied by hand. An ambient `--hue` is set for a subtree with
`hue-woad`, `hue-madder` and so on; everything inside reads `text-hue`,
`tint-hue`, `edge-hue` or `lit-hue` and never needs to know which tier it
landed in.

## Running it

```sh
cd server && cp .env.example .env   # DB_URI and JWT_SECRET
npm install && npm run db:deploy && npm run db:seed && npm run questions:seed
npm run start:dev                   # :3000

cd ../client && npm install && npm run dev   # :5173, proxies /api
```

Both are needed. Accounts, collections, the journey and every sitting live on
the server, so the client is a view onto it rather than a copy of it — which is
what lets you close the tab mid-sitting and find it where you left it.
