import type * as React from 'react'

import type { Hue } from '@/lib/words'
import { hueClass, roleClass, type Role } from '@/lib/hue'
import { cn } from '@/lib/utils'

type HueChipProps = React.ComponentProps<'span'> & {
  /** Override the ambient hue for this chip only. Omit to inherit it. */
  hue?: Hue
  role?: Role
}

/** A tinted label carrying a hue: deck name, state, count. */
export function HueChip({ hue, role, className, ...props }: HueChipProps) {
  return (
    <span
      className={cn(
        'chip tint-hue edge-hue text-hue text-[9.5px] tracking-[0.07em]',
        hue && hueClass(hue),
        role && roleClass(role),
        className,
      )}
      {...props}
    />
  )
}

/** The lit dot that stands in for a deck when there is no room for a name. */
export function HueDot({ hue, role, className, ...props }: HueChipProps) {
  return (
    <span
      className={cn(
        'bg-hue glow-hue inline-block size-[7px] shrink-0 rounded-full',
        hue && hueClass(hue),
        role && roleClass(role),
        className,
      )}
      {...props}
    />
  )
}
