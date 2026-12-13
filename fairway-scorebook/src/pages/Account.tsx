import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { supabase } from '../utils/supabase'

type AccountProps = {
  onUsernameChanged: (username: string) => void
  onAvatarChanged: (avatarUrl: string) => void
}

type EditingSetting = 'username' | 'password' | 'email' | null

export default function Account({
  onUsernameChanged,
  onAvatarChanged,
}: AccountProps) {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [editing, setEditing] = useState<EditingSetting>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function loadAccount() {
      const { data, error } = await supabase.auth.getUser()

      if (error) {
        setError(error.message)
        return
      }

      const user = data.user
      const savedUsername = user.user_metadata?.username
      const savedAvatarUrl = user.user_metadata?.avatar_url
      const loadedUsername =
        typeof savedUsername === 'string' ? savedUsername : ''
      const loadedAvatarUrl =
        typeof savedAvatarUrl === 'string' ? savedAvatarUrl : ''

      setUsername(loadedUsername)
      setEmail(user.email ?? '')
      setAvatarUrl(loadedAvatarUrl)
      onUsernameChanged(loadedUsername)
      onAvatarChanged(loadedAvatarUrl)
    }

    void loadAccount()
  }, [onAvatarChanged, onUsernameChanged])

  function openEditor(setting: Exclude<EditingSetting, null>) {
    setMessage('')
    setError('')
    setEditing((current) => (current === setting ? null : setting))
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP image.')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('The picture must be smaller than 2 MB.')
      return
    }

    setMessage('')
    setError('')
    setUploadingAvatar(true)

    const { data: userData, error: userError } = await supabase.auth.getUser()

    if (userError || !userData.user) {
      setError(userError?.message ?? 'Could not find your account.')
      setUploadingAvatar(false)
      return
    }

    const path = `${userData.user.id}/avatar`
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: '3600',
      })

    if (uploadError) {
      setError(uploadError.message)
      setUploadingAvatar(false)
      return
    }

    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    const newAvatarUrl = `${data.publicUrl}?v=${Date.now()}`
    const { error: updateError } = await supabase.auth.updateUser({
      data: { avatar_url: newAvatarUrl },
    })

    if (updateError) {
      setError(updateError.message)
    } else {
      setAvatarUrl(newAvatarUrl)
      onAvatarChanged(newAvatarUrl)
      setMessage('Profile picture updated.')
    }

    setUploadingAvatar(false)
  }

  async function saveUsername(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    setSaving(true)

    const cleanedUsername = username.trim()
    const { error } = await supabase.auth.updateUser({
      data: { username: cleanedUsername },
    })

    if (error) {
      setError(error.message)
    } else {
      setUsername(cleanedUsername)
      onUsernameChanged(cleanedUsername)
      setMessage('Username saved.')
      setEditing(null)
    }

    setSaving(false)
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')

    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setSaving(true)

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (error) {
      setError(error.message)
    } else {
      setNewPassword('')
      setConfirmPassword('')
      setMessage('Password changed.')
      setEditing(null)
    }

    setSaving(false)
  }

  async function saveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')

    const cleanedEmail = newEmail.trim()

    if (!cleanedEmail || cleanedEmail === email) {
      setError('Enter a different email address.')
      return
    }

    setSaving(true)

    const { error } = await supabase.auth.updateUser(
      { email: cleanedEmail },
      { emailRedirectTo: window.location.origin },
    )

    if (error) {
      setError(error.message)
    } else {
      setNewEmail('')
      setMessage(
        'Check your email for a confirmation link to complete the change.',
      )
      setEditing(null)
    }

    setSaving(false)
  }

  const initial = username.trim().charAt(0).toUpperCase() || '?'

  return (
    <section className="account-page">
      <div className="account-page-heading">
        <p className="eyebrow">YOUR PROFILE</p>
        <h2>Account settings</h2>
        <p>Manage the details and sign-in information for your account.</p>
      </div>

      {message && (
        <p className="account-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}

      <section className="panel account-settings-panel">
        <div className="account-setting profile-picture-setting">
          <h3>Profile picture</h3>
          <button
            className="profile-picture-button"
            type="button"
            aria-label="Change profile picture"
            disabled={uploadingAvatar}
            onClick={() => fileInputRef.current?.click()}
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" />
            ) : (
              <span className="profile-picture-placeholder" aria-hidden="true">
                {initial}
              </span>
            )}
            <span className="profile-picture-hover">
              {uploadingAvatar ? 'Uploading…' : 'Change'}
            </span>
          </button>
          <p className="profile-picture-help">
            JPG, PNG, or WebP. Maximum size: 2 MB.
          </p>
          <input
            ref={fileInputRef}
            className="avatar-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={uploadAvatar}
            aria-label="Choose a profile picture"
          />
        </div>

        <div className="account-setting">
          <div className="account-setting-row">
            <div>
              <h3>Username</h3>
              <p>{username || 'Not set'}</p>
            </div>
            <button
              className="secondary-button"
              type="button"
              aria-expanded={editing === 'username'}
              onClick={() => openEditor('username')}
            >
              {editing === 'username' ? 'Cancel' : 'Change'}
            </button>
          </div>

          {editing === 'username' && (
            <form className="account-editor" onSubmit={saveUsername}>
              <label>
                Username
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  maxLength={30}
                  placeholder="e.g. FairwayFan"
                  required
                />
              </label>
              <button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save username'}
              </button>
            </form>
          )}
        </div>

        <div className="account-setting">
          <div className="account-setting-row">
            <div>
              <h3>Password</h3>
              <p>Change your sign-in password</p>
            </div>
            <button
              className="secondary-button"
              type="button"
              aria-expanded={editing === 'password'}
              onClick={() => openEditor('password')}
            >
              {editing === 'password' ? 'Cancel' : 'Change'}
            </button>
          </div>

          {editing === 'password' && (
            <form className="account-editor" onSubmit={savePassword}>
              <label>
                New password
                <input
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              <label>
                Type new password again
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
              <button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Change password'}
              </button>
            </form>
          )}
        </div>

        <div className="account-setting">
          <div className="account-setting-row">
            <div>
              <h3>Email</h3>
              <p>{email || 'Not available'}</p>
            </div>
            <button
              className="secondary-button"
              type="button"
              aria-expanded={editing === 'email'}
              onClick={() => openEditor('email')}
            >
              {editing === 'email' ? 'Cancel' : 'Change'}
            </button>
          </div>

          {editing === 'email' && (
            <form className="account-editor" onSubmit={saveEmail}>
              <label>
                New email address
                <input
                  type="email"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  autoComplete="email"
                  required
                />
              </label>
              <button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Update email'}
              </button>
            </form>
          )}
        </div>
      </section>
    </section>
  )
}