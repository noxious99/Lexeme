import type * as React from 'react'
import { useState } from 'react'
import { Volume2 } from 'lucide-react'

import { pronounce } from '@/lib/speech'
import { type Morph, type Word, findIn, posOf } from '@/lib/words'
import { cn } from '@/lib/utils'

/* The parts a word is shown with, wherever it is shown. */

export function Say({ word, className }: { word: Word; className?: string }) {
  const [on, setOn] = useState(false)
  return (
    <button
      type="button"
      aria-label={`Hear ${word.word}`}
      onClick={(e) => {
        e.stopPropagation()
        setOn(true)
        void pronounce(word).finally(() => setOn(false))
      }}
      className={cn('btn btn-icon', on && 'text-moon', className)}
    >
      <Volume2 className="size-5" />
    </button>
  )
}

/** How it sounds and what kind of word it is. */
export function Sound({ word, className }: { word: Word; className?: string }) {
  return (
    <p className={cn('text-ink-3 flex flex-wrap gap-x-3', className)}>
      {word.ipa && <span className="font-ipa">{word.ipa}</span>}
      {word.pos && <span>{posOf(word)}</span>}
    </p>
  )
}

/** A sentence with its word lit up. */
export function Lit({ sentence, word }: { sentence: string; word: string }) {
  const gap = findIn(sentence, word)
  if (!gap) return <>{sentence}</>
  return (
    <>
      {gap.before}
      <span className="text-moon">{gap.form}</span>
      {gap.after}
    </>
  )
}

/** A sentence with a hole where its word was. */
export function Blank({ children }: { children?: React.ReactNode }) {
  return (
    <span className="border-moon mx-0.5 inline-block min-w-[4.5ch] border-b-2 text-center">
      {children ?? <span className="sr-only">blank</span>}
    </span>
  )
}

/** The word taken apart, each piece braced to what it means. It reads left
    to right the way the word does, so the glosses add up to a definition. */
export function RootSplit({ morphs, small }: { morphs: Morph[]; small?: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-3">
      {morphs.map((p, i) => (
        <div key={i}>
          <span className={cn('font-word text-ink block leading-none', small ? 'text-lg' : 'text-xl')}>
            {p.m}
          </span>
          <span className="border-control mt-1.5 block h-1.5 border-x border-b" />
          <span className="text-ink-3 mt-1 block text-xs">{p.g}</span>
        </div>
      ))}
    </div>
  )
}
