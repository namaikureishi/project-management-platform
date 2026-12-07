# Project Management Platform

A full-stack app for planning projects, assigning tasks, and working with a team. Users can register, share projects by role, track task progress and time, and discuss work on each task.

## Tech stack

- Frontend: React 19, Vite, JavaScript
- Backend: Python 3.14, Flask, Gunicorn
- Database: MySQL 8.0 on Google Cloud SQL
- Local database access: Cloud SQL Auth Proxy
- Production database access: Cloud SQL Python Connector
- Secrets: Google Cloud Secret Manager
- File storage: Google Cloud Storage (profile pictures and task attachments)
- Hosting: Google App Engine

## Features

- Register, log in, log out, and reset a forgotten password by email
- Edit a profile, including name, phone number, and profile picture
- Create, edit, and delete projects, with optional start and due dates
- Invite an existing user when creating a project
- Share a project and manage members as Owner, Manager, Member, or Viewer
- Create and update tasks with status, priority, dates, category, and assignee
- Break tasks into subtasks
- Comment on tasks and upload or download attachments
- Log time on a task with a timer
- View project progress and a time-tracking leaderboard
- See tasks assigned to you across projects

## Project structure

```text
project-management-platform/
├── backend/
│   ├── routes/
│   │   ├── auth.py            # Registration, sessions, profile, password reset
│   │   ├── collaboration.py   # Project members and roles
│   │   └── tasks.py           # Tasks, subtasks, time, comments, attachments
│   ├── app.yaml
│   ├── config.py
│   ├── db.py
│   ├── main.py                # Projects API and production frontend serving
│   ├── requirements.txt
│   ├── .gcloudignore
│   └── .env.example
├── frontend/
│   └── src/
│       ├── components/        # Projects, tasks, members, timer, leaderboard
│       ├── pages/             # Auth, profile, project and task details
│       └── App.jsx
├── SECURITY.md
└── README.md
```

`backend/frontend_dist/` is created by the production frontend build and is not part of the source tree.

## Prerequisites

- Node.js and npm
- Python 3.14
- Git
- Google Cloud CLI
- Cloud SQL Auth Proxy
- Access to the Google Cloud project `project-management-app-516323`
- Individual MySQL user credentials

## Local setup

### 1. Frontend

From the repository root:

```bash
cd frontend
npm install
```

### 2. Backend

From the repository root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 3. Environment variables

Inside `backend`:

```bash
cp .env.example .env
```

Set these values in `.env`:

```dotenv
DB_USER=your_database_username
DB_PASSWORD=your_database_password
DB_NAME=managementapp
DB_HOST=127.0.0.1
DB_PORT=3306
INSTANCE_CONNECTION_NAME=project-management-app-516323:us-east4:proj-manage
SECRET_KEY=your_generated_secret_key
ATTACHMENTS_BUCKET=project-management-app-516323-attachments
```

Password reset email also needs:

```dotenv
SMTP_EMAIL=your_gmail_address
SMTP_PASSWORD=your_gmail_app_password
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
APP_URL=http://localhost:5173
```

Generate a Flask secret key with `python3` (the `python` command is not available on every machine):

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

Do not commit `.env` or database credentials.

### 4. Google Cloud

