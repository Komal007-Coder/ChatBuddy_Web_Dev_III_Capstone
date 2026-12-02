# ChatBuddy — Real-Time Messaging Web Application (MERN + Socket.IO)

ChatBuddy is a full-stack real-time messaging web application inspired by WhatsApp Web, built with **MongoDB, Express.js, React.js, Node.js, and Socket.IO**.

---

## Key Features

- **Authentication & Security:** Bcrypt password hashing, JWT access & refresh tokens with automatic token refresh & rotation, protected routes, and deactivation enforcement.
- **Role-Based Access Control (RBAC):** Separate `user` and `admin` roles with a dedicated Admin Dashboard to monitor stats, search/filter users, deactivate/activate accounts, and delete users.
- **1-to-1 & Group Messaging:** Real-time private chats and multi-member group chats with group admins, member management, system notifications, and persistent MongoDB history.
- **Socket.IO Real-Time Engine:** JWT-authenticated sockets, multi-tab online/offline presence tracking, throttled typing indicators, instant delivery & seen read receipts (single/double/blue double ticks), and real-time unread count badges.
- **Starred Messages:** Per-user message bookmarking (`starredBy`) with a dedicated Starred Messages view and jump-to-message navigation.
- **In-Chat Message Search:** MongoDB `$text` index search within conversations with partial-match fallback, pagination, and scroll-to-message highlighting.

---

## Project Structure

```text
chatbuddy/
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── sockets/socketHandler.js
│   ├── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend/
    ├── src/
    │   ├── assets/
    │   ├── components/
    │   ├── context/
    │   ├── hooks/
    │   ├── pages/
    │   ├── services/
    │   ├── styles/
    │   ├── utils/
    │   ├── App.jsx
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Prerequisites (Windows)

1. **Node.js (v18 LTS or v20 LTS):** https://nodejs.org/
2. **MongoDB Community Server** (https://www.mongodb.com/try/download/community) **or** a free **MongoDB Atlas** cluster (https://www.mongodb.com/atlas).

---

## Local Setup & Run Commands (VS Code Terminal / PowerShell)

### 1. Backend Setup

```powershell
cd backend
npm install
```

Configure `backend/.env` (copy from `backend/.env.example` if needed) with your `MONGO_URI` and strong random JWT secrets.

Seed sample users (1 Admin + 3 Normal Users + sample chats):

```powershell
npm run seed
```

Start the backend server:

```powershell
npm run dev
```

Backend runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### 2. Frontend Setup

Open a second terminal in VS Code:

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

---

## Sample Test Accounts (after `npm run seed`)

Credentials come from `backend/.env` (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_USER_PASSWORD`):

| Role  | Email                  | Env Password Variable  |
|-------|------------------------|------------------------|
| Admin | `admin@chatbuddy.dev`  | `SEED_ADMIN_PASSWORD`  |
| User  | `aarav@chatbuddy.dev`  | `SEED_USER_PASSWORD`   |
| User  | `priya@chatbuddy.dev`  | `SEED_USER_PASSWORD`   |
| User  | `rohan@chatbuddy.dev`  | `SEED_USER_PASSWORD`   |

---

## Deployment Guide (Render + Vercel + MongoDB Atlas)

### 1. MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Add a database user and allow network access (`0.0.0.0/0` for Render or specific egress IPs).
3. Copy the SRV connection string into `MONGO_URI`.

### 2. Deploy Backend on Render
1. Create a **New Web Service** connected to your repository with Root Directory set to `backend`.
2. Build Command: `npm install`
3. Start Command: `npm start`
4. Set Environment Variables:
   - `NODE_ENV=production`
   - `MONGO_URI=<your-atlas-uri>`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
   - `JWT_ACCESS_SECRET=<strong-64-char-secret>`
   - `JWT_REFRESH_SECRET=<different-strong-64-char-secret>`
   - `JWT_ACCESS_EXPIRES_IN=15m`
   - `JWT_REFRESH_EXPIRES_IN=7d`

### 3. Deploy Frontend on Vercel
1. Import the repository into Vercel with Root Directory set to `frontend` and Framework Preset `Vite`.
2. Set Environment Variables:
   - `VITE_API_URL=https://<your-render-service>.onrender.com/api`
   - `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`
3. Add a `vercel.json` SPA rewrite in `frontend/` if needed so direct refreshes on `/login` or `/admin` resolve to `index.html`.
