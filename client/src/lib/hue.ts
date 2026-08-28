import type { Hue } from '@/lib/words'

/* The ambient-hue setter, one literal per pigment so Tailwind's scanner
   can see them. Put `hueClass(hue)` on the outermost element that belongs
   to a deck; everything under it reads text-hue / tint-hue / edge-hue /
   lit-hue / glow-hue and never needs to know which deck it landed in. */
const PIGMENT: Record<Hue, string> = {
  woad: 'hue-woad',
  verdigris: 'hue-verdigris',
  moss: 'hue-moss',
  orpiment: 'hue-orpiment',
  madder: 'hue-madder',
  logwood: 'hue-logwood',
}

/* The three roles, for the places where the hue means a verdict rather
   than a deck: accent is the primary action, know is held, learn is
   slipped-or-merely-due. */
const ROLE = {
  accent: 'hue-accent',
  know: 'hue-know',
  learn: 'hue-learn',
} as const

export type Role = keyof typeof ROLE

export const hueClass = (hue: Hue) => PIGMENT[hue]
export const roleClass = (role: Role) => ROLE[role]
