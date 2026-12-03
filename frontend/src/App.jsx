import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [message, setMessage] = useState('Connecting to backend...')

  useEffect(() => {
    fetch('/api/health')
      .then(response => response.json())
      .then(data => setMessage(data.message))
      .catch(() => setMessage('Backend connection failed'))
  }, [])

  return (
    <main>
      <h1>Project Management Platform</h1>
      <p>{message}</p>
    </main>
  )
}

export default App