import { useEffect, useRef, useState } from 'react'
import SubtaskList from './SubtaskList'
import TaskModal from './TaskModal'
import DeleteTaskModal from './DeleteTaskModal'
import InviteUserModal from './InviteUserModal'
import TaskDetails from '../pages/TaskDetails'
import './Kanban.css'
import UserAvatar from './UserAvatar.jsx'

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Done']
const PRIORITIES = ['Low', 'Medium', 'High']

const COLUMNS = [
  { label: 'TO DO', statuses: ['To Do'] },
  { label: 'DOING', statuses: ['In Progress', 'In Review'] },
  { label: 'DONE', statuses: ['Done'] }
]

async function request(url, { method = 'GET', body, signal, cache } = {}) {
  const response = await fetch(url, {
    method,
    signal,
    cache,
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

function PriorityIcon({ priority }) {
  const paths = {
    High: 'M6 15l6-6 6 6',
    Medium: 'M6 9h12M6 15h12',
    Low: 'M6 9l6 6 6-6'
  }

  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none"
      stroke="currentColor" strokeWidth="3" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d={paths[priority] ?? paths.Medium} />
    </svg>
  )
}

// "Due in 5 days", "Due today", "Overdue by 2 days", "No due date"
function getDueInfo(task) {
  if (!task.due_date) {
    return { text: 'No due date', tone: 'none', date: '' }
  }

  const due = new Date(`${task.due_date}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const days = Math.round((due - today) / 86400000)
  const date = due.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })
  const plural = count => `${count} day${count === 1 ? '' : 's'}`

  if (task.status === 'Done') {
    return { text: 'Due', tone: 'done', date }
  }
  if (days < 0) {
    return { text: `Overdue by ${plural(-days)}`, tone: 'overdue', date }
  }
  if (days === 0) return { text: 'Due today', tone: 'soon', date }
  if (days === 1) return { text: 'Due tomorrow', tone: 'soon', date }
  if (days <= 3) {
    return { text: `Due in ${plural(days)}`, tone: 'soon', date }
  }
  return { text: `Due in ${plural(days)}`, tone: 'normal', date }
}

function TaskList({
  projectId,
  role,
  projects,
  currentUserId,
  onTasksChanged,
  onTaskViewChange
}) {
  const [tasks, setTasks] = useState([])
  const subtaskRefreshes = useRef(new Map())
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const [openTaskId, setOpenTaskId] = useState(null)
  const [selectedTaskId, setSelectedTaskId] = useState(null)

  const [editingTask, setEditingTask] = useState(null)
  const [creatingTask, setCreatingTask] = useState(false)
  const [deletingTask, setDeletingTask] = useState(null)

  const [showInvite, setShowInvite] = useState(false)
  const [inviteMessage, setInviteMessage] = useState('')

  const [members, setMembers] = useState([])
  const [priorityFilter, setPriorityFilter] = useState('')
  const [labelFilter, setLabelFilter] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [sortBy, setSortBy] = useState('')
  const [createProjectId, setCreateProjectId] = useState('')

  const projectUrl = `/api/projects/${projectId}`

  const isDashboard = Array.isArray(projects)

  const availableProjects = (projects || []).filter(
    project => project.role !== 'Viewer'
  )

  const creationProject = availableProjects.find(
    project =>
      String(project.project_id) === createProjectId
  ) || availableProjects[0]

  const creationProjectId = isDashboard
    ? creationProject?.project_id
    : projectId

  const creationRole = isDashboard
    ? creationProject?.role
    : role

  const canAssignNewTask =
    creationRole === 'Owner' ||
    creationRole === 'Manager' ||
    creationRole === 'Member'

  async function loadCreationMembers(project) {
    if (project.role === 'Owner' || project.role === 'Manager') {
      return request(`/api/projects/${project.project_id}/members`)
    }

    if (project.role === 'Member') {
      const user = await request('/api/auth/me')
      const userId = Number(user.user_id ?? user.id)

      if (!Number.isInteger(userId) || userId <= 0) {
        throw new Error('Unable to identify the current user.')
      }

      return [{ user_id: userId, name: user.name, role: 'Member' }]
    }

    return []
  }

  function categoriesForProject(targetProjectId) {
    if (targetProjectId == null) return []

    const categories = new Map()
    for (const task of tasks) {
      const category = task.category?.trim()
      if (category && String(task.project_id ?? projectId) === String(targetProjectId)) {
        categories.set(category.toLowerCase(), category)
      }
    }

    return [...categories.values()].sort((a, b) => a.localeCompare(b))
  }

  // Retrieve tasks

  useEffect(() => {
    const controller = new AbortController()

    async function loadTasks() {
      try {
        let data

        if (isDashboard) {
          if (currentUserId == null) {
            throw new Error(
              'Unable to identify the current user.'
            )
          }

          const results = await Promise.all(
            projects.map(async project => {
              const projectTasks = await request(
                `/api/projects/${project.project_id}/tasks`,
                {
                  signal: controller.signal
                }
              )

              return projectTasks.map(task => ({
                ...task,
                project_id: project.project_id,
                project_name: project.project_name
              }))
            })
          )

          data = results.flat()

          if (data.some(task => !('assignee_id' in task))) {
            throw new Error(
              'The task API must return assignee_id.'
            )
          }

        } else {
          data = await request(`${projectUrl}/tasks`, {
            signal: controller.signal
          })
        }

        if (!controller.signal.aborted) {
          setTasks(data)
          setError('')
        }

      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message)
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadTasks()

    return () => controller.abort()

  }, [projectUrl, isDashboard, projects, currentUserId])

  function replaceTask(updated) {
    setTasks(previous =>
      previous.map(task =>
        task.task_id === updated.task_id
          ? { ...task, ...updated }
          : task
      )
    )
  }

  // Open Add Task modal

  async function handleOpenCreate() {
    const targetProject = isDashboard
      ? availableProjects.find(project =>
          String(project.project_id) === projectFilter
        ) || creationProject
      : {
          project_id: projectId,
          role
        }

    if (!targetProject?.project_id) return

    setBusy(true)
    setError('')

    try {
      const projectMembers = await loadCreationMembers(targetProject)

      setMembers(projectMembers)

      if (isDashboard) {
        setCreateProjectId(
          String(targetProject.project_id)
        )
      }

      setCreatingTask(true)

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Change project inside the Add Task modal

  async function handleChangeCreationProject(newProjectId) {
    const project = availableProjects.find(
      item =>
        String(item.project_id) === String(newProjectId)
    )

    if (!project) return

    setBusy(true)
    setError('')

    try {
      const projectMembers = await loadCreationMembers(project)

      setMembers(projectMembers)
      setCreateProjectId(String(project.project_id))

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Create task

  async function handleCreate(values) {
    setBusy(true)
    setError('')

    try {
      const task = await request(
        `/api/projects/${creationProjectId}/tasks`,
        {
          method: 'POST',
          body: {
            ...values,
            status: 'To Do'
          }
        }
      )

      setTasks(previous => [
        ...previous,
        {
          ...task,
          project_id: creationProjectId,
          project_name: creationProject?.project_name
        }
      ])

      setPriorityFilter('')
      setLabelFilter('')
      setProjectFilter('')
      setCreatingTask(false)

      // Automatically update project progress
      onTasksChanged?.()

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Update task status

  async function handleStatusChange(taskId, status) {
    setBusy(true)
    setError('')

    try {
      const updated = await request(
        `/api/tasks/${taskId}`,
        {
          method: 'PATCH',
          body: { status }
        }
      )

      replaceTask(updated)

      // Automatically update project progress
      onTasksChanged?.()

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Delete task

  async function handleDelete(taskId) {
    setBusy(true)
    setError('')

    try {
      await request(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      })

      setTasks(previous =>
        previous.filter(task =>
          task.task_id !== taskId
        )
      )

      setOpenTaskId(previous =>
        previous === taskId ? null : previous
      )

      setSelectedTaskId(previous =>
        previous === taskId ? null : previous
      )

      setDeletingTask(null)

      // Automatically update project progress
      onTasksChanged?.()

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Open Edit Task modal

  async function handleOpenEdit(taskId) {
    setBusy(true)
    setError('')

    try {
      const task = await request(
        `/api/tasks/${taskId}`
      )

      if (!task.permissions.can_edit) {
        throw new Error(
          'You do not have permission to edit this task.'
        )
      }

      const taskProjectId =
        task.project_id ??
        tasks.find(
          item => item.task_id === taskId
        )?.project_id ??
        projectId

      const projectMembers = task.permissions.can_manage
        ? await request(
            `/api/projects/${taskProjectId}/members`
          )
        : []

      setMembers(projectMembers)
      setEditingTask(task)

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Save task changes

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

      if (
        isDashboard &&
        (
          'assignee_id' in updated ||
          'assignee_id' in values
        )
      ) {
        const assigneeId = 'assignee_id' in updated
          ? updated.assignee_id
          : values.assignee_id

        if (
          String(assigneeId) !== String(currentUserId)
        ) {
          setSelectedTaskId(null)
        }
      }

      setEditingTask(null)

      // Automatically update project progress
      onTasksChanged?.()

    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  // Refresh the parent task after a subtask change.

  async function handleSubtasksChange(taskId, subtasks) {
    const refreshToken = Symbol()
    subtaskRefreshes.current.set(taskId, refreshToken)

    // The subtask mutation has succeeded. Update the board immediately,
    // then reconcile with the authoritative status returned by Flask.
    const total = subtasks.length
    const done = subtasks.filter(subtask => subtask.is_completed).length

    setTasks(previous =>
      previous.map(task => {
        if (task.task_id !== taskId) return task

        const progressChanged =
          total !== (task.subtask_total ?? 0) ||
          done !== (task.subtask_done ?? 0)

        let status = task.status

        // A rename or deleting the last subtask keeps the existing status.
        if (total > 0 && progressChanged) {
          status = done === total
            ? 'Done'
            : done > 0
              ? 'In Progress'
              : 'To Do'
        }

        return {
          ...task,
          status,
          subtask_total: total,
          subtask_done: done
        }
      })
    )

    setError('')

    try {
      const updated = await request(`/api/tasks/${taskId}`, {
        cache: 'no-store'
      })

      // Ignore older responses if another subtask has changed.
      if (subtaskRefreshes.current.get(taskId) !== refreshToken) {
        return
      }

      replaceTask(updated)
      onTasksChanged?.()
    } catch (error) {
      if (subtaskRefreshes.current.get(taskId) === refreshToken) {
        setError(error.message)
      }
    } finally {
      if (subtaskRefreshes.current.get(taskId) === refreshToken) {
        subtaskRefreshes.current.delete(taskId)
      }
    }
  }

  // Task details navigation

  function handleOpenTask(taskId) {
    setError('')
    setInviteMessage('')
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
    Boolean(deletingTask) ||
    showInvite

  // Show personally assigned tasks on Your Tasks

  const assignedTasks = tasks.filter(task =>
    !isDashboard || (
      currentUserId != null &&
      task.assignee_id != null &&
      String(task.assignee_id) === String(currentUserId)
    )
  )

  // Apply board filters and sorting

  const visibleTasks = assignedTasks
    .filter(task =>
      !priorityFilter ||
      task.priority === priorityFilter
    )
    .filter(task =>
      !projectFilter ||
      String(task.project_id) === projectFilter
    )
    .filter(task =>
      !labelFilter || task.labels?.some(label =>
        label.toLowerCase() === labelFilter.toLowerCase()
      )
    )
    .sort((a, b) => {
      if (sortBy === 'name') {
        return a.title.localeCompare(b.title)
      }

      if (sortBy === 'due_date') {
        return (a.due_date || '9999-12-31')
          .localeCompare(b.due_date || '9999-12-31')
      }

      if (sortBy === 'priority') {
        const ranks = {
          High: 1,
          Medium: 2,
          Low: 3
        }

        return (ranks[a.priority] ?? 4) -
          (ranks[b.priority] ?? 4)
      }

      return 0
    })

  const selectedTask = assignedTasks.find(
    task => task.task_id === selectedTaskId
  )

  // Let the parent page know when a single task is open, so it can hide
  // project-level content (heading, overview) and show only the task.
  const taskOpen = Boolean(selectedTask)

  useEffect(() => {
    onTaskViewChange?.(taskOpen)
  }, [taskOpen, onTaskViewChange])

  return (
    <section className="kanban-section">

      {error &&
        !editingTask &&
        !creatingTask &&
        !deletingTask &&
        !showInvite && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

      {inviteMessage && (
        <p className="invite-success" role="status">
          {inviteMessage}
        </p>
      )}

      {selectedTask ? (

        <TaskDetails
          key={`task-${selectedTask.task_id}`}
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

            <h2>
              {isDashboard ? 'Your tasks' : 'Tasks'}
            </h2>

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
                <option value="">
                  All priorities
                </option>

                {PRIORITIES.map(priority => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>

              {isDashboard && (
                <select
                  className="task-filter"
                  aria-label="Sort tasks"
                  value={sortBy}
                  disabled={taskActionsDisabled}
                  onChange={event =>
                    setSortBy(event.target.value)
                  }
                >
                  <option value="">Sort by</option>
                  <option value="name">Task name</option>
                  <option value="due_date">Due date</option>
                  <option value="priority">Priority</option>
                </select>
              )}

              {isDashboard && (
                <select
                  className="task-filter"
                  aria-label="Filter by project"
                  value={projectFilter}
                  disabled={taskActionsDisabled}
                  onChange={event =>
                    setProjectFilter(event.target.value)
                  }
                >
                  <option value="">
                    All projects
                  </option>

                  {projects.map(project => (
                    <option
                      key={project.project_id}
                      value={project.project_id}
                    >
                      {project.project_name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                className="primary-button"
                disabled={
                  loading ||
                  taskActionsDisabled ||
                  !creationProjectId ||
                  (isDashboard && currentUserId == null)
                }
                onClick={handleOpenCreate}
              >
                Add a task
              </button>

              {isDashboard && (
                <button
                  type="button"
                  className="invite-button"
                  disabled={
                    taskActionsDisabled ||
                    !projects.some(project =>
                      project.role === 'Owner'
                    )
                  }
                  onClick={() => {
                    setError('')
                    setInviteMessage('')
                    setShowInvite(true)
                  }}
                >
                  Invite
                </button>
              )}

            </div>
          </div>

          {labelFilter && (
            <div className="task-label-filter">
              <span role="status">Showing tasks labeled {labelFilter}</span>
              <button
                type="button"
                className="secondary-button"
                disabled={taskActionsDisabled}
                onClick={() => setLabelFilter('')}
              >
                Clear label filter
              </button>
            </div>
          )}

          {labelFilter && !loading && visibleTasks.length === 0 && (
            <p>No tasks match the current filters.</p>
          )}

          {loading && (
            <p>Loading tasks...</p>
          )}

          {!loading && (
            <div className="kanban-board">

              {COLUMNS.map(column => {
                const columnTasks = visibleTasks.filter(
                  task =>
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

                    {columnTasks.map(task => {
                      const due = getDueInfo(task)

                      return (
                      <article
                        className="kanban-task-card"
                        key={task.task_id}
                      >

                        <div className="task-card-header">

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

                          <select
                            className="task-status-select"
                            data-status={task.status}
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

                        </div>

                        {isDashboard && (
                          <p className="task-project-name">
                            {task.project_name}
                          </p>
                        )}

                        {(task.priority || task.category) && (
                          <div className="task-tags">

                            {task.priority && (
                              <span
                                className={`priority-badge priority-${task.priority.toLowerCase()}`}
                              >
                                <PriorityIcon priority={task.priority} />
                                {task.priority}
                              </span>
                            )}

                            {task.category && (
                              <span className="task-category">
                                {task.category}
                              </span>
                            )}

                          </div>
                        )}

                        {task.description && (
                          <p className="task-description">
                            {task.description}
                          </p>
                        )}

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

                        <div className="task-card-footer">

                          <span
                            className={`task-due is-${due.tone}`}
                            title={task.due_date
                              ? `Due ${task.due_date}`
                              : undefined}
                          >
                            {due.text}
                            {due.date && (
                              <span className="task-due-date">
                                {due.tone === 'done' ? ' ' : ' · '}
                                {due.date}
                              </span>
                            )}
                          </span>

                          <span
                            className={`task-avatar ${
                              task.assignee_name ? '' : 'is-unassigned'
                            }`}
                            title={task.assignee_name || 'Unassigned'}
                            aria-label={`Assignee: ${
                              task.assignee_name || 'Unassigned'
                            }`}
                          >
                            <UserAvatar key={task.assignee_id} userId={task.assignee_id}>
                          {getInitials(task.assignee_name)}
                          </UserAvatar>
                          </span>

                        </div>

                        {task.labels?.length > 0 && (
                          <div
                            className="task-labels"
                            role="group"
                            aria-label="Labels"
                          >
                            {task.labels.map(label => (
                              <button
                                key={label}
                                type="button"
                                className="task-label"
                                aria-label={`Filter by label: ${label}`}
                                aria-pressed={labelFilter.toLowerCase() === label.toLowerCase()}
                                disabled={taskActionsDisabled}
                                onClick={() => setLabelFilter(label)}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        )}

                      </article>
                      )
                    })}

                  </div>
                )
              })}

            </div>
          )}

        </>

      )}

      {/* Add Task Modal */}

      {creatingTask && (
        <TaskModal
          members={members}
          canAssign={canAssignNewTask}
          categorySuggestions={categoriesForProject(creationProjectId)}
          busy={busy}
          error={error}
          projects={isDashboard ? availableProjects : []}
          selectedProjectId={creationProjectId}
          onProjectChange={handleChangeCreationProject}
          currentUserId={
            isDashboard ? currentUserId : undefined
          }
          onSubmit={handleCreate}
          onCancel={() => {
            setCreatingTask(false)
            setError('')
          }}
        />
      )}

      {/* Edit Task Modal */}

      {editingTask && (
        <TaskModal
          key={`edit-${editingTask.task_id}`}
          task={editingTask}
          members={members}
          canAssign={editingTask.permissions.can_manage}
          categorySuggestions={categoriesForProject(editingTask.project_id ?? projectId)}
          busy={busy}
          error={error}
          onSubmit={handleSaveEdit}
          onCancel={() => {
            setEditingTask(null)
            setError('')
          }}
        />
      )}

      {/* Delete Task Modal */}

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

      {/* Invite User Modal */}

      {isDashboard && showInvite && (
        <InviteUserModal
          projects={projects}
          onInvited={() => {
            setShowInvite(false)
            setInviteMessage(
              'Project member added successfully.'
            )
          }}
          onCancel={() => {
            setShowInvite(false)
          }}
        />
      )}

    </section>
  )
}

export default TaskList