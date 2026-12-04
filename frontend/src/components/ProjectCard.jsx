import { useState } from 'react'
import TaskList from './TaskList'
import Leaderboard from './Leaderboard'
import ProjectMembers from './ProjectMembers'
export default function ProjectCard({
  project,
  onUpdated,
  onDeleted
}) {
  const [editing, setEditing] = useState(false)
  const [showTasks, setShowTasks] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [name, setName] = useState(project.project_name)
  const [description, setDescription] = useState(project.description || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleUpdate(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        `/api/projects/${project.project_id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            project_name: name,
            description
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to update project')
      }

      onUpdated(data)
      setEditing(false)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(
      'Delete this project and its associated tasks?'
    )) return

    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        `/api/projects/${project.project_id}`,
        { method: 'DELETE' }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to delete project')
      }

      onDeleted(project.project_id)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="project-card">
      {editing ? (
        <form onSubmit={handleUpdate}>
          <input
            aria-label="Project name"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            maxLength={200}
          />

          <textarea
            aria-label="Project description"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />

          <button type="submit" disabled={loading}>Save</button>

          <button
            type="button"
            disabled={loading}
            onClick={() => setEditing(false)}
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <h3>{project.project_name}</h3>
          <p>{project.description}</p>
          <p>Role: {project.role}</p>

          <button onClick={() => setShowTasks(previous => !previous)}>
            {showTasks ? 'Hide tasks' : 'Show tasks'}
          </button>

          <button
            type="button"
            aria-expanded={showLeaderboard}
            onClick={() => setShowLeaderboard(previous => !previous)}
          >
            {showLeaderboard ? 'Hide leaderboard' : 'Show leaderboard'}
          </button>

          {project.role === 'Owner' && (
            <>
              <button onClick={() => {
                setName(project.project_name)
                setDescription(project.description || '')
                setEditing(true)
              }}>
                Edit
              </button>

              <button onClick={handleDelete} disabled={loading}>
                Delete
              </button>
            </>
          )}

          {showTasks && <TaskList projectId={project.project_id} />}
          {showLeaderboard && <Leaderboard projectId={project.project_id} />}
        </>
      )}
      <ProjectMembers
        projectId={project.project_id}
        role={project.role}
      />
      {error && <p>{error}</p>}
    </div>
  )
}