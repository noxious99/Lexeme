import { useEffect, useRef } from 'react'

/** Keys for the card in front, unless something is open on top of it or a
    button has the focus and would act on the same press. */
export function usePress(covered: boolean, act: (key: string) => void) {
  const latest = useRef(act)
  useEffect(() => {
    latest.current = act
  })
  useEffect(() => {
    if (covered) return
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const onButton = e.target instanceof HTMLButtonElement
      if (onButton && (e.key === ' ' || e.key === 'Enter')) return
      latest.current(e.key)
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [covered])
}
