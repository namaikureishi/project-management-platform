import os
from io import BytesIO
from mimetypes import guess_type
from datetime import date, datetime
from decimal import Decimal
from functools import wraps
from uuid import uuid4

from flask import Blueprint, current_app, jsonify, request, send_file, session
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.utils import secure_filename

from db import get_connection

tasks_bp = Blueprint("tasks", __name__)

STATUSES = ("To Do", "In Progress", "In Review", "Done")
PRIORITIES = ("Low", "Medium", "High")
MANAGE_ROLES = ("Owner", "Manager")
WRITE_ROLES = ("Owner", "Manager", "Member")

SORTS = {
    "created_at": "t.created_at",
    "title": "t.title",
    "due_date": "t.due_date IS NULL, t.due_date",
    "start_date": "t.start_date IS NULL, t.start_date",
    "category": "t.category IS NULL, t.category",
    "priority": (
        "CASE t.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 "
        "WHEN 'Low' THEN 3 ELSE 4 END"
    ),
}

class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


@tasks_bp.errorhandler(ApiError)
def handle_api_error(error):
    return jsonify({"error": error.message}), error.status


def db_route(fn):
    """Require login, open a connection, commit on success, roll back on error.

    The wrapped function receives (cursor, user_id, *url_args).
    """
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user_id = session.get("user_id")
        if user_id is None:
            raise ApiError("Not authenticated", 401)

        connection = get_connection()
        try:
            with connection.cursor() as cursor:
                result = fn(cursor, user_id, *args, **kwargs)
            connection.commit()
            return result
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    return wrapper


def clean(row):
    """Make a DB row JSON-friendly (ISO dates, floats instead of Decimals)."""
    out = {}
    for key, value in row.items():
        if isinstance(value, (date, datetime)):
            out[key] = value.isoformat()
        elif isinstance(value, Decimal):
            out[key] = float(value)
        else:
            out[key] = value
    return out


def clean_subtask(row):
    row = clean(row)
    row["is_completed"] = bool(row["is_completed"])
    return row


def get_json():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Invalid request")
    return data


# -------------------------------------------------------------- validation

def clean_text(value, field, max_len, required=False):
    if value is None:
        if required:
            raise ApiError(f"{field} is required")
        return None
    if not isinstance(value, str):
        raise ApiError(f"{field} must be text")
    value = value.strip()
    if not value:
        if required:
            raise ApiError(f"{field} is required")
        return None
    if max_len and len(value) > max_len:
        raise ApiError(f"{field} is too long (max {max_len} characters)")
    return value


def parse_date(value, field):
    if value in (None, ""):
        return None
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ApiError(f"{field} must be a date (YYYY-MM-DD)")


def check_dates(start, due):
    if start and due and due < start:
        raise ApiError("due_date cannot be before start_date")


def clean_labels(value):
    if not isinstance(value, list):
        raise ApiError("labels must be a list")
    labels = []
    for item in value:
        label = clean_text(item, "label", 100)
        # Column collation is case-insensitive, so dedupe the same way.
        if label and label.lower() not in [l.lower() for l in labels]:
            labels.append(label)
    return labels


def validate_task_fields(data, creating):
    """Return {column: value} for the task columns present in the request."""
    fields = {}

    if creating or "title" in data:
        fields["title"] = clean_text(data.get("title"), "title", 200, required=True)
    if "description" in data:
        fields["description"] = clean_text(data["description"], "description", None)
    if "category" in data:
        fields["category"] = clean_text(data["category"], "category", 50)
    if "status" in data:
        if data["status"] not in STATUSES:
            raise ApiError("Invalid status")
        fields["status"] = data["status"]
    if "priority" in data:
        priority = data["priority"] or None
        if priority is not None and priority not in PRIORITIES:
            raise ApiError("Invalid priority")
        fields["priority"] = priority
    if "start_date" in data:
        fields["start_date"] = parse_date(data["start_date"], "start_date")
    if "due_date" in data:
        fields["due_date"] = parse_date(data["due_date"], "due_date")

    return fields


# ------------------------------------------------------------- permissions

def get_role(cursor, user_id, project_id):
    cursor.execute(
        "SELECT role FROM Belongs_to WHERE user_id = %s AND project_id = %s",
        (user_id, project_id),
    )
    row = cursor.fetchone()
    return row["role"] if row else None


