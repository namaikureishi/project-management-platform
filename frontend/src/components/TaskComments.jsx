import './TaskDiscussion.css'
import UserAvatar from './UserAvatar.jsx'

const avatarColors = [
  '#211b38',
  '#8064f5',
  '#28b67a',
  '#3b82f6',
  '#374151',
  '#e98a45'
]

function initials(name) {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0])
    .join('')
    .toUpperCase()
}

// Database datetimes come back without a timezone and are stored in UTC.
function parseDbTime(value) {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value)
  return new Date(hasZone ? value : `${value.replace(' ', 'T')}Z`)
}

// "Just now", "2 hours ago", "Yesterday", or "Dec 3"
function timeAgo(value) {
  if (!value) return ''
  const date = parseDbTime(value)
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))

  if (seconds < 60) return 'Just now'

  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`

  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' })
  })
}

export default function TaskComments({ discussion }) {
  const { data, loading, loadError, busy, actionError, retry, mutate } = discussion

  function add(event) {
    event.preventDefault()
    const form = event.currentTarget
    const body = Object.fromEntries(new FormData(form))
    mutate('comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    form.reset()
  }

  function remove(commentId) {
    if (window.confirm('Delete this comment?')) {
      mutate(`comments/${commentId}`, { method: 'DELETE' })
    }
  }

  if (loading) {
    return (
      <section className="task-details-card">
        <h3>Activity &amp; comments</h3>
        <p className="discussion-empty" role="status">Loading comments…</p>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="task-details-card">
        <h3>Activity &amp; comments</h3>
        <p className="discussion-error" role="alert">{loadError}</p>
        <button type="button" className="secondary-button" onClick={retry}>
          Retry
        </button>
      </section>
    )
  }

  const { comments, can_comment } = data

  return (
    <section className="task-details-card">
      <h3>Activity &amp; comments</h3>

      {actionError && (
        <p className="discussion-error" role="alert">{actionError}</p>
      )}

      {comments.length === 0 && (
        <p className="discussion-empty">No comments yet.</p>
      )}

      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map(comment => (
            <li className="comment" key={comment.comment_id}>
              <div
                className="comment-avatar"
                aria-hidden="true"
                style={{
                  backgroundColor:
                    avatarColors[comment.user_id % avatarColors.length]
                }}
              >
              <UserAvatar key={comment.user_id} userId={comment.user_id}>
              <div className="comment-avatar" aria-hidden="true">
                {initials(comment.author)}
              </UserAvatar>              </div>

              <div className="comment-body">
                <div className="comment-meta">
                  <strong className="comment-author">{comment.author}</strong>

                  <span className="comment-time">
                    {timeAgo(comment.created_at)}
                  </span>

                  {comment.can_delete && (
                    <button
                      type="button"
                      className="comment-delete"
                      disabled={busy}
                      aria-label={`Delete comment by ${comment.author}`}
                      onClick={() => remove(comment.comment_id)}
                    >
                      Delete
                    </button>
                  )}
                </div>

                <p className="comment-text">{comment.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {can_comment && (
        <form className="comment-form" onSubmit={add}>
          <div className="comment-avatar comment-avatar-you" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
            </svg>
          </div>

          <textarea
            name="content"
            aria-label="Write a comment"
            placeholder="Write a comment…"
            required
            maxLength={2000}
            rows={2}
            disabled={busy}
          />

          <button type="submit" className="comment-post-button" disabled={busy}>
            Post
          </button>
        </form>
      )}
    </section>
  )
}