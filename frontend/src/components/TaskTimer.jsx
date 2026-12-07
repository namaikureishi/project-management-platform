import { useEffect, useState } from 'react'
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

export default function TaskTimer({ taskId, onRunningChange }) {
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

  const isRunning = Boolean(active)

  // Let the page know, so its Time tracking button can show a running dot
  useEffect(() => {
    onRunningChange?.(isRunning)
  }, [isRunning, onRunningChange])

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

  return (
    <div className="task-timer">

      <TimerScene running={isRunning} />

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
            onClick={() => setRevision(previous => previous + 1)}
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