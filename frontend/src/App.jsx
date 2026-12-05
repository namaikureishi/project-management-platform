import { useEffect, useState } from 'react'
import Auth from './pages/Auth'
import NewPassword from './pages/NewPassword'
import Profile from './pages/Profile'
import ProjectDetails from './pages/ProjectDetails'
import CreateProject from './components/CreateProject'
import ProjectCard from './components/ProjectCard'
import './App.css'

function App() {
  const [user, setUser] = useState(null)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState(null)
  const [showProfile, setShowProfile] = useState(false)

  const selectedProject = projects.find(
    project => project.project_id === selectedProjectId
  )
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
      setSelectedProjectId(null)
      setError('')
    } catch {
      setError('Unable to log out')
    }
  }

  function handleProjectCreated(project) {
    setProjects(previous => [...previous, project])
  }

  function handleProjectUpdated(updatedProject) {
    setProjects(previous =>
      previous.map(project =>
        project.project_id === updatedProject.project_id
          ? updatedProject
          : project
      )
    )
  }

  function handleProjectDeleted(projectId) {
    setProjects(previous =>
      previous.filter(project =>
        project.project_id !== projectId
      )
    )

    setSelectedProjectId(previous =>
      previous === projectId ? null : previous
    )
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
    if (showProfile) {
    return (
      <Profile
        user={user}
        onUpdated={setUser}
        onBack={() => setShowProfile(false)}
      />
    )
  }
  return (
    <>
      <header>
        <h1>Project Management Platform</h1>
        <h2>Welcome, {user.name}!</h2>
        <button onClick={() => setShowProfile(true)}>My Profile</button>
        <button onClick={handleLogout}>Logout</button>
      </header>

      {error && <p>{error}</p>}

      {selectedProject ? (
        <ProjectDetails
          key={selectedProject.project_id}
          project={selectedProject}
          onUpdated={handleProjectUpdated}
          onDeleted={handleProjectDeleted}
          onBack={() => setSelectedProjectId(null)}
        />
      ) : (
        <main>
          <CreateProject
            onCreated={handleProjectCreated}
          />

          <h2>Projects</h2>

          {projects.length === 0 && (
            <p>No projects to display.</p>
          )}

          {projects.map(project => (
            <ProjectCard
              key={project.project_id}
              project={project}
              onUpdated={handleProjectUpdated}
              onDeleted={handleProjectDeleted}
              onView={setSelectedProjectId}
            />
          ))}
        </main>
      )}
    </>
  )
}

export default App