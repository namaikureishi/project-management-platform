import { useEffect, useState, useRef } from 'react'
import Auth from './pages/Auth'
import NewPassword from './pages/NewPassword'
import Profile from './pages/Profile'
import ProjectDetails from './pages/ProjectDetails'
import CreateProject from './components/CreateProject'
import ProjectDashboardCard from './components/ProjectDashboardCard'
import TaskList from './components/TaskList'
import Leaderboard from './components/Leaderboard'
import Mascot from './components/Mascot'
import UserAvatar from './components/UserAvatar.jsx'
import './App.css'
import './theme.css'

function App() {
  const [user, setUser] = useState(null)
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState(null)
  const [showProfile, setShowProfile] = useState(false)
  const [activePage, setActivePage] = useState('projects')
  const [leaderboardProjectId, setLeaderboardProjectId] = useState(null)
  const [projectsLoaded, setProjectsLoaded] = useState(false)

  const createDialog = useRef(null)

  const selectedProject = projects.find(
    project => project.project_id === selectedProjectId
  )
  const leaderboardProject = projects.find(
    project => project.project_id === leaderboardProjectId
  ) ?? projects[0]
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
      .catch(() =>
        setError('Unable to connect to server')
      )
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
      .catch(() =>
        setError('Unable to retrieve projects')
      )
      .finally(() => setProjectsLoaded(true))
  }, [user])

  async function handleLogout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST'
      })

      if (!response.ok) throw new Error()

      setUser(null)
      setProjects([])
      setProjectsLoaded(false)
      setLeaderboardProjectId(null)
      setSelectedProjectId(null)
      setActivePage('projects')
      setShowProfile(false)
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

  function handleViewProject(projectId) {
    setActivePage('projects')
    setSelectedProjectId(projectId)
  }

  function handleShowProjects() {
    setActivePage('projects')
    setSelectedProjectId(null)
  }

  function handleShowTasks() {
    setActivePage('tasks')
    setSelectedProjectId(null)
  }

  function handleShowLeaderboard() {
    setActivePage('leaderboard')
    setSelectedProjectId(null)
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
    return (
      <p className="loading-screen">
        Loading...
      </p>
    )
  }

  if (!user) {
    return (
      <>
        {error && <p>{error}</p>}

        <Auth
          onLogin={user => {
            setError('')
            setActivePage('projects')
            setShowProfile(false)
            setUser(user)
          }}
        />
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
          onClick={handleShowProjects}
        >
          <Mascot className="brand-mascot" />
        </button>

        <nav className="sidebar-nav">

          <button
            className={`sidebar-button ${
              activePage === 'projects' ? 'active' : ''
            }`}
            title="Projects"
            aria-label="Projects"
            onClick={handleShowProjects}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <rect
                x="3"
                y="3"
                width="7"
                height="7"
                rx="1"
              />

              <rect
                x="14"
                y="3"
                width="7"
                height="7"
                rx="1"
              />

              <rect
                x="3"
                y="14"
                width="7"
                height="7"
                rx="1"
              />

              <rect
                x="14"
                y="14"
                width="7"
                height="7"
                rx="1"
              />
            </svg>
          </button>

          <button
            className={`sidebar-button ${
              activePage === 'tasks' ? 'active' : ''
            }`}
            title="Your Tasks"
            aria-label="Your Tasks"
            onClick={handleShowTasks}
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
              <rect
                x="5"
                y="3"
                width="14"
                height="18"
                rx="2"
              />

              <path d="m8 9 2 2 4-4" />
              <path d="M8 15h8" />
              <path d="M8 18h6" />
            </svg>
          </button>

          <button
            type="button"
            className={`sidebar-button ${activePage === 'leaderboard' ? 'active' : ''}`}
            title="Leaderboard"
            aria-label="Leaderboard"
            aria-current={activePage === 'leaderboard' ? 'page' : undefined}
            onClick={handleShowLeaderboard}
          >
            <svg
              aria-hidden="true"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z" />
              <path d="M7 6H4v2a3 3 0 0 0 3 3h.1M17 6h3v2a3 3 0 0 1-3 3h-.1" />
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

            <span className="user-name">
              {user.name}
            </span>

            <div className="user-avatar">
              <UserAvatar key={user.user_id} userId={user.user_id}>
                {initials}
              </UserAvatar>
            </div>

            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowProfile(true)}
            >
              My Profile
            </button>

          </div>
        </header>

        {error && (
          <p className="app-error">
            {error}
          </p>
        )}

        {activePage === 'leaderboard' ? (

          <main className="dashboard-content">
            <div className="dashboard-heading">
              <h1>Task Completion Leaderboard</h1>

              {leaderboardProject && (
                <label>
                  Project{' '}
                  <select
                    className="secondary-button"
                    value={leaderboardProject.project_id}
                    onChange={event => setLeaderboardProjectId(Number(event.target.value))}
                  >
                    {projects.map(project => (
                      <option key={project.project_id} value={project.project_id}>
                        {project.project_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {leaderboardProject ? (
              <Leaderboard
                key={leaderboardProject.project_id}
                projectId={leaderboardProject.project_id}
              />
            ) : !projectsLoaded ? (
              <p role="status">Loading projects…</p>
            ) : !error && (
              <p className="empty-state">No projects to rank yet.</p>
            )}
          </main>

        ) : activePage === 'tasks' ? (

          <main className="your-tasks-page">

            <TaskList
              key="your-tasks"
              projects={projects}
              currentUserId={user.user_id ?? user.id}
            />

          </main>

        ) : selectedProject ? (

          <div className="details-content">

            <ProjectDetails
              key={selectedProject.project_id}
              project={selectedProject}
              onUpdated={handleProjectUpdated}
              onDeleted={handleProjectDeleted}
              onBack={handleShowProjects}
            />

          </div>

        ) : (

          <main className="dashboard-content">

            <div className="project-window dashboard-window">

              <div className="project-window-bar" aria-hidden="true">
                <span>♡ projects.exe</span>

                <span className="project-window-controls">
                  <span>−</span>
                  <span>□</span>
                  <span>×</span>
                </span>
              </div>

              <div className="project-window-body">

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
                    onClick={() =>
                      createDialog.current.showModal()
                    }
                  >
                    Create New
                  </button>

                </div>

                {projects.length === 0 && (
                  <div className="empty-state">
                    <h3>No projects yet</h3>

                    <p>
                      Create a project to get started.
                    </p>
                  </div>
                )}

                <div className="projects-grid">

                  {projects.map(project => (
                    <ProjectDashboardCard
                      key={project.project_id}
                      project={project}
                      onView={handleViewProject}
                    />
                  ))}

                </div>

              </div>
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
                  type="button"
                  onClick={() =>
                    createDialog.current.close()
                  }
                >
                  ×
                </button>

              </div>

              <CreateProject
                onCreated={handleProjectCreated}
                onCancel={() =>
                  createDialog.current.close()
                }
              />

            </dialog>

          </main>

        )}

      </div>
    </div>
  )
}

export default App