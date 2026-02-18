// server/routes/pollRoutes.js
import express from 'express';
import Poll from '../models/Poll.js'; 
import User from '../models/User.js'; 
import { upload } from '../config/cloudinary.js';
const router = express.Router();

// @route   POST /api/polls/create
// @desc    Admin creates a new Bid, Draw, or Social post
// @access  Admin Only (You can add your isAdmin middleware here later)
router.post('/create', upload.single('image'), async (req, res) => {
  try {
    const { type, title, pricePerToken, startingBid, endTime } = req.body;

    // Failsafe: Ensure an image was uploaded
    if (!req.file) {
      return res.status(400).json({ message: "An image of the item is required." });
    }

    const newPoll = new Poll({
      type: type,
      title: title,
      imageURL: req.file.path, // Cloudinary secure URL
      // <-- FIX: Converted string data from FormData into real Numbers
      pricePerToken: Number(pricePerToken) || 0, 
      currentBid: Number(startingBid) || 0,
      endTime: endTime ? new Date(endTime) : null,
    });

    // If it's a DRAW, auto-generate the 1-100 tokens
    if (type === 'DRAW') {
      const tokensArray = [];
      for (let i = 1; i <= 100; i++) {
        tokensArray.push({ tokenNumber: i, owner: null, isPaid: false });
      }
      newPoll.tokens = tokensArray;
    }

    const savedPoll = await newPoll.save();
    res.status(201).json(savedPoll);

  } catch (error) {
    console.error("Error creating poll:", error);
    // <-- FIX: Sending the exact error message back so we can see what broke
    res.status(500).json({ message: "Failed to create poll.", error: error.message }); 
  }
});
// @route   POST /api/polls/:id/like
// @desc    Toggle a like on a poll (Add/Remove)
router.post('/:id/like', async (req, res) => {
  try {
    const { userId } = req.body;
    const poll = await Poll.findById(req.params.id);

    if (!poll) return res.status(404).json({ message: "Poll not found" });

    // Check if user already liked it
    const hasLiked = poll.likes.includes(userId);

    if (hasLiked) {
      // Remove the like
      poll.likes = poll.likes.filter(id => id.toString() !== userId);
    } else {
      // Add the like
      poll.likes.push(userId);
    }

    await poll.save();
    res.status(200).json({ likes: poll.likes });
  } catch (error) {
    console.error("Like error:", error);
    res.status(500).json({ message: "Failed to like post." });
  }
});

// @route   POST /api/polls/:id/comment
// @desc    Add a comment to a poll
router.post('/:id/comment', async (req, res) => {
  try {
    const { userId, text } = req.body;
    const poll = await Poll.findById(req.params.id);

    if (!poll) return res.status(404).json({ message: "Poll not found" });
    if (!text || text.trim() === "") return res.status(400).json({ message: "Comment cannot be empty." });

    const newComment = {
      user: userId,
      text: text,
      createdAt: new Date()
    };

    poll.comments.push(newComment);
    await poll.save();

    // Populate the user data before sending back so the frontend has the avatar/name
    await poll.populate('comments.user', 'name avatar');

    res.status(200).json({ comments: poll.comments });
  } catch (error) {
    console.error("Comment error:", error);
    res.status(500).json({ message: "Failed to post comment." });
  }
});
// @route   GET /api/polls
// @desc    Get all active polls for the Feed
router.get('/', async (req, res) => {
  try {
    // Populate replaces the Object IDs with actual names, avatars, and phone numbers!
    const polls = await Poll.find().sort({ createdAt: -1 })
      .populate('highestBidder', 'name avatar')
      .populate('comments.user', 'name avatar')
      .populate('bidHistory.user', 'name avatar phoneNumber'); // <-- ADDED: This is required for your new Bid Leaderboard!
      
    res.status(200).json(polls);
  } catch (error) {
    console.error("Error fetching polls:", error);
    res.status(500).json({ message: "Failed to fetch polls.", error: error.message });
  }
});
// --- PREVIOUS ROUTES (Create and Get Polls) ARE ABOVE THIS ---

// @route   POST /api/polls/buy-token
// @desc    User purchases a specific number on the 1-100 Grid
router.post('/buy-token', async (req, res) => {
  try {
    const { pollId, tokenNumber, userId } = req.body;
    const io = req.app.get('io'); // Grab the socket connection

    const poll = await Poll.findById(pollId);
    if (!poll || poll.type !== 'DRAW') {
      return res.status(404).json({ message: "Draw not found." });
    }

    // Find the specific token in the array
    const tokenIndex = poll.tokens.findIndex(t => t.tokenNumber === tokenNumber);
    if (tokenIndex === -1) {
      return res.status(404).json({ message: "Token number invalid." });
    }

    // Check if someone else bought it a millisecond before!
    if (poll.tokens[tokenIndex].owner) {
      return res.status(400).json({ message: "Too late! Token already purchased." });
    }

    // Fetch user to deduct balance (Optional: you can remove the balance check if you are doing Razorpay later)
    const user = await User.findById(userId);
    if (user.balance < poll.pricePerToken) {
      return res.status(400).json({ message: "Insufficient wallet balance." });
    }

    // Process Transaction
    user.balance -= poll.pricePerToken;
    await user.save();

    // Lock the token
    poll.tokens[tokenIndex].owner = userId;
    poll.tokens[tokenIndex].isPaid = true;
    await poll.save();

    // Broadcast to EVERYONE that this token is gone
    io.emit('tokenPurchased', {
      pollId: poll._id,
      tokenNumber: tokenNumber,
      owner: { _id: user._id, name: user.name, avatar: user.avatar }
    });

    res.status(200).json({ message: "Token secured!", balance: user.balance });

  } catch (error) {
    console.error("Token purchase error:", error);
    res.status(500).json({ message: "Transaction failed.", error: error.message });
  }
});


