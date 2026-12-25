import { useReducedMotion } from 'motion/react'

/** True when the learner has asked their device for less movement. */
export const useStill = () => useReducedMotion() ?? false