def require_role(cursor, user_id, project_id, allowed=None):
    role = get_role(cursor, user_id, project_id)
    if role is None:
        # 404 (not 403) so project ids can't be probed by non-members
        raise ApiError("Project not found", 404)
    if allowed and role not in allowed:
        raise ApiError("You do not have permission to do that", 403)
    return role


def can_edit(task, role, user_id):
    if role in MANAGE_ROLES:
        return True
    return role == "Member" and task["assignee_id"] == user_id


def check_assignee(cursor, user_id, role, project_id, assignee_id):
    if assignee_id is None:
        return
    if not isinstance(assignee_id, int) or isinstance(assignee_id, bool):
        raise ApiError("Invalid assignee")
    if role not in MANAGE_ROLES and assignee_id != user_id:
        raise ApiError("Only owners and managers can assign tasks to others", 403)
    target_role = get_role(cursor, assignee_id, project_id)
    if target_role is None:
        raise ApiError("Assignee must be a member of the project")
    if target_role == "Viewer":
        raise ApiError("Viewers cannot be assigned tasks")


# ---------------------------------------------------------------- queries

TASK_SELECT = """
    SELECT t.*,
           p.project_name,
           a.user_id AS assignee_id,
           u.name    AS assignee_name,
           (SELECT COUNT(*) FROM Subtask s
             WHERE s.task_id = t.task_id) AS subtask_total,
           (SELECT COUNT(*) FROM Subtask s
             WHERE s.task_id = t.task_id AND s.is_completed = TRUE) AS subtask_done
    FROM Task t
    JOIN Project p       ON p.project_id = t.project_id
    LEFT JOIN Assigned_to a ON a.task_id = t.task_id
    LEFT JOIN `User` u   ON u.user_id = a.user_id
"""


def get_task(cursor, task_id):
    cursor.execute(TASK_SELECT + " WHERE t.task_id = %s", (task_id,))
    return cursor.fetchone()


def load_task(cursor, user_id, task_id):
    task = get_task(cursor, task_id)
    if task is None:
        raise ApiError("Task not found", 404)
    role = get_role(cursor, user_id, task["project_id"])
    if role is None:
        raise ApiError("Task not found", 404)
    return task, role


def load_editable_task(cursor, user_id, task_id):
    task, role = load_task(cursor, user_id, task_id)
    if not can_edit(task, role, user_id):
        raise ApiError("You do not have permission to edit this task", 403)
    return task


def attach_labels(cursor, tasks):
    if not tasks:
        return
    ids = [t["task_id"] for t in tasks]
    # Only %s placeholders are interpolated here, never user input.
    placeholders = ",".join(["%s"] * len(ids))
    cursor.execute(
        f"SELECT task_id, label FROM TaskLabels "
        f"WHERE task_id IN ({placeholders}) ORDER BY label",
        ids,
    )
    by_task = {}
    for row in cursor.fetchall():
        by_task.setdefault(row["task_id"], []).append(row["label"])
    for task in tasks:
        task["labels"] = by_task.get(task["task_id"], [])


def task_attachments(cursor, task_id):
    cursor.execute(
        "SELECT attachment_id, file_type, file_url, created_at "
        "FROM Attachment WHERE task_id = %s ORDER BY attachment_id",
        (task_id,),
    )
    return [clean(row) for row in cursor.fetchall()]


def full_task(cursor, user_id, task_id):
    """Task + labels + subtasks + attachments + what the viewer may do."""
    task, role = load_task(cursor, user_id, task_id)
    result = clean(task)
    attach_labels(cursor, [result])

    cursor.execute(
        "SELECT subtask_id, title, created_at, is_completed "
        "FROM Subtask WHERE task_id = %s ORDER BY subtask_id",
        (task_id,),
    )
    result["subtasks"] = [clean_subtask(r) for r in cursor.fetchall()]

    result["attachments"] = task_attachments(cursor, task_id)

    result["permissions"] = {
        "role": role,
        "can_edit": can_edit(task, role, user_id),
        "can_manage": role in MANAGE_ROLES,
    }
    return result


def in_clause(column, values):
    return f"{column} IN ({','.join(['%s'] * len(values))})", list(values)


