import { useEffect, useState } from 'react'
import './Profile.css'

function Profile({ user, onUpdated, onBack }) {
  const [profile, setProfile] = useState({
    name: user.name || '',
    email: user.email || '',
    phone: '',
    location: '',
    bio: ''
  })

  const [loading, setLoading] = useState(true)
  const [currentPassword, setCurrentPassword] = useState('')
  const [originalProfile, setOriginalProfile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [hasProfilePicture, setHasProfilePicture] = useState(false)
const [pictureVersion, setPictureVersion] = useState(0)
const [uploadingPicture, setUploadingPicture] = useState(false)

  useEffect(() => {
    fetch('/api/auth/profile')
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => {
        const loadedProfile = {
          name: data.name || '',
          email: data.email || '',
          phone: data.phone || '',
          location: data.location || '',
          bio: data.bio || ''
        }

        setProfile(loadedProfile)
        setOriginalProfile(loadedProfile)
        setHasProfilePicture(Boolean(data.has_profile_picture))
      })
      .catch(() => setError('Unable to load profile'))
      .finally(() => setLoading(false))
  }, [])

  const requiresPassword = originalProfile && (
    profile.email.trim().toLowerCase() !== originalProfile.email ||
    profile.phone.trim() !== originalProfile.phone
  )

  function handleChange(event) {
    const { name, value } = event.target

    setProfile(previous => ({
      ...previous,
      [name]: value
    }))

    setSuccess('')
  }

  async function handleSave(event) {
    event.preventDefault()

    if (!originalProfile || saving) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...profile,
          current_password: requiresPassword ? currentPassword : ''
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Unable to update profile')
      }

      const updatedProfile = {
        name: data.user.name || '',
        email: data.user.email || '',
        phone: data.user.phone || '',
        location: data.user.location || '',
        bio: data.user.bio || ''
      }

      setProfile(updatedProfile)
      setOriginalProfile(updatedProfile)
      onUpdated(data.user)
      setSuccess('Profile updated successfully!')
    } catch (error) {
      setError(error.message)
    } finally {
      setCurrentPassword('')
      setSaving(false)
    }
  }
  async function handlePictureUpload(event) {
  const file = event.target.files?.[0]
  event.target.value = ''

  if (!file || uploadingPicture) return

  setError('')
  setSuccess('')

  if (file.size > 2 * 1024 * 1024) {
    setError('Profile picture must be smaller than 2 MB')
    return
  }

  setUploadingPicture(true)

  try {
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch('/api/auth/profile/picture', {
      method: 'POST',
      headers: {
        'X-Profile-Action': 'upload'
      },
      body: formData
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Unable to upload picture')
    }

    setHasProfilePicture(true)
    setPictureVersion(previous => previous + 1)
    setSuccess('Profile picture updated successfully!')
  } catch (error) {
    setError(error.message)
  } finally {
    setUploadingPicture(false)
  }
}
  async function handlePictureRemove() {
    if (uploadingPicture) return

    setUploadingPicture(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/auth/profile/picture', {
        method: 'DELETE',
        headers: {
          'X-Profile-Action': 'remove'
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to remove picture')
      }

      setHasProfilePicture(false)
      setPictureVersion(previous => previous + 1)
      setSuccess('Profile picture removed successfully!')
    } catch (error) {
      setError(error.message)
    } finally {
      setUploadingPicture(false)
    }
  }
  const initials = profile.name
    .trim()
    .split(/\s+/)
    .map(word => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="profile-page">
      <div className="profile-window">

        <div className="profile-title-bar">
          <span>My Profile.exe</span>
          <button
            type="button"
            onClick={onBack}
            aria-label="Close profile"
          >
            ×
          </button>
        </div>

        <div className="profile-content">
          <button
            className="profile-back"
            onClick={onBack}
          >
            ← Back to Dashboard
          </button>

          <div className="profile-heading">
            <div className="profile-avatar">
  {hasProfilePicture ? (
    <img
      src={`/api/auth/profile/picture?v=${pictureVersion}`}
      alt="Profile picture"
      className="profile-avatar-image"
      onError={() => setHasProfilePicture(false)}
    />
  ) : (
    initials
  )}
</div>

<div className="profile-picture-actions">
  <label className="profile-picture-upload">
    {uploadingPicture
      ? 'Processing...'
      : hasProfilePicture
        ? 'Change Picture'
        : 'Upload Picture'}

    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={handlePictureUpload}
      disabled={loading || uploadingPicture || !originalProfile}
      hidden
    />
  </label>

  {hasProfilePicture && (
    <button
      type="button"
      className="profile-picture-remove"
      onClick={handlePictureRemove}
      disabled={uploadingPicture}
    >
      Remove Picture
    </button>
  )}
</div>

            <h1>My Profile</h1>
            <p>Make your workspace a little more you.</p>
          </div>

          {error && (
            <p className="profile-error">{error}</p>
          )}

          {success && (
            <p className="profile-success">{success}</p>
          )}

          <form
            className="profile-form"
            onSubmit={handleSave}
          >
            <label>
              Full Name
              <input
                name="name"
                value={profile.name}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </label>

            <label>
              Email Address
              <input
                type="email"
                name="email"
                value={profile.email}
                onChange={handleChange}
                maxLength={255}
                required
              />
            </label>

            <label>
              Phone Number
              <input
                type="tel"
                name="phone"
                value={profile.phone}
                onChange={handleChange}
                placeholder="Enter your phone number"
                maxLength={20}
              />
            </label>

            <label>
              Location
              <input
                name="location"
                value={profile.location}
                onChange={handleChange}
                placeholder="City, State"
                maxLength={100}
              />
            </label>

            <label>
              About Me
              <textarea
                name="bio"
                value={profile.bio}
                onChange={handleChange}
                placeholder="Tell us a little about yourself..."
                maxLength={2000}
                rows={4}
              />
            </label>

            {requiresPassword && (
              <label>
                Confirm Current Password
                <input
                  type="password"
                  value={currentPassword}
                  onChange={event => setCurrentPassword(event.target.value)}
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                  required
                />
                <small>
                  Your password is required to change your email or phone number.
                </small>
              </label>
            )}

            <div className="profile-actions">
              <button
                type="button"
                className="profile-cancel"
                onClick={onBack}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="profile-save"
                disabled={loading || saving || !originalProfile}
              >
                {loading
                  ? 'Loading...'
                  : saving
                    ? 'Saving...'
                    : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>

        <div className="profile-status-bar">
          Account Settings • Personal Information
        </div>
      </div>
    </div>
  )
}

export default Profile