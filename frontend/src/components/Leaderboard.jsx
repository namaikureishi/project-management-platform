import { useEffect, useState } from 'react'
import './Leaderboard.css'

function timingLabel(days) {
  if (days === 0) return '0 days'
  return `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ${days > 0 ? 'early' : 'late'}`
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
}


export default function Leaderboard({ projectId }) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const current = result?.projectId === projectId && result.revision === revision
    ? result
    : null

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadLeaderboard() {
      try {
        const response = await fetch(`/api/projects/${projectId}/leaderboard`, { signal })
        const data = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(data?.error || `Unable to load leaderboard (${response.status})`)
        }
        if (!Array.isArray(data)) {
          throw new Error('The server returned an invalid leaderboard.')
        }

        if (!signal.aborted) setResult({ projectId, revision, rows: data })
      } catch (error) {
        if (!signal.aborted) setResult({ projectId, revision, error: error.message })
      }
    }

    loadLeaderboard()
    return () => controller.abort()
  }, [projectId, revision])

  const rows = current?.rows ?? []
  const top = rows.slice(0, 3)
  const remaining = rows.slice(3)
  const highestScore = Math.max(0, rows[0]?.performance ?? 0)

  return (
    <section className="project-leaderboard" aria-label="Project leaderboard">
      <header className="project-leaderboard__header">
        <div>
          <h4><span aria-hidden="true">🏆</span> Task Completion Leaderboard</h4>
          <p>Ranked by completed tasks and how early they were finished.</p>
        </div>
        <button
          className="project-leaderboard__refresh"
          type="button"
          disabled={!current}
          onClick={() => setRevision(previous => previous + 1)}
        >
          {current?.error ? 'Retry' : 'Refresh'}
        </button>
      </header>

      {!current && <p role="status">Loading leaderboard…</p>}
      {current?.error && <p role="alert">{current.error}</p>}
      {current?.rows?.length === 0 && <p>No members to rank yet.</p>}

      {top.length > 0 && (
        <>
          <h5>Top Performers</h5>
          <ol className="project-leaderboard__podium" aria-label="Top performers">
            {top.map(row => (
              <li className="project-leaderboard__card" key={row.user_id}>
                <span className="project-leaderboard__medal" data-rank={row.rank}>
                  <span className="project-leaderboard__sr-only">Rank </span>{row.rank}
                </span>
                <strong>{row.name}</strong>
                <span className="project-leaderboard__muted">{row.completed_tasks} completed</span>
                <span className="project-leaderboard__timing">
                  <small>Average timing</small>
                  <strong>{timingLabel(row.avg_early_days)}</strong>
                </span>
                <span className="project-leaderboard__muted">Score {row.performance}</span>
              </li>
            ))}
          </ol>

          {remaining.length > 0 && (
            <div className="project-leaderboard__table-wrap" tabIndex={0} role="region" aria-label="Remaining ranked members">
              <table className="project-leaderboard__table">
                <thead>
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Member</th>
                    <th scope="col">Avg. timing</th>
                    <th scope="col">Tasks</th>
                    <th scope="col">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {remaining.map(row => (
                    <tr key={row.user_id}>
                      <td>{row.rank}</td>
                      <th scope="row">
                        <span className="project-leaderboard__member">
                          <span className="project-leaderboard__avatar" aria-hidden="true">{initials(row.name)}</span>
                          {row.name}
                        </span>
                      </th>
                      <td>{timingLabel(row.avg_early_days)}</td>
                      <td>{row.completed_tasks}</td>
                      <td>
                        <span className="project-leaderboard__score">
                          {highestScore > 0 && (
                            <span className="project-leaderboard__track" aria-hidden="true">
                              <span style={{ width: `${Math.max(0, row.performance) / highestScore * 100}%` }} />
                            </span>
                          )}
                          {row.performance}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="project-leaderboard__note">
            Score = 10 × completed assigned tasks + 2 × average days early.
          </p>
        </>
      )}
    </section>
  )
}
