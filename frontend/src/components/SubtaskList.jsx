import { useEffect, useState } from 'react'
import './SubtaskList.css'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      data?.error || `Request failed (${response.status})`
    )
  }

  return data
}

const JSON_HEADERS = {
  'Content-Type': 'application/json'
}

export default function SubtaskList({ taskId, onChange }) {
  const [subtasks, setSubtasks] = useState([])
  const [canEdit, setCanEdit] = useState(false)
  const [title, setTitle] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const taskUrl = `/api/tasks/${taskId}`
  const subtaskUrl = `${taskUrl}/subtasks`

  useEffect(() => {
    const controller = new AbortController()

    request(taskUrl, {
      signal: controller.signal
    })
      .then(task => {
        setSubtasks(task.subtasks)
        setCanEdit(task.permissions.can_edit)
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(error.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [taskUrl])

  function update(nextSubtasks) {
    setSubtasks(nextSubtasks)
    onChange?.(nextSubtasks)
  }

  async function handleAdd(event) {
    event.preventDefault()

    const newTitle = title.trim()

    if (!newTitle) return

    setSaving(true)
    setError('')

    try {
      const created = await request(subtaskUrl, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({
          title: newTitle
        })
      })

      update([...subtasks, created])
      setTitle('')
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdate(subtaskId, changes) {
    setSaving(true)
    setError('')

    try {
      const updated = await request(
        `${subtaskUrl}/${subtaskId}`,
        {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify(changes)
        }
      )

      update(
        subtasks.map(subtask =>
          subtask.subtask_id === subtaskId
            ? updated
            : subtask
        )
      )

      return true
    } catch (error) {
      setError(error.message)
      return false
    } finally {
      setSaving(false)
    }
  }

  function handleOpenEdit(subtask) {
    setError('')
    setEditingId(subtask.subtask_id)
    setEditTitle(subtask.title)
  }

  function handleCancelEdit() {
    setEditingId(null)
    setEditTitle('')
    setError('')
  }

  async function handleSaveEdit(event, subtask) {
    event.preventDefault()

    const newTitle = editTitle.trim()

    if (!newTitle) {
      setError('Enter a subtask name.')
      return
    }

    if (newTitle === subtask.title) {
      handleCancelEdit()
      return
    }

    const saved = await handleUpdate(
      subtask.subtask_id,
      { title: newTitle }
    )

    if (saved) handleCancelEdit()
  }

  async function handleDelete(subtaskId) {
    setSaving(true)
    setError('')

    try {
      await request(
        `${subtaskUrl}/${subtaskId}`,
        { method: 'DELETE' }
      )

      update(
        subtasks.filter(subtask =>
          subtask.subtask_id !== subtaskId
        )
      )
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <p className="subtask-loading">
        Loading subtasks...
      </p>
    )
  }

  const actionsDisabled =
    saving || editingId !== null

  const completed = subtasks.filter(
    subtask => subtask.is_completed
  ).length

  const progress = subtasks.length > 0
    ? Math.round(completed / subtasks.length * 100)
    : 0

  return (
    <div className="subtask-list">

      {error && (
        <p className="subtask-error" role="alert">
          {error}
        </p>
      )}

      {subtasks.length > 0 && (
        <div className="subtask-summary">

          <div className="subtask-summary-heading">
            <span>
              {completed} of {subtasks.length} completed
            </span>

            <span>{progress}%</span>
          </div>

          <progress
            className="subtask-mini-progress"
            value={progress}
            max={100}
            aria-label="Subtask completion"
          />

        </div>
      )}

      {!error && subtasks.length === 0 && (
        <p className="subtask-empty">
          No subtasks yet.
        </p>
      )}

      <ul className="subtask-items">

        {subtasks.map(subtask => (
          <li
            className="subtask-item"
            key={subtask.subtask_id}
          >

            {editingId === subtask.subtask_id ? (

              <form
                className="subtask-edit-form"
                onSubmit={event =>
                  handleSaveEdit(event, subtask)
                }
              >
                <input
                  type="text"
                  aria-label="Subtask name"
                  value={editTitle}
                  onChange={event =>
                    setEditTitle(event.target.value)
                  }
                  maxLength={200}
                  required
                  autoFocus
                  disabled={saving}
                />

                <div className="subtask-edit-actions">

                  <button
                    type="button"
                    className="subtask-cancel-button"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="subtask-save-button"
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>

                </div>

              </form>

            ) : (

              <>
                <label className="subtask-checkbox-label">

                  <input
                    type="checkbox"
                    checked={Boolean(subtask.is_completed)}
                    disabled={!canEdit || actionsDisabled}
                    onChange={event =>
                      handleUpdate(subtask.subtask_id, {
                        is_completed: event.target.checked
                      })
                    }
                  />

                  <span
                    className={`subtask-title ${
                      subtask.is_completed ? 'completed' : ''
                    }`}
                  >
                    {subtask.title}
                  </span>

                </label>

                {canEdit && (
                  <div className="subtask-item-actions">

                    <button
                      type="button"
                      className="subtask-icon-button"
                      aria-label={`Edit ${subtask.title}`}
                      title="Edit subtask"
                      disabled={actionsDisabled}
                      onClick={() =>
                        handleOpenEdit(subtask)
                      }
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m16 3 5 5L8 21H3v-5L16 3Z" />
                        <path d="m13 6 5 5" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      className="subtask-icon-button subtask-delete-button"
                      aria-label={`Delete ${subtask.title}`}
                      title="Delete subtask"
                      disabled={actionsDisabled}
                      onClick={() =>
                        handleDelete(subtask.subtask_id)
                      }
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3 6h18" />
                        <path d="M8 6V4h8v2" />
                        <path d="m5 6 1 14h12l1-14" />
                        <path d="M10 10v6" />
                        <path d="M14 10v6" />
                      </svg>
                    </button>

                  </div>
                )}

              </>

            )}

          </li>
        ))}

      </ul>

      {canEdit && (
        <form
          className="subtask-add-form"
          onSubmit={handleAdd}
        >

          <input
            aria-label="New subtask name"
            value={title}
            onChange={event =>
              setTitle(event.target.value)
            }
            placeholder="New subtask..."
            maxLength={200}
            required
            disabled={actionsDisabled}
          />

          <button
            type="submit"
            className="subtask-add-button"
            aria-label="Add subtask"
            title="Add subtask"
            disabled={
              actionsDisabled || !title.trim()
            }
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          </button>

        </form>
      )}

    </div>
  )
}