def filter_clauses(args, user_id):
    """Build WHERE fragments + params from the query string.

    Repeat a parameter to match any of several values, e.g.
    ?status=To Do&status=In Progress&label=urgent&assignee=me
    """
    clauses, params = [], []

    statuses = [v for v in args.getlist("status") if v]
    if statuses:
        if any(v not in STATUSES for v in statuses):
            raise ApiError("Invalid status filter")
        sql, vals = in_clause("t.status", statuses)
        clauses.append(sql)
        params += vals

    priorities = [v for v in args.getlist("priority") if v]
    if priorities:
        if any(v not in PRIORITIES for v in priorities):
            raise ApiError("Invalid priority filter")
        sql, vals = in_clause("t.priority", priorities)
        clauses.append(sql)
        params += vals

    categories = [v for v in args.getlist("category") if v]
    if categories:
        sql, vals = in_clause("t.category", categories)
        clauses.append(sql)
        params += vals

    labels = [v for v in args.getlist("label") if v]
    if labels:
        sql, vals = in_clause("l.label", labels)
        clauses.append(
            "EXISTS (SELECT 1 FROM TaskLabels l "
            f"WHERE l.task_id = t.task_id AND {sql})"
        )
        params += vals

    assignees = [v for v in args.getlist("assignee") if v]
    if assignees:
        ids, include_none = [], False
        for value in assignees:
            if value == "none":
                include_none = True
            elif value == "me":
                ids.append(user_id)
            elif value.isdigit():
                ids.append(int(value))
            else:
                raise ApiError("Invalid assignee filter")
        parts = []
        if ids:
            sql, vals = in_clause("a.user_id", ids)
            parts.append(sql)
            params += vals
        if include_none:
            parts.append("a.user_id IS NULL")
        clauses.append("(" + " OR ".join(parts) + ")")

    for arg, op, column in (
        ("due_after", ">=", "t.due_date"),
        ("due_before", "<=", "t.due_date"),
        ("start_after", ">=", "t.start_date"),
        ("start_before", "<=", "t.start_date"),
    ):
        value = args.get(arg)
        if value:
            clauses.append(f"{column} {op} %s")
            params.append(parse_date(value, arg))

    search = (args.get("q") or "").strip()
    if search:
        like = f"%{search}%"
        clauses.append("(t.title LIKE %s OR t.description LIKE %s)")
        params += [like, like]

    return clauses, params


def query_tasks(cursor, user_id, base_clause, base_params, args):
    clauses, params = filter_clauses(args, user_id)
    where = " AND ".join([base_clause] + clauses)

    sort_key = args.get("sort", "created_at")
    if sort_key not in SORTS:
        raise ApiError("Invalid sort")
    direction = "DESC" if args.get("order", "asc").lower() == "desc" else "ASC"
    order_by = f"{SORTS[sort_key]} {direction}, t.task_id"

    cursor.execute(
        f"{TASK_SELECT} WHERE {where} ORDER BY {order_by}",
        list(base_params) + params,
    )
    tasks = [clean(row) for row in cursor.fetchall()]
    attach_labels(cursor, tasks)
    return tasks


def set_assignee(cursor, task_id, assignee_id):
    # A task has one assignee. Clear any existing row first so changing the
    # assignee can never leave a second row behind (which would make the
    # task appear twice in every list that joins Assigned_to).
    cursor.execute("DELETE FROM Assigned_to WHERE task_id = %s", (task_id,))
    if assignee_id is not None:
        cursor.execute(
            "INSERT INTO Assigned_to (task_id, user_id) VALUES (%s, %s)",
            (task_id, assignee_id),
        )


def set_labels(cursor, task_id, labels):
    cursor.execute("DELETE FROM TaskLabels WHERE task_id = %s", (task_id,))
    if labels:
        cursor.executemany(
            "INSERT INTO TaskLabels (task_id, label) VALUES (%s, %s)",
            [(task_id, label) for label in labels],
        )


# ------------------------------------------------------------------ tasks

@tasks_bp.get("/api/projects/<int:project_id>/tasks")
@db_route
def list_project_tasks(cursor, user_id, project_id):
    """Kanban / project task list. Supports filters and sort (see above).

    sort = created_at | title | due_date | start_date | category | priority
    order = asc | desc
    """
    require_role(cursor, user_id, project_id)
    return jsonify(
        query_tasks(cursor, user_id, "t.project_id = %s", [project_id], request.args)
    )


@tasks_bp.get("/api/tasks/mine")
@db_route
def my_tasks(cursor, user_id):
    """Tasks assigned to the logged-in user across all their projects."""
    base = (
        "a.user_id = %s AND t.project_id IN "
        "(SELECT project_id FROM Belongs_to WHERE user_id = %s)"
    )
    return jsonify(query_tasks(cursor, user_id, base, [user_id, user_id], request.args))