Install the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) and the [Cloud SQL Auth Proxy](https://cloud.google.com/sql/docs/mysql/sql-proxy), then authenticate:

```bash
gcloud auth login
gcloud auth application-default login
gcloud config set project project-management-app-516323
gcloud auth application-default set-quota-project project-management-app-516323
```

Application Default Credentials are required for Cloud Storage (profile pictures and attachments) and for Secret Manager when running outside App Engine.

## Running locally

Use three terminals. Leave each process running.

### Terminal 1: Cloud SQL Auth Proxy

```bash
cloud-sql-proxy --port 3306 project-management-app-516323:us-east4:proj-manage
```

If the proxy was installed in `~/bin`, run `~/bin/cloud-sql-proxy` instead.

### Terminal 2: Backend

```bash
cd backend
source .venv/bin/activate
python3 -m flask --app main run --debug
```

`python main.py` exits immediately. The app has no `__main__` block, so start it with Flask as shown above.

### Terminal 3: Frontend

```bash
cd frontend
npm run dev
```

The Vite dev server proxies `/api` to `http://127.0.0.1:5000`.

## Local URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health check: http://localhost:5000/api/health

## Database

- Engine: MySQL 8.0
- Google Cloud project: `project-management-app-516323`
- Cloud SQL instance: `proj-manage`
- Region: `us-east4`
- Database name: `managementapp`

Local development connects through the Auth Proxy. App Engine connects with the Cloud SQL Python Connector and the `managementapp_service` MySQL account. See [SECURITY.md](SECURITY.md) for account privileges and application checks.

## Permissions

Membership is stored in `Belongs_to`. The backend enforces these roles even if a request skips the frontend.

| Permission | Owner | Manager | Member | Viewer |
| --- | --- | --- | --- | --- |
| View project, members, tasks, and progress | Yes | Yes | Yes | Yes |
| Edit or delete the project | Yes | No | No | No |
| Add or remove members, change roles | Yes | No | No | No |
| Create tasks and manage any task | Yes | Yes | No | No |
| Edit a task assigned to you | Yes | Yes | Yes | No |
| Comment, upload files, and log time | Yes | Yes | Yes | No |

Viewers can read project data. They cannot be assigned tasks.

## API

All routes except health, registration, login, and password reset require a session cookie.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/forgot-password` | Email a reset link |
| POST | `/api/auth/reset-password` | Set a new password |
| GET | `/api/auth/profile` | Profile details |
| PUT | `/api/auth/profile` | Update profile |
| POST | `/api/auth/profile/picture` | Upload a profile picture |
| GET | `/api/auth/profile/picture` | Current user's picture |
| GET | `/api/auth/profile/picture/:user_id` | Another user's picture |
| DELETE | `/api/auth/profile/picture` | Remove profile picture |
| GET | `/api/projects` | Projects for the current user |
| POST | `/api/projects` | Create a project |
| PATCH | `/api/projects/:id` | Update a project (owner) |
| DELETE | `/api/projects/:id` | Delete a project (owner) |
| GET | `/api/projects/:id/progress` | Task completion progress |
| GET | `/api/projects/:id/members` | List members |
| POST | `/api/projects/:id/members` | Add a member (owner) |
| PATCH | `/api/projects/:id/members/:user_id` | Change a role (owner) |
| DELETE | `/api/projects/:id/members/:user_id` | Remove a member (owner) |
| GET | `/api/projects/:id/tasks` | List project tasks |
| GET | `/api/projects/:id/task-options` | Assignees and parent-task choices |
| POST | `/api/projects/:id/tasks` | Create a task |
| GET | `/api/tasks/mine` | Tasks assigned to the current user |
| GET | `/api/tasks/:id` | Task details |
| PATCH | `/api/tasks/:id` | Update a task |
| DELETE | `/api/tasks/:id` | Delete a task |
| POST | `/api/tasks/:id/subtasks` | Add a subtask |
| PATCH | `/api/tasks/:id/subtasks/:subtask_id` | Update a subtask |
| DELETE | `/api/tasks/:id/subtasks/:subtask_id` | Delete a subtask |
| GET | `/api/projects/:id/leaderboard` | Time logged by member |
| GET | `/api/tasks/:id/time-entries` | Time entries for a task |
| POST | `/api/tasks/:id/time-entries` | Start a timer |
| POST | `/api/tasks/:id/time-entries/:entry_id/stop` | Stop a timer |
| GET | `/api/tasks/:id/discussion` | Comments and attachments |
| POST | `/api/tasks/:id/comments` | Add a comment |
| DELETE | `/api/tasks/:id/comments/:comment_id` | Delete a comment |
| POST | `/api/tasks/:id/attachments` | Upload an attachment |
| GET | `/api/tasks/:id/attachments/:attachment_id/download` | Download an attachment |
| DELETE | `/api/tasks/:id/attachments/:attachment_id` | Delete an attachment |

Task statuses are `To Do`, `In Progress`, `In Review`, and `Done`. Priorities are `Low`, `Medium`, and `High`. Project dates use `YYYY-MM-DD`, and the due date cannot be earlier than the start date.

## Production build

From the repository root:

```bash
cd frontend
npm run build -- --outDir ../backend/frontend_dist --emptyOutDir
```

Flask serves that build from `backend/frontend_dist/`. With the proxy and Flask running, open http://localhost:5000. The Vite dev server is only needed while developing the frontend.

## Deployment

The app runs on App Engine Standard (`backend/app.yaml`) with Gunicorn. Production reads `managementapp-db-password` and `managementapp-flask-secret` from Secret Manager through `backend/config.py`. Local runs keep using `.env`.

Build the frontend, then from `backend`:

```bash
gcloud meta list-files-for-upload
gcloud app deploy app.yaml \
  --project=project-management-app-516323 \
  --version=YOUR_VERSION_ID \
  --no-promote \
  --no-stop-previous-version
```

`--no-promote` keeps existing traffic on the current version. `.gcloudignore` excludes `.env`, the virtual environment, and other local files.

Live app: https://project-management-app-516323.uk.r.appspot.com/
