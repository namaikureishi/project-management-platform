import { useState } from 'react'
import TaskList from './TaskList'
import ProjectProgress from './ProjectProgress'

export default function ProjectCard({
  project,
  onUpdated,
  onDeleted,
  onView,
  summaryOnly = false
}) {
  const [editing, setEditing] = useState(false)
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

  function handleEdit() {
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
          className="create-project-form project-edit-form"
          onSubmit={handleUpdate}
        >
          <div className="form-field">
            <label htmlFor={`name-${project.project_id}`}>
              Project Name
            </label>

            <input
              id={`name-${project.project_id}`}
              value={name}
              onChange={e => setName(e.target.value)}
              required
              maxLength={200}
            />
          </div>

          <div className="form-field">
            <label htmlFor={`description-${project.project_id}`}>
              Description
            </label>

            <textarea
              id={`description-${project.project_id}`}
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="project-dates">
            <div className="form-field">
              <label htmlFor={`start-${project.project_id}`}>
                Start Date
              </label>

              <input
                id={`start-${project.project_id}`}
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor={`due-${project.project_id}`}>
                Due Date
              </label>

              <input
                id={`due-${project.project_id}`}
                type="date"
                value={dueDate}
                min={startDate || undefined}
                onChange={e => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={loading}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={loading || !name.trim()}
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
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

            <span
              className={`role-badge role-${project.role.toLowerCase()}`}
            >
              {project.role}
            </span>
          </div>

          <div className="project-dates">
            <div className="date-box">
              <span>Start</span>
              <strong>
                {project.start_date || 'Not set'}
              </strong>
            </div>

            <div className="date-box">
              <span>Due</span>
              <strong>
                {project.due_date || 'Not set'}
              </strong>
            </div>
          </div>

          <div className="project-progress-summary">
            <ProjectProgress
              projectId={project.project_id}
              showTasks={showTasks}
            />
          </div>

          <div className="project-card-actions">

            {onView ? (
              <button
                className="view-project-button"
                onClick={() => onView(project.project_id)}
              >
                View Project
              </button>
            ) : !summaryOnly ? (
              <button
                className="primary-button"
                onClick={() =>
                  setShowTasks(previous => !previous)
                }
              >
                {showTasks ? 'Hide tasks' : 'Show tasks'}
              </button>
            ) : null}

            {project.role === 'Owner' && (
              <>
                <button
                  className="edit-project-button"
                  onClick={handleEdit}
                  disabled={loading}
                >
                  Edit Project
                </button>

                <button
                  className="delete-project-button"
                  onClick={handleDelete}
                  disabled={loading}
                >
                  Delete Project
                </button>
              </>
            )}

          </div>

          {showTasks && !summaryOnly && (
            <TaskList projectId={project.project_id} />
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