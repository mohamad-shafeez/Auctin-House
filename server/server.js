import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import cors from 'cors';
import mongoose from 'mongoose';
import { Server } from 'socket.io';

import connectDB from './config/db.js';
import { getAllowedOrigins, corsOrigin, verifyAccessToken } from './utils/auth.js';
import authRoutes from './routes/authRoutes.js';
import tokenRoutes from './routes/tokenRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import bidRoutes from './routes/bidRoutes.js';
import pollRoutes from './routes/pollRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import Message from './models/Message.js';
import User from './models/User.js';

connectDB();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: getAllowedOrigins(),
    methods: ['GET', 'POST'],
    credentials: false,
  },
});

app.set('io', io);
app.disable('x-powered-by');
app.use(cors({ origin: corsOrigin, credentials: false }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'auction-house-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/tokens', tokenRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bids', bidRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/messages', chatRoutes);

app.get('/api', (req, res) => {
  res.send('Auction House API is running');
});

// Socket.io connections are authenticated with the same short-lived backend
// token used by the REST API. Client-supplied roles are never trusted.
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) throw new Error('Missing token');
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user || user.isBanned) throw new Error('Unauthorized');
    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Unauthorized'));
  }
});

io.on('connection', (socket) => {
  const user = socket.user;
  const userRoom = `user_${user._id}`;
  socket.join(userRoom);
  if (user.role === 'admin') {
    socket.join('admin');
    socket.join('admin_desk');
  }

  // Older clients still emit this event; the server already knows the identity.
  socket.on('registerUser', () => {
    socket.emit('registered', { id: String(user._id), role: user.role });
  });

  socket.on('sendMessage', async (data = {}) => {
    try {
      const isAdmin = user.role === 'admin';
      const targetUserId = isAdmin ? data.targetUserId : String(user._id);
      if (!isAdmin && data.targetUserId && data.targetUserId !== 'admin') return;
      if (isAdmin && (!targetUserId || !mongoose.isValidObjectId(targetUserId))) return;

      const text = typeof data.text === 'string' ? data.text.slice(0, 2000) : '';
      const imageUrl = typeof data.imageUrl === 'string' ? data.imageUrl : null;
      if (!text.trim() && !imageUrl) return;

      const message = await Message.create({
        userId: targetUserId,
        senderId: String(user._id),
        text,
        imageUrl,
        isAdmin,
      });

      const payload = {
        id: String(message._id),
        _id: String(message._id),
        text: message.text,
        imageUrl: message.imageUrl,
        senderId: String(user._id),
        senderRole: isAdmin ? 'admin' : 'user',
        targetUserId,
        timestamp: message.createdAt,
        reaction: null,
        replyTo: data.replyTo || null,
      };

      io.to('admin_desk').to('admin').emit('receiveMessage', payload);
      if (targetUserId !== 'admin') {
        io.to(`user_${targetUserId}`).emit('receiveMessage', payload);
      }
    } catch (error) {
      console.error('[socket] message failed:', error.message);
    }
  });

  socket.on('reactMessage', async ({ messageId, emoji } = {}) => {
    try {
      if (!messageId || typeof emoji !== 'string' || !emoji.trim()) return;
      const message = await Message.findById(messageId);
      if (!message) return;
      const canReact =
        user.role === 'admin' || String(message.userId) === String(user._id);
      if (!canReact) return;

      message.reaction = emoji.slice(0, 16);
      await message.save();
      io.to(`user_${message.userId}`).to('admin').to('admin_desk').emit('messageReacted', {
        messageId: String(message._id),
        emoji: message.reaction,
      });
    } catch (error) {
      console.error('[socket] reaction failed:', error.message);
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Auction House API listening on http://localhost:${PORT}`);
});
