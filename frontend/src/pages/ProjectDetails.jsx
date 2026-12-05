import { useState } from 'react'
import ProjectCard from '../components/ProjectCard'
import ProjectMembers from '../components/ProjectMembers'
import TaskList from '../components/TaskList'

export default function ProjectDetails({
  project,
  onUpdated,
  onDeleted,
  onBack
}) {
  const [showMembers, setShowMembers] = useState(false)
  const [progressVersion, setProgressVersion] = useState(0)
  // True while a single task's page is open inside the task list.
  const [taskOpen, setTaskOpen] = useState(false)

  return (
    <main className="project-details-page">

      {!taskOpen && (
        <button
          type="button"
          className="back-button"
          onClick={() =>
            showMembers
              ? setShowMembers(false)
              : onBack()
          }
        >
          ← {showMembers ? 'Back to Project' : 'Back to Projects'}
        </button>
      )}

      {showMembers ? (

        <ProjectMembers
          projectId={project.project_id}
          role={project.role}
        />

      ) : (

        <>
          {!taskOpen && (
          <div className="details-heading">

            <div>
              <h1>Project tasks</h1>
              <p>{project.project_name}</p>
            </div>

            <button
              type="button"
              className="teal-button"
              onClick={() => setShowMembers(true)}
            >
              View Members
            </button>

          </div>
          )}

          {!taskOpen && (
          <details className="project-overview" open>

            <summary>Project Overview</summary>

            <ProjectCard
              project={project}
              onUpdated={onUpdated}
              onDeleted={onDeleted}
              progressVersion={progressVersion}
              summaryOnly
            />

          </details>
          )}

          <section className="project-task-board">

            <TaskList
              key={project.project_id}
              projectId={project.project_id}
              role={project.role}
              onTaskViewChange={setTaskOpen}
              onTasksChanged={() =>
                setProgressVersion(previous => previous + 1)
              }
            />

          </section>
        </>

      )}

    </main>
  )
}