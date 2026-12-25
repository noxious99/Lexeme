import { BookOpen, Moon, Sparkles, User } from 'lucide-react'
import { motion } from 'motion/react'

import { cn } from '@/lib/utils'

export type Screen = 'now' | 'sky' | 'read' | 'you'

const PLACES = [
  { id: 'now', label: 'Now', icon: Moon },
  { id: 'sky', label: 'Sky', icon: Sparkles },
  { id: 'read', label: 'Read', icon: BookOpen },
  { id: 'you', label: 'You', icon: User },
] as const

/** Under the thumb on a phone, down the left edge on a desk. */
export function Nav({ screen, onGo }: { screen: Screen; onGo: (s: Screen) => void }) {
  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))] wide:inset-y-0 wide:right-auto wide:left-4 wide:items-center wide:pb-0"
    >
      <div className="bg-surface pointer-events-auto flex gap-1 rounded-full p-1.5 wide:flex-col wide:rounded-[28px]">
        {PLACES.map(({ id, label, icon: Icon }) => {
          const on = screen === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onGo(id)}
              aria-current={on ? 'page' : undefined}
              className={cn(
                'relative flex h-12 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors wide:h-16 wide:w-16 wide:flex-col wide:gap-1 wide:rounded-[22px] wide:px-0 wide:text-xs',
                on ? 'text-dark' : 'text-ink-2 hover:text-ink',
              )}
            >
              {on && (
                <motion.span
                  layoutId="here"
                  className="bg-moon absolute inset-0 rounded-[inherit]"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                />
              )}
              <Icon className="relative size-5" />
              {/* a phone has room for one name, so it names where you are */}
              <span className={cn('relative', !on && 'max-wide:sr-only')}>{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
