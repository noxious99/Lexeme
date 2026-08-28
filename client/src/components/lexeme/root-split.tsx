import type { Morph } from '@/lib/words'

/* The signature: the word taken apart, each piece under a brace in the
   deck's hue. Reads left to right like the word does, so the gloss line
   underneath assembles into the definition on its own. */
export function RootSplit({ morphs }: { morphs: Morph[] }) {
  return (
    <div className="flex flex-wrap gap-5">
      {morphs.map((p) => (
        <div key={p.m} className="flex flex-col">
          <span className="font-display text-hue lit-hue text-[21px] leading-none">{p.m}</span>
          <div className="edge-hue mt-1.5 h-1.5 border-r border-b border-l" />
          <span className="font-data text-fg-muted mt-1.5 text-[9.5px] leading-tight">{p.g}</span>
        </div>
      ))}
    </div>
  )
}
