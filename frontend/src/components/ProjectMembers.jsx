import { useEffect, useState } from 'react'
import UserAvatar from './UserAvatar'

function ProjectMembers({ projectId, role }) {
  const [members, setMembers] = useState([])
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState('Member')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('All roles')

  const isOwner = role === 'Owner'
  const endpoint = `/api/projects/${projectId}/members`

  const filteredMembers = members.filter(member => {
    const query = search.trim().toLowerCase()

    const matchesSearch =
      member.name.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query)

    const matchesRole =
      roleFilter === 'All roles' || member.role === roleFilter

    return matchesSearch && matchesRole
  })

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
    <section className="members-section">

      <div className="project-window members-window">

        <div className="project-window-bar" aria-hidden="true">
          <span>♡ members.exe</span>

          <span className="project-window-controls">
            <span>−</span>
            <span>□</span>
            <span>×</span>
          </span>
        </div>

        <div className="project-window-body">

      <div className="members-heading">
        <p className="details-caption">✧ Project Members</p>
        <h2>View Members</h2>
        <p className="members-subtitle">
          Manage access and roles for everyone in this project.
        </p>
      </div>

      <div className="members-toolbar">
        <input
          className="member-search"
          type="search"
          aria-label="Search members"
          placeholder="Search members..."
          value={search}
          onChange={event => setSearch(event.target.value)}
        />

        <select
          className="role-filter"
          aria-label="Filter by role"
          value={roleFilter}
          onChange={event => setRoleFilter(event.target.value)}
        >
          <option>All roles</option>
          <option>Owner</option>
          <option>Manager</option>
          <option>Member</option>
          <option>Viewer</option>
        </select>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="members-list">

        <div className="members-list-header">
          <span>Project members · {members.length}</span>
          <span>Role</span>
          <span></span>
        </div>

        {filteredMembers.length === 0 && (
          <p className="members-empty">
            No matching members.
          </p>
        )}

        {filteredMembers.map(member => {
          const initials = member.name
            .trim()
            .split(/\s+/)
            .map(word => word[0])
            .slice(0, 2)
            .join('')
            .toUpperCase()

          return (
            <div
              className="member-row"
              key={member.user_id}
            >
              <div className="member-identity">

                <div
                  className={`member-avatar tone-${member.user_id % 3}`}
                  aria-hidden="true"
                >
                  <UserAvatar key={member.user_id} userId={member.user_id}>
                    {initials}
                  </UserAvatar>
                </div>

                <div className="member-info">
                  <span className="member-name">
                    {member.name}
                  </span>

                  <span className="member-email">
                    {member.email}
                  </span>
                </div>

              </div>

              <span
                className={`role-badge role-${member.role.toLowerCase()}`}
              >
                {member.role}
              </span>

              <div className="member-actions">
                {isOwner && member.role !== 'Owner' && (
                  <details className="member-menu">
                    <summary
                      aria-label={`Manage ${member.name}`}
                    >
                      ⋯
                    </summary>

                    <div className="member-menu-content">
                      <label>
                        Edit Role

                        <select
                          value={member.role}
                          disabled={busy}
                          onChange={event =>
                            updateRole(
                              member.user_id,
                              event.target.value
                            )
                          }
                        >
                          <option value="Manager">
                            Manager
                          </option>
                          <option value="Member">
                            Member
                          </option>
                          <option value="Viewer">
                            Viewer
                          </option>
                        </select>
                      </label>

                      <button
                        type="button"
                        className="remove-member-button"
                        disabled={busy}
                        onClick={() =>
                          removeMember(member.user_id)
                        }
                      >
                        Remove Member
                      </button>
                    </div>

                  </details>
                )}
              </div>

            </div>
          )
        })}
      </div>

      {isOwner && (
        <form
          className="add-member-form"
          onSubmit={addMember}
        >
          <h3>Add Member</h3>

          <div className="add-member-fields">
            <input
              type="email"
              aria-label="Member email"
              placeholder="Enter user's email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
              disabled={busy}
            />

            <select
              aria-label="New member role"
              value={newRole}
              disabled={busy}
              onChange={event => setNewRole(event.target.value)}
            >
              <option value="Manager">Manager</option>
              <option value="Member">Member</option>
              <option value="Viewer">Viewer</option>
            </select>

            <button
              type="submit"
              className="primary-button"
              disabled={busy}
            >
              Add Member
            </button>
          </div>
        </form>
      )}

        </div>
      </div>

    </section>
  )
}

export default ProjectMembers