import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import type { AuthResult } from '@/lib/store'

const MIN_PASSWORD = 8

/** Email and password, for signing in, signing up and keeping a guest
    account. All three are the same two fields and the same mistakes. */
export function Credentials({
  fresh,
  action,
  busyLabel,
  onSubmit,
}: {
  /** a password being made up now, rather than one already known */
  fresh: boolean
  action: string
  busyLabel: string
  onSubmit: (email: string, password: string) => Promise<AuthResult>
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < MIN_PASSWORD) {
      setError(`Passwords are at least ${MIN_PASSWORD} characters long.`)
      return
    }
    setBusy(true)
    setError(null)
    const res = await onSubmit(email.trim().toLowerCase(), password)
    setBusy(false)
    if (!res.ok) setError(res.reason)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <label htmlFor="email" className="text-ink-2 mb-1.5 block">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          autoCapitalize="off"
          spellCheck={false}
          className="field"
        />
      </div>
      <div>
        <label htmlFor="password" className="text-ink-2 mb-1.5 block">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            type={reveal ? 'text' : 'password'}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={fresh ? 'new-password' : 'current-password'}
            className="field pr-12"
          />
          <button
            type="button"
            onClick={() => setReveal(!reveal)}
            aria-label={reveal ? 'Hide password' : 'Show password'}
            className="btn btn-icon absolute top-0.5 right-1"
          >
            {reveal ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
        {fresh && <p className="text-ink-3 mt-1.5 text-xs">At least {MIN_PASSWORD} characters.</p>}
      </div>
      <button type="submit" disabled={busy} className="btn btn-line mt-1">
        {busy ? (
          <>
            <span className="waiting" /> {busyLabel}
          </>
        ) : (
          action
        )}
      </button>
      {error && (
        <p role="alert" className="text-ember">
          {error}
        </p>
      )}
    </form>
  )
}
