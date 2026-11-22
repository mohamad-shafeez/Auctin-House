import express from 'express';
import Poll from '../models/Poll.js';
import User from '../models/User.js';
import { upload } from '../config/cloudinary.js';
import { requireAuth, requireRole } from '../utils/auth.js';

const router = express.Router();

const POLL_TYPES = new Set(['DRAW', 'BID', 'LIVE_BID', 'SOCIAL']);

function parseEndTime(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// @route   POST /api/polls/create
// @desc    Admin creates a new Bid, Draw, or Social post
// @access  Admin
router.post('/create', requireAuth, requireRole('admin'), upload.single('image'), async (req, res) => {
  try {
    const { type, title, pricePerToken, startingBid, endTime } = req.body;

    if (!POLL_TYPES.has(type)) {
      return res.status(400).json({ message: 'Invalid poll type.' });
    }
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'A title is required.' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'An image of the item is required.' });
    }

    const newPoll = new Poll({
      sellerId: req.user._id,
      type,
      title: title.trim(),
      imageURL: req.file.path,
      pricePerToken: Math.max(0, Number(pricePerToken) || 0),
      currentBid: Math.max(0, Number(startingBid) || 0),
      endTime: parseEndTime(endTime),
    });

    if (type === 'DRAW') {
      newPoll.tokens = Array.from({ length: 100 }, (_, index) => ({
        tokenNumber: index + 1,
        owner: null,
        isPaid: false,
      }));
    }

    const savedPoll = await newPoll.save();
    return res.status(201).json(savedPoll);
  } catch (error) {
    console.error('[polls] create failed:', error);
    return res.status(500).json({ message: 'Failed to create poll.' });
  }
});

// @route   POST /api/polls/:id/like
// @desc    Toggle a like on a poll
// @access  Authenticated
router.post('/:id/like', requireAuth, async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ message: 'Poll not found' });

    const alreadyLiked = poll.likes.some((id) => id.toString() === String(req.user._id));
    if (alreadyLiked) {
      poll.likes = poll.likes.filter((id) => id.toString() !== String(req.user._id));
    } else {
      poll.likes.push(req.user._id);
    }
    await poll.save();
    return res.status(200).json({ likes: poll.likes });
  } catch (error) {
    console.error('[polls] like failed:', error);
    return res.status(500).json({ message: 'Failed to like post.' });
  }
});

// @route   POST /api/polls/:id/comment
// @desc    Add a comment to a poll
// @access  Authenticated
router.post('/:id/comment', requireAuth, async (req, res) => {
  try {
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ message: 'Comment cannot be empty.' });
    if (text.length > 500) return res.status(400).json({ message: 'Comment is too long.' });

    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ message: 'Poll not found' });

    poll.comments.push({ user: req.user._id, text, createdAt: new Date() });
    await poll.save();
    await poll.populate('comments.user', 'name avatar');
    return res.status(200).json({ comments: poll.comments });
  } catch (error) {
    console.error('[polls] comment failed:', error);
    return res.status(500).json({ message: 'Failed to post comment.' });
  }
});

// @route   GET /api/polls
// @desc    Public feed of active polls
router.get('/', async (req, res) => {
  try {
    const polls = await Poll.find()
      .sort({ createdAt: -1 })
      .populate('highestBidder', 'name avatar')
      .populate('comments.user', 'name avatar')
      .populate('bidHistory.user', 'name avatar phoneNumber');
    return res.status(200).json(polls);
  } catch (error) {
    console.error('[polls] feed failed:', error);
    return res.status(500).json({ message: 'Failed to fetch polls.' });
  }
});

// @route   POST /api/polls/buy-token
// @desc    Atomically claim one token and charge the authenticated user's wallet
// @access  Authenticated
router.post('/buy-token', requireAuth, async (req, res) => {
  const { pollId, tokenNumber } = req.body;
  const numericToken = Number(tokenNumber);

  if (!pollId || !Number.isInteger(numericToken) || numericToken < 1 || numericToken > 100) {
    return res.status(400).json({ message: 'A valid poll and token number are required.' });
  }

  try {
    const existing = await Poll.findById(pollId);
    if (!existing || existing.type !== 'DRAW') {
      return res.status(404).json({ message: 'Draw not found.' });
    }
    if (!existing.isActive) {
      return res.status(400).json({ message: 'This draw is closed.' });
    }

    // The filter and the update are one atomic operation: two simultaneous
    // buyers cannot both claim the same token.
    const claimed = await Poll.findOneAndUpdate(
      {
        _id: pollId,
        type: 'DRAW',
        isActive: true,
        tokens: { $elemMatch: { tokenNumber: numericToken, owner: null } },
      },
      {
        $set: {
          'tokens.$.owner': req.user._id,
          'tokens.$.isPaid': true,
        },
      },
      { new: true }
    );

    if (!claimed) {
      return res.status(409).json({ message: 'Too late! That token is already taken.' });
    }

    const price = Number(existing.pricePerToken) || 0;
    const chargedUser = await User.findOneAndUpdate(
      { _id: req.user._id, isBanned: false, balance: { $gte: price } },
      { $inc: { balance: -price }, $addToSet: { activeTokens: numericToken } },
      { new: true }
    );

    if (!chargedUser) {
      // Revert the token claim if the wallet check failed. The owner condition
      // ensures we do not release a token claimed by somebody else in the meantime.
      await Poll.updateOne(
        {
          _id: pollId,
          tokens: { $elemMatch: { tokenNumber: numericToken, owner: req.user._id } },
        },
        { $set: { 'tokens.$.owner': null, 'tokens.$.isPaid': false } }
      );
      return res.status(400).json({ message: 'Insufficient wallet balance.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('tokenPurchased', {
        pollId: claimed._id,
        tokenNumber: numericToken,
        owner: {
          _id: chargedUser._id,
          name: chargedUser.name,
          avatar: chargedUser.avatar,
        },
      });
    }

    return res.status(200).json({
      message: 'Token secured!',
      balance: chargedUser.balance,
      pollId: claimed._id,
      tokenNumber: numericToken,
    });
  } catch (error) {
    console.error('[polls] token purchase failed:', error);
    return res.status(500).json({ message: 'Transaction failed.' });
  }
});

