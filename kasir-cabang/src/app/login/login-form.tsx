'use client'

import { useActionState } from 'react'
import { login, type LoginState } from './actions'

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {})
  return (
    <form action={action} className="grid gap-4">
      <label className="label">
        Username
        <input
          className="input" id="username" name="username" autoComplete="username" autoCapitalize="none"
          defaultValue={state.username} required autoFocus
        />
      </label>
      <label className="label">
        Password
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </label>
      {state.error && <p role="alert" className="alert text-sm">{state.error}</p>}
      <button className="btn btn-primary h-12 text-base" disabled={pending}>
        {pending ? 'Masuk…' : 'Masuk'}
      </button>
    </form>
  )
}
