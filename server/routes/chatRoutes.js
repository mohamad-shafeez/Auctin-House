import express from 'express';
import Message from '../models/Message.js';
import { requireAuth, requireRole } from '../utils/auth.js';

const router = express.Router();

// --- 1. GET ALL CONVERSATIONS (Admin Inbox) ---
router.get('/conversations', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const conversations = await Message.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$userId',
          lastMessage: { $first: '$text' },
          lastImage: { $first: '$imageUrl' },
          lastTimestamp: { $first: '$createdAt' },
          unreadCount: {
            $sum: { $cond: [{ $eq: ['$isAdmin', false] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userDetails',
        },
      },
      { $unwind: '$userDetails' },
      { $sort: { lastTimestamp: -1 } },
    ]);

    return res.json(conversations);
  } catch (error) {
    console.error('[chat] inbox failed:', error);
    return res.status(500).json({ message: 'Failed to load inbox.' });
  }
});

// --- 2. GET HISTORY FOR ONE USER ---
router.get('/:userId', requireAuth, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && req.params.userId !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only read your own conversation.' });
    }

    const messages = await Message.find({ userId: req.params.userId })
      .populate('replyTo')
      .sort({ createdAt: 1 });
    return res.json(messages);
  } catch (error) {
    console.error('[chat] history failed:', error);
    return res.status(500).json({ message: 'Failed to load chat.' });
  }
});

export default router;
