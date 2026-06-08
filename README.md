# 🔨 Auction House (Chicken Draw)

A real-time, high-fidelity Live Bidding and Token Draw platform built with React, Tailwind CSS, Express, MongoDB, Socket.io, and Firebase Authentication.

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

### 5. Multi-Service Authentication
*   **Frontend Auth**: Managed securely by Firebase Authentication (configured for Google Provider sign-in).
*   **Backend Sync**: Authenticated users are synchronized with the MongoDB cluster on login, creating or updating user records dynamically.
*   **Profile Manager**: Allows users to update their name, phone number, address, and upload custom profile pictures (avatars) directly to Cloudinary.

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
git clone https://github.com/<your-username>/Auctin-House.git
cd Auctin-House
```

### 2. Server Configuration
1.  Navigate into the `server` directory:
    ```bash
    cd server
    ```
2.  Install dependencies:
    ```bash
    npm install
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
    npm install
    ```
3.  *Note: Firebase credentials are automatically loaded from the client config inside `client/src/firebase.js`. If you wish to use a different project, update the config object in that file.*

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
*   **Environment Variables**: The backend `.env` file contains sensitive API keys. It is actively ignored by the root-level `.gitignore` and must never be pushed to GitHub.
*   **Banning System**: Users who are flagged or blacklisted by an Admin cannot perform crucial actions like purchasing tokens or placing bids.
*   **MongoDB Automatic Expirations**: Active campaigns can specify an `endTime`. The database schema includes a `2d` expiration index (`expires: '2d'`) on the `endTime` field, which automatically cleans up closed campaigns 2 days after they end.
