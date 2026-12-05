not up to date 
# Project Management Platform

A full-stack project management application for managing projects, tasks, team collaboration, and productivity.

## Tech Stack

- Frontend: React, Vite, JavaScript
- Backend: Python, Flask
- Database: MySQL 8.0
- Cloud Database: Google Cloud SQL
- Cloud Hosting: Google App Engine
- Database Connectivity: Cloud SQL Auth Proxy, Cloud SQL Python Connector
- Credential Management: Google Cloud Secret Manager
- Production Server: Gunicorn
- Linter: ESLint

## Project Structure

```text
project-management-platform/
├── backend/
│   ├── routes/
│   │   ├── auth.py
│   │   └── collaboration.py
│   ├── frontend_dist/       # Generated production build
│   ├── app.yaml
│   ├── config.py
│   ├── db.py
│   ├── main.py
│   ├── requirements.txt
│   ├── .gcloudignore
│   └── .env.example
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── CreateProject.jsx
│       │   └── ProjectCard.jsx
│       │   └── ProjectMembers.jsx
│       ├── pages/
│       │   └── Auth.jsx
│       ├── App.jsx
│       └── App.css
├── database/
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js and npm
- Python 3.14
- Git
- Google Cloud CLI
- Cloud SQL Auth Proxy
- Access to the group's Google Cloud project
- Individual MySQL user credentials

## Local Development Setup

### 1. Frontend Setup

From the repository root:

```bash
cd frontend
npm install
```

### 2. Backend Setup

From the repository root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 3. Environment Variables

Inside the backend directory:

```bash
cp .env.example .env
```

Configure the following environment variables:

```dotenv
DB_USER=your_database_username
DB_PASSWORD=your_database_password
DB_NAME=managementapp
DB_HOST=127.0.0.1
DB_PORT=3306
INSTANCE_CONNECTION_NAME=project-management-app-516323:us-east4:proj-manage
SECRET_KEY=your_generated_secret_key
```

Generate a unique Flask secret key:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Never commit the `.env` file or database credentials.

### 4. Google Cloud Setup

Install Google Cloud CLI and Cloud SQL Auth Proxy:

- https://cloud.google.com/sdk/docs/install
- https://cloud.google.com/sql/docs/mysql/sql-proxy

Authenticate with Google Cloud:

```bash
gcloud auth login
gcloud auth application-default login
gcloud config set project project-management-app-516323
gcloud auth application-default set-quota-project project-management-app-516323
```

## Running the Application Locally

Run the following in three separate terminals.

### Terminal 1: Cloud SQL Auth Proxy

```bash
cloud-sql-proxy --port 3306 project-management-app-516323:us-east4:proj-manage
```

If the proxy was manually installed in `~/bin`, use `~/bin/cloud-sql-proxy` instead.

### Terminal 2: Backend

```bash
cd backend
source .venv/bin/activate
python -m flask --app main run --debug
```

### Terminal 3: Frontend

```bash
cd frontend
npm run dev
```

All three processes must remain running during normal local development.

## Local URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health Check: http://localhost:5000/api/health
- Projects API: http://localhost:5000/api/projects

## Database Configuration

- Database engine: MySQL 8.0
- Google Cloud project: project-management-app-516323
- Cloud SQL instance: proj-manage
- Region: us-east4
- Database: managementapp

The existing cloud database contains the 14 tables established in Milestone 2.

## Authentication

The application supports:

- User registration
- Password hashing
- User login and logout
- Session-based authentication
- User-specific project access
- Owner-only project editing and deletion

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /api/health | Backend health check |
| POST | /api/auth/register | Register a user |
| POST | /api/auth/login | Log in |
| POST | /api/auth/logout | Log out |
| GET | /api/auth/me | Retrieve authenticated user |
| GET | /api/projects | Retrieve user's projects |
| POST | /api/projects | Create a project |
| PATCH | /api/projects/:id | Update a project (owner only) |
| DELETE | /api/projects/:id | Delete a project (owner only) |
| GET | /api/projects/:id/members | Retrieve project members |
| POST | /api/projects/:id/members | Add a member (owner only) |
| PATCH | /api/projects/:id/members/:user_id | Update member role (owner only) |
| DELETE | /api/projects/:id/members/:user_id | Remove a member (owner only) |

## Production Build

From the repository root:

```bash
cd frontend
npm run build -- --outDir ../backend/frontend_dist --emptyOutDir
```

Flask serves the compiled React application from `backend/frontend_dist/`.

To test the production frontend locally, start Flask and the Cloud SQL Auth Proxy, then visit http://localhost:5000.

A separate Vite development server is not required when testing the production build.

## Project Collaboration

The application supports:

- Adding registered users to projects by email
- Viewing project members
- Accessing shared projects
- Updating member roles
- Removing project members
- Role-based authorization

### Project Permissions

| Permission | Owner | Manager | Member | Viewer |
| --- | --- | --- | --- | --- |
| View project | Yes | Yes | Yes | Yes |
| View project members | Yes | Yes | Yes | Yes |
| Edit project details | Yes | No | No | No |
| Delete project | Yes | No | No | No |
| Add members | Yes | No | No | No |
| Remove members | Yes | No | No | No |
| Change member roles | Yes | No | No | No |

Project membership is maintained through the Belongs_to table.
Backend authorization checks restrict membership management to
project owners and prevent unauthorized role changes.

Task-level permissions are being developed separately.

## Google Cloud Deployment

The application is configured for Google App Engine Standard Environment using Python and Gunicorn.

### Production Database Access

The deployed application uses:

- Cloud SQL Python Connector
- A dedicated MySQL application account
- A dedicated Google Cloud runtime service account
- Restricted database permissions
- Google Cloud Secret Manager

Production credentials are retrieved dynamically rather than stored in source code.

### Secret Manager

The following secrets are configured:

- `managementapp-db-password`
- `managementapp-flask-secret`

The deployed application retrieves these secrets through `backend/config.py`.

Local development continues to use `.env`.

### Deployment

Build the frontend before deployment:

```bash
cd frontend
npm run build -- --outDir ../backend/frontend_dist --emptyOutDir
cd ../backend
```

Verify the files included in the deployment:

```bash
gcloud meta list-files-for-upload
```

Deploy a separate test version:

```bash
gcloud app deploy app.yaml \
  --project=project-management-app-516323 \
  --version=YOUR_VERSION_ID \
  --no-promote \
  --no-stop-previous-version
