import { useState } from 'react'
import TaskList from './TaskList'
import ProjectMembers from './ProjectMembers'
import ProjectProgress from './ProjectProgress'

export default function ProjectCard({
  project,
  onUpdated,
  onDeleted,
  onView
}) {
  const [editing, setEditing] = useState(false)
  const [showTasks, setShowTasks] = useState(false)
  const [name, setName] = useState(project.project_name)
  const [description, setDescription] = useState(project.description || '')
  const [startDate, setStartDate] = useState(project.start_date || '')
  const [dueDate, setDueDate] = useState(project.due_date || '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleUpdate(e) {
    e.preventDefault()
    setError('')

    if (startDate && dueDate && dueDate < startDate) {
      setError('Due date cannot be earlier than start date')
      return
    }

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
            description,
            start_date: startDate || null,
            due_date: dueDate || null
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

          <div>
            <label>
              Start Date
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
              />
            </label>
          </div>

          <div>
            <label>
              Due Date
              <input
                type="date"
                value={dueDate}
                min={startDate || undefined}
                onChange={e => setDueDate(e.target.value)}
              />
            </label>
          </div>

          <button type="submit" disabled={loading}>
            Save
          </button>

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
<div className="project-card-header">
  <div>
    <h3>{project.project_name}</h3>

    <p className="project-description">
      {project.description || 'No description'}
    </p>
  </div>

  <span className={`role-badge role-${project.role.toLowerCase()}`}>
    {project.role}
  </span>
</div>

<div className="project-dates">
  <div className="date-box">
    <span>Start</span>
    <strong>{project.start_date || 'Not set'}</strong>
  </div>

  <div className="date-box">
    <span>Due</span>
    <strong>{project.due_date || 'Not set'}</strong>
  </div>
</div>
          <ProjectProgress
            projectId={project.project_id}
            showTasks={showTasks}
          />

          {onView ? (
            <button
            className="view-project-button"
            onClick={() => onView(project.project_id)}
          >
            View Project
          </button>
          ) : (
          <button
            className="primary-button"
            onClick={() => setShowTasks(previous => !previous)}
          >
            {showTasks ? 'Hide tasks' : 'Show tasks'}
          </button>
          )}

          {project.role === 'Owner' && (
            <>
              <button onClick={() => {
                setName(project.project_name)
                setDescription(project.description || '')
                setStartDate(project.start_date || '')
                setDueDate(project.due_date || '')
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
        </>
      )}

      {!onView && (
        <ProjectMembers
          projectId={project.project_id}
          role={project.role}
        />
      )}


      {error && <p>{error}</p>}
    </div>
  )
}