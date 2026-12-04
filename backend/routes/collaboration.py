from flask import Blueprint, request, jsonify, session
from db import get_connection
from pymysql.err import IntegrityError

collaboration_bp = Blueprint("collaboration", __name__)

VALID_ROLES = {"Owner", "Manager", "Member", "Viewer"}


@collaboration_bp.get("/api/projects/<int:project_id>/members")
def get_members(project_id):
    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:

            # Check whether the current user belongs to the project
            cursor.execute("""
                SELECT role
                FROM Belongs_to
                WHERE project_id = %s AND user_id = %s
            """, (project_id, user_id))

            membership = cursor.fetchone()

            if not membership:
                return jsonify({"error": "Access denied"}), 403

            # Retrieve all members of the project
            cursor.execute("""
                SELECT u.user_id, u.name, u.email, b.role
                FROM User u
                JOIN Belongs_to b ON u.user_id = b.user_id
                WHERE b.project_id = %s
                ORDER BY u.name
            """, (project_id,))

            members = cursor.fetchall()

        return jsonify(members)

    finally:
        connection.close()

@collaboration_bp.post("/api/projects/<int:project_id>/members")
def add_member(project_id):
    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Not authenticated"}), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    email = data.get("email", "")
    role = data.get("role", "Member")

    if not isinstance(email, str) or not email.strip():
        return jsonify({"error": "Email is required"}), 400

    email = email.strip().lower()

    if role not in ("Manager", "Member", "Viewer"):
        return jsonify({"error": "Invalid role"}), 400

    connection = get_connection()

    try:
        with connection.cursor() as cursor:

            # Verify that the current user owns the project
            cursor.execute("""
                SELECT project_id
                FROM Project
                WHERE project_id = %s AND user_id = %s
                FOR UPDATE
            """, (project_id, user_id))

            if not cursor.fetchone():
                return jsonify({"error": "Only the owner can add members"}), 403

            # Find the user by email
            cursor.execute("""
                SELECT user_id, name, email
                FROM User
                WHERE email = %s
            """, (email,))

            member = cursor.fetchone()

            if not member:
                return jsonify({"error": "User not found"}), 404

            # Check whether the user already belongs to the project
            cursor.execute("""
                SELECT role
                FROM Belongs_to
                WHERE project_id = %s AND user_id = %s
            """, (project_id, member["user_id"]))

            if cursor.fetchone():
                return jsonify({"error": "User is already a member"}), 409

            # Add the user to the project
            cursor.execute("""
                INSERT INTO Belongs_to (user_id, project_id, role)
                VALUES (%s, %s, %s)
            """, (member["user_id"], project_id, role))

            connection.commit()

            member["role"] = role

            return jsonify(member), 201

    except IntegrityError as error:
        connection.rollback()

        if error.args[0] == 1062:
            return jsonify({"error": "User is already a member"}), 409

        raise

    finally:
        connection.close()

@collaboration_bp.patch("/api/projects/<int:project_id>/members/<int:member_id>")
def update_member_role(project_id, member_id):
    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Not authenticated"}), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    role = data.get("role")

    if role not in ("Manager", "Member", "Viewer"):
        return jsonify({"error": "Invalid role"}), 400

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
                return jsonify({"error": "Only the owner can change roles"}), 403

            cursor.execute("""
                SELECT role
                FROM Belongs_to
                WHERE project_id = %s AND user_id = %s
                FOR UPDATE
            """, (project_id, member_id))

            member = cursor.fetchone()

            if not member:
                return jsonify({"error": "Member not found"}), 404

            if member_id == user_id or member["role"] == "Owner":
                return jsonify({"error": "Cannot change the owner's role"}), 403

            cursor.execute("""
                UPDATE Belongs_to
                SET role = %s
                WHERE project_id = %s AND user_id = %s
            """, (role, project_id, member_id))

            connection.commit()

        return jsonify({"message": "Role updated successfully"})

    finally:
        connection.close()
@collaboration_bp.delete("/api/projects/<int:project_id>/members/<int:member_id>")
def remove_member(project_id, member_id):
    user_id = session.get("user_id")

    if user_id is None:
        return jsonify({"error": "Not authenticated"}), 401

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
                return jsonify({"error": "Only the owner can remove members"}), 403

            cursor.execute("""
                SELECT role
                FROM Belongs_to
                WHERE project_id = %s AND user_id = %s
                FOR UPDATE
            """, (project_id, member_id))

            member = cursor.fetchone()

            if not member:
                return jsonify({"error": "Member not found"}), 404

            if member_id == user_id or member["role"] == "Owner":
                return jsonify({"error": "Cannot remove the project owner"}), 403

            cursor.execute("""
                DELETE FROM Belongs_to
                WHERE project_id = %s AND user_id = %s
            """, (project_id, member_id))

            connection.commit()

        return jsonify({"message": "Member removed successfully"})

    finally:
        connection.close()