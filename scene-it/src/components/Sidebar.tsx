type SidebarProps = {
  activePage: string
  onNavigate: (page: string) => void
  username: string
  email: string
  avatarUrl: string
}

const links = ['Home', 'Watchlist', 'Movies', 'TV Shows', 'Search', 'Account']

export default function Sidebar({
  activePage,
  onNavigate,
  username,
  email,
  avatarUrl,
}: SidebarProps) {
  const displayName = username || 'Add a username'
  const initial =
    (username.trim() || email.trim()).charAt(0).toUpperCase() || 'U'

  const isSceneItUpload = avatarUrl.includes(
    '/storage/v1/object/public/avatars/',
  )

  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="#"
        onClick={(event) => {
          event.preventDefault()
          onNavigate('Home')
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

      <p className="sidebar-label">LIBRARY</p>

      <nav className="sidebar-nav" aria-label="Main navigation">
        {links.map((link) => (
          <button
            className={`nav-link ${activePage === link ? 'active' : ''}`}
            key={link}
            onClick={() => onNavigate(link)}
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
        onClick={() => onNavigate('Account')}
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