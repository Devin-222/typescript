import { useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import Sidebar from './components/Sidebar'
import AuthForm from './components/AuthForm'
import Home from './pages/Home'
import { supabase } from './lib/supabase'
import './App.css'

const tabOrder = [
  'Home',
  'Search',
  'Calendar',
  'Watchlist',
  'Movies',
  'TV Shows',
  'Account',
]

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)

  const [activePage, setActivePage] = useState(() => {
    const savedPage = localStorage.getItem('scene-it-active-page')

    return savedPage && tabOrder.includes(savedPage)
      ? savedPage
      : 'Home'
  })

  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    localStorage.setItem('scene-it-active-page', activePage)
  }, [activePage])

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
        setActivePage('Home')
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

    setActivePage('Home')
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const target = event.target

    if (!(target instanceof Element)) {
      touchStart.current = null
      return
    }

    if (!target.closest('.main-content')) {
      touchStart.current = null
      return
    }

    if (
      target.closest(
        'input, textarea, select, [contenteditable="true"], [role="dialog"], .dialog-backdrop, .notifications-panel, .profile-dropdown',
      )
    ) {
      touchStart.current = null
      return
    }

    const touch = event.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current
    touchStart.current = null

    if (!start || !window.matchMedia('(max-width: 800px)').matches) {
      return
    }

    const touch = event.changedTouches[0]
    const distanceX = touch.clientX - start.x
    const distanceY = touch.clientY - start.y

    if (
      Math.abs(distanceX) < 70 ||
      Math.abs(distanceX) < Math.abs(distanceY) * 1.25
    ) {
      return
    }

    const currentIndex = tabOrder.indexOf(activePage)
    if (currentIndex === -1) return

    const nextIndex = currentIndex + (distanceX < 0 ? 1 : -1)

    if (nextIndex >= 0 && nextIndex < tabOrder.length) {
      setActivePage(tabOrder[nextIndex])
    }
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
    <div
      className="app-shell"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStart.current = null
      }}
    >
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
        onOpenAccount={() => setActivePage('Account')}
      />
    </div>
  )
}

export default App