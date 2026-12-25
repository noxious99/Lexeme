import { useEffect, useMemo, useRef } from 'react'

import { Sky, type View } from '@/lib/sky'
import { layOut } from '@/lib/sky-layout'
import type { Word } from '@/lib/words'

/** The one canvas behind every screen. It takes the pointer only when the
    screen in front of it is the sky itself. */
export function SkyCanvas({
  words,
  view,
  days = 0,
  open,
  selected,
  preview,
  onPick,
  onReady,
}: {
  words: Word[]
  view: View
  days?: number
  /** the learner can move around in it */
  open: boolean
  selected: string | null
  /** nobody is signed in: show a lit sky as an example */
  preview: boolean
  onPick: (id: string | null) => void
  onReady: (sky: Sky | null) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sky = useRef<Sky | null>(null)
  const layout = useMemo(() => layOut(words), [words])

  useEffect(() => {
    const canvas = ref.current!
    const it = new Sky(canvas)
    sky.current = it
    onReady(it)
    const watch = new ResizeObserver(([entry]) =>
      it.resize(entry.contentRect.width, entry.contentRect.height),
    )
    watch.observe(canvas)
    /* the names are drawn with web fonts, which may land after the canvas,
       and their stylesheet may land after that */
    const redraw = () => it.wake()
    document.fonts.addEventListener('loadingdone', redraw)
    void Promise.all(['500 14px Erode', '600 14px Synonym'].map((f) => document.fonts.load(f))).then(
      redraw,
      redraw,
    )
    return () => {
      watch.disconnect()
      document.fonts.removeEventListener('loadingdone', redraw)
      it.destroy()
      sky.current = null
      onReady(null)
    }
  }, [onReady])

  useEffect(() => sky.current?.setLayout(layout), [layout])
  useEffect(() => sky.current?.look(view), [view])
  useEffect(() => {
    const it = sky.current
    if (!it) return
    it.days = days
    it.labels = open
    it.selected = selected
    it.preview = preview
    it.onPick = onPick
    it.wake()
  }, [days, open, selected, preview, onPick])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="fixed inset-0 size-full"
      style={{ touchAction: 'none', pointerEvents: open ? 'auto' : 'none' }}
    />
  )
}
