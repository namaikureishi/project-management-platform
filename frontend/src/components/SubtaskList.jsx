import { useEffect, useState } from 'react'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Request failed')
  return data
}

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export default function SubtaskList({ taskId, onChange }) {
  const [subtasks, setSubtasks] = useState([])
  const [canEdit, setCanEdit] = useState(false)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    request(`/api/tasks/${taskId}`)
      .then(task => {
        setSubtasks(task.subtasks)
        setCanEdit(task.permissions.can_edit)
      })
      .catch(err => setError(err.message))
  }, [taskId])

  function update(next) {
    setSubtasks(next)
    if (onChange) onChange(next)
  }

  async function handleAdd(e) {
    e.preventDefault()
    if (!title.trim()) return

    try {
      const created = await request(`/api/tasks/${taskId}/subtasks`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ title: title.trim() })
      })
      update([...subtasks, created])
      setTitle('')
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleToggle(subtask) {
    try {
      const updated = await request(
        `/api/tasks/${taskId}/subtasks/${subtask.subtask_id}`,
        {
          method: 'PATCH',
          headers: JSON_HEADERS,
          body: JSON.stringify({ is_completed: !subtask.is_completed })
        }
      )
      update(subtasks.map(s =>
        s.subtask_id === updated.subtask_id ? updated : s
      ))
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(subtaskId) {
    try {
      await request(`/api/tasks/${taskId}/subtasks/${subtaskId}`, {
        method: 'DELETE'
      })
      update(subtasks.filter(s => s.subtask_id !== subtaskId))
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div>
      {error && <p>{error}</p>}

      {subtasks.length === 0 && <p>No subtasks yet.</p>}

      <ul>
        {subtasks.map(subtask => (
          <li key={subtask.subtask_id}>
            <label>
              <input
                type="checkbox"
                checked={subtask.is_completed}
                disabled={!canEdit}
                onChange={() => handleToggle(subtask)}
              />
              {subtask.title}
            </label>
            {canEdit && (
              <button onClick={() => handleDelete(subtask.subtask_id)}>
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>

      {canEdit && (
        <form onSubmit={handleAdd}>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="New subtask"
          />
          <button type="submit">Add subtask</button>
        </form>
      )}
    </div>
  )
}