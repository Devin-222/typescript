type SidebarProps = {
  activePage: string
  onNavigate: (page: string) => void
  username: string
  avatarUrl: string
}

const links = ['Watchlist', 'Movies', 'TV Shows', 'Search', 'Account']

export default function Sidebar({
  activePage,
  onNavigate,
  username,
  avatarUrl,
}: SidebarProps) {
  const displayName = username || 'Add a username'
  const initial = username.charAt(0).toUpperCase() || 'U'

  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="#"
        onClick={(event) => {
          event.preventDefault()
          onNavigate('Watchlist')
        }}
      >
        <span className="brand-mark">S</span>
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
          {avatarUrl ? (
            <img src={avatarUrl} alt="" />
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