@tasks_bp.get("/api/tasks/<int:task_id>")
@db_route
def task_detail(cursor, user_id, task_id):
    return jsonify(full_task(cursor, user_id, task_id))


@tasks_bp.post("/api/projects/<int:project_id>/tasks")
@db_route
def create_task(cursor, user_id, project_id):
    role = require_role(cursor, user_id, project_id, WRITE_ROLES)
    data = get_json()

    fields = validate_task_fields(data, creating=True)
    check_dates(fields.get("start_date"), fields.get("due_date"))

    assignee_id = data.get("assignee_id")
    check_assignee(cursor, user_id, role, project_id, assignee_id)
    labels = clean_labels(data["labels"]) if "labels" in data else []

    status = fields.get("status", "To Do")
    cursor.execute(
        """
        INSERT INTO Task (project_id, title, description, start_date, due_date,
                          status, priority, category, completed_at)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s,
                IF(%s = 'Done', CURRENT_TIMESTAMP, NULL))
        """,
        (
            project_id,
            fields["title"],
            fields.get("description"),
            fields.get("start_date"),
            fields.get("due_date"),
            status,
            fields.get("priority"),
            fields.get("category"),
            status,
        ),
    )
    task_id = cursor.lastrowid

    if assignee_id is not None:
        set_assignee(cursor, task_id, assignee_id)
    set_labels(cursor, task_id, labels)

    return jsonify(full_task(cursor, user_id, task_id)), 201


@tasks_bp.patch("/api/tasks/<int:task_id>")
@db_route
def update_task(cursor, user_id, task_id):
    """Partial update: send only the fields that changed.

    Accepts: title, description, category, status, priority, start_date,
    due_date, assignee_id (null to unassign), labels (replaces the list).
    """
    task, role = load_task(cursor, user_id, task_id)
    if not can_edit(task, role, user_id):
        raise ApiError("You do not have permission to edit this task", 403)

    data = get_json()
    fields = validate_task_fields(data, creating=False)
    check_dates(
        fields.get("start_date", task["start_date"]),
        fields.get("due_date", task["due_date"]),
    )

    if "assignee_id" in data:
        check_assignee(cursor, user_id, role, task["project_id"], data["assignee_id"])
    labels = clean_labels(data["labels"]) if "labels" in data else None

    if not fields and "assignee_id" not in data and labels is None:
        raise ApiError("Nothing to update")

    # Column names come from validate_task_fields (fixed set), not the client.
    sets = [f"{column} = %s" for column in fields]
    params = list(fields.values())

    if "status" in fields:
        if fields["status"] == "Done" and task["status"] != "Done":
            sets.append("completed_at = CURRENT_TIMESTAMP")
        elif fields["status"] != "Done" and task["status"] == "Done":
            sets.append("completed_at = NULL")

    if sets:
        cursor.execute(
            f"UPDATE Task SET {', '.join(sets)} WHERE task_id = %s",
            params + [task_id],
        )
    if "assignee_id" in data:
        set_assignee(cursor, task_id, data["assignee_id"])
    if labels is not None:
        set_labels(cursor, task_id, labels)

    return jsonify(full_task(cursor, user_id, task_id))


@tasks_bp.delete("/api/tasks/<int:task_id>")
@db_route
def delete_task(cursor, user_id, task_id):
    task, role = load_task(cursor, user_id, task_id)
    if role not in MANAGE_ROLES:
        raise ApiError("Only owners and managers can delete tasks", 403)
    cursor.execute("DELETE FROM Task WHERE task_id = %s", (task_id,))
    return jsonify({"message": "Task deleted"})


# --------------------------------------------------------------- subtasks

def lock_task_for_subtask_change(cursor, task_id):
    """Serialize subtask changes for the same parent task."""
    cursor.execute(
        "SELECT task_id FROM Task WHERE task_id = %s FOR UPDATE",
        (task_id,),
    )
    if cursor.fetchone() is None:
        raise ApiError("Task not found", 404)


def sync_task_status_from_subtasks(cursor, task_id):
    """Update the parent status and completion time from its subtasks."""
    cursor.execute(
        "SELECT is_completed FROM Subtask WHERE task_id = %s FOR UPDATE",
        (task_id,),
    )
    subtasks = cursor.fetchall()

    # Tasks without subtasks retain their manually selected status.
    if not subtasks:
        return

    completed = sum(bool(subtask["is_completed"]) for subtask in subtasks)
    if completed == len(subtasks):
        status = "Done"
    elif completed > 0:
        status = "In Progress"
    else:
        status = "To Do"

    # Keep the original completion time if already done; clear it on reopening.
    cursor.execute(
        """
        UPDATE Task
        SET status = %s,
            completed_at = CASE
                WHEN %s = 'Done'
                    THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
                ELSE NULL
            END
        WHERE task_id = %s
        """,
        (status, status, task_id),
    )


