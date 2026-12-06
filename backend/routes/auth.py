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
from config import get_secret
from datetime import datetime, timedelta
from flask import send_file, current_app
from io import BytesIO
from uuid import uuid4
from PIL import Image, ImageOps, UnidentifiedImageError
from google.cloud import storage
from google.api_core.exceptions import NotFound
from werkzeug.exceptions import RequestEntityTooLarge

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
    smtp_password = get_secret("SMTP_PASSWORD", "smtp-password")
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

@auth.get("/profile")
def get_profile():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT user_id, name, email, phone,
                       location, bio, profile_picture_url IS NOT NULL AS has_profile_picture
                FROM `User`
                WHERE user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

        if not user:
            return jsonify({"error": "User not found"}), 404

        return jsonify(user)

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

@auth.put("/profile")
def update_profile():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    limits = {
        "name": 100,
        "email": 255,
        "phone": 20,
        "location": 100,
        "bio": 2000
    }

    values = {}

    for field, limit in limits.items():
        value = data.get(field)

        if not isinstance(value, str):
            return jsonify({"error": f"Invalid {field}"}), 400

        value = value.strip()

        if len(value) > limit:
            return jsonify({"error": f"{field} is too long"}), 400

        values[field] = value

    values["email"] = values["email"].lower()
    if not values["name"]:
        return jsonify({"error": "Name is required"}), 400

    if not values["email"] or "@" not in values["email"]:
        return jsonify({"error": "Valid email is required"}), 400

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT user_id, email, phone, password
                FROM `User`
                WHERE user_id = %s
                FOR UPDATE
            """, (user_id,))

            current_user = cursor.fetchone()

            if not current_user:
                connection.rollback()
                return jsonify({"error": "User not found"}), 404

            sensitive_change = (
                values["email"] != current_user["email"]
                or values["phone"] != (current_user["phone"] or "")
            )

            if sensitive_change:
                current_password = data.get("current_password")

                if not isinstance(current_password, str) or not current_password:
                    connection.rollback()
                    return jsonify({
                        "error": "Current password is required"
                    }), 400

                if not check_password_hash(
                    current_user["password"], current_password
                ):
                    connection.rollback()
                    return jsonify({
                        "error": "Incorrect current password"
                    }), 403

            cursor.execute("""
                UPDATE `User`
                SET name = %s,
                    email = %s,
                    phone = %s,
                    location = %s,
                    bio = %s
                WHERE user_id = %s
            """, (
                values["name"],
                values["email"],
                values["phone"] or None,
                values["location"],
                values["bio"],
                user_id
            ))

            if values["email"] != current_user["email"]:
                cursor.execute("""
                    UPDATE PasswordResetToken
                    SET used_at = NOW()
                    WHERE user_id = %s
                    AND used_at IS NULL
                """, (user_id,))

            cursor.execute("""
                SELECT user_id, name, email, phone,
                       location, bio, profile_picture_url IS NOT NULL AS has_profile_picture
                FROM `User`
                WHERE user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

        connection.commit()

        return jsonify({
            "message": "Profile updated successfully",
            "user": user
        })

    except IntegrityError:
        connection.rollback()
        return jsonify({
            "error": "Unable to update profile. Email may already be in use."
        }), 409

    finally:
        connection.close()
def profile_picture_bucket():
    bucket_name = os.environ["ATTACHMENTS_BUCKET"]
    return storage.Client().bucket(bucket_name)


def profile_picture_blob(file_url, user_id):
    bucket = profile_picture_bucket()
    prefix = f"gs://{bucket.name}/profile-pictures/{user_id}/"

    if not file_url or not file_url.startswith(prefix):
        raise ValueError("Invalid profile picture reference")

    object_name = file_url[len(f"gs://{bucket.name}/"):]
    return bucket.blob(object_name)


def delete_profile_picture(file_url, user_id):
    if not file_url:
        return

    try:
        profile_picture_blob(file_url, user_id).delete()
    except NotFound:
        pass
    except Exception:
        current_app.logger.exception(
            "Unable to delete previous profile picture"
        )
def prepare_profile_picture(upload):
    max_size = 2 * 1024 * 1024

    raw = upload.stream.read(max_size + 1)

    if not raw or len(raw) > max_size:
        raise ValueError("Image must be smaller than 2 MB")

    try:
        with Image.open(BytesIO(raw)) as image:
            if image.format not in ("JPEG", "PNG", "WEBP"):
                raise ValueError("Only JPG, PNG and WebP images are allowed")

            if image.width * image.height > 16000000:
                raise ValueError("Image dimensions are too large")

            if getattr(image, "is_animated", False):
                raise ValueError("Animated images are not supported")

            image = ImageOps.exif_transpose(image)
            image = image.convert("RGB")
            image.thumbnail((512, 512))

            output = BytesIO()
            image.save(output, format="JPEG", quality=85)
            output.seek(0)

            return output

    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ValueError("Invalid image file")
