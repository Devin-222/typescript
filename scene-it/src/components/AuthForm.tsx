import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type AuthFormProps = {
  onSignedIn: () => void
}

export default function AuthForm({ onSignedIn }: AuthFormProps) {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  async function handleGoogleSignIn() {
    setMessage('')
    setError('')
    setIsLoading(true)

    try {
      const { error: googleError } =
        await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
          },
        })

      if (googleError) throw googleError
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : 'Could not sign in with Google.',
      )
      setIsLoading(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')

    if (mode === 'sign-up') {
      if (!username.trim()) {
        setError('Please choose a username.')
        return
      }

      if (password !== confirmPassword) {
        setError('Your passwords do not match.')
        return
      }
    }

    setIsLoading(true)

    try {
      if (mode === 'sign-up') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { username: username.trim() },
            emailRedirectTo: window.location.origin,
          },
        })

        if (signUpError) throw signUpError

        if (data.session) {
          onSignedIn()
        } else {
          setMessage(
            'Check your email for a confirmation link, then sign in.',
          )
        }
      } else {
        const { error: signInError } =
          await supabase.auth.signInWithPassword({ email, password })

        if (signInError) throw signInError
        onSignedIn()
      }
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : 'Could not complete sign-in.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  function changeMode() {
    setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
    setError('')
    setMessage('')
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="brand auth-brand" href="/">
          <span className="brand-mark">S</span>
          <span>Scene It</span>
        </a>

        <p className="eyebrow">YOUR PERSONAL SCREEN LIBRARY</p>
        <h1>
          {mode === 'sign-in' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="auth-copy">
          {mode === 'sign-in'
            ? 'Sign in to pick up where you left off.'
            : 'Create an account to start your own watchlist.'}
        </p>

        <button
          className="auth-google"
          disabled={isLoading}
          type="button"
          onClick={() => void handleGoogleSignIn()}
        >
          <span className="auth-google-mark" aria-hidden="true">G</span>
          {isLoading ? 'Please wait…' : 'Continue with Google'}
        </button>

        <div className="auth-divider" aria-hidden="true">
          <span>or</span>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'sign-up' && (
            <label>
              Username
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Choose a username"
                maxLength={30}
                required
              />
            </label>
          )}

          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label>
            Password
            <span className="auth-password-field">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  mode === 'sign-in' ? 'current-password' : 'new-password'
                }
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                className="auth-password-toggle"
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>

          {mode === 'sign-up' && (
            <label>
              Confirm password
              <span className="auth-password-field">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={6}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
                <button
                  className="auth-password-toggle"
                  type="button"
                  aria-pressed={showConfirmPassword}
                  onClick={() =>
                    setShowConfirmPassword((visible) => !visible)
                  }
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message">{message}</p>}

          <button className="auth-submit" disabled={isLoading} type="submit">
            {isLoading
              ? 'Please wait…'
              : mode === 'sign-in'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'sign-in' ? 'New to Scene It?' : 'Already have an account?'}{' '}
          <button type="button" onClick={changeMode}>
            {mode === 'sign-in' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </section>
    </main>
  )
}