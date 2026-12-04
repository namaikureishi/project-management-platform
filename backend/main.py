import os
from datetime import date
from flask import Flask, jsonify, session, request, send_from_directory
from db import get_connection
from routes.auth import auth
from config import get_secret, IS_CLOUD
from routes.collaboration import collaboration_bp
from routes.tasks import tasks_bp

FRONTEND_DIR = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "frontend_dist"
)

app = Flask(__name__)

app.secret_key = get_secret(
    "SECRET_KEY",
    "managementapp-flask-secret"
)

app.config["SESSION_COOKIE_SECURE"] = IS_CLOUD
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

app.register_blueprint(auth)
app.register_blueprint(collaboration_bp)
app.register_blueprint(tasks_bp)


def validate_project_dates(start_date, due_date):
    def parse_date(value):
        if value is None or value == "":
            return None

        if not isinstance(value, str):
            raise ValueError("Dates must use YYYY-MM-DD format")

        parsed = date.fromisoformat(value)

        if parsed.isoformat() != value or parsed.year < 1000:
            raise ValueError("Invalid project date")

        return value

    start_date = parse_date(start_date)
    due_date = parse_date(due_date)

    if start_date and due_date and due_date < start_date:
        raise ValueError("Due date cannot be earlier than start date")

    return start_date, due_date


@app.get("/api/health")
def health():
    return jsonify({"message": "Backend is running!"})


@app.get("/api/projects")
def get_projects():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT p.project_id,
                       p.project_name,
                       p.description,
                       CAST(p.start_date AS CHAR) AS start_date,
                       CAST(p.due_date AS CHAR) AS due_date,
                       b.role
                FROM Project p
                JOIN Belongs_to b
                    ON p.project_id = b.project_id
                WHERE b.user_id = %s
            """, (user_id,))

            projects = cursor.fetchall()

        return jsonify(projects)

    finally:
        connection.close()

@app.post("/api/projects")
def create_project():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    name = data.get("project_name", "")
    description = data.get("description", "")
    invite_email = data.get("invite_email", "")
    invite_role = data.get("invite_role", "Member")

    if not isinstance(name, str) or not name.strip() or len(name) > 200:
        return jsonify({"error": "Invalid project name"}), 400

    if not isinstance(description, str):
        return jsonify({"error": "Invalid description"}), 400

    if not isinstance(invite_email, str):
        return jsonify({"error": "Invalid email"}), 400

    invite_email = invite_email.strip().lower()

    if invite_role not in ("Manager", "Member", "Viewer"):
        return jsonify({"error": "Invalid member role"}), 400

    try:
        start_date, due_date = validate_project_dates(
            data.get("start_date"),
            data.get("due_date")
        )
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    connection = get_connection()

    try:
        with connection.cursor() as cursor:

            invited_user = None

            # Find the optional invited member
            if invite_email:
                cursor.execute("""
                    SELECT user_id
                    FROM User
                    WHERE email = %s
                """, (invite_email,))

                invited_user = cursor.fetchone()

                if not invited_user:
                    return jsonify({
                        "error": "Invited user does not have an account"
                    }), 404

                if invited_user["user_id"] == user_id:
                    return jsonify({
                        "error": "You cannot invite yourself"
                    }), 400

            # Create the project
            cursor.execute("""
                INSERT INTO Project (
                    user_id,
                    project_name,
                    description,
                    start_date,
                    due_date
                )
                VALUES (%s, %s, %s, %s, %s)
            """, (
                user_id,
                name.strip(),
                description.strip(),
                start_date,
                due_date
            ))

            project_id = cursor.lastrowid

            # Add the project creator as the owner
            cursor.execute("""
                INSERT INTO Belongs_to (user_id, project_id, role)
                VALUES (%s, %s, 'Owner')
                ON DUPLICATE KEY UPDATE role = 'Owner'
            """, (user_id, project_id))

            # Add the invited member, if provided
            if invited_user:
                cursor.execute("""
                    INSERT INTO Belongs_to (
                        user_id,
                        project_id,
                        role
                    )
                    VALUES (%s, %s, %s)
                """, (
                    invited_user["user_id"],
                    project_id,
                    invite_role
                ))

        connection.commit()

        return jsonify({
            "project_id": project_id,
            "project_name": name.strip(),
            "description": description.strip(),
            "start_date": start_date,
            "due_date": due_date,
            "role": "Owner"
        }), 201

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()

@app.patch("/api/projects/<int:project_id>")
def update_project(project_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    name = data.get("project_name")
    description = data.get("description", "")

    if not isinstance(name, str) or not name.strip() or len(name) > 200:
        return jsonify({"error": "Invalid project name"}), 400

    if not isinstance(description, str):
        return jsonify({"error": "Invalid description"}), 400

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT project_id,
                       CAST(start_date AS CHAR) AS start_date,
                       CAST(due_date AS CHAR) AS due_date
                FROM Project
                WHERE project_id = %s AND user_id = %s
                FOR UPDATE
            """, (project_id, user_id))

            existing_project = cursor.fetchone()

            if not existing_project:
                return jsonify({
                    "error": "Project not found or access denied"
                }), 404

            try:
                start_date, due_date = validate_project_dates(
                    data.get(
                        "start_date",
                        existing_project["start_date"]
                    ),
                    data.get(
                        "due_date",
                        existing_project["due_date"]
                    )
                )
            except ValueError as error:
                return jsonify({"error": str(error)}), 400

            cursor.execute("""
                UPDATE Project
                SET project_name = %s,
                    description = %s,
                    start_date = %s,
                    due_date = %s
                WHERE project_id = %s AND user_id = %s
            """, (
                name.strip(),
                description.strip(),
                start_date,
                due_date,
                project_id,
                user_id
            ))

        connection.commit()

        return jsonify({
            "project_id": project_id,
            "project_name": name.strip(),
            "description": description.strip(),
            "start_date": start_date,
            "due_date": due_date,
            "role": "Owner"
        })

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


@app.delete("/api/projects/<int:project_id>")
def delete_project(project_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                DELETE FROM Project
                WHERE project_id = %s AND user_id = %s
            """, (project_id, user_id))

            if cursor.rowcount == 0:
                return jsonify({
                    "error": "Project not found or access denied"
                }), 404

        connection.commit()

        return jsonify({
            "message": "Project deleted successfully"
        })

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()
@app.get("/api/projects/<int:project_id>/progress")
def get_project_progress(project_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COUNT(t.task_id) AS total_tasks,
                    COUNT(
                        CASE WHEN t.status = 'Done' THEN 1 END
                    ) AS completed_tasks
                FROM Belongs_to b
                LEFT JOIN Task t
                    ON b.project_id = t.project_id
                WHERE b.project_id = %s
                    AND b.user_id = %s
                GROUP BY b.project_id
            """, (project_id, user_id))

            result = cursor.fetchone()

            if not result:
                return jsonify({"error": "Access denied"}), 403

            total = result["total_tasks"]
            completed = result["completed_tasks"]

            progress = round(completed / total * 100) if total else 0

            return jsonify({
                "total_tasks": total,
                "completed_tasks": completed,
                "remaining_tasks": total - completed,
                "progress": progress
            })

    finally:
        connection.close()

@app.get("/")
def serve_frontend():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/<path:filename>")
def serve_frontend_files(filename):
    return send_from_directory(FRONTEND_DIR, filename)