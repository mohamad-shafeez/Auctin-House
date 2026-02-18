// server/routes/chatRoutes.js
import express from 'express';
import Message from '../models/Message.js';
import User from '../models/User.js';

const router = express.Router();

// --- 1. GET ALL CONVERSATIONS (Admin Inbox) ---
router.get('/conversations', async (req, res) => {
  try {
    const conversations = await Message.aggregate([
      { $sort: { createdAt: -1 } }, // Get newest messages first
      {
        $group: {
          _id: "$userId", // Group by the User
          lastMessage: { $first: "$text" },
          lastImage: { $first: "$imageUrl" },
          lastTimestamp: { $first: "$createdAt" },
          unreadCount: { 
            $sum: { $cond: [{ $eq: ["$isAdmin", false] }, 1, 0] } 
          }
        }
      },
      {
        $lookup: {
          from: "users", // Join with the User collection to get names/avatars
          localField: "_id",
          foreignField: "_id",
          as: "userDetails"
        }
      },
      { $unwind: "$userDetails" },
      { $sort: { lastTimestamp: -1 } } // Sort inbox by latest activity
    ]);

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ message: "Failed to load inbox." });
  }
});

// --- 2. GET HISTORY FOR ONE USER ---
router.get('/:userId', async (req, res) => {
  try {
    const messages = await Message.find({ userId: req.params.userId })
      .populate('replyTo') // Bring in the text of the message being replied to
      .sort({ createdAt: 1 });
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: "Failed to load chat." });
  }
});

export default router;