import { useEffect, useRef, useState } from 'react'
import TimerScene from './TimerScene'
import './TaskTimer.css'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || `Unable to load or save time (${response.status})`)
  }
  return data
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60)
  return [
    Math.floor(minutes / 60),
    minutes % 60,
    seconds % 60
  ].map(number => String(number).padStart(2, '0')).join(':')
}

// Database datetimes come back without a timezone and Cloud SQL stores
// them in UTC, so mark them as UTC before showing them in the
// browser's own timezone.
function parseDbTime(value) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  return new Date(hasZone ? value : `${value.replace(' ', 'T')}Z`)
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

// "Today", "Yesterday", "Dec 3", or "Dec 3, 2025" for other years
function formatDay(date, nowMs) {
  const now = new Date(nowMs)
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000)

  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'

  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' })
  })
}

function formatClock(date) {
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit'
  })
}

// "2h 30m", "45m", or "20s"
function formatShort(seconds) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)

  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m`
  return `${seconds % 60}s`
}

// Timer state lives here (not in the window) so the header button can
// show a running dot even while the window is closed.
function useTaskTimer(taskId) {
  const url = `/api/tasks/${taskId}/time-entries`
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [pending, setPending] = useState(false)
  const [actionError, setActionError] = useState('')
  const [now, setNow] = useState(0)
  const current = result?.revision === revision ? result : null
  const entries = current?.data?.entries ?? []
  const active = entries.find(entry => !entry.end_time)
  const finished = entries.filter(entry => entry.end_time)
  const total = finished.reduce((sum, entry) => sum + entry.elapsed_seconds, 0)

  useEffect(() => {
    const controller = new AbortController()
    request(url, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) {
          setResult({ revision, data, receivedAt: Date.now() })
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ revision, error: error.message })
      })
    return () => controller.abort()
  }, [url, revision])

  useEffect(() => {
    if (!active) return
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [active])

  async function changeTimer() {
    setPending(true)
    setActionError('')
    const path = active ? `${url}/${active.time_entry_id}/stop` : url
    try {
      await request(path, { method: 'POST' })
    } catch (error) {
      setActionError(error.message)
    } finally {
      setRevision(previous => previous + 1)
      setPending(false)
    }
  }

  const runningSeconds = active
    ? Math.max(0, active.elapsed_seconds)
      + Math.max(0, Math.floor((now - current.receivedAt) / 1000))
    : 0

  return {
    current,
    active,
    finished,
    total,
    runningSeconds,
    pending,
    actionError,
    changeTimer,
    retry: () => setRevision(previous => previous + 1)
  }
}

// The contents of the time tracker window
function TimerPanel({ timer }) {
  const {
    current,
    active,
    finished,
    total,
    runningSeconds,
    pending,
    actionError,
    changeTimer,
    retry
  } = timer

  return (
    <div className="task-timer">

      <TimerScene running={Boolean(active)} />

      {!current && (
        <p className="task-timer-status" role="status">
          Loading time entries…
        </p>
      )}

      {current?.error && (
        <>
          <p className="task-timer-error" role="alert">
            {current.error}
          </p>

          <button
            type="button"
            className="task-timer-retry"
            onClick={retry}
          >
            Retry
          </button>
        </>
      )}

      {actionError && (
        <p className="task-timer-error" role="alert">
          {actionError}
        </p>
      )}

      {current?.data && (
        <>
          <div className="task-timer-readout">
            <span className="task-timer-label">
              Time spent
            </span>

            <strong className="task-timer-total">
              {formatDuration(total + runningSeconds)}
            </strong>

            {active && (
              <span className="task-timer-running">
                <span aria-hidden="true" className="task-timer-dot" />
                Running {formatDuration(runningSeconds)}
              </span>
            )}
          </div>

          {(active || current.data.can_start) && (
            <button
              type="button"
              className={`task-timer-button ${
                active ? 'is-running' : ''
              }`}
              disabled={pending}
              onClick={changeTimer}
            >
              {active ? '■ Stop timer' : '▶ Start timer'}
            </button>
          )}

          {finished.length > 0 && (
            <details className="task-timer-sessions">
              <summary>
                Your work sessions ({finished.length})
              </summary>

              <ul>
                {finished.map(entry => {
                  const start = parseDbTime(entry.start_time)
                  const end = parseDbTime(entry.end_time)

                  return (
                    <li
                      key={entry.time_entry_id}
                      title={start.toLocaleString([], {
                        dateStyle: 'full',
                        timeStyle: 'short'
                      })}
                    >
                      <span className="session-when">
                        <strong>
                          {formatDay(start, current.receivedAt)}
                        </strong>

                        <span>
                          {formatClock(start)} – {formatClock(end)}
                        </span>
                      </span>

                      <strong className="session-length">
                        {formatShort(entry.elapsed_seconds)}
                      </strong>
                    </li>
                  )
                })}
              </ul>
            </details>
          )}
        </>
      )}

    </div>
  )
}

function TimerWindow({ taskTitle, timer, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="timer-window"
      aria-label="Time tracking"
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      onClick={event => {
        // A click on the backdrop lands on the dialog element itself
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="timer-window-bar">
        <span aria-hidden="true">♡ time_tracker.exe</span>

        <button
          type="button"
          className="timer-window-close"
          aria-label="Close time tracking"
          onClick={onClose}
          autoFocus
        >
          ×
        </button>
      </div>

      <div className="timer-window-body">
        <p className="timer-window-caption">✧ Time tracking</p>
        <h2 className="timer-window-title">{taskTitle}</h2>

        <TimerPanel timer={timer} />
      </div>
    </dialog>
  )
}

// Header button (sits next to Edit / Delete) + the window it opens
export default function TaskTimer({ taskId, taskTitle }) {
  const timer = useTaskTimer(taskId)
  const [open, setOpen] = useState(false)
  const buttonRef = useRef(null)
  const wasOpen = useRef(false)
  const running = Boolean(timer.active)

  // Hand focus back to the button once the window has closed
  useEffect(() => {
    if (wasOpen.current && !open) buttonRef.current?.focus()
    wasOpen.current = open
  }, [open])

  function close() {
    setOpen(false)
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="task-details-time"
        aria-label={running ? 'Time tracking, timer running' : 'Time tracking'}
        onClick={() => setOpen(true)}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2" />
          <path d="M9 2h6" />
        </svg>

        Time tracking

        {running && (
          <span aria-hidden="true" className="task-details-time-dot" />
        )}
      </button>

      {open && (
        <TimerWindow
          taskTitle={taskTitle}
          timer={timer}
          onClose={close}
        />
      )}
    </>
  )
}