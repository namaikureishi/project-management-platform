import { useState } from 'react'
import TaskList from './TaskList'
import ProjectProgress from './ProjectProgress'
import Leaderboard from './Leaderboard'

function formatDate(value) {
  if (!value) return 'Not set'

  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

// "23 days left", "Due today", "Overdue by 2 days"
function getDueNote(value) {
  if (!value) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const days = Math.round(
    (new Date(`${value}T00:00:00`) - today) / 86400000
  )
  const plural = count => `${count} day${count === 1 ? '' : 's'}`

  if (days < 0) return { text: `Overdue by ${plural(-days)}`, tone: 'overdue' }
  if (days === 0) return { text: 'Due today', tone: 'soon' }
  if (days <= 7) return { text: `${plural(days)} left`, tone: 'soon' }
  return { text: `${plural(days)} left`, tone: 'normal' }
}

export default function ProjectCard({
  project,
  onUpdated,
  onDeleted,
  onView,
  summaryOnly = false,
  progressVersion = 0
}) {
  const [editing, setEditing] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)

  const [showTasks, setShowTasks] = useState(
    !onView && !summaryOnly
  )

  const [name, setName] = useState(project.project_name)

  const [description, setDescription] = useState(
    project.description || ''
  )

  const [startDate, setStartDate] = useState(
    project.start_date || ''
  )

  const [dueDate, setDueDate] = useState(
    project.due_date || ''
  )

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [localProgressVersion, setLocalProgressVersion] = useState(0)

  async function handleUpdate(event) {
    event.preventDefault()
    setError('')

    if (startDate && dueDate && dueDate < startDate) {
      setError(
        'Due date cannot be earlier than start date'
      )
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
        throw new Error(
          data.error || 'Unable to update project'
        )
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
        {
          method: 'DELETE'
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to delete project'
        )
      }

      onDeleted(project.project_id)

    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  function handleOpenEdit() {
    setName(project.project_name)
    setDescription(project.description || '')
    setStartDate(project.start_date || '')
    setDueDate(project.due_date || '')
    setError('')
    setEditing(true)
  }

  return (
    <div className="project-card">

      {editing ? (

        <form
          className="create-project-form"
          onSubmit={handleUpdate}
        >

          <label className="form-field">
            Project Name

            <input
              value={name}
              onChange={event =>
                setName(event.target.value)
              }
              required
              maxLength={200}
            />
          </label>

          <label className="form-field">
            Description

            <textarea
              value={description}
              onChange={event =>
                setDescription(event.target.value)
              }
            />
          </label>

          <label className="form-field">
            Start Date

            <input
              type="date"
              value={startDate}
              onChange={event =>
                setStartDate(event.target.value)
              }
            />
          </label>

          <label className="form-field">
            Due Date

            <input
              type="date"
              value={dueDate}
              min={startDate || undefined}
              onChange={event =>
                setDueDate(event.target.value)
              }
            />
          </label>

          <div className="form-actions">

            <button
              type="button"
              className="secondary-button"
              disabled={loading}
              onClick={() => {
                setEditing(false)
                setError('')
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save'}
            </button>

          </div>
        </form>

      ) : (

        <>
          <div className="overview-header">

            <div className="overview-title">

              {!summaryOnly && (
                <div className="overview-title-row">
                  <h3>{project.project_name}</h3>

                  <span
                    className={`role-badge role-${project.role.toLowerCase()}`}
                  >
                    {project.role}
                  </span>
                </div>
              )}

              <p className="project-description">
                {project.description || 'No description'}
              </p>

            </div>

            <div className="overview-actions">

              {!summaryOnly && (
                onView ? (
                  <button
                    type="button"
                    className="overview-action is-primary"
                    onClick={() =>
                      onView(project.project_id)
                    }
                  >
                    View Project
                  </button>
                ) : (
                  <button
                    type="button"
                    className="overview-action is-primary"
                    onClick={() =>
                      setShowTasks(previous => !previous)
                    }
                  >
                    {showTasks ? 'Hide tasks' : 'Show tasks'}
                  </button>
                )
              )}

              <button
                type="button"
                className={`overview-action is-leaderboard ${
                  showLeaderboard ? 'is-active' : ''
                }`}
                aria-expanded={showLeaderboard}
                onClick={() =>
                  setShowLeaderboard(previous => !previous)
                }
              >
                Leaderboard
              </button>

              {project.role === 'Owner' && (
                <>
                  <button
                    type="button"
                    className="overview-action is-edit"
                    onClick={handleOpenEdit}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="overview-action is-danger"
                    onClick={handleDelete}
                    disabled={loading}
                  >
                    Delete
                  </button>
                </>
              )}

            </div>

          </div>

          <div className="overview-stats">

            <div className="stat-tile">
              <span className="stat-label">Start</span>
              <strong className="stat-value">
                {formatDate(project.start_date)}
              </strong>
            </div>

            <div className="stat-tile">
              <span className="stat-label">Due</span>

              <strong className="stat-value">
                {formatDate(project.due_date)}
              </strong>

              {getDueNote(project.due_date) && (
                <span
                  className={`stat-note is-${
                    getDueNote(project.due_date).tone
                  }`}
                >
                  {getDueNote(project.due_date).text}
                </span>
              )}
            </div>

            <ProjectProgress
              variant="tile"
              projectId={project.project_id}
              showTasks={showTasks}
              progressVersion={
                progressVersion + localProgressVersion
              }
            />

          </div>

          {showLeaderboard && (
            <Leaderboard projectId={project.project_id} />
          )}

          {showTasks && !summaryOnly && (
            <TaskList
              projectId={project.project_id}
              role={project.role}
              onTasksChanged={() =>
                setLocalProgressVersion(previous => previous + 1)
              }
            />
          )}
        </>

      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

    </div>
  )
}