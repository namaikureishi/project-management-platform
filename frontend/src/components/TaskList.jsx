import { useEffect, useState } from 'react'
import SubtaskList from './SubtaskList'
import TaskModal from './TaskModal'
import DeleteTaskModal from './DeleteTaskModal'
import TaskDetails from '../pages/TaskDetails'
import './Kanban.css'

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Done']
const PRIORITIES = ['Low', 'Medium', 'High']

const COLUMNS = [
  { label: 'TO DO', statuses: ['To Do'] },
  { label: 'DOING', statuses: ['In Progress', 'In Review'] },
  { label: 'DONE', statuses: ['Done'] }
]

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
    throw new Error(
      data?.error || `Request failed (${response.status})`
    )
  }

  return data
}

function TaskList({ projectId, role }) {
  const [tasks, setTasks] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [openTaskId, setOpenTaskId] = useState(null)
  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const [editingTask, setEditingTask] = useState(null)
  const [creatingTask, setCreatingTask] = useState(false)
  const [deletingTask, setDeletingTask] = useState(null)
  const [members, setMembers] = useState([])
  const [priorityFilter, setPriorityFilter] = useState('')

  const projectUrl = `/api/projects/${projectId}`

  const canAssignNewTask =
    role === 'Owner' || role === 'Manager'

  useEffect(() => {
    const controller = new AbortController()

    request(`${projectUrl}/tasks`, {
      signal: controller.signal
    })
      .then(setTasks)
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
  }, [projectUrl])

  function replaceTask(updated) {
    setTasks(previous =>
      previous.map(task =>
        task.task_id === updated.task_id
          ? { ...task, ...updated }
          : task
      )
    )
  }

  async function handleOpenCreate() {
    setBusy(true)
    setError('')

    try {
      const projectMembers = canAssignNewTask
        ? await request(`${projectUrl}/members`)
        : []

      setMembers(projectMembers)
      setCreatingTask(true)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleCreate(values) {
    setBusy(true)
    setError('')

    try {
      const task = await request(`${projectUrl}/tasks`, {
        method: 'POST',
        body: {
          ...values,
          status: 'To Do'
        }
      })

      setTasks(previous => [...previous, task])
      setPriorityFilter('')
      setCreatingTask(false)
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
    setBusy(true)
    setError('')

    try {
      await request(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      })

      setTasks(previous =>
        previous.filter(task => task.task_id !== taskId)
      )

      setOpenTaskId(previous =>
        previous === taskId ? null : previous
      )

      setSelectedTaskId(previous =>
        previous === taskId ? null : previous
      )

      setDeletingTask(null)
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
        throw new Error(
          'You do not have permission to edit this task.'
        )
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

  async function handleSaveEdit(values) {
    setBusy(true)
    setError('')

    try {
      const updated = await request(
        `/api/tasks/${editingTask.task_id}`,
        {
          method: 'PATCH',
          body: values
        }
      )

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
              subtask_done: subtasks.filter(
                subtask => subtask.is_completed
              ).length
            }
          : task
      )
    )
  }

  function handleOpenTask(taskId) {
    setError('')
    setOpenTaskId(null)
    setSelectedTaskId(taskId)
  }

  function handleBackToTasks() {
    setError('')
    setSelectedTaskId(null)
  }

  function getInitials(name) {
    if (!name) return '—'

    return name
      .trim()
      .split(/\s+/)
      .map(word => word[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
  }

  const taskActionsDisabled =
    busy ||
    Boolean(editingTask) ||
    creatingTask ||
    Boolean(deletingTask)

  const visibleTasks = tasks.filter(task =>
    !priorityFilter || task.priority === priorityFilter
  )

  const selectedTask = tasks.find(
    task => task.task_id === selectedTaskId
  )

  return (
    <section className="kanban-section">

      {error && !editingTask && !creatingTask && !deletingTask && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {selectedTask ? (
        <TaskDetails
          key={selectedTask.task_id}
          task={selectedTask}
          busy={taskActionsDisabled}
          onBack={handleBackToTasks}
          onEdit={() =>
            handleOpenEdit(selectedTask.task_id)
          }
          onDelete={() => {
            setError('')
            setDeletingTask(selectedTask)
          }}
          onStatusChange={status =>
            handleStatusChange(
              selectedTask.task_id,
              status
            )
          }
          onSubtasksChange={subtasks =>
            handleSubtasksChange(
              selectedTask.task_id,
              subtasks
            )
          }
        />
      ) : (
        <>
          <div className="kanban-toolbar">
            <h2>Tasks</h2>

            <div className="kanban-toolbar-actions">
              <select
                className="task-filter"
                aria-label="Filter by priority"
                value={priorityFilter}
                disabled={taskActionsDisabled}
                onChange={event =>
                  setPriorityFilter(event.target.value)
                }
              >
                <option value="">All priorities</option>

                {PRIORITIES.map(priority => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="primary-button"
                disabled={loading || taskActionsDisabled}
                onClick={handleOpenCreate}
              >
                Add a task
              </button>
            </div>
          </div>

          {loading && <p>Loading tasks...</p>}

          {!loading && (
            <div className="kanban-board">

              {COLUMNS.map(column => {
                const columnTasks = visibleTasks.filter(task =>
                  column.statuses.includes(task.status)
                )

                return (
                  <div
                    className="kanban-column"
                    key={column.label}
                  >
                    <div className="kanban-column-heading">
                      <span>{column.label}</span>

                      <span className="column-count">
                        {columnTasks.length}
                      </span>
                    </div>

                    {columnTasks.length === 0 && (
                      <div className="empty-column">
                        No tasks
                      </div>
                    )}

                    {columnTasks.map(task => (
                      <article
                        className="kanban-task-card"
                        key={task.task_id}
                      >
                        <h3>
                          <button
                            type="button"
                            className="task-title-link"
                            disabled={taskActionsDisabled}
                            onClick={() =>
                              handleOpenTask(task.task_id)
                            }
                          >
                            {task.title}
                          </button>
                        </h3>

                        {task.description && (
                          <p className="task-description">
                            {task.description}
                          </p>
                        )}

                        <div className="task-tags">
                          {task.category && (
                            <span className="task-category">
                              {task.category}
                            </span>
                          )}

                          {task.priority && (
                            <span
                              className={`priority-badge priority-${task.priority.toLowerCase()}`}
                            >
                              {task.priority}
                            </span>
                          )}
                        </div>

                        <div className="task-subtasks">
                          <button
                            type="button"
                            className="subtasks-toggle"
                            disabled={taskActionsDisabled}
                            aria-expanded={
                              openTaskId === task.task_id
                            }
                            onClick={() =>
                              setOpenTaskId(previous =>
                                previous === task.task_id
                                  ? null
                                  : task.task_id
                              )
                            }
                          >
                            {openTaskId === task.task_id
                              ? '▾'
                              : '▸'}
                            {' '}Subtasks ({task.subtask_done ?? 0}/
                            {task.subtask_total ?? 0})
                          </button>

                          {openTaskId === task.task_id && (
                            <SubtaskList
                              key={task.task_id}
                              taskId={task.task_id}
                              onChange={subtasks =>
                                handleSubtasksChange(
                                  task.task_id,
                                  subtasks
                                )
                              }
                            />
                          )}
                        </div>

                        <div className="task-assignee">
                          <span className="task-avatar">
                            {getInitials(task.assignee_name)}
                          </span>

                          {task.assignee_name || 'Unassigned'}
                        </div>

                        {(task.start_date || task.due_date) && (
                          <div className="task-dates">
                            {task.start_date && (
                              <span>
                                Start: {task.start_date}
                              </span>
                            )}

                            {task.due_date && (
                              <span>
                                Due: {task.due_date}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="task-card-actions">
                          <select
                            aria-label={`Status for ${task.title}`}
                            value={task.status}
                            disabled={taskActionsDisabled}
                            onChange={event =>
                              handleStatusChange(
                                task.task_id,
                                event.target.value
                              )
                            }
                          >
                            {STATUSES.map(status => (
                              <option
                                key={status}
                                value={status}
                              >
                                {status}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={taskActionsDisabled}
                            onClick={() =>
                              handleOpenEdit(task.task_id)
                            }
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="delete-task-button"
                            disabled={taskActionsDisabled}
                            onClick={() => {
                              setError('')
                              setDeletingTask(task)
                            }}
                          >
                            Delete
                          </button>
                        </div>

                      </article>
                    ))}
                  </div>
                )
              })}

            </div>
          )}
        </>
      )}

      {creatingTask && (
        <TaskModal
          members={members}
          canAssign={canAssignNewTask}
          busy={busy}
          error={error}
          onSubmit={handleCreate}
          onCancel={() => {
            setCreatingTask(false)
            setError('')
          }}
        />
      )}

      {editingTask && (
        <TaskModal
          key={editingTask.task_id}
          task={editingTask}
          members={members}
          canAssign={editingTask.permissions.can_manage}
          busy={busy}
          error={error}
          onSubmit={handleSaveEdit}
          onCancel={() => {
            setEditingTask(null)
            setError('')
          }}
        />
      )}

      {deletingTask && (
        <DeleteTaskModal
          task={deletingTask}
          busy={busy}
          error={error}
          onConfirm={() =>
            handleDelete(deletingTask.task_id)
          }
          onCancel={() => {
            setDeletingTask(null)
            setError('')
          }}
        />
      )}

    </section>
  )
}

export default TaskList