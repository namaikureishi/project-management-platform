import { useEffect, useState } from 'react'
import Auth from './pages/Auth'
import NewPassword from './pages/NewPassword'
import './App.css'
import CreateProject from './components/CreateProject'
import ProjectCard from './components/ProjectCard'

function App() {
  const [user, setUser] = useState(null)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const resetToken = new URLSearchParams(window.location.search).get('token')
  

  // Check for an existing login session
  useEffect(() => {
    fetch('/api/auth/me')
      .then(response => {
        if (response.status === 401) return null
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => setUser(data))
      .catch(() => setError('Unable to connect to server'))
      .finally(() => setLoading(false))
  }, [])

  // Retrieve projects after login
  useEffect(() => {
    if (!user) return

    fetch('/api/projects')
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => setProjects(data))
      .catch(() => setError('Unable to retrieve projects'))
  }, [user])

  async function handleLogout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST'
      })

      if (!response.ok) throw new Error()

      setUser(null)
      setProjects([])
      setError('')
    } catch {
      setError('Unable to log out')
    }
  }
  if (resetToken) {
  return (
    <NewPassword
      token={resetToken}
      onBack={() => window.location.replace('/')}
    />
  )
}
  if (loading) {
    return <p>Loading...</p>
  }

  if (!user) {
    return (
      <>
        {error && <p>{error}</p>}
        <Auth onLogin={user => {
          setError('')
          setUser(user)
        }} />
      </>
    )
  }

  return (
    <main>
      <h1>Project Management Platform</h1>
      <h2>Welcome, {user.name}!</h2>

      <button onClick={handleLogout}>Logout</button>

      {error && <p>{error}</p>}

      <CreateProject
        onCreated={project =>
          setProjects(previous => [...previous, project])
        }
      />

      <h2>Projects</h2>

      {projects.length === 0 && <p>No projects to display.</p>}

      {projects.map(project => (
        <ProjectCard
          key={project.project_id}
          project={project}
          onUpdated={updatedProject =>
            setProjects(previous =>
              previous.map(p =>
                p.project_id === updatedProject.project_id
                  ? updatedProject
                  : p
              )
            )
          }
          onDeleted={projectId =>
            setProjects(previous =>
              previous.filter(p => p.project_id !== projectId)
            )
          }
        />
      ))}
    </main>
  )
}

export default App
