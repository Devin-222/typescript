import { useState, type FormEvent } from 'react'
import { supabase } from './utils/supabase'

export default function Auth() {
  const [isSigningUp, setIsSigningUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)

    try {
      if (isSigningUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) {
          setError(error.message)
        } else if (data.session) {
          setMessage('Account created and signed in.')
        } else {
          setMessage('Check your email for a confirmation link.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (error) {
          setError(error.message)
        }
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function switchMode() {
    setIsSigningUp(!isSigningUp)
    setMessage('')
    setError('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">FAIRWAY SCOREBOOK</p>
        <h1>{isSigningUp ? 'Create your account' : 'Welcome back'}</h1>
        <p>Sign in with the same account on your PC and phone.</p>

        <form onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={isSigningUp ? 'new-password' : 'current-password'}
              minLength={6}
              required
            />
          </label>

          <button type="submit" disabled={loading}>
            {loading
              ? 'Please wait…'
              : isSigningUp
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        {message && <p className="auth-message">{message}</p>}
        {error && <p className="auth-error">{error}</p>}

        <button
          className="auth-switch"
          type="button"
          onClick={switchMode}
        >
          {isSigningUp
            ? 'Already have an account? Sign in'
            : 'New here? Create an account'}
        </button>
      </section>
    </main>
  )
}