import { recallAt } from '@/lib/memory'
import { type Layout, MOON_RADIUS, OWN, SKY_RADIUS } from '@/lib/sky-layout'
import type { Word } from '@/lib/words'

/* ============================================================
   Drawing the sky.

   One rule decides how everything here looks: light is memory. A star is
   as bright as the chance of recalling its word at this moment. Below
   ninety percent it reddens, which is when the word is due, and it goes on
   dimming until somebody looks at it. A word not met yet is an empty ring.
   The moon in the middle is the sum of it: as full as the share of the
   whole list that would be remembered now.

   One canvas sits behind the whole app. Moving between screens moves the
   camera, so there is only ever one place to be.
   ============================================================ */

const DAY_MS = 86_400_000

type Rgb = [number, number, number]
const MOON: Rgb = [255, 233, 168]
const EMBER: Rgb = [255, 146, 104]
const INK: Rgb = [198, 210, 248]

const rgba = ([r, g, b]: Rgb, a: number) => `rgba(${r},${g},${b},${a})`
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
]
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** What the camera should be looking at. */
export type View =
  /** the whole disc, sized and placed as a fraction of the screen */
  | { kind: 'whole'; x: number; y: number; size: number }
  /** one star, at a place on the screen */
  | { kind: 'star'; id: string; x: number; y: number; zoom: number }
  /** wherever the learner has moved it to */
  | { kind: 'free' }

/** A value that follows its target like something with weight. */
class Spring {
  value: number
  target: number
  speed = 0
  constructor(at: number) {
    this.value = at
    this.target = at
  }
  /** critically damped, so it never overshoots a star it is flying to */
  step(dt: number, stiffness: number) {
    const k = stiffness * stiffness
    this.speed += ((this.target - this.value) * k - this.speed * 2 * stiffness) * dt
    this.value += this.speed * dt
  }
  jump(to: number) {
    this.value = this.target = to
    this.speed = 0
  }
  moving(eps: number) {
    return Math.abs(this.target - this.value) > eps || Math.abs(this.speed) > eps
  }
}

const MAX_ZOOM = 5

export class Sky {
  private readonly ctx: CanvasRenderingContext2D
  private layout: Layout = { stars: [], groups: [], byId: new Map() }
  private width = 0
  private height = 0
  private dpr = 1
  /* the camera: the point of sky at the middle of the screen, and the
     zoom as a logarithm so that zooming feels even */
  private readonly x = new Spring(0)
  private readonly y = new Spring(0)
  private readonly z = new Spring(Math.log(0.3))
  private view: View = { kind: 'whole', x: 0.5, y: 0.4, size: 1.4 }
  private frame = 0
  private last = 0
  private readonly flares = new Map<string, { at: number; good: boolean }>()
  private readonly glow: Record<'moon' | 'ember', HTMLCanvasElement>
  private pointers = new Map<number, { x: number; y: number }>()
  private drag = { moved: 0, vx: 0, vy: 0, t: 0 }
  private coasting = false
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly canvas: HTMLCanvasElement

