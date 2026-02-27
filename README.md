# University Management System (UMS) — Academic Portal v2.0

A full-stack academic management platform built for universities to centralize student records, financial operations, and secure faculty–student communication. Designed with a deep teal aesthetic, clean typography, and meaningful DSA internals throughout.

---

## Overview

UMS gives students a unified portal for tracking academic performance, managing fee payments, and communicating with faculty and administration. The system is built entirely without third-party UI frameworks — every component is hand-crafted with Vanilla HTML, CSS, and JavaScript on the frontend, and a lean Node.js/Express API on the backend.

---

## Key Features

**Authentication** — JWT-based sign-in and registration with bcrypt password hashing and `httpOnly` cookie sessions.

**Academic Dashboard** — Real-time GPA computation, per-course attendance tracking with progress bars, and a personalized welcome banner updated by time of day.

**Finance Module** — Semester-wise fee records with live payment processing, a receipt modal on successful payment, and outstanding balance highlighting.

**Messaging** — Role-restricted messaging (students can only contact faculty or admin) with polling-based live updates and a split-panel chat interface.

**Notices Board** — Priority-flagged announcements from administration, library, and IT — color coded by urgency level.

**Collapsible Sidebar** — Icon-only collapsed mode for more screen space, with smooth CSS transitions.

---

## DSA Implementation

The system demonstrates four concrete data structure usages in the JavaScript layer:

| Structure | Location | Purpose |
|-----------|----------|---------|
| **Stack** | `dashboard.js` | Navigation history — tracks which pages the user has visited in order |
| **Stack** | `dashboard.js` | Sorts contacts by recency — most recently messaged contacts appear first |
| **Queue** | `dashboard.js` | Outgoing message queue — ensures optimistic render order on send |
| **HashMap** | `dashboard.js` | Message cache — maps `contact_id → message[]` to avoid redundant API calls |
| **Stack** | `auth.js` | Auth attempt log — tracks login/register actions for the session |

On the backend, SQLite relations enforce referential integrity, and an indexed join is used for fast message thread retrieval.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | HTML5, CSS3, Vanilla JS (ES6+) |
| Backend | Node.js, Express.js |
| Database | SQLite via `better-sqlite3` |
| Auth | JWT + bcryptjs |
| Fonts | Playfair Display, DM Sans (Google Fonts) |

Zero frontend build tools. Zero UI frameworks. No external CSS dependencies.

---

## Getting Started

**Prerequisites:** Node.js v14+

```bash
# 1. Clone the repository
git clone https://github.com/saiiexd/UMS-System.git
cd UMS-System

# 2. Install dependencies
npm install

# 3. Start the server
node backend/server.js
```

Open **http://localhost:5000** in your browser.

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Student | `alex@ums.edu` | `password123` |
| Faculty | `sarah@ums.edu` | `password123` |
| Admin | `admin@ums.edu` | `password123` |

---

## Project Structure

```
UMS-System/
├── backend/
│   └── server.js          # Express API, database init, all routes
├── public/
│   ├── index.html          # Auth page (sign in / register)
│   ├── pages/
│   │   └── dashboard.html  # Main app shell with sidebar + pages
│   ├── css/
│   │   ├── main.css         # Global styles, auth, components
│   │   └── dashboard.css    # App layout, sidebar, all page styles
│   └── js/
│       ├── auth.js          # Login/register logic
│       └── dashboard.js     # Full dashboard: nav, data, DSA structures
├── package.json
└── ums.db                  # SQLite DB (auto-generated on first run)
```

---

## License

Open-source under the MIT License.
