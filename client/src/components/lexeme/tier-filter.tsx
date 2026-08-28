import { HueDot } from '@/components/lexeme/hue-chip'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { type Tier, type Word, tiersIn } from '@/lib/words'
import { hueClass } from '@/lib/hue'
import { cn } from '@/lib/utils'

/* The tier strip. Once a collection is chosen, tier is the thing that
   varies word to word inside it, and tier is what carries hue — so this
   strip is the wall's own legend, made tappable.

   A single-select ToggleGroup, so arrow keys walk it and the state is
   announced, inside a horizontal ScrollArea, so the overflow is a real
   scroller rather than a row that happens to be cut off. Shape carries the
   selection: a chosen tier relaxes open from a 10px control into a pill.

   Radix reports deselection as the empty string. Both that and the ALL
   sentinel mean the same thing here — no filter. */
const ALL = 'all'

/* Toggle ships its own hover fill. On an unselected chip that is exactly
   the affordance we want, so it stays; on a selected one it would paint
   over the pigment, so the on-state repeats itself under `hover` where it
   outranks the base rule. That is the reason for the pairs below. */
const ITEM = 'spring press h-auto shrink-0 border px-3.5 py-[7px] text-xs'

const OFF =
  'data-[state=off]:rounded-[10px] data-[state=off]:border-rule data-[state=off]:bg-transparent data-[state=off]:text-fg-muted'

export function TierFilter({
  words,
  collection,
  tier,
  onChange,
}: {
  words: Word[]
  collection: string | string[]
  tier: Tier | null
  onChange: (tier: Tier | null) => void
}) {
  const tiers = tiersIn(words, collection)

  return (
    <ScrollArea orientation="horizontal">
      <ToggleGroup
        type="single"
        value={tier === null ? ALL : String(tier)}
        onValueChange={(v) => onChange(v === ALL || v === '' ? null : (Number(v) as Tier))}
        aria-label="Filter by tier"
        className="w-max gap-[7px] px-5 pb-2.5"
      >
        <ToggleGroupItem
          value={ALL}
          className={cn(
            ITEM,
            OFF,
            'font-semibold data-[state=off]:border-control data-[state=off]:text-fg-2',
            'data-[state=on]:bg-woad data-[state=on]:hover:bg-woad',
            'data-[state=on]:text-canvas data-[state=on]:hover:text-canvas',
            'data-[state=on]:glow-woad data-[state=on]:rounded-[20px] data-[state=on]:border-transparent',
          )}
        >
          Everything
        </ToggleGroupItem>

        {tiers.map((t) => (
          <ToggleGroupItem
            key={t.tier}
            value={String(t.tier)}
            className={cn(
              hueClass(t.hue),
              ITEM,
              OFF,
              'gap-1.5 font-medium',
              'data-[state=on]:tint-hue data-[state=on]:hover:tint-hue',
              'data-[state=on]:text-hue data-[state=on]:hover:text-hue',
              'data-[state=on]:glow-hue data-[state=on]:rounded-[20px] data-[state=on]:border-hue',
            )}
          >
            <HueDot />
            {t.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </ScrollArea>
  )
}