def get_subtask(cursor, task_id, subtask_id):
    cursor.execute(
        "SELECT subtask_id, task_id, title, created_at, is_completed "
        "FROM Subtask WHERE task_id = %s AND subtask_id = %s",
        (task_id, subtask_id),
    )
    row = cursor.fetchone()
    if row is None:
        raise ApiError("Subtask not found", 404)
    return clean_subtask(row)


@tasks_bp.post("/api/tasks/<int:task_id>/subtasks")
@db_route
def create_subtask(cursor, user_id, task_id):
    load_editable_task(cursor, user_id, task_id)
    lock_task_for_subtask_change(cursor, task_id)
    title = clean_text(get_json().get("title"), "title", 200, required=True)
    # subtask_id is AUTO_INCREMENT; lastrowid returns the generated value.
    cursor.execute(
        "INSERT INTO Subtask (task_id, title) VALUES (%s, %s)", (task_id, title)
    )
    subtask_id = cursor.lastrowid
    sync_task_status_from_subtasks(cursor, task_id)
    return jsonify(get_subtask(cursor, task_id, subtask_id)), 201


@tasks_bp.patch("/api/tasks/<int:task_id>/subtasks/<int:subtask_id>")
@db_route
def update_subtask(cursor, user_id, task_id, subtask_id):
    load_editable_task(cursor, user_id, task_id)
    lock_task_for_subtask_change(cursor, task_id)
    get_subtask(cursor, task_id, subtask_id)  # 404 if missing
    data = get_json()

    sets, params = [], []
    if "title" in data:
        sets.append("title = %s")
        params.append(clean_text(data["title"], "title", 200, required=True))
    if "is_completed" in data:
        if not isinstance(data["is_completed"], bool):
            raise ApiError("is_completed must be true or false")
        sets.append("is_completed = %s")
        params.append(data["is_completed"])
    if not sets:
        raise ApiError("Nothing to update")

    cursor.execute(
        f"UPDATE Subtask SET {', '.join(sets)} "
        "WHERE task_id = %s AND subtask_id = %s",
        params + [task_id, subtask_id],
    )
    if "is_completed" in data:
        sync_task_status_from_subtasks(cursor, task_id)
    return jsonify(get_subtask(cursor, task_id, subtask_id))


@tasks_bp.delete("/api/tasks/<int:task_id>/subtasks/<int:subtask_id>")
@db_route
def delete_subtask(cursor, user_id, task_id, subtask_id):
    load_editable_task(cursor, user_id, task_id)
    lock_task_for_subtask_change(cursor, task_id)
    get_subtask(cursor, task_id, subtask_id)  # 404 if missing
    cursor.execute(
        "DELETE FROM Subtask WHERE task_id = %s AND subtask_id = %s",
        (task_id, subtask_id),
    )
    sync_task_status_from_subtasks(cursor, task_id)
    return jsonify({"message": "Subtask deleted"})


# ------------------------------------------------- options + leaderboard

@tasks_bp.get("/api/projects/<int:project_id>/task-options")
@db_route
def task_options(cursor, user_id, project_id):
    """Values for dropdowns/filter chips, so the UI never hardcodes them."""
    require_role(cursor, user_id, project_id)

    cursor.execute(
        "SELECT DISTINCT l.label FROM TaskLabels l "
        "JOIN Task t ON t.task_id = l.task_id "
        "WHERE t.project_id = %s ORDER BY l.label",
        (project_id,),
    )
    labels = [row["label"] for row in cursor.fetchall()]

    cursor.execute(
        "SELECT DISTINCT category FROM Task "
        "WHERE project_id = %s AND category IS NOT NULL ORDER BY category",
        (project_id,),
    )
    categories = [row["category"] for row in cursor.fetchall()]

    return jsonify({
        "statuses": list(STATUSES),
        "priorities": list(PRIORITIES),
        "labels": labels,
        "categories": categories,
    })


