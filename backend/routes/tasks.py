from datetime import datetime
from flask import Blueprint, jsonify, request, session

from db import get_connection  # adjust to match your db.py

tasks_bp = Blueprint('tasks', __name__)

VALID_STATUSES = {'To Do', 'In Progress', 'In Review', 'Done'}


def current_user_id():
    return session.get('user_id')


def is_member(cursor, user_id, project_id):
    cursor.execute(
        'SELECT 1 FROM Belongs_to WHERE user_id = %s AND project_id = %s',
        (user_id, project_id)
    )
    return cursor.fetchone() is not None


def task_project_id(cursor, task_id):
    cursor.execute('SELECT project_id FROM Task WHERE task_id = %s', (task_id,))
    row = cursor.fetchone()
    return row['project_id'] if row else None


def fetch_task(cursor, task_id):
    cursor.execute('SELECT * FROM Task WHERE task_id = %s', (task_id,))
    return cursor.fetchone()


@tasks_bp.get('/api/projects/<int:project_id>/tasks')
def list_tasks(project_id):
    user_id = current_user_id()
    if not user_id:
        return jsonify(error='Not logged in'), 401

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)  # pymysql: use DictCursor instead
        if not is_member(cursor, user_id, project_id):
            return jsonify(error='Project not found'), 404

        cursor.execute(
            'SELECT * FROM Task WHERE project_id = %s ORDER BY created_at',
            (project_id,)
        )
        return jsonify(cursor.fetchall())
    finally:
        conn.close()


@tasks_bp.post('/api/projects/<int:project_id>/tasks')
def create_task(project_id):
    user_id = current_user_id()
    if not user_id:
        return jsonify(error='Not logged in'), 401

    data = request.get_json(silent=True) or {}
    title = (data.get('title') or '').strip()
    status = data.get('status', 'To Do')

    if not title:
        return jsonify(error='Title is required'), 400
    if status not in VALID_STATUSES:
        return jsonify(error='Invalid status'), 400

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        if not is_member(cursor, user_id, project_id):
            return jsonify(error='Project not found'), 404

        cursor.execute(
            '''INSERT INTO Task (project_id, title, description, created_at, status)
               VALUES (%s, %s, %s, %s, %s)''',
            (project_id, title, data.get('description'), datetime.now(), status)
        )
        conn.commit()
        return jsonify(fetch_task(cursor, cursor.lastrowid)), 201
    finally:
        conn.close()


@tasks_bp.patch('/api/tasks/<int:task_id>')
def update_task(task_id):
    user_id = current_user_id()
    if not user_id:
        return jsonify(error='Not logged in'), 401

    data = request.get_json(silent=True) or {}

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        project_id = task_project_id(cursor, task_id)
        if project_id is None or not is_member(cursor, user_id, project_id):
            return jsonify(error='Task not found'), 404

        fields, values = [], []

        if 'title' in data:
            title = (data['title'] or '').strip()
            if not title:
                return jsonify(error='Title is required'), 400
            fields.append('title = %s')
            values.append(title)

        for column in ('description', 'priority', 'category', 'start_date', 'due_date'):
            if column in data:
                fields.append(f'{column} = %s')  # column names come from the tuple, not the user
                values.append(data[column])

        if 'status' in data:
            if data['status'] not in VALID_STATUSES:
                return jsonify(error='Invalid status'), 400
            fields.append('status = %s')
            values.append(data['status'])
            # completed_at follows status
            fields.append('completed_at = %s')
            values.append(datetime.now() if data['status'] == 'Done' else None)

        if not fields:
            return jsonify(error='Nothing to update'), 400

        cursor.execute(
            f'UPDATE Task SET {", ".join(fields)} WHERE task_id = %s',
            (*values, task_id)
        )
        conn.commit()
        return jsonify(fetch_task(cursor, task_id))
    finally:
        conn.close()


@tasks_bp.delete('/api/tasks/<int:task_id>')
def delete_task(task_id):
    user_id = current_user_id()
    if not user_id:
        return jsonify(error='Not logged in'), 401

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        project_id = task_project_id(cursor, task_id)
        if project_id is None or not is_member(cursor, user_id, project_id):
            return jsonify(error='Task not found'), 404

        cursor.execute('DELETE FROM Task WHERE task_id = %s', (task_id,))
        conn.commit()
        return jsonify(success=True)
    finally:
        conn.close()


# ---------- Subtasks ----------

@tasks_bp.post('/api/tasks/<int:task_id>/subtasks')
def create_subtask(task_id):
    user_id = current_user_id()
    if not user_id:
        return jsonify(error='Not logged in'), 401

    title = ((request.get_json(silent=True) or {}).get('title') or '').strip()
    if not title:
        return jsonify(error='Title is required'), 400

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        project_id = task_project_id(cursor, task_id)
        if project_id is None or not is_member(cursor, user_id, project_id):
            return jsonify(error='Task not found'), 404

        # Subtask's key is (task_id, subtask_id), so number them per task
        cursor.execute(
            'SELECT COALESCE(MAX(subtask_id), 0) + 1 AS next_id FROM Subtask WHERE task_id = %s',
            (task_id,)
        )
        next_id = cursor.fetchone()['next_id']

        cursor.execute(
            '''INSERT INTO Subtask (task_id, subtask_id, title, created_at, is_completed)
               VALUES (%s, %s, %s, %s, FALSE)''',
            (task_id, next_id, title, datetime.now())
        )
        conn.commit()
        cursor.execute(
            'SELECT * FROM Subtask WHERE task_id = %s AND subtask_id = %s',
            (task_id, next_id)
        )
        return jsonify(cursor.fetchone()), 201
    finally:
        conn.close()


@tasks_bp.patch('/api/tasks/<int:task_id>/subtasks/<int:subtask_id>')
def toggle_subtask(task_id, subtask_id):
    user_id = current_user_id()
    if not user_id:
        return jsonify(error='Not logged in'), 401

    data = request.get_json(silent=True) or {}
    if 'is_completed' not in data:
        return jsonify(error='is_completed is required'), 400

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        project_id = task_project_id(cursor, task_id)
        if project_id is None or not is_member(cursor, user_id, project_id):
            return jsonify(error='Task not found'), 404

        cursor.execute(
            'UPDATE Subtask SET is_completed = %s WHERE task_id = %s AND subtask_id = %s',
            (bool(data['is_completed']), task_id, subtask_id)
        )
        conn.commit()
        cursor.execute(
            'SELECT * FROM Subtask WHERE task_id = %s AND subtask_id = %s',
            (task_id, subtask_id)
        )
        row = cursor.fetchone()
        if not row:
            return jsonify(error='Subtask not found'), 404
        return jsonify(row)
    finally:
        conn.close()