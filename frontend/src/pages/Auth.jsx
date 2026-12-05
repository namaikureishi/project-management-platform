
import { useState } from 'react'
import ResetPassword from './ResetPassword'
import './Auth.css'
import Mascot from '../components/Mascot'

export default function Auth({ onLogin }) {
  const [isResetPassword, setIsResetPassword] = useState(false)
  const [login, setLogin] = useState({
    email: '',
    password: ''
  })
  const [register, setRegister] = useState({
    name: '',
    email: '',
    password: ''
  })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [activeForm, setActiveForm] = useState('')

  async function handleSubmit(e, isRegister) {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    setActiveForm(isRegister ? 'register' : 'login')

    const endpoint = isRegister
      ? '/api/auth/register'
      : '/api/auth/login'

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(isRegister ? register : login)
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      if (isRegister) {
        setMessage('Account created! Please log in.')
        setLogin({ email: register.email, password: '' })
        setRegister({ name: '', email: '', password: '' })
      } else {
        onLogin(data.user)
      }
    } catch {
      setError('Unable to connect to the server')
    } finally {
      setLoading(false)
    }
  }

  if (isResetPassword) {
    return (
      <ResetPassword
        onBack={() => setIsResetPassword(false)}
      />
    )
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
        <Mascot className="auth-mascot" />

        <div className="auth-brand-title">
          ✧ Project Management ✧
        </div>

        <p className="auth-tagline">
          Your projects, your pace, your space.
        </p>
      </div>

      <div className="auth-layout">

        {/* Login window */}

        <section className="auth-window">

          <div className="auth-window-bar">
            <span>♡ welcome_back.exe</span>

            <div className="auth-window-controls" aria-hidden="true">
              <span>−</span>
              <span>□</span>
              <span>×</span>
            </div>
          </div>

          <div className="auth-window-body">

            <span className="auth-badge">
              ✦ Welcome back!
            </span>

            <h1>
              Oh hey, you've been here before.
            </h1>

            <p className="auth-description">
              We kept everything just the way you left it.
            </p>

            <form
              className="auth-form"
              onSubmit={e => handleSubmit(e, false)}
            >

              <div className="auth-field">
                <label htmlFor="login-email">
                  Email address
                </label>

                <input
                  id="login-email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={login.email}
                  onChange={e => setLogin({
                    ...login,
                    email: e.target.value
                  })}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="login-password">
                  Password
                </label>

                <input
                  id="login-password"
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={login.password}
                  onChange={e => setLogin({
                    ...login,
                    password: e.target.value
                  })}
                  required
                />
              </div>

              {error && activeForm === 'login' && (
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
                {loading && activeForm === 'login'
                  ? 'Please wait...'
                  : 'Log in'}
              </button>

            </form>

            <button
              className="auth-link"
              type="button"
              onClick={() => setIsResetPassword(true)}
            >
              Forgot your password? No worries, we got you.
            </button>

          </div>

          <div className="auth-status-bar">
            ♡ Ready when you are...
          </div>

        </section>

        <div className="auth-divider">
          <span>or</span>
        </div>

        {/* Registration window */}

        <section className="auth-window">

          <div className="auth-window-bar">
            <span>♡ create_account.exe</span>

            <div className="auth-window-controls" aria-hidden="true">
              <span>−</span>
              <span>□</span>
              <span>×</span>
            </div>
          </div>

          <div className="auth-window-body">

            <span className="auth-badge auth-badge-green">
              ✦ New here? Start fresh
            </span>

            <h2>Create your account</h2>

            <p className="auth-description">
              Discover a motivating way to get meaningful work done.
            </p>

            <form
              className="auth-form"
              onSubmit={e => handleSubmit(e, true)}
            >

              <div className="auth-field">
                <label htmlFor="register-name">
                  Full name
                </label>

                <input
                  id="register-name"
                  type="text"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  value={register.name}
                  onChange={e => setRegister({
                    ...register,
                    name: e.target.value
                  })}
                  required
                />
              </div>

              <div className="auth-field">
                <label htmlFor="register-email">
                  Email address
                </label>

                <input
                  id="register-email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={register.email}
                  onChange={e => setRegister({
                    ...register,
                    email: e.target.value
                  })}
                  required
                />
              </div>

              <div className="auth-field">

                <div className="auth-password-label">
                  <label htmlFor="register-password">
                    Password
                  </label>

                  <span className="auth-password-hint">
                    8+ characters
                  </span>
                </div>

                <input
                  id="register-password"
                  type="password"
                  placeholder="Create a password"
                  autoComplete="new-password"
                  minLength={8}
                  value={register.password}
                  onChange={e => setRegister({
                    ...register,
                    password: e.target.value
                  })}
                  required
                />
              </div>

              {error && activeForm === 'register' && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <button
                className="auth-button"
                type="submit"
                disabled={loading}
              >
                {loading && activeForm === 'register'
                  ? 'Please wait...'
                  : 'Register'}
              </button>

            </form>

          </div>

          <div className="auth-status-bar">
            ✧ A fresh start awaits!
          </div>

        </section>

      </div>

      <footer className="auth-footer">
        ♡ PLAN · CREATE · COLLABORATE ♡
      </footer>

    </main>
  )
}
