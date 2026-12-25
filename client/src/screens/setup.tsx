import { useState } from 'react'

import { startJourney, updateJourney } from '@/lib/store'
import { type Collection, dayString } from '@/lib/words'

const DAY_MS = 86_400_000

/* The one question worth asking before the first word: when is it? The pace
   follows from that, so there is no rate to choose. */
export function Setup({ collections, onReady }: { collections: Collection[]; onReady: () => void }) {
  const shared = collections.filter((c) => !c.own)
  const [chosen, setChosen] = useState(shared[0]?.id ?? '')
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  /* read once, so the earliest date cannot move under the picker */
  const [tomorrow] = useState(() => dayString(new Date(Date.now() + DAY_MS)))

  async function begin(examOn: string | null) {
    const list = shared.find((c) => c.id === chosen)
    if (!list) return
    setBusy(true)
    setFailed(false)
    const ok = await startJourney(list.id, list.daily)
    if (ok && examOn) await updateJourney({ examOn })
    setBusy(false)
    if (ok) onReady()
    else setFailed(true)
  }

  return (
    <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-end px-6 pt-[34dvh] pb-10 wide:mx-0 wide:ml-[8vw] wide:justify-center wide:pt-10">
      <h1 className="font-word text-3xl font-medium tracking-[-0.015em]">When is your GRE?</h1>
      <p className="text-ink-2 mt-3 text-base">
        The number of new words a day is worked out from this, and stops a week before so they have
        time to settle.
      </p>

      {shared.length > 1 && (
        <div className="mt-6">
          <label htmlFor="list" className="text-ink-2 mb-1.5 block">
            Word list
          </label>
          <select id="list" value={chosen} onChange={(e) => setChosen(e.target.value)} className="field">
            {shared.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <form
        className="mt-6 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void begin(date)
        }}
      >
        <label htmlFor="exam" className="sr-only">
          Exam date
        </label>
        <input
          id="exam"
          type="date"
          min={tomorrow}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="field"
        />
        <button type="submit" disabled={!date || busy || !chosen} className="btn btn-moon min-h-[60px] text-lg">
          Use this date
        </button>
        <button type="button" disabled={busy || !chosen} onClick={() => void begin(null)} className="btn btn-quiet">
          I haven’t booked it yet
        </button>
      </form>
      {failed && (
        <p role="alert" className="text-ember mt-3">
          That was not saved. Check your connection and try again.
        </p>
      )}
      {!chosen && <p className="text-ember mt-3">There are no word lists on the server yet.</p>}
    </main>
  )
}