```

The `--no-promote` flag prevents the new version from automatically receiving existing application traffic.

Test versions may still be publicly reachable. Review access controls and credentials before deployment.

The `.gcloudignore` file controls which files are uploaded, excluding local environment files, virtual environments, and unnecessary files.

### Application URL

https://project-management-app-516323.uk.r.appspot.com/

The initial application has been deployed to Google App Engine.
New collaboration features have been implemented and tested
locally and are pending deployment.

## Current Progress

- [x] Initialize React frontend
- [x] Initialize Flask backend
- [x] Configure frontend and backend communication
- [x] Connect backend to Google Cloud SQL
- [x] Implement user registration and login
- [x] Implement session management and logout
- [x] Implement user-specific project retrieval
- [x] Implement project creation
- [x] Implement project editing and deletion
- [x] Configure React production build
- [x] Configure Flask to serve the production frontend
- [x] Configure Cloud SQL Python Connector
- [x] Configure Google Cloud Secret Manager
- [x] Configure production service account and IAM permissions
- [x] Verify production database connectivity locally
- [X] Complete and verify App Engine deployment
- [ ] Implement task and subtask management
- [x] Implement collaboration features
- [x] Implement shared project access
- [x] Implement adding and removing project members
- [x] Implement project role management
- [x] Implement React collaboration interface
- [x] Test collaboration backend authorization
- [ ] Implement leaderboard and time tracking
- [ ] Improve user interface and styling
- [ ] Define and document database-level security (developer vs. end-user access)
- [ ] Write and run GRANT/REVOKE statements to restrict privileges (e.g., limited app account vs. individual developer accounts)
- [ ] Verify the app's production MySQL account has only the permissions it needs
- [ ] Document application-level security with code snippets (password hashing, session auth, owner-only edit/delete checks, parameterized queries, Secret Manager)
- [ ] Write up advanced SQL commands and explain which app features use them
