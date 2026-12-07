import { useEffect, useState } from 'react'
import ProjectProgress from './ProjectProgress'
import UserAvatar from './UserAvatar'

const avatarColors = [
  '#ede9fe',
  '#fce7f3',
  '#fef3c7',
  '#dbeafe',
  '#dcfce7'
]

function getProjectHealth(project, progress) {
  if (!progress) {
    return { label: 'Unknown', type: 'neutral' }
  }

  if (progress.total_tasks === 0) {
    return { label: 'No Tasks', type: 'neutral' }
  }

  if (progress.completed_tasks === progress.total_tasks) {
    return { label: 'Complete', type: 'success' }
  }

  const now = new Date()

  const today = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  )

  const start = project.start_date
    ? Date.parse(`${project.start_date}T00:00:00Z`)
    : null

  const due = project.due_date
    ? Date.parse(`${project.due_date}T00:00:00Z`)
    : null

  if (due !== null && today > due) {
    return { label: 'Overdue', type: 'danger' }
  }

  if (start !== null && today < start) {
    return { label: 'Upcoming', type: 'upcoming' }
  }

  if (
    start === null ||
    due === null ||
    !Number.isFinite(start) ||
    !Number.isFinite(due)
  ) {
    return { label: 'No Schedule', type: 'neutral' }
  }

  const duration = due - start

  const expectedProgress = duration > 0
    ? Math.min(
        100,
        Math.max(0, ((today - start) / duration) * 100)
      )
    : 100

  if (progress.progress < expectedProgress) {
    return { label: 'At Risk', type: 'warning' }
  }

  return { label: 'On Track', type: 'success' }
}

export default function ProjectDashboardCard({ project, onView }) {
  const [members, setMembers] = useState(null)
  const [memberError, setMemberError] = useState(false)
  const [progress, setProgress] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    fetch(`/api/projects/${project.project_id}/members`, {
      signal: controller.signal
    })
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => {
        setMembers(data)
        setMemberError(false)
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          setMemberError(true)
        }
      })

    return () => controller.abort()
  }, [project.project_id])

  function getInitials(name) {
    return name
      .trim()
      .split(/\s+/)
      .map(word => word[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
  }

  function formatDate(value) {
    if (!value) return 'Not set'

    return new Date(`${value}T00:00:00`).toLocaleDateString(
      'en-US',
      {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      }
    )
  }

  const health = getProjectHealth(project, progress)

  return (
    <article className="project-card dashboard-project-card">

      <div className="dashboard-card-top">
        <span
          className={`role-badge role-${project.role.toLowerCase()}`}
        >
          {project.role}
        </span>

        <span className={`health-badge health-${health.type}`}>
          <span className="health-dot"></span>
          {health.label}
        </span>
      </div>

      <div className="dashboard-card-identity">
        <div>
          <h3>{project.project_name}</h3>

          <p className="project-description">
            {project.description || 'No description'}
          </p>
        </div>

        <div className="dashboard-members">
          <div className="avatar-group">

            {members?.slice(0, 4).map(member => (
              <span
                key={member.user_id}
                className="dashboard-member-avatar"
                title={member.name}
                style={{
                  backgroundColor:
                    avatarColors[
                      member.user_id % avatarColors.length
                    ]
                }}
              >
            <UserAvatar key={member.user_id} userId={member.user_id}>
              {getInitials(member.name)}
            </UserAvatar>
            </span>
            ))}

            {members && members.length > 4 && (
              <span className="dashboard-member-avatar extra-avatar">
                +{members.length - 4}
              </span>
            )}

          </div>

          <span className="member-count">
            {memberError
              ? 'Members unavailable'
              : members
                ? `${members.length} ${
                    members.length === 1 ? 'member' : 'members'
                  }`
                : 'Loading...'}
          </span>
        </div>
      </div>

      <div className={`dashboard-card-progress progress-${health.type}`}>
        <ProjectProgress
          projectId={project.project_id}
          compact
          onProgress={setProgress}
        />
      </div>

      <div className="project-dates">
        <div className="date-box">
          <span>Start</span>
          <strong>{formatDate(project.start_date)}</strong>
        </div>

        <div className="date-box">
          <span>Due</span>
          <strong>{formatDate(project.due_date)}</strong>
        </div>
      </div>

      <div className="dashboard-card-footer">
        <button
          className="dashboard-project-link"
          onClick={() => onView(project.project_id)}
        >
          View Project →
        </button>
      </div>

    </article>
  )
}