import { useEffect, useState } from 'react'

function ProjectMembers({ projectId, role }) {
  const [members, setMembers] = useState([])
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState('Member')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const isOwner = role === 'Owner'
  const endpoint = `/api/projects/${projectId}/members`

  useEffect(() => {
    fetch(endpoint)
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(setMembers)
      .catch(() => setError('Unable to retrieve members'))
  }, [endpoint])

  async function addMember(event) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email,
          role: newRole
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error)
      }

      setMembers(previous => [...previous, data])
      setEmail('')
      setNewRole('Member')
    } catch (error) {
      setError(error.message || 'Unable to add member')
    } finally {
      setBusy(false)
    }
  }

  async function updateRole(memberId, updatedRole) {
    setError('')
    setBusy(true)

    try {
      const response = await fetch(`${endpoint}/${memberId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          role: updatedRole
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error)
      }

      setMembers(previous =>
        previous.map(member =>
          member.user_id === memberId
            ? { ...member, role: updatedRole }
            : member
        )
      )
    } catch (error) {
      setError(error.message || 'Unable to update role')
    } finally {
      setBusy(false)
    }
  }

  async function removeMember(memberId) {
    if (!window.confirm('Remove this member from the project?')) {
      return
    }

    setError('')
    setBusy(true)

    try {
      const response = await fetch(`${endpoint}/${memberId}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error)
      }

      setMembers(previous =>
        previous.filter(member => member.user_id !== memberId)
      )
    } catch (error) {
      setError(error.message || 'Unable to remove member')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h3>Project Members</h3>

      {error && <p>{error}</p>}

      {members.map(member => (
        <div key={member.user_id}>
          <p>{member.name} — {member.email}</p>

          {isOwner && member.role !== 'Owner' ? (
            <>
              <select
                value={member.role}
                disabled={busy}
                onChange={event =>
                  updateRole(member.user_id, event.target.value)
                }
              >
                <option value="Manager">Manager</option>
                <option value="Member">Member</option>
                <option value="Viewer">Viewer</option>
              </select>

              <button
                disabled={busy}
                onClick={() => removeMember(member.user_id)}
              >
                Remove
              </button>
            </>
          ) : (
            <p>Role: {member.role}</p>
          )}
        </div>
      ))}

      {isOwner && (
        <form onSubmit={addMember}>
          <h4>Add Member</h4>

          <input
            type="email"
            placeholder="Enter user's email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
          />

          <select
            value={newRole}
            onChange={event => setNewRole(event.target.value)}
          >
            <option value="Manager">Manager</option>
            <option value="Member">Member</option>
            <option value="Viewer">Viewer</option>
          </select>

          <button type="submit" disabled={busy}>
            Add Member
          </button>
        </form>
      )}
    </section>
  )
}

export default ProjectMembers