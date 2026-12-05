import { useEffect, useState } from 'react'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }
  return data
}

// Loads a task's comments + attachments once so the comments section
// (bottom of the page) and the attachments card (right column) share the
// same data and the same refresh after every change.
export default function useTaskDiscussion(taskId) {
  const base = `/api/tasks/${taskId}`
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    request(`${base}/discussion`, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setResult({ base, data })
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ base, error: error.message })
      })
    return () => controller.abort()
  }, [base, revision])

  // Keep showing the last loaded data while a refresh is in flight so the
  // page doesn't flash back to "Loading…" after every post or upload.
  const current = result?.base === base ? result : null

  async function mutate(path, options) {
    setBusy(true)
    setActionError('')
    try {
      await request(`${base}/${path}`, options)
      setRevision(previous => previous + 1)
    } catch (error) {
      setActionError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return {
    base,
    data: current?.data ?? null,
    loadError: current?.error ?? '',
    loading: !current,
    busy,
    actionError,
    retry: () => setRevision(previous => previous + 1),
    mutate
  }
}
