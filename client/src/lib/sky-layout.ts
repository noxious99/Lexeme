import { CONSTELLATIONS, constellationOf } from '@/lib/constellations'
import { hash } from '@/lib/plan'
import type { Word } from '@/lib/words'

/* ============================================================
   Where everything is.

   The map is worked out once from the list of constellations and nothing
   else, so a word is always in the same place. That matters more than it
   looks: people remember where things are, and that only helps if they
   stay put.
   ============================================================ */

/** The sky is a disc of this radius, in its own units. */
export const SKY_RADIUS = 1000

/** The moon is in the middle, and the learner's own words ring it. */
export const OWN = -1
export const MOON_RADIUS = 84
const OWN_RADIUS = 176

export type Star = { word: Word; x: number; y: number; group: number }
export type Group = {
  id: number
  name: string
  x: number
  y: number
  r: number
  /** pairs of indexes into `stars`, the lines that draw the figure */
  lines: [number, number][]
}
export type Layout = { stars: Star[]; groups: Group[]; byId: Map<string, number> }

const radiusFor = (count: number) => 46 + 19 * Math.sqrt(count)

/** Centres for the shared constellations. Side n sits at p and its opposite
    at -p, and every push is applied to both, so the symmetry holds. */
const CENTRES = (() => {
  const pairs = CONSTELLATIONS.length / 2
  const r = CONSTELLATIONS.map((c) => radiusFor(c.words.length))
  const at = Array.from({ length: pairs }, (_, p) => {
    const angle = p * 2.39996 + 0.4
    const reach = SKY_RADIUS * (0.22 + 0.7 * Math.sqrt((p + 0.5) / pairs))
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
  })
  const place = (i: number) => {
    const sign = i % 2 === 0 ? 1 : -1
    const p = at[i >> 1]
    return { x: p.x * sign, y: p.y * sign }
  }
  for (let round = 0; round < 260; round++) {
    for (let i = 0; i < CONSTELLATIONS.length; i++) {
      for (let j = i + 1; j < CONSTELLATIONS.length; j++) {
        if (i >> 1 === j >> 1) continue
        const a = place(i)
        const b = place(j)
        const dx = b.x - a.x
        const dy = b.y - a.y
        const gap = Math.hypot(dx, dy) || 1
        const overlap = r[i] + r[j] + 8 - gap
        if (overlap <= 0) continue
        const push = (overlap * 0.25) / gap
        const si = i % 2 === 0 ? 1 : -1
        const sj = j % 2 === 0 ? 1 : -1
        at[i >> 1].x -= dx * push * si
        at[i >> 1].y -= dy * push * si
        at[j >> 1].x += dx * push * sj
        at[j >> 1].y += dy * push * sj
      }
    }
    at.forEach((p, i) => {
      const size = Math.max(r[i * 2], r[i * 2 + 1])
      const from = Math.hypot(p.x, p.y) || 1
      const to = Math.min(SKY_RADIUS - size * 0.4, Math.max(OWN_RADIUS + size, from))
      p.x *= to / from
      p.y *= to / from
    })
  }
  return CONSTELLATIONS.map((_, i) => ({ ...place(i), r: r[i] }))
})()

/** Scatters a constellation's stars inside its circle, evenly but not
    regularly, the same way every time. */
function scatter(names: string[], radius: number): { x: number; y: number }[] {
  const turn = (hash(names[0] ?? '') % 628) / 100
  const at = names.map((name, i) => {
    const h = hash(name)
    const reach = radius * 0.86 * Math.sqrt((i + 0.6) / names.length)
    const angle = turn + i * 2.39996 + ((h % 100) / 100 - 0.5) * 0.9
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach * 0.92 }
  })
  return at
}

/** Around the moon, one after another in the order they were added. */
const ring = (names: string[]) =>
  names.map((name, i) => {
    const angle = i * 2.39996 - 1
    const reach = MOON_RADIUS + 34 + (hash(name) % 48)
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
  })

/** Joins the stars into one figure with the shortest lines that will do it. */
function figure(points: { x: number; y: number }[], offset: number): [number, number][] {
  const lines: [number, number][] = []
  if (points.length < 2) return lines
  const joined = new Set([0])
  while (joined.size < points.length) {
    let best: [number, number, number] = [0, 0, Infinity]
    for (const i of joined)
      for (let j = 0; j < points.length; j++) {
        if (joined.has(j)) continue
        const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y)
        if (d < best[2]) best = [i, j, d]
      }
    joined.add(best[1])
    lines.push([best[0] + offset, best[1] + offset])
  }
  return lines
}

export function layOut(words: Word[]): Layout {
  const members = new Map<number, Word[]>()
  for (const w of words) {
    const id = constellationOf(w.word)?.id ?? OWN
    members.set(id, [...(members.get(id) ?? []), w])
  }

  const stars: Star[] = []
  const groups: Group[] = []
  for (const [id, list] of [...members].sort((a, b) => a[0] - b[0])) {
    const home = id === OWN ? { x: 0, y: 0, r: OWN_RADIUS } : CENTRES[id]
    const order = [...list].sort((a, b) =>
      id === OWN ? 0 : hash(a.word) - hash(b.word),
    )
    const names = order.map((w) => w.word)
    const points = id === OWN ? ring(names) : scatter(names, home.r)
    groups.push({
      id,
      name: id === OWN ? 'Your own words' : CONSTELLATIONS[id].name,
      ...home,
      /* lines between them would cross the moon */
      lines: id === OWN ? [] : figure(points, stars.length),
    })
    order.forEach((word, i) =>
      stars.push({ word, x: home.x + points[i].x, y: home.y + points[i].y, group: id }),
    )
  }
  return { stars, groups, byId: new Map(stars.map((s, i) => [s.word.id, i])) }
}
