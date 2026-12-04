import { useState } from 'react'
import ProjectCard from '../components/ProjectCard'
import ProjectMembers from '../components/ProjectMembers'

export default function ProjectDetails({
  project,
  onUpdated,
  onDeleted,
  onBack
}) {
  const [showMembers, setShowMembers] = useState(false)

  return (
    <main className="project-details-page">

      <button
        className="back-button"
        onClick={() => {
          if (showMembers) {
            setShowMembers(false)
          } else {
            onBack()
          }
        }}
      >
        ← {showMembers ? 'Back to Project' : 'Back to Projects'}
      </button>

      {showMembers ? (
        <ProjectMembers
          projectId={project.project_id}
          role={project.role}
        />
      ) : (
        <>
          <div className="details-heading">
            <div>
              <h1>Project Details</h1>
              <p>Manage your project, tasks, and team.</p>
            </div>

            <button
              className="teal-button"
              onClick={() => setShowMembers(true)}
            >
              View Members
            </button>
          </div>

          <ProjectCard
            project={project}
            onUpdated={onUpdated}
            onDeleted={onDeleted}
          />
        </>
      )}

    </main>
  )
}