// @route   POST /api/polls/place-bid
// @desc    Atomically place a higher bid on a live auction
// @access  Authenticated
router.post('/place-bid', requireAuth, async (req, res) => {
  const { pollId } = req.body;
  const amount = Number(req.body.amount);
  const now = new Date();

  if (!pollId || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: 'A valid poll and bid amount are required.' });
  }

  try {
    const updated = await Poll.findOneAndUpdate(
      {
        _id: pollId,
        type: { $in: ['BID', 'LIVE_BID'] },
        isActive: true,
        $and: [
          { $or: [{ endTime: null }, { endTime: { $gt: now } }] },
          { currentBid: { $lt: amount } },
        ],
      },
      {
        $set: { currentBid: amount, highestBidder: req.user._id },
        $push: {
          bidHistory: {
            $each: [{ user: req.user._id, amount, timestamp: now }],
            $position: 0,
          },
        },
      },
      { new: true }
    ).populate('highestBidder', 'name avatar phoneNumber');

    if (!updated) {
      const poll = await Poll.findById(pollId);
      if (!poll) return res.status(404).json({ message: 'Auction not found.' });
      if (!['BID', 'LIVE_BID'].includes(poll.type)) {
        return res.status(400).json({ message: 'This poll is not an auction.' });
      }
      if (!poll.isActive || (poll.endTime && poll.endTime <= now)) {
        return res.status(409).json({ message: 'This auction has ended.' });
      }
      return res.status(409).json({ message: 'Your bid must be higher than the current bid.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('bidPlaced', {
        pollId: updated._id,
        amount,
        newBid: {
          user: updated.highestBidder,
          amount,
          timestamp: now,
        },
      });
    }

    return res.status(200).json({ message: 'Bid placed successfully!', poll: updated });
  } catch (error) {
    console.error('[polls] bid failed:', error);
    return res.status(500).json({ message: 'Failed to place bid.' });
  }
});

// @route   POST /api/polls/withdraw-bid
// @desc    Withdraw the authenticated user's current highest bid
// @access  Authenticated
router.post('/withdraw-bid', requireAuth, async (req, res) => {
  const { pollId } = req.body;
  if (!pollId) return res.status(400).json({ message: 'A poll id is required.' });

  try {
    const current = await Poll.findById(pollId);
    if (!current) return res.status(404).json({ message: 'Poll not found' });
    if (!current.bidHistory.length) {
      return res.status(400).json({ message: 'No bids to withdraw' });
    }
    if (String(current.bidHistory[0].user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only withdraw your own highest bid.' });
    }

    const updated = await Poll.findOneAndUpdate(
      { _id: pollId, highestBidder: req.user._id },
      [
        { $set: { bidHistory: { $slice: ['$bidHistory', 1, { $size: '$bidHistory' }] } } },
        {
          $set: {
            currentBid: { $ifNull: [{ $arrayElemAt: ['$bidHistory.amount', 0] }, 0] },
            highestBidder: { $ifNull: [{ $arrayElemAt: ['$bidHistory.user', 0] }, null] },
          },
        },
      ],
      { new: true }
    ).populate('bidHistory.user', 'name avatar phoneNumber');

    if (!updated) {
      return res.status(409).json({ message: 'Another bid changed the auction. Refresh and try again.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('bidWithdrawn', {
        pollId: updated._id,
        newCurrentBid: updated.currentBid,
        newBidHistory: updated.bidHistory,
      });
    }

    return res.status(200).json({ message: 'Bid withdrawn successfully', poll: updated });
  } catch (error) {
    console.error('[polls] withdraw failed:', error);
    return res.status(500).json({ message: 'Server error withdrawing bid.' });
  }
});

// @route   DELETE /api/polls/:id
// @desc    Delete a poll
// @access  Admin
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const deletedPoll = await Poll.findByIdAndDelete(req.params.id);
    if (!deletedPoll) return res.status(404).json({ message: 'Poll not found' });
    return res.status(200).json({ message: 'Poll deleted successfully' });
  } catch (error) {
    console.error('[polls] delete failed:', error);
    return res.status(500).json({ message: 'Failed to delete poll' });
  }
});

// @route   GET /api/polls/:id
// @desc    Get one poll for a shareable link
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id)
      .populate('tokens.owner', 'name avatar')
      .populate('bidHistory.user', 'name avatar phoneNumber')
      .populate('comments.user', 'name avatar');
    if (!poll) return res.status(404).json({ message: 'Auction not found' });
    return res.status(200).json(poll);
  } catch (error) {
    return res.status(400).json({ message: 'Invalid link' });
  }
});

export default router;
