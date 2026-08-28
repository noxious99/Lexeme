import type * as React from 'react'

import { cn } from '@/lib/utils'

/** The small mono label that names a region. Never a heading. */
export function Eyebrow({ className, ...props }: React.ComponentProps<'div'>) {
  return <div className={cn('eyebrow', className)} {...props} />
}
