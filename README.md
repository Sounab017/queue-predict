# QueueWell — Hospital Queue Management (Demo)

A front-end prototype for a hospital outpatient queue system: patients log in,
pick a department and branch, get a digital token, and watch their position
update live until it's their turn.

## Run it

No build step — it's plain HTML/CSS/JS.

1. Open `index.html` directly in a browser, **or**
2. Serve the folder locally (recommended, avoids browser file:// restrictions
   on some features):
   ```bash
   cd hospital-queue
   python3 -m http.server 8000
   ```
   then visit `http://localhost:8000`.

## What's implemented

- **Login / Sign up** — mock accounts stored in `localStorage` (no real backend).
- **Select service (department) + branch/location**.
- **Digital token generation** — e.g. `C-42` for Cardiology.
- **Predicted waiting time** — people ahead × average service time for that department.
- **Number of people ahead** and **estimated service time per patient**.
- **Live queue status** — a timer simulates the queue moving forward every few
  seconds; the progress bar and "people ahead" count update automatically.
- **Notification when your turn is near** — an in-page banner/toast fires at
  ≤2 people ahead, plus a real browser `Notification` if the user grants
  permission.
- **Cancel / leave queue** — drops the active ticket and returns to the
  department picker.

## Project structure

```
hospital-queue/
├── index.html   # markup for auth, dashboard, and live-token views
├── style.css    # design system (colors, type, the ticket-stub component)
├── app.js       # state, mock data layer, queue simulation logic
└── README.md
```

## Connecting a real backend

Everything that touches fake data lives in the **DATA LAYER** block at the
top of `app.js` (`getUsers`, `getSession`, `getQueues`, etc.) and the queue
simulation in `startTicking()`. To wire this to a real system:

1. Replace the `localStorage`-based auth functions with calls to your auth
   API (issue a session token instead of storing a plaintext password).
2. Replace `getQueues()` / `saveQueues()` with a `GET /queues` endpoint.
3. Replace `generateToken()` with a server-issued token (so numbers can't
   collide across concurrent patients).
4. Replace the `setInterval` polling in `startTicking()` with either:
   - continued polling against `GET /queue/:ticketId`, or
   - a WebSocket/SSE subscription for true real-time push updates
     (recommended once you have concurrent users — polling every few
     seconds per client doesn't scale well past a small pilot).
5. Trigger real push notifications (web push / SMS) server-side when a
   ticket crosses the "near turn" threshold, rather than relying on the
   client tab staying open.

## Notes on the design

The queue view is built around a torn-ticket "stub" — the same shape as a
physical token you'd tear off a dispenser at a hospital counter — so the
digital token still reads as a real, holdable thing rather than just a
number in a list. The teal/sage palette is meant to feel clinical but calm
rather than sterile-white or alarm-red.
