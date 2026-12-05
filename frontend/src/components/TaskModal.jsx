import { useEffect, useId, useRef, useState } from 'react'
import './TaskModal.css'

const PRIORITIES = ['Low', 'Medium', 'High']
const QUICK_LABELS = ['Needs review', 'Needs feedback', 'Blocked', 'Demo']

export default function TaskModal({
  task = null,
  members = [],
  categorySuggestions = [],
  canAssign = false,
  busy = false,
  error = '',
  projects = [],
  selectedProjectId,
  onProjectChange,
  currentUserId,
  onSubmit,
  onCancel
}) {
  const dialogRef = useRef(null)
  const labelsRef = useRef(null)
  const categoryListId = useId()
  const [validationError, setValidationError] = useState('')

  const isEditing = Boolean(task)

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  function addQuickLabel(event) {
    const label = event.target.value
    const field = labelsRef.current
    if (!label || !field) return

    const existing = field.value.split('\n').map(value => value.trim()).filter(Boolean)
    if (!existing.some(value => value.toLowerCase() === label.toLowerCase())) {
      field.value = [...existing, label].join('\n')
    }
    event.target.value = ''
  }

  function handleSubmit(event) {
    event.preventDefault()
    setValidationError('')

    const fields = new FormData(event.currentTarget)

    const title = fields.get('title').trim()
    const startDate = fields.get('start_date') || null
    const dueDate = fields.get('due_date') || null

    if (!title) {
      setValidationError('Enter a task name.')
      return
    }

    if (!isEditing && projects.length > 0 && !selectedProjectId) {
      setValidationError('Select a project.')
      return
    }

    if (startDate && dueDate && dueDate < startDate) {
      setValidationError(
        'Due date cannot be earlier than start date.'
      )
      return
    }

    const labelInput = fields.get('labels')
    const labels = labelInput.split('\n').map(label => label.trim()).filter(Boolean)

    if (labels.some(label => label.length > 100)) {
      setValidationError('Each label can have up to 100 characters.')
      return
    }

    const values = {
      title,
      description: fields.get('description').trim(),
      start_date: startDate,
      due_date: dueDate,
      priority: fields.get('priority') || null,
      category: fields.get('category').trim() || null
    }

    if (!isEditing || labelInput !== (task.labels ?? []).join('\n')) {
      values.labels = labels
    }

    if (canAssign && fields.has('assignee_id')) {
      const assigneeId = fields.get('assignee_id')
        ? Number(fields.get('assignee_id'))
        : null

      if (!isEditing || assigneeId !== task.assignee_id) {
        values.assignee_id = assigneeId
      }
    }

    onSubmit(values)
  }

  return (
    <dialog
      ref={dialogRef}
      className="task-modal"
      aria-labelledby="task-modal-title"
      onCancel={event => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <div className="task-modal-heading">

        <h2 id="task-modal-title">
          {isEditing ? 'Edit a Task' : 'Add a Task'}
        </h2>

        <button
          type="button"
          className="task-modal-close"
          onClick={onCancel}
          disabled={busy}
          aria-label="Close"
        >
          ×
        </button>

      </div>

      <p className="task-modal-description">
        Required fields are marked with an asterisk
        <span className="required-mark">*</span>
      </p>

      <form onSubmit={handleSubmit}>
        <fieldset disabled={busy}>

          <label className="task-modal-field">

            <span>
              Task Name
              <span className="required-mark">*</span>
            </span>

            <input
              name="title"
              defaultValue={task?.title || ''}
              placeholder="Enter task name"
              maxLength={200}
              required
            />

          </label>

          <label className="task-modal-field">
            Description

            <textarea
              name="description"
              defaultValue={task?.description || ''}
              placeholder="Enter task description..."
              rows={3}
            />

          </label>

          {/* Project selection for personal dashboard */}

          {!isEditing && projects.length > 0 && (
            <label className="task-modal-field">

              <span>
                Project
                <span className="required-mark">*</span>
              </span>

              <select
                value={selectedProjectId ?? ''}
                onChange={event => {
                  setValidationError('')
                  onProjectChange(event.target.value)
                }}
                required
              >

                {projects.map(project => (
                  <option
                    key={project.project_id}
                    value={project.project_id}
                  >
                    {project.project_name}
                  </option>
                ))}

              </select>

            </label>
          )}

          <h3 className="task-modal-details-title">
            Details
          </h3>

          <div className="task-modal-details">

            {canAssign && (
              <label className="task-detail-row">

                <span>Assignee</span>

                <select
                  key={selectedProjectId ?? task?.task_id}
                  name="assignee_id"
                  defaultValue={
                    isEditing
                      ? task?.assignee_id ?? ''
                      : members.some(member =>
                          member.role !== 'Viewer' &&
                          String(member.user_id) ===
                            String(currentUserId)
                        )
                        ? currentUserId
                        : ''
                  }
                >

                  <option value="">
                    Unassigned
                  </option>

                  {task?.assignee_id != null &&
                    !members.some(member =>
                      member.user_id === task.assignee_id
                    ) && (
                      <option value={task.assignee_id}>
                        {task.assignee_name || 'Current assignee'}
                      </option>
                    )}

                  {members
                    .filter(member =>
                      member.role !== 'Viewer' ||
                      member.user_id === task?.assignee_id
                    )
                    .map(member => (
                      <option
                        key={member.user_id}
                        value={member.user_id}
                      >
                        {member.name}
                      </option>
                    ))}

                </select>

              </label>
            )}

            <label className="task-detail-row">

              <span>Start date</span>

              <input
                type="date"
                name="start_date"
                defaultValue={task?.start_date || ''}
              />

            </label>

            <label className="task-detail-row">

              <span>Due date</span>

              <input
                type="date"
                name="due_date"
                defaultValue={task?.due_date || ''}
              />

            </label>

            <label className="task-detail-row">

              <span>Priority</span>

              <select
                name="priority"
                defaultValue={task?.priority || ''}
              >

                <option value="">
                  None
                </option>

                {PRIORITIES.map(priority => (
                  <option
                    key={priority}
                    value={priority}
                  >
                    {priority}
                  </option>
                ))}

              </select>

            </label>

            <label className="task-detail-row">

              <span>Category</span>

              <input
                name="category"
                defaultValue={task?.category || ''}
                list={categoryListId}
                placeholder="Select or type a category"
                maxLength={50}
              />

              <datalist id={categoryListId}>
                {categorySuggestions.map(category => (
                  <option key={category} value={category} />
                ))}
              </datalist>

            </label>

            <label className="task-detail-row">
              <span>Labels</span>
              <textarea
                ref={labelsRef}
                name="labels"
                rows={2}
                defaultValue={(task?.labels ?? []).join('\n')}
                placeholder="One label per line"
              />
            </label>

            <label className="task-detail-row">
              <span>Quick labels</span>
              <select defaultValue="" onChange={addQuickLabel} disabled={busy}>
                <option value="">Add a label</option>
                {QUICK_LABELS.map(label => (
                  <option key={label} value={label}>{label}</option>
                ))}
              </select>
            </label>

          </div>

          {!isEditing && projects.length > 0 && (
            <p className="task-modal-description">
              Only tasks assigned to you will appear
              on your personal dashboard.
            </p>
          )}

          {(validationError || error) && (
            <p className="task-modal-error" role="alert">
              {validationError || error}
            </p>
          )}

          <div className="task-modal-actions">

            <button
              type="button"
              className="task-modal-cancel"
              onClick={onCancel}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={busy}
            >
              {busy
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Add'}
            </button>

          </div>

        </fieldset>
      </form>

    </dialog>
  )
}