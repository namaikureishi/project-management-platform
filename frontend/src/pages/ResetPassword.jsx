
import { useState } from 'react'
import './Auth.css'

export default function ResetPassword({ onBack }) {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify({ email })
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      setMessage(
        'If an account exists with this email, a reset link will be sent.'
      )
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

            <ellipse cx="49" cy="65" rx="7" ry="9"
              fill="#44516d" />
            <ellipse cx="94" cy="65" rx="7" ry="9"
              fill="#44516d" />

            <circle cx="51" cy="62" r="3"
              fill="white" stroke="none" />
            <circle cx="96" cy="62" r="3"
              fill="white" stroke="none" />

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
          <span>♡ reset_password.exe</span>

          <div className="auth-window-controls"
            aria-hidden="true">
            <span>−</span>
            <span>□</span>
            <span>×</span>
          </div>
        </div>

        <div className="auth-window-body">

          <span className="auth-badge">
            ✧ We've got you!
          </span>

          <h1>Forgot your password?</h1>

          <p className="auth-description">
            It happens! Enter your email address to
            receive a password reset link.
          </p>

          <form className="auth-form"
            onSubmit={handleSubmit}>

            <div className="auth-field">

              <label htmlFor="email">
                Email address
              </label>

              <input
                id="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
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
                {message}
              </p>
            )}

            <button
              className="auth-button"
              type="submit"
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : 'Send reset link'}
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
          ♡ One little step and you're back.
        </div>

      </section>

      <footer className="auth-footer">
        ♡ PLAN · CREATE · COLLABORATE ♡
      </footer>

    </main>
  )
}
