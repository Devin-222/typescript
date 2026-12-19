import { useEffect, useRef, useState } from 'react'

type ProfileMenuProps = {
  username: string
  email: string
  avatarUrl: string
  onAccount: () => void
  onSignOut: () => void
}

export default function ProfileMenu({
  username,
  email,
  avatarUrl,
  onAccount,
  onSignOut,
}: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false)

  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const displayName = username || email || 'User'

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener(
      'pointerdown',
      handlePointerDown,
    )

    document.addEventListener(
      'keydown',
      handleKeyDown,
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handlePointerDown,
      )

      document.removeEventListener(
        'keydown',
        handleKeyDown,
      )
    }
  }, [isOpen])

  function goToAccount() {
    setIsOpen(false)
    onAccount()
  }

  function logOut() {
    setIsOpen(false)
    onSignOut()
  }

  return (
    <div
      className="profile-menu"
      ref={menuRef}
    >
      <button
        ref={buttonRef}
        className={`profile-button ${
          isOpen ? 'profile-button-open' : ''
        }`}
        type="button"
        aria-label="Profile options"
        aria-expanded={isOpen}
        aria-controls={
          isOpen ? 'profile-dropdown' : undefined
        }
        onClick={() => setIsOpen((open) => !open)}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
          />
        ) : (
          <span>
            {displayName.charAt(0).toUpperCase()}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id="profile-dropdown"
          className="profile-dropdown"
        >
          <div className="profile-dropdown-header">
            <div className="profile-dropdown-avatar">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>

            <div className="profile-dropdown-user">
              <strong>{displayName}</strong>

              <span>{email}</span>
            </div>
          </div>

          <div className="profile-dropdown-divider" />

          <button
            className="profile-dropdown-item"
            type="button"
            onClick={goToAccount}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle
                cx="12"
                cy="8"
                r="4"
              />

              <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
            </svg>

            <span>Account settings</span>
          </button>

          <button
            className="profile-dropdown-item profile-logout"
            type="button"
            onClick={logOut}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5" />

              <path d="M15 12H3" />

              <path d="M13 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>

            <span>Log out</span>
          </button>
        </div>
      )}
    </div>
  )
}