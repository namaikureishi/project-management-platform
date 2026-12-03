
# Project Management Platform

A full-stack project management application for managing projects, tasks, team collaboration, and productivity.

## Tech Stack

- Frontend: React, Vite, JavaScript
- Backend: Python, Flask
- Database: MySQL
- Cloud Database: Google Cloud SQL
- Cloud Hosting: Google App Engine
- Linter: ESLint

## Project Structure

```text
project-management-platform/
├── backend/
│   ├── main.py
│   ├── db.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
├── database/
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js and npm
- Python 3
- Git
- Google Cloud CLI
- Cloud SQL Auth Proxy
- Access to the group's Google Cloud project and a MySQL user account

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

Inside the backend directory, copy the environment template:

```bash
cp .env.example .env
```

Update DB_USER and DB_PASSWORD with your individual MySQL credentials.

Never commit the .env file or any database credentials.

### 4. Google Cloud Setup

Install the Google Cloud CLI and Cloud SQL Auth Proxy.

- https://cloud.google.com/sdk/docs/install
- https://cloud.google.com/sql/docs/mysql/sql-proxy

Authenticate with Google Cloud:

```bash
gcloud auth application-default login
gcloud config set project project-management-app-516323
gcloud auth application-default set-quota-project project-management-app-516323
```

## Running the Application

Run the following in three separate terminals.

### Terminal 1: Cloud SQL Auth Proxy

```bash
cloud-sql-proxy --port 3306 project-management-app-516323:us-east4:proj-manage
```

If the proxy was manually installed in ~/bin, use ~/bin/cloud-sql-proxy instead.

### Terminal 2: Backend

From the repository root:

```bash
cd backend
source .venv/bin/activate
python -m flask --app main run --debug
```

### Terminal 3: Frontend

From the repository root:

```bash
cd frontend
npm run dev
```

## Local URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health Check: http://localhost:5000/api/health
- Projects API: http://localhost:5000/api/projects

All three processes must remain running during local development.

## Database Configuration

- Database engine: MySQL 8.0
- Google Cloud project: project-management-app-516323
- Cloud SQL instance: proj-manage
- Region: us-east4
- Database: managementapp

The existing cloud database contains the 14 tables established in Milestone 2.

## Current Status

- React frontend initialized
- Flask backend initialized
- Frontend and backend communication configured
- Google Cloud SQL connection established
- Project data retrieval implemented and tested

Application features and production deployment are in development.

Deployed app link: https://project-management-app-516323.uk.r.appspot.com/

## Current Progress

- [x] Initialize frontend and backend
- [x] Configure frontend and backend communication
- [x] Connect backend to Google Cloud SQL
- [x] Implement user registration and login
- [x] Implement session management and logout
- [x] Implement user-specific project retrieval
- [x] Implement project creation
- [ ] Implement project editing and deletion
- [ ] Implement task management
- [ ] Implement collaboration features
- [ ] Implement leaderboard and time tracking
- [ ] Deploy application to Google App Engine