// @route   POST /api/polls/place-bid
// @desc    User places a live bid on an item
router.post('/place-bid', async (req, res) => {
  try {
    const { pollId, userId, amount } = req.body;
    const io = req.app.get('io');

    const poll = await Poll.findById(pollId);
    if (!poll || poll.type !== 'BID') {
      return res.status(404).json({ message: "Auction not found." });
    }

    // Validation: Is the bid actually higher?
    if (amount <= poll.currentBid) {
      return res.status(400).json({ message: `Bid must be higher than ₹${poll.currentBid}` });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    // Update the Poll Leaderboard
    poll.currentBid = amount;
    poll.highestBidder = userId;
    
    // Create the new bid object for the ledger
    const newBidEntry = {
      user: userId,
      amount: amount,
      timestamp: new Date()
    };
    
    // Add to the front of the array (or push to back, we sort it on frontend)
    poll.bidHistory.unshift(newBidEntry); 

    await poll.save();

    // Broadcast the new bid leaderboard to ALL screens instantly
    io.emit('bidPlaced', {
      pollId: poll._id,
      amount: amount,
      newBid: {
        user: { _id: user._id, name: user.name, avatar: user.avatar, phoneNumber: user.phoneNumber },
        amount: amount,
        timestamp: newBidEntry.timestamp
      }
    });

    res.status(200).json({ message: "Bid placed successfully!" });

  } catch (error) {
    console.error("Bidding error:", error);
    res.status(500).json({ message: "Failed to place bid.", error: error.message });
  }
});
// --- ADMIN ONLY: Delete a Poll ---
router.delete('/:id', async (req, res) => {
  try {
    // Finds the poll by its ID and removes it entirely from MongoDB
    const deletedPoll = await Poll.findByIdAndDelete(req.params.id);
    
    if (!deletedPoll) {
      return res.status(404).json({ message: "Poll not found" });
    }
    
    res.status(200).json({ message: "Poll deleted successfully" });
  } catch (error) {
    console.error("Error deleting poll:", error);
    res.status(500).json({ message: "Failed to delete poll" });
  }
});
// --- PLACE A LIVE BID ---
router.post('/place-bid', async (req, res) => {
  try {
    const { pollId, userId, amount } = req.body;
    const poll = await Poll.findById(pollId);

    if (!poll) return res.status(404).json({ message: "Auction not found" });

    // Failsafe: Prevent bidding if timer is dead
    if (poll.endTime && new Date(poll.endTime) < new Date()) {
      return res.status(400).json({ message: "Too late! The auction has already ended." });
    }

    // Failsafe: Bid must be higher
    if (amount <= poll.currentBid) {
      return res.status(400).json({ message: "Your bid must be higher than the current bid." });
    }

    // Update the poll database
    poll.currentBid = amount;
    poll.highestBidder = userId;
    poll.bidHistory.unshift({ user: userId, amount }); // Adds new bid to the top of the ledger

    await poll.save();

    // Grab the user details to broadcast to everyone's screen
    const populatedPoll = await Poll.findById(pollId).populate('bidHistory.user', 'name avatar phoneNumber');
    const newBid = populatedPoll.bidHistory[0];

    // Broadcast the live bid to all connected sockets
    const io = req.app.get('io');
    io.emit('bidPlaced', { pollId, amount, newBid });

    res.status(200).json({ message: "Bid placed successfully!" });
  } catch (error) {
    console.error("Bid error:", error);
    res.status(500).json({ message: "Failed to place bid" });
  }
});

// --- GET SINGLE AUCTION (For Shareable Links) ---
// IMPORTANT: Keep this at the very bottom of the file!
router.get('/:id', async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id)
      .populate('tokens.owner', 'name avatar')
      .populate('bidHistory.user', 'name avatar phoneNumber')
      .populate('comments.user', 'name avatar');
      
    if (!poll) return res.status(404).json({ message: "Auction not found" });
    
    res.status(200).json(poll);
  } catch (error) {
    res.status(500).json({ message: "Invalid Link" });
    // POST: Withdraw the current highest bid
router.post('/withdraw-bid', async (req, res) => {
  try {
    const { pollId, userId } = req.body;
    const poll = await Poll.findById(pollId);

    if (!poll) return res.status(404).json({ message: "Poll not found" });
    if (poll.bidHistory.length === 0) return res.status(400).json({ message: "No bids to withdraw" });

    // Check if the person requesting withdrawal is actually the top bidder
    const topBid = poll.bidHistory[0];
    const topBidderId = topBid.user._id ? topBid.user._id.toString() : topBid.user.toString();

    if (topBidderId !== userId) {
      return res.status(403).json({ message: "❌ You can only withdraw if you are the highest bidder." });
    }

    // 1. Remove the top bid from the array
    poll.bidHistory.shift();

    // 2. Recalculate the Current Bid
    if (poll.bidHistory.length > 0) {
      poll.currentBid = poll.bidHistory[0].amount; // Drop down to the 2nd place person's bid
    } else {
      poll.currentBid = poll.startingBid || 0; // If no bids left, reset to starting price
    }

    await poll.save();

    // 3. Populate user details so the frontend shows avatars/names correctly
    const updatedPoll = await Poll.findById(pollId).populate('bidHistory.user', 'name avatar phoneNumber');

    // 4. Tell all users instantly that the price dropped
    req.app.get('io').emit('bidWithdrawn', {
      pollId: poll._id,
      newCurrentBid: updatedPoll.currentBid,
      newBidHistory: updatedPoll.bidHistory
    });

    res.status(200).json({ message: "Bid withdrawn successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error withdrawing bid." });
  }
});
  }
});
export default router;