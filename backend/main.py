from flask import Flask, jsonify
from db import get_connection

app = Flask(__name__)


@app.get("/api/health")
def health():
    return jsonify({"message": "Backend is running!"})


@app.get("/api/projects")
def get_projects():
    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT project_id, project_name, description
                FROM Project
            """)
            projects = cursor.fetchall()

        return jsonify(projects)

    finally:
        connection.close()