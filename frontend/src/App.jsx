import { useEffect, useState, useRef } from 'react'
import Auth from './pages/Auth'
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

  const createDialog = useRef(null)

  const selectedProject = projects.find(
    project => project.project_id === selectedProjectId
  )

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
    createDialog.current?.close()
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

  if (loading) {
    return <p className="loading-screen">Loading...</p>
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

  const initials = user.name
    .trim()
    .split(/\s+/)
    .map(word => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="app-layout">

      <aside className="sidebar">
        <button
          className="brand-logo"
          title="Clearspace"
          aria-label="Clearspace home"
          onClick={() => setSelectedProjectId(null)}
        >
          C
        </button>

        <nav className="sidebar-nav">
          <button
            className="sidebar-button active"
            title="Projects"
            aria-label="Projects"
            onClick={() => setSelectedProjectId(null)}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
            </svg>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button
            className="sidebar-button"
            title="Logout"
            aria-label="Logout"
            onClick={handleLogout}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 17l5-5-5-5" />
              <path d="M15 12H3" />
              <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
            </svg>
          </button>
        </div>
      </aside>

      <div className="app-workspace">

        <header className="topbar">
          <div className="topbar-user">
            <span className="user-name">{user.name}</span>
            <div className="user-avatar">{initials}</div>
          </div>
        </header>

        {error && <p className="app-error">{error}</p>}

        {selectedProject ? (
          <div className="details-content">
            <ProjectDetails
              key={selectedProject.project_id}
              project={selectedProject}
              onUpdated={handleProjectUpdated}
              onDeleted={handleProjectDeleted}
              onBack={() => setSelectedProjectId(null)}
            />
          </div>
        ) : (
          <main className="dashboard-content">

            <div className="dashboard-heading">
              <div>
                <h1>Current Projects</h1>
                <p>
                  Track active projects, team assignments,
                  and delivery timelines.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={() => createDialog.current.showModal()}
              >
                Create New
              </button>
            </div>

            {projects.length === 0 && (
              <div className="empty-state">
                <h3>No projects yet</h3>
                <p>Create a project to get started.</p>
              </div>
            )}

            <div className="projects-grid">
              {projects.map(project => (
                <ProjectCard
                  key={project.project_id}
                  project={project}
                  onUpdated={handleProjectUpdated}
                  onDeleted={handleProjectDeleted}
                  onView={setSelectedProjectId}
                />
              ))}
            </div>

            <dialog
              ref={createDialog}
              className="project-modal"
              aria-labelledby="create-project-title"
            >
              <div className="modal-heading">
                <h2 id="create-project-title">
                  Create a New Project
                </h2>

                <button
                  className="close-button"
                  aria-label="Close dialog"
                  onClick={() => createDialog.current.close()}
                >
                  ×
                </button>
              </div>

              <CreateProject
                onCreated={handleProjectCreated}
              />

              <div className="modal-footer">
                <button
                  className="secondary-button"
                  onClick={() => createDialog.current.close()}
                >
                  Cancel
                </button>
              </div>
            </dialog>

          </main>
        )}

      </div>
    </div>
  )
}

export default App