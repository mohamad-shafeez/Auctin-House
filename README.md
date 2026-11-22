# Auction House

A real-time, high-fidelity Live Bidding and Token Draw platform built with React, Tailwind CSS, Express, MongoDB, Socket.io, and Firebase Authentication.

[![CI](https://github.com/mohamad-shafeez/Auction-House/actions/workflows/ci.yml/badge.svg)](https://github.com/mohamad-shafeez/Auction-House/actions/workflows/ci.yml)
![Server tests](https://img.shields.io/badge/server%20tests-4%20passed-success)
![License](https://img.shields.io/badge/license-MIT-blue)

This repository is structured as a monorepo containing:
*   `/client`: A React frontend powered by Vite and Tailwind CSS.
*   `/server`: A Node.js backend using Express, MongoDB (Mongoose), Socket.io, and Cloudinary for media uploads.

---

## ⚡ Core Features

### 1. Hybrid 3-Tier Listing System
The platform manages four types of campaigns under a unified model:
*   **DRAW (Token Grid)**: A 1-to-100 token grid where users can buy specific numbers. Perfect for raffles or slot-based draws.
*   **BID & LIVE_BID (Live Auctions)**: Real-time auction room where bidders compete. Features live bidding leaderboards, instant price updates via WebSockets, and highest-bidder bid withdrawal.
*   **SOCIAL**: Instagram-style social post layout with likes and comments.

### 2. Real-Time WebSocket Architecture
Powered by Socket.io, the application broadcasts events instantly to all active clients:
*   **Instant Bid Broadcasts**: Whenever a user bids, the leaderboard and current highest bid update dynamically on everyone's screen.
*   **Grid Locking**: Real-time locking of token numbers in DRAW campaigns when purchased, preventing double-booking.
*   **Presence Notifications**: System broadcasts online/offline alerts (e.g., when an Administrator joins the workspace or a user logs in).
*   **Live Emoji Reactions**: Instagram-style emoji reactions broadcasted instantly over the chat channel.

### 3. Integrated Real-Time Support Chat
*   A direct, private chat box between individual users and administrators.
*   Supports text messages and **image attachments** (uploaded directly to Cloudinary).
*   **Admin Inbox dashboard**: Groups incoming messages by user, showing unread badges, latest messages, and timestamps, sorted dynamically by recent activity.

### 4. Admin Command Center (God Mode)
*   **User Management Dashboard**: Lists all registered users with real-time statistics (historical wins, current active bids, purchased token details, and idle duration tracker).
*   **Administrative Controls**: Instant ban/blacklist toggles and permanent account deletion from MongoDB.
*   **Campaign Creator**: A file-upload-capable creation form for launching new Draws, Bids, or Social campaigns, featuring image resizing and remote uploading to Cloudinary.

### 5. Server-Verified Authentication
*   **Frontend Sign-In**: Firebase Authentication (Google provider) handles the initial identity check.
*   **Token Exchange**: The client sends the Firebase ID token to `POST /api/auth/sync`. The backend verifies it against Firebase's public JWKS, derives the user identity and role on the server, and returns a short-lived backend JWT.
*   **Protected APIs**: Bidding, token purchases, chat, profile updates, and admin actions require the backend JWT. Client-supplied roles and user IDs are ignored.
*   **Socket.io Handshake**: Socket connections authenticate with the same backend JWT; chat identity is derived from the token, not from client payloads.

---

## 🛠️ Technology Stack

### Frontend
*   **Framework**: React (v19) + Vite (v7)
*   **Styling**: Tailwind CSS (v4)
*   **Icons**: Lucide React
*   **Animations**: Framer Motion
*   **Authentication**: Firebase client library (Google Sign-In)
*   **State & Networking**: Socket.io-client, React Router DOM (v7)

### Backend
*   **Runtime**: Node.js (ES Modules, `"type": "module"`)
*   **Framework**: Express.js
*   **Database**: MongoDB Atlas via Mongoose
*   **Real-time engine**: Socket.io
*   **File Upload Stack**: Multer + Cloudinary (using `multer-storage-cloudinary` storage engine)

---

## 📁 Repository Structure

```text
Auction House/
├── client/                 # React Frontend
│   ├── public/             # Static public assets
│   ├── src/
│   │   ├── assets/         # Images and SVG icons
│   │   ├── components/     # Reusable React components (Navbar, WinnerPopup, ChatBox)
│   │   ├── context/        # Custom state context providers
│   │   ├── pages/          # Page layouts (Dashboard, LiveBidding, Profile, AdminPanel, AdminUsers, etc.)
│   │   ├── firebase.js     # Firebase connection setup
│   │   └── main.jsx        # App entry point
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── server/                 # Express Backend
│   ├── config/             # Database and Cloudinary cloud connections
│   ├── controllers/        # Express request handlers (auth, bid, token)
│   ├── middlewares/        # Custom Express middlewares
│   ├── models/             # Mongoose schemas (User, Poll, Message, BidItem)
│   ├── routes/             # Express API endpoints
│   ├── seed.js             # DB initialization script
│   ├── server.js           # Server & Socket entry point
│   └── package.json
│
└── .gitignore              # Main repository gitignore configuration
```

---

## ⚙️ Setup and Installation

### Prerequisites
*   Node.js (v18 or higher recommended)
*   npm (or yarn)
*   A MongoDB Atlas database cluster
*   A Cloudinary account (for media storage)
*   A Firebase project (for authentication)

### 1. Clone the Repository
```bash
git clone https://github.com/mohamad-shafeez/Auction-House.git
cd Auction-House
```

### 2. Server Configuration
1.  Navigate into the `server` directory:
    ```bash
    cd server
    ```
2.  Install dependencies:
    ```bash
    npm ci
    ```
3.  Configure your environment variables:
    Create a `.env` file based on `.env.example`:
    ```bash
    cp .env.example .env
    ```
    Open the newly created `.env` file and populate it with your actual credentials:
    ```env
    PORT=5000
    MONGO_URI=your_mongodb_connection_uri
    FIREBASE_PROJECT_ID=your_firebase_project_id
    JWT_SECRET=a_long_random_secret
    ADMIN_EMAILS=you@example.com
    CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
    CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
    CLOUDINARY_API_KEY=your_cloudinary_api_key
    CLOUDINARY_API_SECRET=your_cloudinary_api_secret
    ```

### 3. Database Seeding (Optional)
To initialize the database with an active draw (100-token grid), run the seed script:
```bash
node seed.js
```

### 4. Client Configuration
1.  Navigate to the `client` directory:
    ```bash
    cd ../client
    ```
2.  Install dependencies:
    ```bash
    npm ci
    ```
3.  Create a `.env` file based on `.env.example`:
    ```bash
    cp .env.example .env
    ```
4.  Set `VITE_API_URL`, `VITE_SOCKET_URL`, and the six `VITE_FIREBASE_*` values from the Firebase console. `client/src/firebase.js` reads these at build time and fails loudly if any required value is missing.
5.  The Firebase web API key is public in the browser bundle, but it should be restricted by HTTP referrer in the Google Cloud console. Do not treat it as a server secret, and do not commit the real `.env` file.

---

## 🚀 Running the Project

For local development, it is recommended to run the client and server concurrently in two separate terminal windows.

### Start the Express Server
```bash
cd server
npm run dev
```
The server will run on `http://localhost:5000` with hot reloading enabled (via nodemon).

### Start the React App
```bash
cd client
npm run dev
```
The frontend application will spin up at `http://localhost:5173`. Open this URL in your browser.

---

## 🔒 Security & Best Practices

*   **Short-lived backend JWTs**: Firebase ID tokens are verified server-side through Firebase's JWKS and exchanged for a backend JWT. Identity and role come from the server, never from request bodies.
*   **Role enforcement**: Admin-only routes use `requireRole('admin')`. `ADMIN_EMAILS` bootstraps the first admins during `/auth/sync`.
*   **Authenticated Socket.io**: Chat and live bidding sockets require a valid backend JWT; chat messages use the token identity.
*   **CORS allowlist**: `CORS_ORIGINS` is an explicit browser-origin allowlist. Wildcard CORS is not used.
*   **Environment variables**: `.env` is ignored and must never be committed. The repository history was rewritten locally to remove a previously tracked `.env` and `node_modules`; rotate any credential that was ever in the old history before publishing.
*   **Atomic bidding and token claims**: Token purchases and bid updates use atomic MongoDB updates so concurrent requests cannot double-claim a token or overwrite a higher bid.
*   **Banning system**: Users who are flagged or blacklisted by an admin cannot purchase tokens or place bids.
*   **MongoDB automatic expirations**: Active campaigns can specify an `endTime`. The schema includes a `2d` expiration index (`expires: '2d'`) on `endTime`, which cleans up closed campaigns two days after they end.
*   **Tests**: `cd server && npm test` runs the authentication, role, and CORS regression tests (`node --test`).

> **Before publishing:** rotate the Firebase, MongoDB, Cloudinary, and JWT credentials that appeared in the original repository history. The history rewrite is local until an approved force-push.

---

## 📄 License

MIT License. See [LICENSE](LICENSE).
