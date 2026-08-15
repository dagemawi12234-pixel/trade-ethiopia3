# Task Management Dashboard — MERN

A simple full-stack task management dashboard built for the Junior Web Developer assessment.

## Features
- User registration and login with JWT + bcrypt
- Create, update, delete and view tasks
- Task fields: title, description, priority, status, due date
- Dashboard statistics: total, pending, completed
- Search and status/priority filters
- Responsive React UI
- MongoDB integration
- REST API with Express.js

## Project structure
```text
task-management-dashboard/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/authController.js
│   │   ├── controllers/taskController.js
│   │   ├── middleware/auth.js
│   │   ├── models/User.js
│   │   ├── models/Task.js
│   │   ├── routes/authRoutes.js
│   │   ├── routes/taskRoutes.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── pages/
    │   ├── App.jsx
    │   ├── api.js
    │   ├── main.jsx
    │   └── styles.css
    ├── .env.example
    └── package.json
```

## 1. Requirements
Install:
- Node.js 18+
- MongoDB Atlas account (or local MongoDB)
- Git

## 2. Backend setup
```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and set:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=make_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Start:
```bash
npm run dev
```

API runs on `http://localhost:5000`.

## 3. Frontend setup
Open another terminal:
```bash
cd frontend
npm install
```

Copy `.env.example` to `.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

Start:
```bash
npm run dev
```

Open the URL shown by Vite, normally `http://localhost:5173`.

## 4. API endpoints

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Tasks
All task routes require `Authorization: Bearer <token>`.
- `GET /api/tasks`
- `POST /api/tasks`
- `PUT /api/tasks/:id`
- `DELETE /api/tasks/:id`
- `GET /api/tasks/stats`

## 5. Deploy

### Backend — Render
1. Push the project to GitHub.
2. Create a Render Web Service.
3. Set Root Directory to `backend`.
4. Build command: `npm install`
5. Start command: `npm start`
6. Add `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL` environment variables.
7. Deploy and copy the backend URL.

### Frontend — Vercel
1. Import the same GitHub repository into Vercel.
2. Set Root Directory to `frontend`.
3. Add `VITE_API_URL=https://YOUR-BACKEND.onrender.com/api`.
4. Deploy.

Then update the backend's `CLIENT_URL` to your Vercel URL and redeploy the backend if necessary.

## 6. GitHub
From the project root:
```bash
git init
git add .
git commit -m "Build MERN task management dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/task-management-dashboard.git
git push -u origin main
```

## Assessment demo flow
1. Register a new account.
2. Log in.
3. Create several tasks with different priorities/statuses/due dates.
4. Edit one task.
5. Mark one completed.
6. Search/filter tasks.
7. Delete a task.
8. Show dashboard statistics.
