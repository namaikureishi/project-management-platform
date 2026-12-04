## Security

### Database Security

The application uses separate MySQL accounts for development and production.
Each developer has individual database credentials, while the deployed
application uses a dedicated account (`managementapp_service`).

The production account is limited to the following privileges:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE
ON managementapp.*
TO 'managementapp_service'@'%';
```

Permissions were verified using:

```sql
SHOW GRANTS FOR 'managementapp_service'@'%';
```

The application account cannot create or drop tables, modify the database
schema, or grant privileges to other users. Application users do not have
direct access to the database.

Local development uses Cloud SQL Auth Proxy, while production uses the
Cloud SQL Python Connector. Production credentials are stored in Google
Cloud Secret Manager and accessed through a dedicated runtime service account.
Local credentials are stored in `.env`, which is excluded from Git.

### Application Security

- User passwords are hashed before being stored in the database.
- Flask sessions are used to authenticate users.
- Parameterized SQL queries are used to prevent SQL injection.
- Users can only access projects they belong to.
- Only project owners can edit or delete projects and manage project members.
- User input is validated on the backend.
- Production session cookies use Secure, HttpOnly, and SameSite settings.

For example, parameterized queries are used when retrieving users:

```python
cursor.execute("""
    SELECT user_id, name, email
    FROM User
    WHERE email = %s
""", (email,))
```

Protected routes check for an authenticated session:

```python
user_id = session.get("user_id")

if not user_id:
    return jsonify({"error": "Not authenticated"}), 401
```

### Project Permissions

Project roles are stored in the `Belongs_to` table.

| Permission | Owner | Manager | Member | Viewer |
| --- | --- | --- | --- | --- |
| View project | Yes | Yes | Yes | Yes |
| View project members | Yes | Yes | Yes | Yes |
| View project progress | Yes | Yes | Yes | Yes |
| Edit project | Yes | No | No | No |
| Delete project | Yes | No | No | No |
| Add or remove members | Yes | No | No | No |
| Change member roles | Yes | No | No | No |

These permissions are enforced on the backend, even if a user attempts
to bypass the frontend and call an API endpoint directly.

### Security Testing

Project membership and ownership restrictions were tested using separate
owner and member accounts. Unauthorized requests to add or remove members
returned HTTP 403 (Forbidden). Production database connectivity and
application account privileges were also verified.