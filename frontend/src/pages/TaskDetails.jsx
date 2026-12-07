import { useRef, useState } from 'react'
import SubtaskList from '../components/SubtaskList'
import TaskTimer from '../components/TaskTimer'
import TaskComments from '../components/TaskComments'
import TaskAttachments from '../components/TaskAttachments'
import useTaskDiscussion from '../components/useTaskDiscussion'
import './TaskDetails.css'

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Done']

function getInitials(name) {
  if (!name) return '—'

  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase()
}

function statusSlug(status) {
  return status.toLowerCase().replace(/\s+/g, '-')
}

export default function TaskDetails({
  task,
  busy,
  onBack,
  onEdit,
  onDelete,
  onStatusChange,
  onSubtasksChange
}) {
  const discussion = useTaskDiscussion(task.task_id)
  const timeWindow = useRef(null)
  const [timerRunning, setTimerRunning] = useState(false)

  function openTimeWindow() {
    timeWindow.current?.showModal()
  }

  function closeTimeWindow() {
    timeWindow.current?.close()
  }

  // Clicking the dimmed area outside the window closes it
  function handleWindowClick(event) {
    if (event.target === event.currentTarget) closeTimeWindow()
  }
  const completed = task.subtask_done ?? 0
  const total = task.subtask_total ?? 0

  const progress = total > 0
    ? Math.round((completed / total) * 100)
    : 0

  function formatDate(value) {
    if (!value) return 'Not set'

    return new Date(`${value}T00:00:00`)
      .toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
  }

  return (
    <section className="task-details-page">

      <button
        type="button"
        className="task-back-button"
        disabled={busy}
        onClick={onBack}
      >
        ← Back to Project Tasks
      </button>

      <div className="task-window">

      <div className="task-window-bar" aria-hidden="true">
        <span>♡ task_details.exe</span>

        <span className="task-window-controls">
          <span>−</span>
          <span>□</span>
          <span>×</span>
        </span>
      </div>

      <div className="task-window-body">

      <div className="task-details-header">
        <div>
          <p className="task-details-caption">
            ✧ Task Details
          </p>

          <h1>{task.title}</h1>
        </div>

        <div className="task-details-actions">
          <button
            type="button"
            className={`task-details-time ${
              timerRunning ? 'is-running' : ''
            }`}
            aria-haspopup="dialog"
            onClick={openTimeWindow}
          >
            <span className="task-details-time-dot" aria-hidden="true" />

            {timerRunning ? 'Timer running' : 'Time tracking'}
          </button>

          <button
            type="button"
            className="task-details-edit"
            disabled={busy}
            onClick={onEdit}
          >
            Edit
          </button>

          <button
            type="button"
            className="task-details-delete"
            disabled={busy}
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="task-details-grid">

        <div className="task-details-main">

          <section className="task-details-card">
            <h3>Description</h3>

            <p className="task-full-description">
              {task.description || 'No description provided.'}
            </p>
          </section>

          <section className="task-details-card">
            <h3>Subtasks</h3>

            <div className="subtask-progress-heading">
              <span>
                {completed} of {total} completed
              </span>

              <strong>{progress}%</strong>
            </div>

            <progress
              className="subtask-progress"
              value={progress}
              max="100"
              aria-label="Subtask completion"
            />

            <SubtaskList
              key={task.task_id}
              taskId={task.task_id}
              onChange={onSubtasksChange}
            />
          </section>

          <TaskComments discussion={discussion} />

        </div>

        <aside className="task-details-side">

        <section className="task-details-card task-metadata">
          <h3>Details</h3>

          <div className="task-metadata-row">
            <span>Status</span>

            <select
              aria-label="Task status"
              className={`task-status-select status-${statusSlug(task.status)}`}
              value={task.status}
              disabled={busy}
              onChange={event =>
                onStatusChange(event.target.value)
              }
            >
              {STATUSES.map(status => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="task-metadata-row">
            <span>Assignee</span>
            {task.assignee_name ? (
              <strong className="task-assignee">
                <span className="task-assignee-avatar" aria-hidden="true">
                  {getInitials(task.assignee_name)}
                </span>
                {task.assignee_name}
              </strong>
            ) : (
              <strong>Unassigned</strong>
            )}
          </div>

          <div className="task-metadata-row">
            <span>Start date</span>
            <strong>{formatDate(task.start_date)}</strong>
          </div>

          <div className="task-metadata-row">
            <span>Due date</span>
            <strong>{formatDate(task.due_date)}</strong>
          </div>

          <div className="task-metadata-row">
            <span>Priority</span>

            <span
              className={`priority-badge priority-${(
                task.priority || 'none'
              ).toLowerCase()}`}
            >
              {task.priority || 'None'}
            </span>
          </div>

          <div className="task-metadata-row">
            <span>Category</span>

            {task.category ? (
              <span className="task-category">
                {task.category}
              </span>
            ) : (
              <strong>None</strong>
            )}
          </div>

        </section>

        <TaskAttachments discussion={discussion} />

        </aside>
      </div>

      </div>
      </div>

      <dialog
        ref={timeWindow}
        className="time-window"
        aria-labelledby="time-window-title"
        onClick={handleWindowClick}
      >
        <div className="time-window-bar">
          <span id="time-window-title">♡ time_tracker.exe</span>

          <button
            type="button"
            className="time-window-close"
            aria-label="Close time tracking"
            onClick={closeTimeWindow}
          >
            ×
          </button>
        </div>

        <div className="time-window-body">
          <p className="time-window-task">{task.title}</p>

          <TaskTimer
            key={task.task_id}
            taskId={task.task_id}
            onRunningChange={setTimerRunning}
          />
        </div>
      </dialog>
    </section>
  )
}