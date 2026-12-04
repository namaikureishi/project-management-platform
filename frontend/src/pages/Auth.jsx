import { useState } from 'react'
import ResetPassword from './ResetPassword'
export default function Auth({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false)
  const [isResetPassword, setIsResetPassword] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    const endpoint = isRegister
      ? '/api/auth/register'
      : '/api/auth/login'

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'same-origin',
        body: JSON.stringify(
          isRegister
            ? { name, email, password }
            : { email, password }
        )
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Something went wrong')
        return
      }

      if (isRegister) {
        setMessage('Account created! Please log in.')
        setIsRegister(false)
        setPassword('')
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
    return <ResetPassword onBack={() => setIsResetPassword(false)} />
  }
  return (
    <main>
      <h1>Project Management Platform</h1>
      <h2>{isRegister ? 'Create Account' : 'Welcome Back'}</h2>

      <form onSubmit={handleSubmit}>
        {isRegister && (
          <div>
            <label htmlFor="name">Name</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>
        )}

        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />
        </div>

        {error && <p>{error}</p>}
        {message && <p>{message}</p>}

        <button type="submit" disabled={loading}>
          {loading
            ? 'Please wait...'
            : isRegister ? 'Register' : 'Login'}
        </button>
      </form>
            {!isRegister && (
        <button onClick={() => setIsResetPassword(true)}>
          Forgot Password?
        </button>
      )}

      <button onClick={() => {
        setIsRegister(!isRegister)
        setError('')
        setMessage('')
        setPassword('')
      }}>
        {isRegister
          ? 'Already have an account? Login'
          : "Don't have an account? Register"}
      </button>
    </main>
  )
}