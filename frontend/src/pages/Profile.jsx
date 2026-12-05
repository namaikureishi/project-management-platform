import { useEffect, useState } from 'react'
import './Profile.css'

function Profile({ user, onUpdated, onBack }) {
  const [profile, setProfile] = useState({
    name: user.name || '',
    email: user.email || '',
    phone: '',
    location: '',
    linkedin_url: '',
    bio: ''
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    fetch('/api/auth/profile')
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => setProfile({
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '',
        location: data.location || '',
        linkedin_url: data.linkedin_url || '',
        bio: data.bio || ''
      }))
      .catch(() => setError('Unable to load profile'))
      .finally(() => setLoading(false))
  }, [])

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
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(profile)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update profile')
      }

      onUpdated(data.user)
      setSuccess('Profile updated successfully!')
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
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
              {initials}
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
              LinkedIn
              <input
                type="url"
                name="linkedin_url"
                value={profile.linkedin_url}
                onChange={handleChange}
                placeholder="https://linkedin.com/in/..."
                maxLength={255}
              />
            </label>

            <label>
              About Me
              <textarea
                name="bio"
                value={profile.bio}
                onChange={handleChange}
                placeholder="Tell us a little about yourself..."
                rows={4}
              />
            </label>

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
                disabled={loading || saving}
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