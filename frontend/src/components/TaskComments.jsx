import { useEffect, useState } from 'react'

async function request(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }
  return data
}

function AttachmentLink({ attachment, base }) {
  const url = attachment.file_url
  if (url.startsWith('gs://')) {
    const name = url.split('/').at(-1) || 'Download attachment'
    return <a href={`${base}/attachments/${attachment.attachment_id}/download`}>{name}</a>
  }
  if (!/^https?:\/\//i.test(url)) return <span>{url}</span>
  return <a href={url} target="_blank" rel="noopener noreferrer">{url}</a>
}

export default function TaskComments({ taskId }) {
  const base = `/api/tasks/${taskId}`
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = result?.revision === revision ? result : null

  useEffect(() => {
    const controller = new AbortController()
    request(`${base}/discussion`, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setResult({ revision, data })
      })
      .catch(error => {
        if (!controller.signal.aborted) setResult({ revision, error: error.message })
      })
    return () => controller.abort()
  }, [base, revision])

  async function mutate(path, options) {
    setBusy(true)
    setError('')
    try {
      await request(`${base}/${path}`, options)
      setRevision(previous => previous + 1)
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  function add(event, path) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    if (path === 'attachments') {
      mutate(path, { method: 'POST', body: fields })
      return
    }
    const body = Object.fromEntries(fields)
    mutate(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  }

  function remove(path, message) {
    if (window.confirm(message)) mutate(path, { method: 'DELETE' })
  }

  if (!current) return <p role="status">Loading comments and attachments…</p>
  if (current.error) {
    return (
      <section className="task-details-card">
        <p role="alert">{current.error}</p>
        <button type="button" className="secondary-button"
          onClick={() => setRevision(previous => previous + 1)}>Retry</button>
      </section>
    )
  }

  const { comments, attachments, can_comment, can_manage_attachments } = current.data

  return (
    <>
      {error && <p role="alert">{error}</p>}
      <section className="task-details-card">
        <h3>Comments</h3>
        {comments.length === 0 && <p>No comments yet.</p>}
        {comments.length > 0 && (
          <ul>
            {comments.map(comment => (
              <li key={comment.comment_id}>
                <strong>{comment.author}</strong>
                <p className="task-full-description">{comment.content}</p>
                {comment.can_delete && (
                  <button type="button" className="secondary-button" disabled={busy}
                    onClick={() => remove(`comments/${comment.comment_id}`, 'Delete this comment?')}>
                    Delete comment
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {can_comment && (
          <form onSubmit={event => add(event, 'comments')}>
            <label>
              Comment
              <textarea name="content" required maxLength={2000} disabled={busy} />
            </label>
            <button type="submit" className="secondary-button" disabled={busy}>Post comment</button>
          </form>
        )}
      </section>

      <section className="task-details-card">
        <h3>Attachments</h3>
        {attachments.length === 0 && <p>No attachments yet.</p>}
        {attachments.length > 0 && (
          <ul>
            {attachments.map(attachment => (
              <li key={attachment.attachment_id} style={{ overflowWrap: 'anywhere' }}>
                <AttachmentLink attachment={attachment} base={base} />
                {attachment.file_type && <> ({attachment.file_type})</>}
                {can_manage_attachments && (
                  <button type="button" className="secondary-button" disabled={busy}
                    onClick={() => remove(`attachments/${attachment.attachment_id}`, 'Remove this attachment?')}>
                    Remove attachment
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {can_manage_attachments && (
          <form onSubmit={event => add(event, 'attachments')}>
            <label>
              Choose file (up to 10 MB)
              <input type="file" name="file" required disabled={busy} />
            </label>
            <button type="submit" className="secondary-button" disabled={busy}>Upload file</button>
          </form>
        )}
      </section>
    </>
  )
}
