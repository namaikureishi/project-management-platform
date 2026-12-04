from flask import Blueprint, request, jsonify
from flask import Blueprint, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash
from pymysql.err import IntegrityError
from db import get_connection
import secrets
import hashlib
from datetime import datetime, timedelta

auth = Blueprint("auth", __name__, url_prefix="/api/auth")
auth = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth.post("/register")
def register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    name = data.get("name")
    email = data.get("email")
    password = data.get("password")

    if not all(isinstance(value, str) and value
               for value in (name, email, password)):
        return jsonify({"error": "All fields are required"}), 400

    name = name.strip()
    email = email.strip().lower()

    if not name or len(name) > 100 or not email or len(email) > 255:
        return jsonify({"error": "Invalid name or email"}), 400

    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

    hashed_password = generate_password_hash(password)
    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO `User` (name, email, password)
                VALUES (%s, %s, %s)
            """, (name, email, hashed_password))

        connection.commit()
        return jsonify({"message": "Account created successfully"}), 201

    except IntegrityError:
        connection.rollback()
        return jsonify({"error": "Account could not be created"}), 409

    finally:
        connection.close()

@auth.post("/login")
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({"error": "Email and password are required"}), 400

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT user_id, name, email, password
                FROM `User`
                WHERE email = %s
            """, (email.strip().lower(),))

            user = cursor.fetchone()

        if not user or not check_password_hash(user["password"], password):
            return jsonify({"error": "Invalid email or password"}), 401

        session.clear()
        session["user_id"] = user["user_id"]

        return jsonify({
            "message": "Login successful",
            "user": {
                "user_id": user["user_id"],
                "name": user["name"],
                "email": user["email"]
            }
        })

    finally:
        connection.close()
@auth.get("/me")
def get_current_user():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT user_id, name, email
                FROM `User`
                WHERE user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

        if not user:
            session.clear()
            return jsonify({"error": "User not found"}), 401

        return jsonify(user)

    finally:
        connection.close()
@auth.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully"})
@auth.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    email = data.get("email")

    if not isinstance(email, str) or not email.strip():
        return jsonify({"error": "Email is required"}), 400

    email = email.strip().lower()

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT user_id, email
                FROM `User`
                WHERE email = %s
            """, (email,))

            user = cursor.fetchone()

            if user:
                token = secrets.token_urlsafe(32)
                hashed_token = hashlib.sha256(
                    token.encode()
                ).hexdigest()

                cursor.execute("""
                    INSERT INTO PasswordResetToken
                    (user_id, reset_token, expires_at)
                    VALUES (%s, %s,
                            DATE_ADD(NOW(), INTERVAL 30 MINUTE))
                """, (user["user_id"], hashed_token))

        connection.commit()

        return jsonify({
            "message": "If an account exists with this email, a password reset link will be sent."
        })

    except IntegrityError:
        connection.rollback()
        return jsonify({"error": "Unable to process request"}), 500

    finally:
        connection.close()