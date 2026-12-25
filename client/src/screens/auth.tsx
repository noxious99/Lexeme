import { useState } from 'react'

import { Credentials } from '@/components/lexeme/credentials'
import {
  continueAsGuest,
  forgetGuest,
  resumeGuest,
  signIn,
  signUp,
  useStore,
} from '@/lib/store'

/* The way in. Starting takes one tap and no details: the server makes a
   real account that simply has no email on it yet. Somebody opening this
   for the first time should see a word before they are asked for anything.

   A browser that has been a guest before is offered that name back. A guest
   has no password, so without this, signing out would lose everything. */
export function Auth() {
  const { remembered, lapsed } = useStore()
  const [mode, setMode] = useState<'start' | 'in' | 'up'>('start')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guest(fresh: boolean) {
    setBusy(true)
    setError(null)
    if (fresh) forgetGuest()
    const res = await (remembered && !fresh ? resumeGuest() : continueAsGuest())
    if (!res.ok) setError(res.reason)
    setBusy(false)
  }

  return (
    <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-end px-6 pt-[34dvh] short:pt-[24dvh] pb-10 wide:mx-0 wide:ml-[8vw] wide:justify-center wide:pt-10">
      <p className="text-moon text-base font-semibold">lexe.me</p>
      <h1 className="font-word mt-2 text-3xl font-medium tracking-[-0.015em]">
        A word is worth knowing when you can use it.
      </h1>
      {lapsed ? (
        <p role="status" className="text-moon mt-3 text-base">
          You were signed out. Come back in and the cards you just did will be saved.
        </p>
      ) : (
        <p className="text-ink-2 mt-3 text-base">
          Every GRE word is a star. It shines while you remember it and fades as you forget. AI
          checks the sentences you write and answers your questions.
        </p>
      )}

      {mode === 'start' ? (
        <div className="mt-8">
          <button
            type="button"
            onClick={() => void guest(false)}
            disabled={busy}
            className="btn btn-moon min-h-[60px] w-full text-lg"
          >
            {busy ? (
              <>
                <span className="waiting" /> Getting your sky
              </>
            ) : remembered ? (
              `Carry on as ${remembered.name}`
            ) : (
              'Start learning'
            )}
          </button>
          {error && (
            <p role="alert" className="text-ember mt-3">
              {error}
            </p>
          )}
          <p className="text-ink-2 mt-4 text-center">
            {remembered ? (
              <button type="button" disabled={busy} onClick={() => void guest(true)} className="link">
                Start as someone new
              </button>
            ) : (
              'No details needed. You can add an email later.'
            )}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setMode('in')} className="btn btn-line">
              Sign in
            </button>
            <button type="button" onClick={() => setMode('up')} className="btn btn-line">
              Create account
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6">
          <Credentials
            key={mode}
            fresh={mode === 'up'}
            action={mode === 'in' ? 'Sign in' : 'Create account'}
            busyLabel={mode === 'in' ? 'Signing in' : 'Creating it'}
            onSubmit={mode === 'in' ? signIn : signUp}
          />
          <p className="mt-4 flex justify-between">
            <button type="button" onClick={() => setMode('start')} className="link">
              Back
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === 'in' ? 'up' : 'in')}
              className="link"
            >
              {mode === 'in' ? 'I need an account' : 'I have an account'}
            </button>
          </p>
        </div>
      )}
    </main>
  )
}
