import { useState } from 'react'

type SidebarProps = {
  activePage: string
  onNavigate: (page: string) => void
  username: string
  email: string
  avatarUrl: string
}

const links = [
  'Home',
  'Search',
  'Calendar',
  'Watchlist',
  'Movies',
  'TV Shows',
  'Account',
]

export default function Sidebar({
  activePage,
  onNavigate,
  username,
  email,
  avatarUrl,
}: SidebarProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const displayName = username || 'Add a username'
  const initial =
    (username.trim() || email.trim()).charAt(0).toUpperCase() || 'U'

  const isSceneItUpload = avatarUrl.includes(
    '/storage/v1/object/public/avatars/',
  )

  function navigateTo(page: string) {
    onNavigate(page)
    setIsMobileMenuOpen(false)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault()
            navigateTo('Home')
          }}
        >
          <img
            className="brand-mark"
            src="/scene_it_logo.svg"
            alt=""
            aria-hidden="true"
          />
          <span>Scene It</span>
        </a>

        <button
          className={`sidebar-menu-toggle ${
            isMobileMenuOpen ? 'sidebar-menu-toggle-open' : ''
          }`}
          type="button"
          aria-label={
            isMobileMenuOpen
              ? 'Close navigation menu'
              : 'Open navigation menu'
          }
          aria-expanded={isMobileMenuOpen}
          aria-controls="sidebar-navigation"
          onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      <p className="sidebar-label">LIBRARY</p>

      <nav
        className={`sidebar-nav ${
          isMobileMenuOpen ? 'sidebar-nav-open' : ''
        }`}
        id="sidebar-navigation"
        aria-label="Main navigation"
      >
        {links.map((link) => (
          <button
            className={`nav-link ${activePage === link ? 'active' : ''}`}
            key={link}
            onClick={() => navigateTo(link)}
            type="button"
          >
            <span className="nav-dot" />
            {link}
          </button>
        ))}
      </nav>

      <button
        className="sidebar-footer sidebar-account-button"
        type="button"
        onClick={() => navigateTo('Account')}
      >
        <span className="avatar">
          {isSceneItUpload ? (
            <img
              src={avatarUrl}
              alt=""
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          ) : (
            initial
          )}
        </span>

        <span className="sidebar-account-copy">
          <strong>{displayName}</strong>
          <span>My account</span>
        </span>
      </button>
    </aside>
  )
}