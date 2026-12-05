import { useEffect, useState } from 'react'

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

  return (
    <section aria-label="Project leaderboard">
      <h4>Leaderboard</h4>

      {current && (
        <button type="button" onClick={() => setRevision(previous => previous + 1)}>
          {current.error ? 'Retry' : 'Refresh leaderboard'}
        </button>
      )}

      {!current && <p role="status">Loading leaderboard…</p>}
      {current?.error && <p role="alert">{current.error}</p>}
      {current?.rows?.length === 0 && <p>No members to rank yet.</p>}

      {current?.rows?.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Member</th>
                <th scope="col">Completed tasks</th>
                <th scope="col">Average days early</th>
                <th scope="col">Score</th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map(row => (
                <tr key={row.user_id}>
                  <td>{row.rank}</td>
                  <th scope="row">{row.name}</th>
                  <td>{row.completed_tasks}</td>
                  <td>{row.avg_early_days}</td>
                  <td>{row.performance}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Score = 10 × completed tasks + 2 × average days early. Negative days indicate late completion.</p>
        </>
      )}
    </section>
  )
}
