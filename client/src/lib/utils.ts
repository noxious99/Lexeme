import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/* Moonlit's derived utilities set the same CSS properties as Tailwind's
   own colour utilities, so tailwind-merge has to be told they conflict.
   Without this, `cn("data-[state=on]:bg-muted", "data-[state=on]:tint-hue")`
   keeps both and the winner is whichever the stylesheet happens to emit
   last — which is exactly the bug you get when a shadcn component with a
   built-in selected style is restyled with a pigment. */
const PIGMENTS = [
  "woad",
  "verdigris",
  "moss",
  "orpiment",
  "madder",
  "logwood",
  "hue",
  "accent",
  "know",
  "learn",
]

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "bg-color": [{ tint: PIGMENTS }],
      "border-color": [{ edge: PIGMENTS }],
      shadow: [{ glow: PIGMENTS }, { bloom: PIGMENTS }],
      "text-shadow": [{ lit: PIGMENTS }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
