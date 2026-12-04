import { useState } from 'react'

export default function CreateProject({ onCreated, onCancel }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Member')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (startDate && dueDate && dueDate < startDate) {
      setError('Due date cannot be earlier than start date')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          project_name: name,
          description,
          start_date: startDate || null,
          due_date: dueDate || null,
          invite_email: inviteEmail,
          invite_role: inviteRole
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to create project')
      }

      onCreated(data)

      setName('')
      setDescription('')
      setStartDate('')
      setDueDate('')
      setInviteEmail('')
      setInviteRole('Member')
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="create-project">
      <p className="form-instructions">
        Required fields are marked with an asterisk
        <span className="required-mark">*</span>
      </p>

      <form
        className="create-project-form"
        onSubmit={handleSubmit}
      >
        <div className="form-field">
          <label htmlFor="project-name">
            Project Name
            <span className="required-mark">*</span>
          </label>

          <input
            id="project-name"
            placeholder="Enter project name"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            maxLength={200}
          />
        </div>

        <div className="form-field">
          <label htmlFor="project-description">
            Description
          </label>

          <textarea
            id="project-description"
            placeholder="Describe your project..."
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={3}
          />
        </div>

        <div className="form-field">
          <h3 className="form-section-title">Details</h3>

          <div className="project-details-fields">

            <div className="detail-field">
              <label htmlFor="invite-email">
                Add Project Member
              </label>

              <input
                id="invite-email"
                type="email"
                placeholder="example@gmail.com"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
              />
            </div>

            <div className="detail-field">
              <label htmlFor="invite-role">Role</label>

              <select
                id="invite-role"
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value)}
              >
                <option value="Manager">Manager</option>
                <option value="Member">Member</option>
                <option value="Viewer">Viewer</option>
              </select>
            </div>

            <div className="detail-field">
              <label htmlFor="start-date">Start Date</label>

              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
              />
            </div>

            <div className="detail-field">
              <label htmlFor="due-date">Due Date</label>

              <input
                id="due-date"
                type="date"
                value={dueDate}
                min={startDate || undefined}
                onChange={e => setDueDate(e.target.value)}
              />
            </div>

          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="primary-button"
            disabled={loading || !name.trim()}
          >
            {loading ? 'Creating...' : 'Add'}
          </button>
        </div>
      </form>
    </section>
  )
}