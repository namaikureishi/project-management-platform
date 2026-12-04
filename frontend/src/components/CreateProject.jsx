import { useState } from 'react'

export default function CreateProject({ onCreated }) {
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
    <section>
      <h2>Create Project</h2>

      <form onSubmit={handleSubmit}>
        <div>
          <label>
            Project Name
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              required
              maxLength={200}
            />
          </label>
        </div>

        <div>
          <label>
            Description
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </label>
        </div>

        <div>
          <label>
            Start Date
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
            />
          </label>
        </div>

        <div>
          <label>
            Due Date
            <input
              type="date"
              value={dueDate}
              min={startDate || undefined}
              onChange={e => setDueDate(e.target.value)}
            />
          </label>
        </div>

        <h3>Invite a Member (Optional)</h3>

        <div>
          <label>
            Member Email
            <input
              type="email"
              placeholder="Enter member's email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
            />
          </label>
        </div>

        <div>
          <label>
            Role
            <select
              value={inviteRole}
              onChange={e => setInviteRole(e.target.value)}
            >
              <option value="Manager">Manager</option>
              <option value="Member">Member</option>
              <option value="Viewer">Viewer</option>
            </select>
          </label>
        </div>

        <button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create Project'}
        </button>

        {error && <p>{error}</p>}
      </form>
    </section>
  )
}