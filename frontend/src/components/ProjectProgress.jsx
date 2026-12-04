import { useEffect, useState } from 'react'

export default function ProjectProgress({ projectId, showTasks }) {
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    fetch(`/api/projects/${projectId}/progress`, {
      signal: controller.signal
    })
      .then(response => {
        if (!response.ok) {
          throw new Error('Unable to retrieve project progress')
        }

        return response.json()
      })
      .then(data => {
        setProgress(data)
        setError('')
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          setError(error.message)
        }
      })

    return () => controller.abort()
  }, [projectId, showTasks, refreshKey])

  if (error) {
    return (
      <div>
        <p>{error}</p>
        <button onClick={() => setRefreshKey(previous => previous + 1)}>
          Retry
        </button>
      </div>
    )
  }

  if (!progress) {
    return <p>Loading project progress...</p>
  }

  return (
    <section className="project-progress">
      <h3>Project Progress</h3>

      <progress
        value={progress.progress}
        max="100"
        aria-label="Project completion"
      />

      <p>{progress.progress}% complete</p>

      <p>
        {progress.completed_tasks} of {progress.total_tasks} tasks completed
      </p>

      <p>{progress.remaining_tasks} tasks remaining</p>

      <button onClick={() => setRefreshKey(previous => previous + 1)}>
        Refresh Progress
      </button>
    </section>
  )
}