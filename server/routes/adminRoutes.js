// server/routes/adminRoutes.js
import express from 'express';
import User from '../models/User.js';
import Poll from '../models/Poll.js';
import { upload } from '../config/cloudinary.js';
import { declareWinner } from '../controllers/adminController.js';
import { requireAuth, requireRole } from '../utils/auth.js';

const router = express.Router();

// Every route below is admin-only. The old version exposed the entire user
// directory, ban endpoint, and delete endpoint to unauthenticated callers.
router.use(requireAuth, requireRole('admin'));

// --- 1. GET ALL USERS (GOD MODE DATA GATHERING) ---
router.get('/users', async (req, res) => {
  try {
    const users = await User.find().lean();
    const activePolls = await Poll.find({ isActive: true }).lean();
    const closedPolls = await Poll.find({ isActive: false }).lean();

    const usersWithDeepStats = users.map(u => {
      // Find all tokens this user currently holds in active draws
      let currentTokens = [];
      activePolls.filter(p => p.type === 'DRAW').forEach(p => {
        p.tokens.forEach(t => {
          if (t.owner?.toString() === u._id.toString()) {
            currentTokens.push({ pollTitle: p.title, tokenNumber: t.tokenNumber });
          }
        });
      });

      // Find all active polls where this user is the highest bidder
      let currentBids = [];
      activePolls.filter(p => p.type === 'BID').forEach(p => {
        if (p.highestBidder?.toString() === u._id.toString()) {
          currentBids.push({ pollTitle: p.title, amount: p.currentBid });
        }
      });

      // Calculate historical wins
      const winCount = closedPolls.filter(p => p.highestBidder?.toString() === u._id.toString()).length;

      return { 
        ...u, 
        winCount, 
        currentTokens, 
        currentBids,
        // Calculate hours since last active
        hoursSinceActive: Math.floor((new Date() - new Date(u.lastActive || u.updatedAt)) / (1000 * 60 * 60))
      };
    });

    res.json(usersWithDeepStats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- 2. BAN / UNBAN A USER ---
router.put('/users/:id/ban', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.isBanned = !user.isBanned; // Toggles between true and false
    await user.save();
    
    res.json({ message: user.isBanned ? "User Blacklisted" : "User Unbanned", user });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- 3. PERMANENTLY DELETE A USER ---
router.delete('/users/:id', async (req, res) => {
  try {
    if (req.params.id === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot delete your own admin account" });
    }
    const deletedUser = await User.findByIdAndDelete(req.params.id);
    if (!deletedUser) return res.status(404).json({ message: "User not found" });
    
    res.json({ message: "User wiped from the database completely." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- 5. DECLARE A DRAW WINNER (legacy TokenDraw flow) ---
router.post('/draws/winner', declareWinner);
// --- 4. ADMIN ONLY: UPLOAD CHAT IMAGE ---
router.post('/chat/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "No image provided" });
    
    // Cloudinary automatically returns the secure URL in req.file.path
    res.status(200).json({ imageUrl: req.file.path });
  } catch (error) {
    console.error("Chat image upload error:", error);
    res.status(500).json({ message: "Failed to upload image" });
  }
});

export default router;