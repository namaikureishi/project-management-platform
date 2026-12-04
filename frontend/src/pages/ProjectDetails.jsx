import ProjectCard from '../components/ProjectCard'

export default function ProjectDetails({
  project,
  onUpdated,
  onDeleted,
  onBack
}) {
  return (
    <main className="project-details">
      <button onClick={onBack}>
        ← Back to Projects
      </button>

      <h1>Project Details</h1>

      <ProjectCard
        project={project}
        onUpdated={onUpdated}
        onDeleted={onDeleted}
      />
    </main>
  )
}