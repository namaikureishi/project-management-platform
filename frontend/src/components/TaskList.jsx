import { useEffect, useState } from 'react'
import SubtaskList from './SubtaskList'

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Done']

function TaskList({ projectId }) {
  const [tasks, setTasks] = useState([])
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [openTaskId, setOpenTaskId] = useState(null)

  useEffect(() => {
    fetch(`/api/projects/${projectId}/tasks`)
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => setTasks(data))
      .catch(() => setError('Unable to retrieve tasks'))
  }, [projectId])

  async function handleCreate(event) {
    event.preventDefault()
    if (!title.trim()) return

    try {
      const response = await fetch(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), status: 'To Do' })
      })
      if (!response.ok) throw new Error()

      const task = await response.json()
      setTasks(previous => [...previous, task])
      setTitle('')
      setError('')
    } catch {
      setError('Unable to create task')
    }
  }

  async function handleStatusChange(taskId, status) {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      if (!response.ok) throw new Error()

      const updated = await response.json()
      setTasks(previous =>
        previous.map(t => (t.task_id === updated.task_id ? updated : t))
      )
    } catch {
      setError('Unable to update task')
    }
  }

  async function handleDelete(taskId) {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      })
      if (!response.ok) throw new Error()

      setTasks(previous => previous.filter(t => t.task_id !== taskId))
    } catch {
      setError('Unable to delete task')
    }
  }

  return (
    <section>
      <h4>Tasks</h4>
      {error && <p>{error}</p>}

      <form onSubmit={handleCreate}>
        <input
          value={title}
          onChange={event => setTitle(event.target.value)}
          placeholder="New task title"
        />
        <button type="submit">Add task</button>
      </form>

      {tasks.length === 0 && <p>No tasks yet.</p>}

      <ul>
        {tasks.map(task => (
          <li key={task.task_id}>
            {task.title}{' '}
            <select
              value={task.status}
              onChange={event =>
                handleStatusChange(task.task_id, event.target.value)
              }
            >
              {STATUSES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>{' '}
            <button onClick={() => handleDelete(task.task_id)}>Delete</button>
            <button onClick={() =>
            setOpenTaskId(openTaskId === task.task_id ? null : task.task_id)
            }>
            Subtasks ({task.subtask_done}/{task.subtask_total})
            </button>

            {openTaskId === task.task_id && (
            <SubtaskList
                taskId={task.task_id}
                onChange={list =>
                setTasks(previous =>
                    previous.map(t =>
                    t.task_id === task.task_id
                        ? {
                            ...t,
                            subtask_total: list.length,
                            subtask_done: list.filter(s => s.is_completed).length
                        }
                        : t
                    )
                )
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