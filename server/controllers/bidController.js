// server/controllers/bidController.js
import BidItem from '../models/BidItem.js';
import User from '../models/User.js';

// 1. GET ALL ACTIVE BIDS
export const getActiveBids = async (req, res) => {
  try {
    const items = await BidItem.find({ status: 'active' });
    res.status(200).json(items);
  } catch (error) {
    res.status(500).json({ message: "Error fetching bid items" });
  }
};

// 2. PLACE A BID (With Socket Broadcast)
export const placeBid = async (req, res) => {
  const { itemId, userId, bidAmount } = req.body;

  try {
    const item = await BidItem.findById(itemId);
    if (!item || item.status !== 'active') {
      return res.status(400).json({ message: "Auction ended or item not found." });
    }

    if (bidAmount <= item.currentBid) {
      return res.status(400).json({ message: `Bid must be higher than ${item.currentBid}!` });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found." });

    // Note: Deduct money from user wallet here if needed, or just reserve it!

    // Update the item with the new highest bidder
    item.currentBid = bidAmount;
    item.highestBidderId = user._id;
    item.highestBidderName = user.name;
    item.highestBidderAvatar = user.avatar;
    await item.save();

    // --- BROADCAST TO EVERYONE ---
    const io = req.app.get('io');
    if (io) {
      io.emit('newHighestBid', {
        itemId: item._id,
        currentBid: item.currentBid,
        highestBidderName: item.highestBidderName,
        highestBidderAvatar: item.highestBidderAvatar
      });
    }

    res.status(200).json({ message: "Bid placed successfully!", item });
  } catch (error) {
    res.status(500).json({ message: "Error placing bid", error: error.message });
  }
};