from flask import Blueprint, request, jsonify
from flask import Blueprint, request, jsonify, session
from werkzeug.security import generate_password_hash, check_password_hash
from pymysql.err import IntegrityError
from db import get_connection
import smtplib
import ssl
from email.message import EmailMessage
import os
from urllib.parse import urlencode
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
def send_reset_email(email, token):
    smtp_email = os.getenv("SMTP_EMAIL")
    smtp_password = os.getenv("SMTP_PASSWORD")
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    app_url = os.getenv("APP_URL")

    if not all((smtp_email, smtp_password, app_url)):
        raise RuntimeError("Email service is not configured")

    reset_link = (
        app_url.rstrip("/") + "/?" +
        urlencode({"token": token})
    )

    message = EmailMessage()
    message["Subject"] = "Reset Your Password"
    message["From"] = smtp_email
    message["To"] = email

    message.set_content(
        "You requested a password reset.\n\n"
        f"Reset your password: {reset_link}\n\n"
        "This link expires in 30 minutes.\n"
        "If you did not request this, ignore this email."
    )

    with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
        server.starttls(context=ssl.create_default_context())
        server.login(smtp_email, smtp_password)
        server.send_message(message)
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

            print("User found:", bool(user))

            if user:
                print("Generating reset token")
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

        if user:
            try:
                print("Attempting to send reset email", flush=True)
                send_reset_email(user["email"], token)
                print("Gmail accepted email", flush=True)

            except smtplib.SMTPAuthenticationError:
                print("Gmail authentication failed")

            except smtplib.SMTPException as error:
                print("SMTP error:", type(error).__name__)

            except OSError:
                print("Unable to connect to Gmail")

            except (RuntimeError, ValueError):
                print("Email configuration is missing or invalid")
        return jsonify({
            "message": "If an account exists with this email, a password reset link will be sent."
        })

    except IntegrityError:
        connection.rollback()
        return jsonify({"error": "Unable to process request"}), 500

    finally:
        connection.close()
@auth.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    token = data.get("token")
    password = data.get("password")

    if not isinstance(token, str) or not token:
        return jsonify({"error": "Reset token is required"}), 400

    if not isinstance(password, str) or len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

    hashed_token = hashlib.sha256(
        token.encode()
    ).hexdigest()

    hashed_password = generate_password_hash(password)
    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT request_id, user_id
                FROM PasswordResetToken
                WHERE reset_token = %s
                AND expires_at > NOW()
                AND used_at IS NULL
                FOR UPDATE
            """, (hashed_token,))

            reset_request = cursor.fetchone()

            if not reset_request:
                connection.rollback()
                return jsonify({
                    "error": "Invalid or expired reset token"
                }), 400

            cursor.execute("""
                UPDATE `User`
                SET password = %s
                WHERE user_id = %s
            """, (hashed_password, reset_request["user_id"]))

            cursor.execute("""
                UPDATE PasswordResetToken
                SET used_at = NOW()
                WHERE user_id = %s
                AND used_at IS NULL
            """, (reset_request["user_id"],))

        connection.commit()
        session.clear()

        return jsonify({
            "message": "Password reset successfully"
        })

    except IntegrityError:
        connection.rollback()
        return jsonify({"error": "Unable to reset password"}), 500

    finally:
        connection.close()