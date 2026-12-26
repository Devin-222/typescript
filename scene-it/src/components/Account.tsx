import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { supabase } from '../lib/supabase'

type AccountProps = {
  email: string
  username: string
  onSignOut: () => void
}

const AVATAR_BUCKET = 'avatars'

export default function Account({
  email,
  username,
  onSignOut,
}: AccountProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [newUsername, setNewUsername] = useState(username)
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function loadAvatar() {
      const { data, error: userError } = await supabase.auth.getUser()

      if (userError || !data.user) return

      const user = data.user
      const metadata = user.user_metadata ?? {}
      const hasGoogleIdentity =
        user.app_metadata?.provider === 'google' ||
        user.identities?.some(
          (identity) => identity.provider === 'google',
        ) === true

      const customAvatar =
        typeof metadata.scene_it_avatar_url === 'string'
          ? metadata.scene_it_avatar_url
          : ''

      // Only use the old field for non-Google accounts.
      const legacyAvatar =
        !hasGoogleIdentity && typeof metadata.avatar_url === 'string'
          ? metadata.avatar_url
          : ''

      if (isMounted) {
        setAvatarUrl(customAvatar || legacyAvatar)
      }
    }

    void loadAvatar()

    return () => {
      isMounted = false
    }
  }, [])

  async function handleAvatarChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Choose an image file.')
      setMessage('')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('The image must be 2 MB or smaller.')
      setMessage('')
      return
    }

    setIsUploadingAvatar(true)
    setError('')
    setMessage('')

    const { data: userData, error: userError } =
      await supabase.auth.getUser()
    const user = userData.user

    if (userError || !user) {
      setIsUploadingAvatar(false)
      setError('Please sign in again before changing your profile picture.')
      return
    }

    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const filePath = `${user.id}/profile.${extension}`

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
      })

    if (uploadError) {
      setIsUploadingAvatar(false)
      setError(uploadError.message)
      return
    }

    const { data: publicUrlData } = supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(filePath)

    const updatedAvatarUrl =
      `${publicUrlData.publicUrl}?updated=${Date.now()}`

    const { error: metadataError } = await supabase.auth.updateUser({
      data: { scene_it_avatar_url: updatedAvatarUrl },
    })

    setIsUploadingAvatar(false)

    if (metadataError) {
      setError(metadataError.message)
      return
    }

    setAvatarUrl(updatedAvatarUrl)
    setMessage('Profile picture updated.')
  }

  async function saveUsername() {
    const trimmedUsername = newUsername.trim()

    if (!trimmedUsername) {
      setError('Please enter a username.')
      setMessage('')
      return
    }

    setIsSaving(true)
    setMessage('')
    setError('')

    const { error: updateError } = await supabase.auth.updateUser({
      data: { username: trimmedUsername },
    })

    setIsSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setMessage('Username updated.')
  }

  async function changeEmail() {
    if (!newEmail.trim()) {
      setError('Enter the new email address first.')
      setMessage('')
      return
    }

    setIsSaving(true)
    setMessage('')
    setError('')

    const { error: updateError } = await supabase.auth.updateUser({
      email: newEmail.trim(),
    })

    setIsSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setMessage('Check your email to confirm the address change.')
    setNewEmail('')
  }

  async function changePassword() {
    if (newPassword.length < 6) {
      setError('Your new password must be at least 6 characters.')
      setMessage('')
      return
    }

    setIsSaving(true)
    setMessage('')
    setError('')

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    })

    setIsSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setMessage('Your password has been changed.')
    setNewPassword('')
  }

  const avatarInitial = (username || email).charAt(0).toUpperCase() || 'U'

  return (
    <section className="account-page">
      <header className="account-heading">
        <p className="eyebrow">YOUR PROFILE</p>
        <h2>Account settings</h2>
        <p>Manage your profile and sign-in details for Scene It.</p>
      </header>

      <div className="account-card">
        <div className="account-profile">
          <input
            ref={fileInputRef}
            className="avatar-file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => void handleAvatarChange(event)}
          />

          <button
            className="account-avatar-button"
            type="button"
            aria-label="Change profile picture"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingAvatar}
          >
            {avatarUrl ? (
              <img
                className="account-avatar-image"
                src={avatarUrl}
                alt=""
                onError={() => setAvatarUrl('')}
              />
            ) : (
              <span className="account-avatar" aria-hidden="true">
                {avatarInitial}
              </span>
            )}

            <span className="avatar-change-overlay">
              {isUploadingAvatar ? 'Uploading…' : 'Change'}
            </span>
          </button>

          <div className="account-profile-copy">
            <p className="account-signed-in">Signed in as</p>
            <strong>{email}</strong>
            <p className="avatar-hint">
              PNG, JPG, or WebP. Maximum size: 2 MB.
            </p>
          </div>
        </div>

        <div className="account-row">
          <div className="account-row-copy">
            <h3>Username</h3>
            <p>{username || 'No username set'}</p>
          </div>

          <div className="account-row-action">
            <input
              type="text"
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value)}
              placeholder="Choose a username"
              aria-label="Username"
              maxLength={30}
            />
            <button
              className="account-button"
              type="button"
              disabled={isSaving}
              onClick={() => void saveUsername()}
            >
              Save
            </button>
          </div>
        </div>

        <div className="account-row">
          <div className="account-row-copy">
            <h3>Email</h3>
            <p>{email}</p>
          </div>

          <div className="account-row-action">
            <input
              type="email"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              placeholder="New email address"
              aria-label="New email address"
            />
            <button
              className="account-button"
              type="button"
              disabled={isSaving}
              onClick={() => void changeEmail()}
            >
              Change
            </button>
          </div>
        </div>

        <div className="account-row">
          <div className="account-row-copy">
            <h3>Password</h3>
            <p>Change your sign-in password.</p>
          </div>

          <div className="account-row-action">
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="New password"
              aria-label="New password"
              autoComplete="new-password"
            />
            <button
              className="account-button"
              type="button"
              disabled={isSaving}
              onClick={() => void changePassword()}
            >
              Change
            </button>
          </div>
        </div>

        {error && <p className="account-error">{error}</p>}
        {message && <p className="account-message">{message}</p>}

        <div className="account-signout-row">
          <div>
            <h3>Sign out</h3>
            <p>Sign out of your Scene It account on this device.</p>
          </div>

          <button
            className="account-button account-signout"
            type="button"
            onClick={onSignOut}
          >
            Sign out
          </button>
        </div>
      </div>
    </section>
  )
}