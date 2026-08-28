import { CalendarDays, Layers, User, Zap } from 'lucide-react'

import { cn } from '@/lib/utils'

export type Screen = 'home' | 'today' | 'drill' | 'you'

const NAV = [
  { id: 'home', label: 'Home', icon: Layers },
  { id: 'today', label: 'Today', icon: CalendarDays },
  { id: 'drill', label: 'Drill', icon: Zap },
  { id: 'you', label: 'You', icon: User },
] as const

/* Fixed to the viewport and floating over the scroller rather than sitting
   under it, so the wall of words can run to the bottom edge. The pill
   behind the active icon is the only thing that moves — shape carries the
   state, not a colour swap. */
export function BottomNav({
  screen,
  onNavigate,
}: {
  screen: Screen
  onNavigate: (screen: Screen) => void
}) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md px-3"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div
        className="border-hairline flex rounded-[26px] border p-[7px] backdrop-blur-lg"
        style={{
          background: 'color-mix(in srgb, var(--raised) 85%, transparent)',
          boxShadow: `
            0 0 40px -14px color-mix(in oklab, var(--h-woad) 40%, transparent),
            0 10px 30px -14px rgb(0 0 0 / 0.7)`,
        }}
      >
        {NAV.map(({ id, label, icon: Icon }) => {
          const on = screen === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={on ? 'page' : undefined}
              className="spring press tap flex flex-1 cursor-pointer flex-col items-center gap-[3px] border-none bg-transparent px-0.5 pt-[7px] pb-[5px]"
            >
              <span
                className={cn(
                  'spring grid place-items-center rounded-full px-[15px] py-[3px]',
                  on && 'glow-woad',
                )}
                style={
                  on
                    ? { background: 'color-mix(in oklab, var(--h-woad) 26%, var(--raised))' }
                    : undefined
                }
              >
                <Icon
                  size={17}
                  strokeWidth={on ? 2.4 : 1.9}
                  className={on ? 'text-woad' : 'text-fg-muted'}
                />
              </span>
              <span
                className={cn(
                  'text-[10.5px]',
                  on ? 'text-woad font-semibold' : 'text-fg-muted font-medium',
                )}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
