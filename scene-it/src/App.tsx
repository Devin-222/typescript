import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import Sidebar from './components/Sidebar'
import AuthForm from './components/AuthForm'
import Home from './pages/Home'
import { supabase } from './lib/supabase'
import './App.css'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [activePage, setActivePage] = useState('Watchlist')

  useEffect(() => {
    let isMounted = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Could not load session:', error.message)
      }

      if (isMounted) {
        setSession(data.session)
        setIsCheckingSession(false)
      }
    }

    void loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return

      setSession(nextSession)
      setIsCheckingSession(false)

      if (!nextSession) {
        setActivePage('Watchlist')
      }
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Could not sign out:', error.message)
      return
    }

    setActivePage('Watchlist')
  }

  function openAccount() {
    setActivePage('Account')
  }

  if (isCheckingSession) {
    return <div className="app-loading">Loading Scene It…</div>
  }

  if (!session) {
    return <AuthForm onSignedIn={() => {}} />
  }

  const email = session.user.email ?? ''

  const username =
    typeof session.user.user_metadata?.username === 'string'
      ? session.user.user_metadata.username
      : ''

  const hasGoogleIdentity =
    session.user.app_metadata?.provider === 'google' ||
    session.user.identities?.some(
      (identity) => identity.provider === 'google',
    ) === true

  const customAvatarUrl =
    typeof session.user.user_metadata?.scene_it_avatar_url === 'string'
      ? session.user.user_metadata.scene_it_avatar_url
      : ''

  const legacyAvatarUrl =
    !hasGoogleIdentity &&
    typeof session.user.user_metadata?.avatar_url === 'string'
      ? session.user.user_metadata.avatar_url
      : ''

  const avatarUrl = customAvatarUrl || legacyAvatarUrl

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        username={username}
        email={email}
        avatarUrl={avatarUrl}
      />

      <Home
        activePage={activePage}
        email={email}
        username={username}
        avatarUrl={avatarUrl}
        onSignOut={handleSignOut}
        onOpenAccount={openAccount}
      />
    </div>
  )
}

export default App