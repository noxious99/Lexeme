import { useState } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  continueAsGuest,
  forgetGuest,
  resumeGuest,
  signIn,
  signUp,
  useRememberedGuest,
} from '@/lib/store'
import { cn } from '@/lib/utils'

/* ============================================================
   AUTH

   The first screen, and the only one that has to work before anything
   else does. Two ways in, and the quiet one is deliberately not hidden:
   somebody opening a vocabulary app for the first time should be able to
   see a word before they are asked for an email.

   Guest is not a degraded mode here — the server mints a real `guest_xxxxx`
   account and issues the same session cookie a member gets. It is an
   account that simply has not been claimed with an email yet.

   If this browser has been a guest before, the way back in offers that name
   rather than minting a stranger. A guest has no password to sign in with,
   so without that they would lose everything the moment they signed out.
   ============================================================ */

const MIN_PASSWORD = 8

type Mode = 'in' | 'up'

export function Auth() {
  const [mode, setMode] = useState<Mode>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const remembered = useRememberedGuest()
  const [busy, setBusy] = useState(false)
  const [guestBusy, setGuestBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const passwordOk = password.length >= MIN_PASSWORD
  const ready = emailOk && passwordOk && !busy && !guestBusy

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    setError(null)
    const res = await (mode === 'in' ? signIn : signUp)(email.trim().toLowerCase(), password)
    if (!res.ok) setError(res.reason)
    setBusy(false)
  }

  async function guest(fresh = false) {
    setGuestBusy(true)
    setError(null)
    const res = remembered && !fresh ? await resumeGuest() : await continueAsGuest()
    if (!res.ok) setError(res.reason)
    setGuestBusy(false)
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-10">
      <header>
        <h1 className="font-display text-fg lit-woad text-[44px] leading-none font-normal tracking-[-0.02em]">
          lexe<span className="text-woad">.me</span>
        </h1>
        <p className="text-fg-2 mt-3 max-w-[300px] text-[13.5px] leading-relaxed">
          A word is worth knowing when you can use it. Learn where each one comes from, then write
          a sentence and have it checked.
        </p>
      </header>

      <form onSubmit={submit} className="mt-8">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="eyebrow">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError(null)
            }}
            placeholder="you@example.com"
            autoComplete="email"
            autoCapitalize="off"
            spellCheck={false}
            className="bg-raised border-control text-fg placeholder:text-fg-faint h-auto rounded-[14px] px-3.5 py-3 text-[15px]"
          />
        </div>

        <div className="mt-4 flex flex-col gap-1.5">
          <Label htmlFor="password" className="eyebrow">
            Password
          </Label>
          <div className="relative">
            <Input
              id="password"
              type={reveal ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError(null)
              }}
              placeholder={mode === 'up' ? `At least ${MIN_PASSWORD} characters` : '••••••••'}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              className="bg-raised border-control text-fg placeholder:text-fg-faint h-auto rounded-[14px] py-3 pr-11 pl-3.5 text-[15px]"
            />
            <button
              type="button"
              onClick={() => setReveal((r) => !r)}
              aria-label={reveal ? 'Hide password' : 'Show password'}
              className="press tap text-fg-muted hover:text-fg absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer"
            >
              {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {mode === 'up' && password.length > 0 && !passwordOk && (
            <p className="text-fg-muted mt-0.5 text-[11.5px]">
              {MIN_PASSWORD - password.length} more character
              {MIN_PASSWORD - password.length === 1 ? '' : 's'}.
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={!ready}
          className="press bg-accent text-accent-fg glow-accent mt-6 h-auto w-full gap-2 rounded-[18px] py-3.5 text-[15px] font-semibold disabled:opacity-40 disabled:shadow-none"
        >
          {busy ? (
            <>
              <span className="morph bg-accent-fg block size-[15px]" />
              {mode === 'in' ? 'Signing in' : 'Creating your account'}
            </>
          ) : (
            <>
              {mode === 'in' ? 'Sign in' : 'Create account'}
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>

        {error && (
          <p className="fade text-orpiment mt-3 text-center text-[12.5px] leading-relaxed">
            {error}
          </p>
        )}
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'in' ? 'up' : 'in')
          setError(null)
        }}
        className="press tap text-fg-muted mt-4 cursor-pointer text-center text-[12.5px]"
      >
        {mode === 'in' ? (
          <>
            No account yet? <span className="text-woad font-medium">Create one</span>
          </>
        ) : (
          <>
            Already have one? <span className="text-woad font-medium">Sign in</span>
          </>
        )}
      </button>

      <div className="my-7 flex items-center gap-3">
        <span className="bg-hairline h-px flex-1" />
        <span className="font-data text-fg-faint text-[9.5px] tracking-[0.16em] uppercase">or</span>
        <span className="bg-hairline h-px flex-1" />
      </div>

      <Button
        variant="outline"
        onClick={() => void guest()}
        disabled={guestBusy || busy}
        className={cn(
          'press border-control text-fg hover:bg-sunken h-auto w-full gap-2.5 rounded-[18px]',
          'bg-transparent py-3.5 text-[14.5px] font-medium disabled:opacity-40',
        )}
      >
        {guestBusy ? (
          <>
            <span className="morph bg-fg-muted block size-[15px]" />
            {remembered ? 'Bringing you back' : 'Setting you up'}
          </>
        ) : remembered ? (
          <>
            Continue as <span className="text-woad font-data">{remembered.name}</span>
          </>
        ) : (
          'Continue as guest'
        )}
      </Button>

      {remembered ? (
        <p className="text-fg-faint mt-3 text-center text-[11.5px] leading-relaxed">
          Your words are still there.{' '}
          <button
            type="button"
            onClick={() => {
              forgetGuest()
              void guest(true)
            }}
            disabled={guestBusy || busy}
            className="press tap text-fg-muted cursor-pointer underline underline-offset-2"
          >
            Start as someone new
          </button>
        </p>
      ) : (
        <p className="text-fg-faint mt-3 text-center text-[11.5px] leading-relaxed">
          Nothing to fill in. You get an account like guest_k7m2p, and can add an email later to
          keep it.
        </p>
      )}
    </div>
  )
}
