# Live Ops Helpdesk

A real-time collaborative ticket management system built for support operations teams. Live Ops Helpdesk enables multiple support agents to manage customer tickets while preventing conflicting edits through server-controlled ticket locking.

## Live Deployment

- **Frontend:** https://live-ops-helpdesk-iota.vercel.app/
- **Backend API:** https://live-ops-helpdesk-kwd5.onrender.com/
- **GitHub Repository:** https://github.com/shahira-sohail/live_ops_helpdesk

## Project Overview

Live Ops Helpdesk addresses a common problem in support operations: multiple agents attempting to modify the same ticket simultaneously.

The application uses real-time communication and server-side locking to ensure that only one agent can edit a ticket at a time. Other agents receive immediate lock updates and cannot modify or unlock tickets owned by another agent.

The system is designed around a collaborative support environment of approximately 50 agents.

## Key Features

### Ticket Management
- Create, view, update, and delete support tickets.
- Manage ticket priorities: LOW, MEDIUM, HIGH, and URGENT.
- Track ticket statuses: OPEN, IN_PROGRESS, and RESOLVED.
- Validate incoming ticket data using Zod.

### Real-Time Collaboration
- Real-time dashboard synchronization using Socket.IO.
- Instant notifications when tickets are locked or unlocked.
- Server-side in-memory lock management using JavaScript Map.
- Lock ownership tracked using socket IDs.
- Prevent multiple agents from editing the same ticket simultaneously.
- Only the lock owner can unlock their ticket.

### Connection & Lock Recovery
- Automatically release locks when an agent disconnects.
- Restore current lock state when an agent reconnects.
- Send an initial lock snapshot when an agent joins the dashboard.
- Handle invalid lock requests and stale lock states.

### Security & Reliability
- Helmet security middleware.
- API rate limiting.
- Zod request validation.
- Centralized error handling.
- Protection against deleting locked tickets.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | CSS |
| Icons | Lucide React |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Real-Time Communication | Socket.IO |
| Validation | Zod |
| HTTP Client | Axios |
| Testing | Vitest, Supertest |
| Deployment | Vercel, Render |

## Project Structure

```text
live-ops-helpdesk/
│
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   └── ticketController.js
│   ├── middleware/
│   │   └── errorMiddleware.js
│   ├── models/
│   │   └── Ticket.js
│   ├── routes/
│   │   └── ticketRoutes.js
│   ├── services/
│   │   └── lockService.js
│   ├── sockets/
│   │   └── socketHandler.js
│   ├── tests/
│   │   ├── ticket.test.js
│   │   └── lock.test.js
│   ├── app.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   └── assets/
│   ├── public/
│   ├── index.html
│   └── package.json
│
├── .gitignore
└── README.md
```

## Real-Time Socket Events

| Event | Direction | Purpose |
|---|---|---|
| `join_dashboard` | Client → Server | Join the dashboard with staff information |
| `lock_ticket` | Client → Server | Request a ticket lock |
| `unlock_ticket` | Client → Server | Request release of an owned lock |
| `lock_snapshot` | Server → Client | Receive the current lock state |
| `lock_updated` | Server → Clients | Broadcast a successful lock |
| `lock_released` | Server → Clients | Broadcast a released lock |

### Ticket Locking Workflow

1. An agent connects to the dashboard.
2. The server sends the current lock snapshot.
3. The agent requests a ticket lock.
4. The server checks its in-memory lock Map.
5. If the ticket is available, the server assigns ownership to the requesting socket.
6. The updated lock state is broadcast to connected clients.
7. Other agents cannot edit or unlock that ticket.
8. When the owner unlocks or disconnects, the server releases the lock and broadcasts the update.

## API Endpoints

Base URL: `/api`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Check backend health |
| GET | `/tickets` | Retrieve tickets |
| POST | `/tickets` | Create a ticket |
| PUT | `/tickets/:id` | Update a ticket |
| DELETE | `/tickets/:id` | Delete a ticket |

## Environment Variables

### Backend

Create a `.env` file inside the `backend/` directory:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/live_ops_helpdesk
FRONTEND_URL=http://localhost:5173
```

### Frontend

Create a `.env` file inside the `frontend/` directory:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Never commit `.env` files or expose database credentials.

## Local Installation & Setup

### Prerequisites

- Node.js
- npm
- MongoDB local instance or MongoDB Atlas account
- Git

### 1. Clone the repository

```bash
git clone https://github.com/shahira-sohail/live_ops_helpdesk.git
cd live_ops_helpdesk
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

Configure the backend `.env` file and start the server:

```bash
npm run dev
```

Backend runs at:

`http://localhost:5000`

### 3. Install frontend dependencies

Open another terminal:

```bash
cd frontend
npm install
```

Configure the frontend `.env` file and start the development server:

```bash
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## Testing

### Backend Tests

```bash
cd backend
npm test
```

### Frontend Linting

```bash
cd frontend
npm run lint
```

### Frontend Production Build

```bash
cd frontend
npm run build
```

## Deployment

The application is deployed using:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas

Production environment variables are configured separately through the respective deployment dashboards.

## Design & Architecture Decisions

- **Server-authoritative locking:** The backend controls lock ownership rather than trusting frontend state.
- **In-memory lock storage:** A JavaScript Map provides fast access to active ticket locks.
- **Socket-based ownership:** Each lock is associated with a socket connection, allowing automatic cleanup on disconnect.
- **Separation of concerns:** Routes, controllers, models, services, middleware, and socket handlers are maintained separately.
- **Real-time synchronization:** Socket.IO broadcasts lock changes to connected dashboard clients.

## Limitations

- Active locks are stored in memory and are not persisted across backend restarts.
- The current implementation is designed around a single backend instance; multi-instance deployments would require shared lock storage and coordination.
- Staff identity is currently a demonstration identity, not a production authentication system.
- The free hosting tier may experience cold starts after inactivity.

## Future Improvements

- Production-grade staff authentication and role-based access control.
- Distributed lock management for horizontally scaled backend instances.
- Audit logs for ticket updates and agent activities.
- Advanced ticket filtering, search, and reporting.
- Automated load testing with concurrent agents.

## Author

**Shahira Sohail**

- GitHub: https://github.com/shahira-sohail
- LinkedIn: https://www.linkedin.com/in/shahira-sohail-a106b0310/

---

*Live Ops Helpdesk — Real-time collaboration for reliable support operations.*