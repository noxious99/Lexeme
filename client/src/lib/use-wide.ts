import { useSyncExternalStore } from 'react'

/** Matches the `wide` breakpoint in moonlit.css. */
const query = typeof window === 'undefined' ? null : matchMedia('(min-width: 900px)')

export const useWide = () =>
  useSyncExternalStore(
    (l) => {
      query?.addEventListener('change', l)
      return () => query?.removeEventListener('change', l)
    },
    () => query?.matches ?? false,
  )
