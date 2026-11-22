import BidItem from '../models/BidItem.js';

// 1. GET ALL ACTIVE BIDS
export const getActiveBids = async (req, res) => {
  try {
    const items = await BidItem.find({ status: 'active' });
    return res.status(200).json(items);
  } catch (error) {
    return res.status(500).json({ message: 'Error fetching bid items' });
  }
};

// 2. PLACE A BID (legacy BidItem flow)
export const placeBid = async (req, res) => {
  const { itemId } = req.body;
  const bidAmount = Number(req.body.bidAmount);

  if (!itemId || !Number.isFinite(bidAmount) || bidAmount <= 0) {
    return res.status(400).json({ message: 'A valid item and bid amount are required.' });
  }

  try {
    const user = req.user;
    const item = await BidItem.findOneAndUpdate(
      { _id: itemId, status: 'active', currentBid: { $lt: bidAmount } },
      {
        $set: {
          currentBid: bidAmount,
          highestBidderId: user._id,
          highestBidderName: user.name,
          highestBidderAvatar: user.avatar,
        },
      },
      { new: true }
    );

    if (!item) {
      const exists = await BidItem.findById(itemId);
      if (!exists) return res.status(404).json({ message: 'Item not found.' });
      if (exists.status !== 'active') return res.status(409).json({ message: 'Auction has ended.' });
      return res.status(409).json({ message: 'Bid must be higher than the current bid.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('newHighestBid', {
        itemId: item._id,
        currentBid: item.currentBid,
        highestBidderName: item.highestBidderName,
        highestBidderAvatar: item.highestBidderAvatar,
      });
    }

    return res.status(200).json({ message: 'Bid placed successfully!', item });
  } catch (error) {
    console.error('[bids] legacy bid failed:', error);
    return res.status(500).json({ message: 'Error placing bid' });
  }
};
