import { useState } from 'react'
import './TaskDiscussion.css'

function fileName(attachment) {
  const url = attachment.file_url
  if (url.startsWith('gs://')) return url.split('/').at(-1) || 'Download attachment'
  return url
}

function FileIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11" />
      <path d="m7 11 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  )
}

function AttachmentLink({ attachment, base }) {
  const url = attachment.file_url
  const name = fileName(attachment)

  const content = (
    <>
      <span className="attachment-icon"><FileIcon /></span>

      <span className="attachment-info">
        <span className="attachment-name">{name}</span>
        {attachment.file_type && (
          <span className="attachment-type">{attachment.file_type}</span>
        )}
      </span>

      <span className="attachment-download"><DownloadIcon /></span>
    </>
  )

  if (url.startsWith('gs://')) {
    return (
      <a className="attachment-link"
        href={`${base}/attachments/${attachment.attachment_id}/download`}>
        {content}
      </a>
    )
  }

  if (!/^https?:\/\//i.test(url)) {
    return <span className="attachment-link is-plain">{content}</span>
  }

  return (
    <a className="attachment-link" href={url}
      target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  )
}

export default function TaskAttachments({ discussion }) {
  const { base, data, loading, loadError, busy, retry, mutate } = discussion
  const [chosen, setChosen] = useState('')

  function upload(event) {
    event.preventDefault()
    const form = event.currentTarget
    mutate('attachments', { method: 'POST', body: new FormData(form) })
    form.reset()
    setChosen('')
  }

  function remove(attachmentId) {
    if (window.confirm('Remove this attachment?')) {
      mutate(`attachments/${attachmentId}`, { method: 'DELETE' })
    }
  }

  if (loading) {
    return (
      <section className="task-details-card task-attachments">
        <h3>Attachments</h3>
        <p className="discussion-empty" role="status">Loading attachments…</p>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="task-details-card task-attachments">
        <h3>Attachments</h3>
        <p className="discussion-error" role="alert">{loadError}</p>
        <button type="button" className="secondary-button" onClick={retry}>
          Retry
        </button>
      </section>
    )
  }

  const { attachments, can_manage_attachments } = data

  return (
    <section className="task-details-card task-attachments">
      <h3>Attachments</h3>

      {attachments.length === 0 && (
        <p className="discussion-empty">No attachments yet.</p>
      )}

      {attachments.length > 0 && (
        <ul className="attachment-list">
          {attachments.map(attachment => (
            <li className="attachment-item" key={attachment.attachment_id}>
              <AttachmentLink attachment={attachment} base={base} />

              {can_manage_attachments && (
                <button
                  type="button"
                  className="attachment-remove"
                  disabled={busy}
                  aria-label={`Remove attachment ${fileName(attachment)}`}
                  title="Remove attachment"
                  onClick={() => remove(attachment.attachment_id)}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {can_manage_attachments && (
        <form className="attachment-form" onSubmit={upload}>
          <label className="attachment-choose">
            <input
              type="file"
              name="file"
              required
              disabled={busy}
              onChange={event =>
                setChosen(event.target.files?.[0]?.name ?? '')
              }
            />
            <span>{chosen || 'Choose file (up to 10 MB)'}</span>
          </label>

          <button type="submit" className="secondary-button attachment-upload"
            disabled={busy || !chosen}>
            Upload file
          </button>
        </form>
      )}
    </section>
  )
}
