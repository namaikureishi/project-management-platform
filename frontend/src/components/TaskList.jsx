import { useEffect, useState } from 'react'
import SubtaskList from './SubtaskList'

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Done']
const PRIORITIES = ['Low', 'Medium', 'High']

async function request(url, { method = 'GET', body, signal } = {}) {
  const response = await fetch(url, {
    method,
    signal,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }

  return data
}

function TaskList({ projectId }) {
  const [tasks, setTasks] = useState([])
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [openTaskId, setOpenTaskId] = useState(null)
  const [editingTask, setEditingTask] = useState(null)
  const [members, setMembers] = useState([])

  const projectUrl = `/api/projects/${projectId}`

  useEffect(() => {
    const controller = new AbortController()

    request(`${projectUrl}/tasks`, { signal: controller.signal })
      .then(setTasks)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [projectUrl])

  function replaceTask(updated) {
    setTasks(previous =>
      previous.map(task =>
        task.task_id === updated.task_id ? updated : task
      )
    )
  }

  async function handleCreate(event) {
    event.preventDefault()
    if (!title.trim()) return

    setBusy(true)
    setError('')

    try {
      const task = await request(`${projectUrl}/tasks`, {
        method: 'POST',
        body: { title: title.trim(), status: 'To Do' }
      })

      setTasks(previous => [...previous, task])
      setTitle('')
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleStatusChange(taskId, status) {
    setBusy(true)
    setError('')

    try {
      const updated = await request(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        body: { status }
      })

      replaceTask(updated)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(taskId) {
    if (!window.confirm('Delete this task and its subtasks?')) return

    setBusy(true)
    setError('')

    try {
      await request(`/api/tasks/${taskId}`, { method: 'DELETE' })
      setTasks(previous => previous.filter(task => task.task_id !== taskId))
      setOpenTaskId(previous => previous === taskId ? null : previous)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleOpenEdit(taskId) {
    setBusy(true)
    setError('')

    try {
      const task = await request(`/api/tasks/${taskId}`)

      if (!task.permissions.can_edit) {
        throw new Error('You do not have permission to edit this task.')
      }

      const projectMembers = task.permissions.can_manage
        ? await request(`${projectUrl}/members`)
        : []

      setMembers(projectMembers)
      setEditingTask(task)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const taskName = fields.get('title').trim()
    const startDate = fields.get('start_date') || null
    const dueDate = fields.get('due_date') || null

    if (!taskName) {
      setError('Enter a task name.')
      return
    }

    if (startDate && dueDate && startDate > dueDate) {
      setError('The due date must be on or after the start date.')
      return
    }

    const changes = {
      title: taskName,
      description: fields.get('description').trim(),
      start_date: startDate,
      due_date: dueDate,
      priority: fields.get('priority') || null,
      category: fields.get('category').trim() || null
    }

    if (fields.has('assignee_id')) {
      const value = fields.get('assignee_id')
      const assigneeId = value ? Number(value) : null

      if (assigneeId !== editingTask.assignee_id) {
        changes.assignee_id = assigneeId
      }
    }

    setBusy(true)
    setError('')

    try {
      const updated = await request(`/api/tasks/${editingTask.task_id}`, {
        method: 'PATCH',
        body: changes
      })

      replaceTask(updated)
      setEditingTask(null)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function handleSubtasksChange(taskId, subtasks) {
    setTasks(previous =>
      previous.map(task =>
        task.task_id === taskId
          ? {
              ...task,
              subtask_total: subtasks.length,
              subtask_done: subtasks.filter(subtask => subtask.is_completed).length
            }
          : task
      )
    )
  }

  const taskActionsDisabled = busy || Boolean(editingTask)

  return (
    <section>
      <h4>Tasks</h4>

      {error && !editingTask && <p role="alert">{error}</p>}

      <form onSubmit={handleCreate}>
        <input
          aria-label="New task title"
          value={title}
          onChange={event => setTitle(event.target.value)}
          placeholder="New task title"
          maxLength={200}
          required
          disabled={loading || taskActionsDisabled}
        />
        <button type="submit" disabled={loading || taskActionsDisabled}>
          Add task
        </button>
      </form>

      {loading && <p>Loading tasks…</p>}
      {!loading && !error && tasks.length === 0 && <p>No tasks yet.</p>}

      <ul>
        {tasks.map(task => (
          <li key={task.task_id}>
            <strong>{task.title}</strong>{' '}

            <select
              aria-label={`Status for ${task.title}`}
              value={task.status}
              disabled={taskActionsDisabled}
              onChange={event =>
                handleStatusChange(task.task_id, event.target.value)
              }
            >
              {STATUSES.map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>{' '}

            <button
              type="button"
              disabled={taskActionsDisabled}
              onClick={() => handleOpenEdit(task.task_id)}
            >
              Edit
            </button>{' '}

            <button
              type="button"
              disabled={taskActionsDisabled}
              onClick={() => handleDelete(task.task_id)}
            >
              Delete
            </button>{' '}

            <button
              type="button"
              aria-expanded={openTaskId === task.task_id}
              onClick={() =>
                setOpenTaskId(previous =>
                  previous === task.task_id ? null : task.task_id
                )
              }
            >
              Subtasks ({task.subtask_done}/{task.subtask_total})
            </button>

            {task.description && <p>{task.description}</p>}
            <p>Assignee: {task.assignee_name || 'Unassigned'}</p>
            <p>
              Start: {task.start_date || 'None'} · Due: {task.due_date || 'None'}
            </p>

            {editingTask?.task_id === task.task_id && (
              <form onSubmit={handleSaveEdit}>
                <fieldset disabled={busy}>
                  <legend>Edit task</legend>
                  {error && <p role="alert">{error}</p>}

                  <p>
                    <label>
                      Task name{' '}
                      <input
                        name="title"
                        defaultValue={editingTask.title}
                        maxLength={200}
                        required
                      />
                    </label>
                  </p>

                  <p>
                    <label>
                      Description{' '}
                      <textarea
                        name="description"
                        defaultValue={editingTask.description ?? ''}
                      />
                    </label>
                  </p>

                  {editingTask.permissions.can_manage && (
                    <p>
                      <label>
                        Assignee{' '}
                        <select
                          name="assignee_id"
                          defaultValue={editingTask.assignee_id ?? ''}
                        >
                          <option value="">Unassigned</option>

                          {editingTask.assignee_id != null &&
                            !members.some(member =>
                              member.user_id === editingTask.assignee_id
                            ) && (
                              <option value={editingTask.assignee_id}>
                                {editingTask.assignee_name || 'Current assignee'}
                              </option>
                            )}

                          {members
                            .filter(member =>
                              member.role !== 'Viewer' ||
                              member.user_id === editingTask.assignee_id
                            )
                            .map(member => (
                              <option key={member.user_id} value={member.user_id}>
                                {member.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    </p>
                  )}

                  <p>
                    <label>
                      Start date{' '}
                      <input
                        type="date"
                        name="start_date"
                        defaultValue={editingTask.start_date ?? ''}
                      />
                    </label>
                  </p>

                  <p>
                    <label>
                      Due date{' '}
                      <input
                        type="date"
                        name="due_date"
                        defaultValue={editingTask.due_date ?? ''}
                      />
                    </label>
                  </p>

                  <p>
                    <label>
                      Priority{' '}
                      <select
                        name="priority"
                        defaultValue={editingTask.priority ?? ''}
                      >
                        <option value="">None</option>
                        {PRIORITIES.map(priority => (
                          <option key={priority} value={priority}>
                            {priority}
                          </option>
                        ))}
                      </select>
                    </label>
                  </p>

                  <p>
                    <label>
                      Category{' '}
                      <input
                        name="category"
                        defaultValue={editingTask.category ?? ''}
                        maxLength={50}
                      />
                    </label>
                  </p>

                  <button type="submit">
                    {busy ? 'Saving…' : 'Save changes'}
                  </button>{' '}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(null)
                      setError('')
                    }}
                  >
                    Cancel
                  </button>
                </fieldset>
              </form>
            )}

            {openTaskId === task.task_id && (
              <SubtaskList
                key={task.task_id}
                taskId={task.task_id}
                onChange={subtasks =>
                  handleSubtasksChange(task.task_id, subtasks)
                }
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default TaskList