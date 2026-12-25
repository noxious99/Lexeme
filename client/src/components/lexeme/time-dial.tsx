import { useEffect, useRef } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react'

import { useStill } from '@/lib/use-still'

/* How long have you got? A ruler of minutes under a fixed mark. Push it and
   it glides and settles on a whole minute. The amber mark on it is what
   today needs to stay on pace. */

const STEP = 13
export const LEAST = 2
export const MOST = 45

export function TimeDial({
  minutes,
  onChange,
  pace,
}: {
  minutes: number
  onChange: (minutes: number) => void
  /** the minutes today would take to stay on pace */
  pace: number | null
}) {
  const still = useStill()
  const x = useMotionValue(-(minutes - LEAST) * STEP)
  const said = useRef(minutes)

  useMotionValueEvent(x, 'change', (at) => {
    const m = Math.min(MOST, Math.max(LEAST, Math.round(-at / STEP) + LEAST))
    if (m === said.current) return
    said.current = m
    navigator.vibrate?.(4)
    onChange(m)
  })

  const go = (to: number) => {
    const at = -(Math.min(MOST, Math.max(LEAST, to)) - LEAST) * STEP
    if (still) x.set(at)
    else animate(x, at, { type: 'spring', stiffness: 420, damping: 40 })
  }

  /* a change from outside, such as tapping the pace, moves the ruler too */
  useEffect(() => {
    if (minutes === said.current) return
    said.current = minutes
    x.set(-(minutes - LEAST) * STEP)
  }, [minutes, x])

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Minutes you have"
      aria-valuemin={LEAST}
      aria-valuemax={MOST}
      aria-valuenow={minutes}
      aria-valuetext={`${minutes} minutes`}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[
          e.key
        ]
        if (!by) return
        e.preventDefault()
        go(minutes + by)
      }}
      onWheel={(e) => go(minutes + Math.sign(e.deltaY || e.deltaX))}
      className="relative h-[68px] cursor-grab touch-pan-y overflow-hidden rounded-[16px] select-none active:cursor-grabbing"
      style={{
        maskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)',
      }}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        const off = Math.round((e.clientX - box.left - box.width / 2) / STEP)
        if (Math.abs(off) > 0) go(minutes + off)
      }}
    >
      <motion.div
        drag="x"
        style={{ x }}
        dragConstraints={{ left: -(MOST - LEAST) * STEP, right: 0 }}
        dragElastic={0.12}
        dragTransition={{
          power: 0.22,
          timeConstant: 160,
          modifyTarget: (v) => Math.round(v / STEP) * STEP,
        }}
        className="absolute inset-y-0 left-1/2"
      >
        {/* something to hold on to between the ticks */}
        <div
          className="absolute inset-y-0"
          style={{ left: -400, width: (MOST - LEAST) * STEP + 800 }}
        />
        {Array.from({ length: MOST - LEAST + 1 }, (_, i) => {
          const m = i + LEAST
          const major = m % 5 === 0
          return (
            <div
              key={m}
              className="pointer-events-none absolute top-0 flex w-0 flex-col items-center"
              style={{ left: i * STEP }}
            >
              <span
                className={
                  m === pace
                    ? 'bg-moon h-8 w-[3px] rounded-full'
                    : major
                      ? 'bg-ink-2 h-6 w-px'
                      : 'bg-control h-3.5 w-px'
                }
              />
              {major && <span className="text-ink-2 absolute top-9 text-xs">{m}</span>}
            </div>
          )
        })}
      </motion.div>
      <span className="bg-ink pointer-events-none absolute top-0 left-1/2 h-8 w-[3px] -translate-x-1/2 rounded-full" />
    </div>
  )
}
