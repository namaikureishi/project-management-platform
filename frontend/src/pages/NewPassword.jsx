
import { useState } from 'react'
import './Auth.css'

export default function NewPassword({ token, onBack }) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ token, password })
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      setMessage(data.message || 'Password reset successfully!')
      setPassword('')
      setConfirmPassword('')
    } catch {
      setError('Unable to connect to the server')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">

      <div className="auth-sparkles" aria-hidden="true">
        <span>✧</span>
        <span>✦</span>
        <span>♡</span>
        <span>✧</span>
        <span>✦</span>
        <span>♡</span>
      </div>

      <div className="auth-brand">

        <svg
          className="auth-mascot"
          viewBox="0 0 140 140"
          aria-hidden="true"
        >
          <g stroke="#65769d" strokeWidth="2.5"
            strokeLinejoin="round">

            <ellipse cx="49" cy="33" rx="15" ry="29"
              fill="white" transform="rotate(-12 49 33)" />

            <ellipse cx="94" cy="33" rx="15" ry="29"
              fill="white" transform="rotate(12 94 33)" />

            <ellipse cx="49" cy="30" rx="7" ry="19"
              fill="#b8c9fa" stroke="none" />

            <ellipse cx="94" cy="30" rx="7" ry="19"
              fill="#b8c9fa" stroke="none" />

            <ellipse cx="57" cy="119" rx="13" ry="15"
              fill="white" />

            <ellipse cx="87" cy="119" rx="13" ry="15"
              fill="white" />

            <ellipse cx="72" cy="104" rx="28" ry="25"
              fill="white" />

            <ellipse cx="72" cy="69" rx="44" ry="37"
              fill="white" />

            <path d="M42 69 Q49 60 56 69"
              fill="none" strokeLinecap="round" />

            <path d="M87 69 Q94 60 101 69"
              fill="none" strokeLinecap="round" />

            <ellipse cx="43" cy="80" rx="9" ry="5"
              fill="#f3b8d0" stroke="none" />

            <ellipse cx="101" cy="80" rx="9" ry="5"
              fill="#f3b8d0" stroke="none" />

            <path
              d="M67 73 Q72 80 77 73 M72 77 Q66 85 63 80 M72 77 Q78 85 81 80"
              fill="none" strokeLinecap="round"
            />

            <path
              d="M72 128 C30 102 55 89 72 104 C89 89 114 102 72 128Z"
              fill="#829df1"
            />

            <ellipse cx="49" cy="106" rx="10" ry="8"
              fill="white" />

            <ellipse cx="95" cy="106" rx="10" ry="8"
              fill="white" />

            <path
              d="M94 40 Q70 17 73 40 Q75 56 94 40 Q117 57 117 35 Q111 20 94 40Z"
              fill="#a7baf4"
            />

            <circle cx="94" cy="40" r="6"
              fill="#d5dfff" />

          </g>
        </svg>

        <div className="auth-brand-title">
          ✧ Project Management ✧
        </div>

        <p className="auth-tagline">
          Your projects, your pace, your space.
        </p>

      </div>

      <section className="auth-window auth-reset-card">

        <div className="auth-window-bar">

          <span>♡ new_password.exe</span>

          <div className="auth-window-controls"
            aria-hidden="true">
            <span>−</span>
            <span>□</span>
            <span>×</span>
          </div>

        </div>

        <div className="auth-window-body">

          <span className="auth-badge auth-badge-green">
            ✦ A fresh start!
          </span>

          <h1>Create a new password</h1>

          <p className="auth-description">
            Let's get you back on track.
            Choose a new password for your account.
          </p>

          <form className="auth-form"
            onSubmit={handleSubmit}>

            <div className="auth-field">

              <div className="auth-password-label">

                <label htmlFor="password">
                  New password
                </label>

                <span className="auth-password-hint">
                  8+ characters
                </span>

              </div>

              <input
                id="password"
                type="password"
                placeholder="Enter your new password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={8}
                autoComplete="new-password"
                disabled={!!message}
                required
              />

            </div>

            <div className="auth-field">

              <label htmlFor="confirmPassword">
                Confirm password
              </label>

              <input
                id="confirmPassword"
                type="password"
                placeholder="Enter your password again"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                minLength={8}
                autoComplete="new-password"
                disabled={!!message}
                required
              />

            </div>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            {message && (
              <p className="auth-success" role="status">
                ♡ {message}
              </p>
            )}

            <button
              className="auth-button"
              type="submit"
              disabled={loading || !!message}
            >
              {loading
                ? 'Please wait...'
                : message
                  ? 'Password updated ♡'
                  : 'Reset'}
            </button>

          </form>

          <button
            className="auth-link"
            type="button"
            onClick={onBack}
          >
            ← Back to login
          </button>

        </div>

        <div className="auth-status-bar">
          ♡ A new password, a fresh beginning.
        </div>

      </section>

      <footer className="auth-footer">
        ♡ PLAN · CREATE · COLLABORATE ♡
      </footer>

    </main>
  )
}
