import { useEffect, useRef, useState } from 'react'
import './TaskModal.css'

export default function InviteUserModal({
  projects,
  onInvited,
  onCancel
}) {
  const dialogRef = useRef(null)

  const ownedProjects = projects.filter(
    project => project.role === 'Owner'
  )

  const [email, setEmail] = useState('')
  const [projectId, setProjectId] = useState(
    ownedProjects[0]?.project_id ?? ''
  )
  const [role, setRole] = useState('Member')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  async function handleInvite(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const response = await fetch(
        `/api/projects/${projectId}/members`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: email.trim(),
            role
          })
        }
      )

      const data = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(
          data?.error || 'Unable to add project member'
        )
      }

      onInvited()
    } catch (error) {
      setError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="task-modal invite-user-modal"
      aria-labelledby="invite-user-title"
      onCancel={event => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <div className="task-modal-heading">
        <h2 id="invite-user-title">Invite User</h2>

        <button
          type="button"
          className="task-modal-close"
          aria-label="Close"
          disabled={busy}
          onClick={onCancel}
        >
          ×
        </button>
      </div>

      <p className="task-modal-description">
        Invite an existing user to collaborate with you.
      </p>

      <form onSubmit={handleInvite}>
        <fieldset disabled={busy}>

          <label className="task-modal-field">
            Email address

            <input
              type="email"
              value={email}
              placeholder="example@gmail.com"
              onChange={event =>
                setEmail(event.target.value)
              }
              required
            />
          </label>

          <label className="task-modal-field">
            Add to project

            <select
              value={projectId}
              onChange={event =>
                setProjectId(event.target.value)
              }
              required
            >
              {ownedProjects.length === 0 && (
                <option value="">
                  No owned projects
                </option>
              )}

              {ownedProjects.map(project => (
                <option
                  key={project.project_id}
                  value={project.project_id}
                >
                  {project.project_name}
                </option>
              ))}
            </select>
          </label>

          <label className="task-modal-field">
            Role

            <select
              value={role}
              onChange={event =>
                setRole(event.target.value)
              }
            >
              <option value="Manager">Manager</option>
              <option value="Member">Member</option>
              <option value="Viewer">Viewer</option>
            </select>
          </label>

          {error && (
            <p className="task-modal-error" role="alert">
              {error}
            </p>
          )}

          <div className="task-modal-actions">

            <button
              type="button"
              className="task-modal-cancel"
              onClick={onCancel}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={
                busy ||
                !email.trim() ||
                !projectId
              }
            >
              {busy ? 'Inviting...' : 'Invite'}
            </button>

          </div>

        </fieldset>
      </form>
    </dialog>
  )
}