  /** days ahead of now to draw */
  days = 0
  /** whether names are written on the sky */
  labels = false
  selected: string | null = null
  /** before anybody has signed in, show what a sky can look like */
  preview = false
  onPick: (id: string | null) => void = () => {}

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')!
    this.glow = { moon: Sky.sprite(MOON), ember: Sky.sprite(EMBER) }
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.up)
    canvas.addEventListener('wheel', this.wheel, { passive: false })
  }

  destroy() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
    const c = this.canvas
    c.removeEventListener('pointerdown', this.down)
    c.removeEventListener('pointermove', this.move)
    c.removeEventListener('pointerup', this.up)
    c.removeEventListener('pointercancel', this.up)
    c.removeEventListener('wheel', this.wheel)
  }

  resize(width: number, height: number) {
    const first = this.width === 0
    this.width = width
    this.height = height
    this.dpr = Math.min(2, devicePixelRatio || 1)
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round(height * this.dpr)
    this.aim(first)
    /* resizing clears the canvas, so draw now rather than flash */
    this.draw(performance.now())
  }

  setLayout(layout: Layout) {
    const first = this.layout.stars.length === 0
    this.layout = layout
    if (first && this.width) this.aim(false)
    this.wake()
  }

  look(view: View) {
    const from = this.view
    this.view = view
    this.coasting = false
    if (view.kind === 'free') {
      /* arriving to explore: come close enough to read the names */
      if (from.kind !== 'free') this.zoomTo(clamp(this.fit() * 1.7, 0.42, 1), 0, 0)
    } else this.aim(false)
    this.wake()
  }

  /** Goes to one star without leaving free movement. */
  visit(id: string, raise = 0) {
    const star = this.layout.stars[this.layout.byId.get(id) ?? -1]
    if (!star) return
    this.coasting = false
    const zoom = Math.max(Math.exp(this.z.target), 1.7)
    this.zoomTo(zoom, star.x, star.y + (raise * this.height) / zoom)
  }

  zoomBy(factor: number) {
    this.coasting = false
    this.zoomTo(Math.exp(this.z.target) * factor, this.x.target, this.y.target)
  }

  /** A word has just been graded: its star answers. */
  flare(id: string, good: boolean) {
    this.flares.set(id, { at: performance.now(), good })
    this.wake()
  }

  wake() {
    if (this.frame || !this.width) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  /* ---------- camera ---------- */

  /** the zoom at which the disc fits the screen's shorter side */
  private fit() {
    return Math.min(this.width, this.height) / (SKY_RADIUS * 2)
  }

  private zoomTo(zoom: number, x: number, y: number) {
    this.z.target = Math.log(clamp(zoom, this.fit() * 0.8, MAX_ZOOM))
    this.x.target = clamp(x, -SKY_RADIUS, SKY_RADIUS)
    this.y.target = clamp(y, -SKY_RADIUS, SKY_RADIUS)
    this.settle()
    this.wake()
  }

  private aim(jump: boolean) {
    const v = this.view
    if (v.kind === 'whole') {
      const zoom = (Math.min(this.width, this.height * 1.1) * v.size) / (SKY_RADIUS * 2)
      this.z.target = Math.log(zoom)
      this.x.target = ((0.5 - v.x) * this.width) / zoom
      this.y.target = ((0.5 - v.y) * this.height) / zoom
    } else if (v.kind === 'star') {
      const star = this.layout.stars[this.layout.byId.get(v.id) ?? -1]
      if (!star) return
      this.z.target = Math.log(v.zoom)
      this.x.target = star.x + ((0.5 - v.x) * this.width) / v.zoom
      this.y.target = star.y + ((0.5 - v.y) * this.height) / v.zoom
    }
    if (jump) for (const s of [this.x, this.y, this.z]) s.jump(s.target)
    else this.settle()
  }

  /** Without motion, the camera is simply somewhere else. */
  private settle() {
    if (this.still.matches) for (const s of [this.x, this.y, this.z]) s.jump(s.target)
  }

  private toScreen(x: number, y: number, zoom: number) {
    return {
      x: this.width / 2 + (x - this.x.value) * zoom,
      y: this.height / 2 + (y - this.y.value) * zoom,
    }
  }

  /* ---------- hands ---------- */

  private readonly down = (e: PointerEvent) => {
    this.canvas.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (this.pointers.size === 1) this.drag = { moved: 0, vx: 0, vy: 0, t: e.timeStamp }
    this.coasting = false
    this.x.jump(this.x.value)
    this.y.jump(this.y.value)
  }

  private readonly move = (e: PointerEvent) => {
    const was = this.pointers.get(e.pointerId)
    if (!was) return
    const others = [...this.pointers].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
    const now = { x: e.clientX, y: e.clientY }
    const zoom = Math.exp(this.z.value)

    if (others.length) {
      /* two fingers: keep what is under them under them */
      const o = others[0]
      const before = Math.hypot(was.x - o.x, was.y - o.y) || 1
      const after = Math.hypot(now.x - o.x, now.y - o.y) || 1
      this.zoomAt((now.x + o.x) / 2, (now.y + o.y) / 2, after / before)
      this.drag.moved = 99
    }
    const share = others.length ? 0.5 : 1
    const dx = ((now.x - was.x) * share) / zoom
    const dy = ((now.y - was.y) * share) / zoom
    this.x.jump(clamp(this.x.value - dx, -SKY_RADIUS, SKY_RADIUS))
    this.y.jump(clamp(this.y.value - dy, -SKY_RADIUS, SKY_RADIUS))
    this.drag.moved += Math.hypot(now.x - was.x, now.y - was.y)
    const dt = Math.max(1, e.timeStamp - this.drag.t) / 1000
    this.drag.vx = this.drag.vx * 0.6 + (-dx / dt) * 0.4
    this.drag.vy = this.drag.vy * 0.6 + (-dy / dt) * 0.4
    this.drag.t = e.timeStamp
    this.pointers.set(e.pointerId, now)
    this.wake()
  }

  private readonly up = (e: PointerEvent) => {
    if (!this.pointers.delete(e.pointerId) || this.pointers.size) return
    if (e.type === 'pointerup' && this.drag.moved < 8) {
      this.pick(e.clientX, e.clientY)
      return
    }
    /* let go while moving and it keeps moving */
    this.coasting = e.timeStamp - this.drag.t < 60 && !this.still.matches
    this.wake()
  }

  private readonly wheel = (e: WheelEvent) => {
    e.preventDefault()
    this.coasting = false
    this.zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY, -80, 80) * 0.0045))
    this.wake()
  }

  private zoomAt(sx: number, sy: number, factor: number) {
    const from = Math.exp(this.z.value)
    const to = clamp(from * factor, this.fit() * 0.8, MAX_ZOOM)
    const ox = sx - this.width / 2
    const oy = sy - this.height / 2
    this.x.jump(this.x.value + ox / from - ox / to)
    this.y.jump(this.y.value + oy / from - oy / to)
    this.z.jump(Math.log(to))
  }

  private pick(sx: number, sy: number) {
    const zoom = Math.exp(this.z.value)
    let best: string | null = null
    let near = 26
    for (const s of this.layout.stars) {
      const p = this.toScreen(s.x, s.y, zoom)
      const d = Math.hypot(p.x - sx, p.y - sy)
      if (d < near) {
        near = d
        best = s.word.id
      }
    }
    /* from far out the stars are too close to choose between, so a tap
       goes to the constellation instead */
    if (zoom < 0.8) {
      const x = this.x.value + (sx - this.width / 2) / zoom
      const y = this.y.value + (sy - this.height / 2) / zoom
      const g = this.layout.groups.find((c) => Math.hypot(c.x - x, c.y - y) < c.r * 1.1)
      if (g) {
        this.zoomTo(Math.min(this.width, this.height) / (g.r * 2.5), g.x, g.y)
        return
      }
    }
    this.onPick(best)
  }

  /* ---------- drawing ---------- */

  private readonly tick = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now

    if (this.coasting) {
      const slow = Math.exp(-3.6 * dt)
      this.x.jump(clamp(this.x.value + this.drag.vx * dt, -SKY_RADIUS, SKY_RADIUS))
      this.y.jump(clamp(this.y.value + this.drag.vy * dt, -SKY_RADIUS, SKY_RADIUS))
      this.drag.vx *= slow
      this.drag.vy *= slow
      if (Math.hypot(this.drag.vx, this.drag.vy) < 6) this.coasting = false
    }
    /* several small steps keep the spring steady when frames are long */
    for (let i = 0; i < 4; i++) {
      this.x.step(dt / 4, 5.2)
      this.y.step(dt / 4, 5.2)
      this.z.step(dt / 4, 5.2)
    }

    this.draw(now)
    for (const [id, f] of this.flares) if (now - f.at > 1100) this.flares.delete(id)

    const busy =
      this.coasting ||
      this.flares.size > 0 ||
      this.x.moving(0.05) ||
      this.y.moving(0.05) ||
      this.z.moving(0.0005)
    this.frame = busy ? requestAnimationFrame(this.tick) : 0
  }

  private draw(now: number) {
    const { ctx, width, height } = this
    if (!width) return
    const zoom = Math.exp(this.z.value)
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)

    const at = Date.now() + this.days * DAY_MS
    this.grid(zoom)
    this.moon(zoom, at)

    const near = clamp((zoom - 0.3) / 0.5, 0, 1)
    ctx.lineWidth = 1
    ctx.strokeStyle = rgba(INK, 0.13 + near * 0.12)
    ctx.beginPath()
    for (const g of this.layout.groups)
      for (const [a, b] of g.lines) {
        const s = this.layout.stars
        const p = this.toScreen(s[a].x, s[a].y, zoom)
        const q = this.toScreen(s[b].x, s[b].y, zoom)
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(q.x, q.y)
      }
    ctx.stroke()

    const grow = Math.pow(clamp(zoom, 0.15, 3), 0.42)
    const names = this.labels ? clamp((zoom - 1.05) / 0.35, 0, 1) : 0

    for (const s of this.layout.stars) {
      const p = this.toScreen(s.x, s.y, zoom)
      if (p.x < -60 || p.y < -40 || p.x > width + 60 || p.y > height + 40) continue
      const size = (s.word.tier ? 5.2 - s.word.tier * 0.5 : 3.6) * grow
      const recall = this.recall(s.word, at)
      let light = 0

      if (recall === null) {
        ctx.strokeStyle = rgba(INK, 0.42)
        ctx.lineWidth = Math.max(0.8, 1.1 * grow)
        ctx.beginPath()
        ctx.arc(p.x, p.y, size * 0.62, 0, 7)
        ctx.stroke()
      } else {
        /* full at certain, almost out by fifty percent */
        light = clamp((recall - 0.5) / 0.5, 0.06, 1)
        const due = recall < 0.9
        const colour = due ? mix(EMBER, MOON, clamp((recall - 0.84) / 0.06, 0, 0.5)) : MOON
        const halo = size * (3 + light * 5)
        ctx.globalAlpha = light * (due ? 0.5 : 0.85)
        ctx.drawImage(this.glow[due ? 'ember' : 'moon'], p.x - halo, p.y - halo, halo * 2, halo * 2)
        ctx.globalAlpha = 1
        ctx.fillStyle = rgba(colour, 0.35 + light * 0.65)
        ctx.beginPath()
        ctx.arc(p.x, p.y, size * (0.62 + light * 0.3), 0, 7)
        ctx.fill()
      }

      const flare = this.flares.get(s.word.id)
      if (flare) {
        const t = clamp((now - flare.at) / 1000, 0, 1)
        const out = 1 - Math.pow(1 - t, 3)
        const glow = size * (8 + out * 14)
        ctx.globalAlpha = (1 - t) * 0.9
        ctx.drawImage(this.glow[flare.good ? 'moon' : 'ember'], p.x - glow, p.y - glow, glow * 2, glow * 2)
        ctx.strokeStyle = rgba(flare.good ? MOON : EMBER, 1)
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(p.x, p.y, size * (2 + out * 9), 0, 7)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      if (this.selected === s.word.id) {
        ctx.strokeStyle = rgba(MOON, 0.9)
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(p.x, p.y, size * 1.8 + 7, 0, 7)
        ctx.stroke()
      }

      if (names > 0) {
        ctx.font = `500 ${clamp(9.5 + zoom * 2.4, 12, 18)}px Erode, serif`
        ctx.textAlign = 'center'
        ctx.fillStyle = rgba([238, 242, 255], names * (recall === null ? 0.66 : 0.72 + light * 0.28))
        ctx.fillText(s.word.word, p.x, p.y + size + 15 + zoom)
      }
    }

    if (this.labels) this.names(zoom)
  }

  private recall(word: Word, at: number): number | null {
    if (!this.preview) return recallAt(word.memory, at)
    let h = 0
    for (let i = 0; i < word.word.length; i++) h = (h * 31 + word.word.charCodeAt(i)) % 1009
    return h % 9 < 2 ? null : h % 9 === 2 ? 0.72 : 0.9 + (h % 100) / 1000
  }

  private moon(zoom: number, at: number) {
    const { ctx } = this
    const words = this.layout.stars
    if (!words.length) return
    const full = words.reduce((n, s) => n + (this.recall(s.word, at) ?? 0), 0) / words.length
    const c = this.toScreen(0, 0, zoom)
    const r = MOON_RADIUS * zoom
    if (c.x < -r * 3 || c.y < -r * 3 || c.x > this.width + r * 3 || c.y > this.height + r * 3) return

    const halo = r * (1.7 + full * 1.1)
    ctx.globalAlpha = 0.25 + full * 0.55
    ctx.drawImage(this.glow.moon, c.x - halo, c.y - halo, halo * 2, halo * 2)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#142757'
    ctx.beginPath()
    ctx.arc(c.x, c.y, r, 0, 7)
    ctx.fill()

    /* the lit side: half the rim, closed by the curve of the shadow, which
       is an ellipse that narrows to a line at half full and opens again */
    if (full > 0.002) {
      const shadow = r * (1 - 2 * full)
      ctx.fillStyle = rgba(MOON, 1)
      ctx.beginPath()
      ctx.arc(c.x, c.y, r, -Math.PI / 2, Math.PI / 2)
      ctx.ellipse(c.x, c.y, Math.abs(shadow), r, 0, Math.PI / 2, -Math.PI / 2, shadow > 0)
      ctx.fill()
    }
    ctx.strokeStyle = rgba(INK, 0.3)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(c.x, c.y, r, 0, 7)
    ctx.stroke()

    if (this.labels && r > 34) {
      ctx.font = `600 ${clamp(11 + zoom * 5, 12.5, 21)}px Synonym, sans-serif`
      ctx.textAlign = 'center'
      ctx.fillStyle = rgba(INK, 0.95)
      ctx.fillText(`${Math.round(full * 100)}% of the list held`, c.x, c.y + r + 22)
    }
  }

  /** The rings and meridians of a printed star chart. */
  private grid(zoom: number) {
    const { ctx } = this
    const c = this.toScreen(0, 0, zoom)
    ctx.strokeStyle = rgba(INK, 0.075)
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const r of [0.2, 0.62, 1.06]) {
      const size = SKY_RADIUS * r * zoom
      ctx.moveTo(c.x + size, c.y)
      ctx.arc(c.x, c.y, size, 0, Math.PI * 2)
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const from = SKY_RADIUS * 0.2 * zoom
      const to = SKY_RADIUS * 1.06 * zoom
      ctx.moveTo(c.x + Math.cos(a) * from, c.y + Math.sin(a) * from)
      ctx.lineTo(c.x + Math.cos(a) * to, c.y + Math.sin(a) * to)
    }
    ctx.stroke()
  }

  private names(zoom: number) {
    const { ctx } = this
    const size = clamp(11 + zoom * 5, 12.5, 21)
    ctx.font = `600 ${size}px Synonym, sans-serif`
    ctx.textAlign = 'center'
    const taken: { x: number; y: number; w: number }[] = []
    for (const g of this.layout.groups) {
      const p = this.toScreen(g.x, g.y - g.r * (g.id === OWN ? 0.84 : 0.94), zoom)
      if (p.x < -80 || p.x > this.width + 80 || p.y < 0 || p.y > this.height + 20) continue
      const w = ctx.measureText(g.name).width
      /* where two names would collide, the second waits for more room */
      if (taken.some((t) => Math.abs(t.x - p.x) < (t.w + w) / 2 + 10 && Math.abs(t.y - p.y) < size + 5))
        continue
      taken.push({ x: p.x, y: p.y, w })
      ctx.fillStyle = rgba(INK, 0.95)
      ctx.fillText(g.name, p.x, p.y)
    }
  }

  private static sprite(colour: Rgb): HTMLCanvasElement {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, rgba(colour, 0.75))
    g.addColorStop(0.18, rgba(colour, 0.32))
    g.addColorStop(0.5, rgba(colour, 0.08))
    g.addColorStop(1, rgba(colour, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return c
  }
}
