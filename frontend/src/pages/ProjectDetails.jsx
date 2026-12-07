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

        // One window for the whole page. It is always rendered (so the task
        // list never remounts); while a task page is open its chrome is
        // switched off in CSS and the task's own window shows instead.
        <div
          className={`project-window ${
            taskOpen ? 'is-task-open' : ''
          }`}
        >

          <div className="project-window-bar" aria-hidden="true">
            <span>♡ project_tasks.exe</span>

            <span className="project-window-controls">
              <span>−</span>
              <span>□</span>
              <span>×</span>
            </span>
          </div>

          <div className="project-window-body">

            {!taskOpen && (
            <div className="details-heading">

              <div className="details-title">
                <p className="details-caption">
                  ✧ Project Tasks
                </p>

                <div className="details-title-row">
                  <h1>{project.project_name}</h1>

                  <span
                    className={`role-badge role-${project.role.toLowerCase()}`}
                  >
                    {project.role}
                  </span>
                </div>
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

          </div>
        </div>

      )}

    </main>
  )
}