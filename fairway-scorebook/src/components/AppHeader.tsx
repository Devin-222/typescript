type AppHeaderProps = {
  username: string
  email: string
  avatarUrl: string
  onSignOut: () => void
}

export default function AppHeader({
  username,
  email,
  avatarUrl,
  onSignOut,
}: AppHeaderProps) {
  const initial =
    username.trim().charAt(0).toUpperCase() ||
    email.charAt(0).toUpperCase() ||
    '?'

  return (
    <>
      <div className="account-bar">
        <div className="account-identity">
          {avatarUrl ? (
            <img className="account-avatar" src={avatarUrl} alt="" />
          ) : (
            <span className="account-avatar-placeholder" aria-hidden="true">
              {initial}
            </span>
          )}

          <span>Signed in as {username || email || 'your account'}</span>
        </div>

        <button className="secondary-button" type="button" onClick={onSignOut}>
          Sign out
        </button>
      </div>

      <header>
        <p className="eyebrow">FAIRWAY SCOREBOOK</p>
        <h1>Your golf, in one place.</h1>
        <p>Keep track of every round and watch your game grow.</p>
      </header>
    </>
  )
}