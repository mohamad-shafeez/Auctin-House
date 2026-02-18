// server/server.js
import mongoose from 'mongoose';
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import http from 'http'; 
import { Server } from 'socket.io'; 
import connectDB from './config/db.js';

// Route Imports
import authRoutes from './routes/authRoutes.js';
import tokenRoutes from './routes/tokenRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import bidRoutes from './routes/bidRoutes.js';
import pollRoutes from './routes/pollRoutes.js';
import chatRoutes from './routes/chatRoutes.js';

// Model Imports
import Message from './models/Message.js';

dotenv.config();
connectDB();

const app = express();

// 1. Create the HTTP server wrapping the Express app
const server = http.createServer(app); 

// 2. Initialize Socket.io
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173", 
    methods: ["GET", "POST"]
  }
});

// 3. Make 'io' accessible to our routes
app.set('io', io);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/tokens', tokenRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bids', bidRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/messages', chatRoutes);


// --- PRIVATE CHAT ROUTES ---
app.get('/api/messages/:userId', async (req, res) => {
  try {
    if (req.params.userId === 'all') {
      const messages = await Message.find()
        .populate('userId', 'name avatar')
        .sort({ createdAt: 1 });
      return res.json(messages);
    }
    const messages = await Message.find({ userId: req.params.userId }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

app.get('/api', (req, res) => {
  res.send('🐔 Chicken Draw API is running...');
});

// 4. Socket.io Real-Time Logic
io.on('connection', (socket) => {
  console.log(`🔌 User Connected: ${socket.id}`);

  // --- EXISTING: Join Private Rooms (Legacy) ---
  socket.on('joinChat', (userData) => {
    if (userData.role === 'admin') {
      socket.join('admin_desk');
    } else {
      socket.join(`user_${userData._id}`);
    }
  });

  // --- NEW: Register User (Matches new ChatBox logic) ---
 // --- NEW: Register User & Broadcast Login Notifications ---
  socket.on('registerUser', ({ userId, role, name, phone }) => {
    socket.join(userId); 
    socket.join(`user_${userId}`); 
    
    if (role === 'admin') {
      socket.join('admin');
      socket.join('admin_desk');
      // Tell all users the Admin is online
      socket.broadcast.emit('systemNotification', `🛡️ Admin (${name}) is now online.`);
    } else {
      // Tell Admins exactly who just logged in
      io.to('admin').to('admin_desk').emit('systemNotification', `👤 ${name} (${phone || 'No Phone'}) just logged in. ID: ${userId.slice(-5)}`);
    }
  });

  // Handle Private Messaging
  socket.on('sendMessage', async (data) => {
    try {
      // Determine exactly who the active user is (whether Admin is replying or User is initiating)
      const activeUserId = data.targetUserId === 'admin' ? data.senderId : (data.targetUserId || data.userId);

      const newMsg = new Message({
        userId: activeUserId, 
        senderId: data.senderId,
        text: data.text || '', // Fallback to empty string if it's an image
        imageUrl: data.imageUrl || null, // NEW: Saves the uploaded Cloudinary chat image
        isAdmin: data.senderRole === 'admin' || data.isAdmin
      });
      await newMsg.save();

      // Send to Admin and the specific User across ALL possible room names
      io.to('admin_desk').to('admin').emit('receiveMessage', data);
      
      if (activeUserId && activeUserId !== 'admin') {
        io.to(`user_${activeUserId}`).to(activeUserId).emit('receiveMessage', data);
      }
    } catch (error) {
      console.error("Message error:", error);
    }
  });

  // Listen for Instagram-style emoji reactions
  socket.on('reactMessage', (data) => {
    // Handle translating the targetRoom to ensure both old and new clients see the emoji
    const legacyRoom = data.targetRoom === 'admin' ? 'admin_desk' : `user_${data.targetRoom}`;
    
    // Broadcast the reaction instantly
    io.to(data.targetRoom).to(legacyRoom).to('admin').emit('messageReacted', data);
  });

  socket.on('disconnect', () => {
    console.log(`❌ User Disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;

// 5. Start the Server
server.listen(PORT, () => {
  console.log(`🚀 Server & Socket running on http://localhost:${PORT}`);
});