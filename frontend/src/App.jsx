import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [projects, setProjects] = useState([])

  useEffect(() => {
    fetch('/api/projects')
      .then(response => response.json())
      .then(data => setProjects(data))
      .catch(error => console.error(error))
  }, [])

  return (
    <main>
      <h1>Project Management Platform</h1>
      <h2>Projects</h2>

      {projects.map(project => (
        <div key={project.project_id}>
          <h3>{project.project_name}</h3>
          <p>{project.description}</p>
        </div>
      ))}
    </main>
  )
}

export default App