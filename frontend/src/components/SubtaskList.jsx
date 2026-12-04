import { useEffect, useState } from 'react'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }

  return data
}

const JSON_HEADERS = { 'Content-Type': 'application/json' }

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

    request(taskUrl, { signal: controller.signal })
      .then(task => {
        setSubtasks(task.subtasks)
        setCanEdit(task.permissions.can_edit)
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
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
        body: JSON.stringify({ title: newTitle })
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
      const updated = await request(`${subtaskUrl}/${subtaskId}`, {
        method: 'PATCH',
        headers: JSON_HEADERS,
        body: JSON.stringify(changes)
      })

      update(subtasks.map(subtask =>
        subtask.subtask_id === subtaskId ? updated : subtask
      ))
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

    const saved = await handleUpdate(subtask.subtask_id, { title: newTitle })
    if (saved) handleCancelEdit()
  }

  async function handleDelete(subtaskId) {
    setSaving(true)
    setError('')

    try {
      await request(`${subtaskUrl}/${subtaskId}`, { method: 'DELETE' })
      update(subtasks.filter(subtask => subtask.subtask_id !== subtaskId))
    } catch (error) {
      setError(error.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p>Loading subtasks…</p>

  const actionsDisabled = saving || editingId !== null

  return (
    <div>
      {error && <p role="alert">{error}</p>}
      {!error && subtasks.length === 0 && <p>No subtasks yet.</p>}

      <ul>
        {subtasks.map(subtask => (
          <li key={subtask.subtask_id}>
            {editingId === subtask.subtask_id ? (
              <form onSubmit={event => handleSaveEdit(event, subtask)}>
                <label>
                  Subtask name{' '}
                  <input
                    type="text"
                    value={editTitle}
                    onChange={event => setEditTitle(event.target.value)}
                    maxLength={200}
                    required
                    autoFocus
                    disabled={saving}
                  />
                </label>{' '}

                <button type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save'}
                </button>{' '}

                <button
                  type="button"
                  onClick={handleCancelEdit}
                  disabled={saving}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={subtask.is_completed}
                    disabled={!canEdit || actionsDisabled}
                    onChange={event =>
                      handleUpdate(subtask.subtask_id, {
                        is_completed: event.target.checked
                      })
                    }
                  />
                  {subtask.title}
                </label>{' '}

                {canEdit && (
                  <>
                    <button
                      type="button"
                      disabled={actionsDisabled}
                      onClick={() => handleOpenEdit(subtask)}
                    >
                      Edit
                    </button>{' '}

                    <button
                      type="button"
                      disabled={actionsDisabled}
                      onClick={() => handleDelete(subtask.subtask_id)}
                    >
                      Delete subtask
                    </button>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>

      {canEdit && (
        <form onSubmit={handleAdd}>
          <input
            aria-label="New subtask name"
            value={title}
            onChange={event => setTitle(event.target.value)}
            placeholder="New subtask"
            maxLength={200}
            required
            disabled={actionsDisabled}
          />
          <button type="submit" disabled={actionsDisabled}>
            Add subtask
          </button>
        </form>
      )}
    </div>
  )
}