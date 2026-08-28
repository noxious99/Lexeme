import { useSyncExternalStore } from 'react'

import type { Collection, Miss, Root, Word } from '@/lib/words'

/* ============================================================
   Everything the app is currently holding.

   The lists start empty and are filled by `hydrate()` once the API
   answers. Until the server has routes, the app runs on nothing — every
   screen is written to say so rather than to assume rows exist.

   Words the learner adds live on top of whatever was fetched, because
   the library screen adds them and Today and Drill have to see them.
   Nothing here survives a reload.
   ============================================================ */

/** Where an added word goes: the collection that means "my own reading". */
export const MY_READING = 1

type State = {
  words: Word[]
  collections: Collection[]
  roots: Root[]
  misses: Miss[]
  /** true once the API has answered, however it answered */
  loaded: boolean
}

const EMPTY: State = { words: [], collections: [], roots: [], misses: [], loaded: false }

let fetched: State = EMPTY
let added: Word[] = []
let snapshot: State = EMPTY

const listeners = new Set<() => void>()

function publish() {
  snapshot = added.length ? { ...fetched, words: [...fetched.words, ...added] } : fetched
  for (const l of listeners) l()
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

const read = () => snapshot

export function useStore() {
  return useSyncExternalStore(subscribe, read, read)
}

/** The full list: whatever the API gave us plus anything added this session. */
export function useWords() {
  return useStore().words
}

export function useCollections() {
  return useStore().collections
}

/** Called once the API answers. Replaces the fetched half, keeps additions. */
export function hydrate(next: Partial<Omit<State, 'loaded'>>) {
  fetched = { ...fetched, ...next, loaded: true }
  publish()
}

/* ---------- adding a word ---------- */

export type Draft = {
  word: string
  gloss?: string
  pos?: string
  ipa?: string
  audio?: string
  example?: string
}

export type AddResult = { ok: true; word: Word } | { ok: false; reason: string }

export function addWord(draft: Draft): AddResult {
  const word = draft.word.trim().toLowerCase()
  if (!word) return { ok: false, reason: 'Type a word first.' }
  if (!/^[a-z][a-z' -]*$/.test(word)) return { ok: false, reason: 'Letters only, please.' }
  if (snapshot.words.some((w) => w.word === word)) {
    return { ok: false, reason: `${word} is already here.` }
  }

  const entry: Word = {
    word,
    collection: MY_READING,
    /* no rank: it came from your reading, not from a ranked list */
    rank: 0,
    tier: 0,
    pos: draft.pos?.trim() ?? '',
    gloss: draft.gloss?.trim() ?? '',
    example: draft.example?.trim() ?? '',
    sources: [],
    mastery: 0,
    ipa: draft.ipa?.trim() ?? '',
    senses: [],
    morphs: [],
    origin: '',
    family: [],
    hasEtymology: false,
    audio: draft.audio?.trim() ?? '',
  }

  added = [...added, entry]
  publish()
  return { ok: true, word: entry }
}

export function removeWord(word: string) {
  added = added.filter((w) => w.word !== word)
  publish()
}

/** Words added this session — the library marks them so they are findable. */
export const isAdded = (word: string) => added.some((w) => w.word === word)

/* ---------- looking a word up ----------
   Best effort. The dictionary fills in what it knows so the learner does
   not have to type a definition; when it is unreachable the add still
   goes through with whatever they typed. */

export async function lookUp(word: string, signal?: AbortSignal): Promise<Draft | null> {
  try {
    const r = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim())}`,
      { signal },
    )
    if (!r.ok) return null
    const json = (await r.json()) as {
      phonetic?: string
      phonetics?: { text?: string; audio?: string }[]
      meanings?: { partOfSpeech?: string; definitions?: { definition?: string; example?: string }[] }[]
    }[]
    const ph = json.flatMap((e) => e.phonetics ?? [])
    const meaning = json.flatMap((e) => e.meanings ?? [])[0]
    const def = meaning?.definitions?.[0]
    const POS_SHORT: Record<string, string> = { adjective: 'adj', verb: 'verb', noun: 'noun' }
    return {
      word,
      ipa:
        ph.find((p) => p.audio && p.text)?.text ??
        ph.find((p) => p.text)?.text ??
        json.find((e) => e.phonetic)?.phonetic ??
        '',
      audio: ph.find((p) => p.audio)?.audio ?? '',
      pos: POS_SHORT[meaning?.partOfSpeech ?? ''] ?? meaning?.partOfSpeech ?? '',
      gloss: def?.definition ?? '',
      example: def?.example ?? '',
    }
  } catch {
    return null
  }
}
