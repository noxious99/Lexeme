import type * as React from 'react'

/* Mobile first, and mobile is the only size that gets a bespoke layout.
   On a wide screen the column just stops growing and the ambient glow
   fills the room around it — the app is still the same app, not a
   desktop redesign.

   The nav is fixed to the bottom of the viewport rather than the bottom
   of the content, so the wall of words can run under it. Everything that
   scrolls therefore owes it clearance, which is what `pb-32` below is. */
export function AppShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
  return (
    <div
      className="min-h-dvh"
      style={{
        background: `
          radial-gradient(120% 60% at 50% 0%, color-mix(in oklab, var(--h-logwood) 15%, transparent) 0%, transparent 55%),
          radial-gradient(90% 50% at 50% 100%, color-mix(in oklab, var(--h-woad) 13%, transparent) 0%, transparent 55%),
          var(--canvas)`,
        backgroundAttachment: 'fixed',
      }}
    >
      <main className={nav ? 'mx-auto w-full max-w-md pt-4 pb-32' : ''}>{children}</main>
      {nav}
    </div>
  )
}
