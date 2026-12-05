import { useEffect, useRef } from 'react'
import './TaskModal.css'

export default function DeleteTaskModal({
  task,
  busy,
  error,
  onConfirm,
  onCancel
}) {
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
      className="delete-task-modal"
      aria-labelledby="delete-task-title"
      onCancel={event => {
        event.preventDefault()

        if (!busy) {
          onCancel()
        }
      }}
    >
      <div className="delete-modal-heading">
        <h2 id="delete-task-title">
          Delete Task?
        </h2>

        <div className="delete-warning-icon">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.3 3.9 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        </div>
      </div>

      <p className="delete-modal-description">
        Are you sure you want to delete
        <strong> {task.title}</strong>?
        This task and its subtasks will be permanently
        deleted. This action cannot be undone.
      </p>

      {error && (
        <p className="task-modal-error" role="alert">
          {error}
        </p>
      )}

      <div className="delete-modal-actions">
        <button
          type="button"
          className="confirm-delete-button"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? 'Deleting...' : 'Delete'}
        </button>

        <button
          type="button"
          className="delete-cancel-button"
          disabled={busy}
          onClick={onCancel}
          autoFocus
        >
          Cancel
        </button>
      </div>
    </dialog>
  )
}