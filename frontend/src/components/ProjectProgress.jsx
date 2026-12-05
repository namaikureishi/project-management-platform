import { useEffect, useState } from 'react'

export default function ProjectProgress({
  projectId,
  showTasks,
  compact = false,
  onProgress,
  progressVersion = 0
}) {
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
          throw new Error(
            'Unable to retrieve project progress'
          )
        }

        return response.json()
      })
      .then(data => {
        if (!controller.signal.aborted) {
          setProgress(data)
          setError('')
          onProgress?.(data)
        }
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          setError(error.message)
        }
      })

    return () => controller.abort()

  }, [
    projectId,
    showTasks,
    refreshKey,
    onProgress,
    progressVersion
  ])

  if (error) {
    return (
      <div className="project-progress">

        <p role="alert">{error}</p>

        <button
          type="button"
          className="secondary-button"
          onClick={() =>
            setRefreshKey(previous => previous + 1)
          }
        >
          Retry
        </button>

      </div>
    )
  }

  if (!progress) {
    return <p>Loading project progress...</p>
  }

  if (compact) {
    return (
      <section className="project-progress compact-progress">

        <div className="progress-heading">

          <span>Progress</span>

          <strong>
            {progress.progress}%
          </strong>

        </div>

        <progress
          value={progress.progress}
          max="100"
          aria-label="Project completion"
        />

        <p>
          {progress.completed_tasks} of {progress.total_tasks} tasks completed
        </p>

      </section>
    )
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

      <p>
        {progress.remaining_tasks} tasks remaining
      </p>

    </section>
  )
}