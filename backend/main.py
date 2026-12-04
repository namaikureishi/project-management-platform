import os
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

    if not isinstance(name, str) or not name.strip() or len(name) > 200:
        return jsonify({"error": "Invalid project name"}), 400

    if not isinstance(description, str):
        return jsonify({"error": "Invalid description"}), 400

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO Project (user_id, project_name, description)
                VALUES (%s, %s, %s)
            """, (user_id, name.strip(), description.strip()))

            project_id = cursor.lastrowid

            cursor.execute("""
                INSERT INTO Belongs_to (user_id, project_id, role)
                VALUES (%s, %s, 'Owner')
                ON DUPLICATE KEY UPDATE role = 'Owner'
            """, (user_id, project_id))

        connection.commit()

        return jsonify({
            "project_id": project_id,
            "project_name": name.strip(),
            "description": description.strip(),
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
                SELECT project_id
                FROM Project
                WHERE project_id = %s AND user_id = %s
                FOR UPDATE
            """, (project_id, user_id))

            if not cursor.fetchone():
                return jsonify({"error": "Project not found or access denied"}), 404

            cursor.execute("""
                UPDATE Project
                SET project_name = %s, description = %s
                WHERE project_id = %s AND user_id = %s
            """, (name.strip(), description.strip(), project_id, user_id))

        connection.commit()

        return jsonify({
            "project_id": project_id,
            "project_name": name.strip(),
            "description": description.strip(),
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
                return jsonify({"error": "Project not found or access denied"}), 404

        connection.commit()

        return jsonify({"message": "Project deleted successfully"})

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()
@app.get("/")
def serve_frontend():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/<path:filename>")
def serve_frontend_files(filename):
    return send_from_directory(FRONTEND_DIR, filename)