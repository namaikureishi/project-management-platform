import os
from flask import Flask, jsonify, session
from db import get_connection
from routes.auth import auth
app = Flask(__name__)

app.secret_key = os.environ["SECRET_KEY"]
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

app.register_blueprint(auth)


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