@auth.post("/profile/picture")
def upload_profile_picture():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    if request.headers.get("X-Profile-Action") != "upload":
        return jsonify({"error": "Invalid request"}), 403

    request.max_content_length = 2 * 1024 * 1024 + 65536

    try:
        upload = request.files.get("file")

        if not upload:
            return jsonify({"error": "No image provided"}), 400

        image = prepare_profile_picture(upload)

    except RequestEntityTooLarge:
        return jsonify({"error": "Image exceeds 2 MB"}), 413

    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    bucket = profile_picture_bucket()
    object_name = f"profile-pictures/{user_id}/{uuid4().hex}.jpg"
    file_url = f"gs://{bucket.name}/{object_name}"
    blob = bucket.blob(object_name)

    connection = get_connection()
    uploaded = False
    commit_started = False
    old_url = None

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT profile_picture_url
                FROM `User`
                WHERE user_id = %s
                FOR UPDATE
            """, (user_id,))

            user = cursor.fetchone()

            if not user:
                connection.rollback()
                return jsonify({"error": "User not found"}), 404

            old_url = user["profile_picture_url"]

            blob.upload_from_file(
                image,
                content_type="image/jpeg",
                if_generation_match=0,
                timeout=30
            )

            uploaded = True

            cursor.execute("""
                UPDATE `User`
                SET profile_picture_url = %s
                WHERE user_id = %s
            """, (file_url, user_id))

        commit_started = True
        connection.commit()

    except Exception:
        connection.rollback()

        if uploaded and not commit_started:
            delete_profile_picture(file_url, user_id)

        current_app.logger.exception(
            "Unable to upload profile picture"
        )

        return jsonify({
            "error": "Unable to upload profile picture"
        }), 500

    finally:
        connection.close()

    delete_profile_picture(old_url, user_id)

    return jsonify({
        "message": "Profile picture updated successfully",
        "has_profile_picture": True
    })
@auth.get("/profile/picture")
def get_profile_picture():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT profile_picture_url
                FROM `User`
                WHERE user_id = %s
            """, (user_id,))

            user = cursor.fetchone()

    finally:
        connection.close()

    if not user or not user["profile_picture_url"]:
        return jsonify({"error": "No profile picture"}), 404

    try:
        blob = profile_picture_blob(
            user["profile_picture_url"], user_id
        )

        image = BytesIO(blob.download_as_bytes(timeout=30))

        response = send_file(
            image,
            mimetype="image/jpeg"
        )

        response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"

        return response

    except NotFound:
        return jsonify({"error": "Profile picture not found"}), 404

    except Exception:
        current_app.logger.exception(
            "Unable to retrieve profile picture"
        )

        return jsonify({
            "error": "Unable to retrieve profile picture"
        }), 500
@auth.delete("/profile/picture")
def remove_profile_picture():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    if request.headers.get("X-Profile-Action") != "remove":
        return jsonify({"error": "Invalid request"}), 403

    connection = get_connection()
    old_url = None

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT profile_picture_url
                FROM `User`
                WHERE user_id = %s
                FOR UPDATE
            """, (user_id,))

            user = cursor.fetchone()

            if not user:
                connection.rollback()
                return jsonify({"error": "User not found"}), 404

            old_url = user["profile_picture_url"]

            cursor.execute("""
                UPDATE `User`
                SET profile_picture_url = NULL
                WHERE user_id = %s
            """, (user_id,))

        connection.commit()

    except Exception:
        connection.rollback()

        current_app.logger.exception(
            "Unable to remove profile picture"
        )

        return jsonify({
            "error": "Unable to remove profile picture"
        }), 500

    finally:
        connection.close()

    delete_profile_picture(old_url, user_id)

    return jsonify({
        "message": "Profile picture removed successfully",
        "has_profile_picture": False
    })
@auth.get("/profile/picture/<int:target_user_id>")
def get_member_profile_picture(target_user_id):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({"error": "Not authenticated"}), 401

    if user_id == target_user_id:
        return get_profile_picture()

    connection = get_connection()

    try:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT u.profile_picture_url
                FROM `User` u
                WHERE u.user_id = %s
                AND EXISTS (
                    SELECT 1
                    FROM Belongs_to viewer
                    JOIN Belongs_to member
                        ON viewer.project_id = member.project_id
                    WHERE viewer.user_id = %s
                    AND member.user_id = u.user_id
                )
            """, (target_user_id, user_id))

            user = cursor.fetchone()

    finally:
        connection.close()

    if not user or not user["profile_picture_url"]:
        return jsonify({"error": "No profile picture available"}), 404

    try:
        blob = profile_picture_blob(
            user["profile_picture_url"],
            target_user_id
        )

        image = BytesIO(blob.download_as_bytes(timeout=30))

        response = send_file(
            image,
            mimetype="image/jpeg"
        )

        response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"

        return response

    except NotFound:
        return jsonify({"error": "Profile picture not found"}), 404

    except Exception:
        current_app.logger.exception(
            "Unable to retrieve member profile picture"
        )

        return jsonify({
            "error": "Unable to retrieve profile picture"
        }), 500