@tasks_bp.get("/api/projects/<int:project_id>/leaderboard")
@db_route
def leaderboard(cursor, user_id, project_id):
    """Members ranked by performance = completed_tasks * 10 + avg_early_days * 2

    avg_early_days: average days between completion and due date
    (positive = early, negative = late). Same formula as the Is_on data.
    """
    # Lock before reading the standings so refreshes for the same project
    # cannot overwrite one another with an older snapshot.
    cursor.execute(
        """
        SELECT p.project_name
        FROM Project p
        JOIN Belongs_to b ON b.project_id = p.project_id
        WHERE p.project_id = %s AND b.user_id = %s
        FOR UPDATE
        """,
        (project_id, user_id),
    )
    project = cursor.fetchone()
    if project is None:
        raise ApiError("Project not found", 404)

    name = project["project_name"][:100]
    cursor.execute(
        """
        INSERT INTO Leaderboard (project_id, name)
        VALUES (%s, %s)
        ON DUPLICATE KEY UPDATE name = %s
        """,
        (project_id, name, name),
    )
    cursor.execute(
        "SELECT leaderboard_id FROM Leaderboard WHERE project_id = %s",
        (project_id,),
    )
    leaderboard_id = cursor.fetchone()["leaderboard_id"]

    cursor.execute(
        """
        SELECT u.user_id, u.name,
               COUNT(t.task_id) AS completed_tasks,
               COALESCE(AVG(DATEDIFF(t.due_date, DATE(t.completed_at))), 0)
                   AS avg_early_days
        FROM Belongs_to b
        JOIN `User` u ON u.user_id = b.user_id
        LEFT JOIN Assigned_to a ON a.user_id = u.user_id
        LEFT JOIN Task t ON t.task_id = a.task_id
                        AND t.project_id = b.project_id
                        AND t.status = 'Done'
        WHERE b.project_id = %s
        GROUP BY u.user_id, u.name
        """,
        (project_id,),
    )
    rows = [clean(row) for row in cursor.fetchall()]

    for row in rows:
        row["avg_early_days"] = round(row["avg_early_days"], 2)
        row["performance"] = round(
            row["completed_tasks"] * 10 + row["avg_early_days"] * 2, 2
        )

    rows.sort(key=lambda r: (-r["performance"], r["name"]))

    rank, previous = 0, None
    for position, row in enumerate(rows, start=1):
        if row["performance"] != previous:
            rank, previous = position, row["performance"]
        row["rank"] = rank

    cursor.execute("DELETE FROM Is_on WHERE leaderboard_id = %s", (leaderboard_id,))
    if rows:
        cursor.executemany(
            """
            INSERT INTO Is_on
                (leaderboard_id, user_id, `rank`, completed_tasks, avg_early_days, performance)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            [
                (leaderboard_id, row["user_id"], row["rank"], row["completed_tasks"],
                 row["avg_early_days"], row["performance"])
                for row in rows
            ],
        )

    cursor.execute(
        """
        SELECT i.user_id, u.name, i.`rank`, i.completed_tasks,
               i.avg_early_days, i.performance
        FROM Leaderboard l
        JOIN Is_on i ON i.leaderboard_id = l.leaderboard_id
        JOIN `User` u ON u.user_id = i.user_id
        WHERE l.project_id = %s
        ORDER BY i.`rank`, u.name, i.user_id
        """,
        (project_id,),
    )
    return jsonify([clean(row) for row in cursor.fetchall()])

# --------------------------------------------------------------- time tracking

@tasks_bp.get("/api/tasks/<int:task_id>/time-entries")
@db_route
def list_time_entries(cursor, user_id, task_id):
    task, role = load_task(cursor, user_id, task_id)
    cursor.execute(
        """
        SELECT te.time_entry_id, te.start_time, te.end_time,
               TIMESTAMPDIFF(SECOND, te.start_time, COALESCE(te.end_time, CURRENT_TIMESTAMP))
                   AS elapsed_seconds
        FROM TimeEntry te
        WHERE te.task_id = %s AND te.user_id = %s
        ORDER BY te.start_time DESC, te.time_entry_id DESC
        """,
        (task_id, user_id),
    )
    return jsonify({
        "entries": [clean(row) for row in cursor.fetchall()],
        "can_start": can_edit(task, role, user_id),
    })


@tasks_bp.post("/api/tasks/<int:task_id>/time-entries")
@db_route
def start_time_entry(cursor, user_id, task_id):
    load_editable_task(cursor, user_id, task_id)

    # Serialize starts for this task. The locking read sees any prior start
    # committed while this request was waiting for the task lock.
    cursor.execute("SELECT task_id FROM Task WHERE task_id = %s FOR UPDATE", (task_id,))
    if cursor.fetchone() is None:
        raise ApiError("Task not found", 404)

    cursor.execute(
        """
        SELECT time_entry_id FROM TimeEntry
        WHERE task_id = %s AND user_id = %s AND end_time IS NULL
        ORDER BY time_entry_id DESC LIMIT 1 FOR UPDATE
        """,
        (task_id, user_id),
    )
    active = cursor.fetchone()
    if active:
        return jsonify(active)

    cursor.execute(
        "INSERT INTO TimeEntry (task_id, user_id, start_time) VALUES (%s, %s, CURRENT_TIMESTAMP)",
        (task_id, user_id),
    )
    return jsonify({"time_entry_id": cursor.lastrowid}), 201


@tasks_bp.post("/api/tasks/<int:task_id>/time-entries/<int:entry_id>/stop")
@db_route
def stop_time_entry(cursor, user_id, task_id, entry_id):
    load_task(cursor, user_id, task_id)
    conditions = (entry_id, task_id, user_id)
    cursor.execute(
        """
        SELECT end_time FROM TimeEntry
        WHERE time_entry_id = %s AND task_id = %s AND user_id = %s FOR UPDATE
        """,
        conditions,
    )
    entry = cursor.fetchone()
    if entry is None:
        raise ApiError("Time entry not found", 404)
    if entry["end_time"] is None:
        # DATETIME has whole-second precision and the schema requires end > start.
        cursor.execute(
            """
            UPDATE TimeEntry
            SET end_time = GREATEST(CURRENT_TIMESTAMP, start_time + INTERVAL 1 SECOND)
            WHERE time_entry_id = %s AND task_id = %s AND user_id = %s
            """,
            conditions,
        )
        cursor.execute(
            """
            INSERT INTO ElapsedDuration (start_time, end_time, duration)
            SELECT start_time, end_time, TIMESTAMPDIFF(MINUTE, start_time, end_time)
            FROM TimeEntry
            WHERE time_entry_id = %s AND task_id = %s AND user_id = %s
            ON DUPLICATE KEY UPDATE duration = TIMESTAMPDIFF(
                MINUTE, ElapsedDuration.start_time, ElapsedDuration.end_time
            )
            """,
            conditions,
        )
    return jsonify({"time_entry_id": entry_id})


# ---------------------------------------------------- comments and attachments

@tasks_bp.get("/api/tasks/<int:task_id>/discussion")
@db_route
def task_discussion(cursor, user_id, task_id):
    task, role = load_task(cursor, user_id, task_id)
    cursor.execute(
        """
        SELECT c.comment_id, c.user_id, u.name AS author, c.content, c.created_at
        FROM Comment c
        JOIN `User` u ON u.user_id = c.user_id
        WHERE c.task_id = %s
        ORDER BY c.created_at, c.comment_id
        """,
        (task_id,),
    )
    comments = [clean(row) for row in cursor.fetchall()]
    for comment in comments:
        comment["can_delete"] = role in MANAGE_ROLES or (
            role in WRITE_ROLES and comment["user_id"] == user_id
        )

    return jsonify({
        "comments": comments,
        "attachments": task_attachments(cursor, task_id),
        "can_comment": role in WRITE_ROLES,
        "can_manage_attachments": can_edit(task, role, user_id),
    })


@tasks_bp.post("/api/tasks/<int:task_id>/comments")
@db_route
def add_comment(cursor, user_id, task_id):
    _, role = load_task(cursor, user_id, task_id)
    if role not in WRITE_ROLES:
        raise ApiError("You do not have permission to comment", 403)
    content = clean_text(get_json().get("content"), "Comment", 2000, required=True)
    cursor.execute(
        "INSERT INTO Comment (task_id, user_id, content) VALUES (%s, %s, %s)",
        (task_id, user_id, content),
    )
    return jsonify({"comment_id": cursor.lastrowid}), 201


@tasks_bp.delete("/api/tasks/<int:task_id>/comments/<int:comment_id>")
@db_route
def delete_comment(cursor, user_id, task_id, comment_id):
    _, role = load_task(cursor, user_id, task_id)
    if role not in WRITE_ROLES:
        raise ApiError("You do not have permission to delete comments", 403)
    if role in MANAGE_ROLES:
        cursor.execute(
            "DELETE FROM Comment WHERE task_id = %s AND comment_id = %s",
            (task_id, comment_id),
        )
    else:
        cursor.execute(
            "DELETE FROM Comment WHERE task_id = %s AND comment_id = %s AND user_id = %s",
            (task_id, comment_id, user_id),
        )
    if cursor.rowcount == 0:
        raise ApiError("Comment not found", 404)
    return "", 204


MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024


def attachment_bucket():
    bucket_name = os.environ.get("ATTACHMENTS_BUCKET")
    if not bucket_name:
        raise ApiError("Attachment storage is not configured", 503)
    return bucket_name


def attachment_blob(bucket_name, object_name):
    from google.cloud import storage

    return storage.Client().bucket(bucket_name).blob(object_name)


@tasks_bp.post("/api/tasks/<int:task_id>/attachments")
@db_route
def add_attachment(cursor, user_id, task_id):
    load_editable_task(cursor, user_id, task_id)
    bucket_name = attachment_bucket()
    request.max_content_length = MAX_ATTACHMENT_BYTES + 64 * 1024
    try:
        upload = request.files.get("file")
        if not upload or not upload.filename:
            raise ApiError("Choose a file to upload")
        content = upload.stream.read(MAX_ATTACHMENT_BYTES + 1)
    except RequestEntityTooLarge:
        raise ApiError("Files must be 10 MB or smaller", 413)

    if not content:
        raise ApiError("The file is empty")
    if len(content) > MAX_ATTACHMENT_BYTES:
        raise ApiError("Files must be 10 MB or smaller", 413)

    filename = secure_filename(upload.filename) or "attachment"
    if len(filename) > 180:
        raise ApiError("Use a filename of 180 characters or fewer")
    object_name = f"tasks/{task_id}/{uuid4().hex}/{filename}"
    file_url = f"gs://{bucket_name}/{object_name}"
    file_type = guess_type(filename)[0] or "application/octet-stream"
    if len(file_type) > 50:
        file_type = "application/octet-stream"

    try:
        blob = attachment_blob(bucket_name, object_name)
        blob.upload_from_string(content, content_type="application/octet-stream",
                                if_generation_match=0, timeout=30)
    except Exception:
        current_app.logger.exception("Task attachment upload failed")
        raise ApiError("Unable to upload the attachment", 502)

    try:
        cursor.execute(
            "INSERT INTO Attachment (task_id, file_type, file_url) VALUES (%s, %s, %s)",
            (task_id, file_type, file_url),
        )
    except Exception:
        try:
            blob.delete(if_generation_match=blob.generation, timeout=15)
        except Exception:
            current_app.logger.exception("Unable to clean up failed attachment insert")
        raise
    return jsonify({"attachment_id": cursor.lastrowid}), 201


@tasks_bp.get("/api/tasks/<int:task_id>/attachments/<int:attachment_id>/download")
@db_route
def download_attachment(cursor, user_id, task_id, attachment_id):
    load_task(cursor, user_id, task_id)
    cursor.execute(
        "SELECT file_url FROM Attachment WHERE task_id = %s AND attachment_id = %s",
        (task_id, attachment_id),
    )
    row = cursor.fetchone()
    if not row or not row["file_url"].startswith("gs://"):
        raise ApiError("Uploaded attachment not found", 404)

    bucket_name = attachment_bucket()
    prefix = f"gs://{bucket_name}/"
    file_url = row["file_url"]
    if not file_url.startswith(f"{prefix}tasks/{task_id}/"):
        raise ApiError("Uploaded attachment not found", 404)
    object_name = file_url[len(prefix):]

    from google.api_core.exceptions import NotFound

    try:
        content = attachment_blob(bucket_name, object_name).download_as_bytes(timeout=30)
    except NotFound:
        raise ApiError("The uploaded file could not be found", 404)
    except Exception:
        current_app.logger.exception("Task attachment download failed")
        raise ApiError("Unable to download the attachment", 502)

    response = send_file(
        BytesIO(content),
        mimetype="application/octet-stream",
        download_name=object_name.rsplit("/", 1)[-1],
        as_attachment=True,
    )
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@tasks_bp.delete("/api/tasks/<int:task_id>/attachments/<int:attachment_id>")
@db_route
def delete_attachment(cursor, user_id, task_id, attachment_id):
    load_editable_task(cursor, user_id, task_id)
    cursor.execute(
        "DELETE FROM Attachment WHERE task_id = %s AND attachment_id = %s",
        (task_id, attachment_id),
    )
    if cursor.rowcount == 0:
        raise ApiError("Attachment not found", 404)
    return "", 204
